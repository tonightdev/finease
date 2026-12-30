import type { Account, Transaction } from '@repo/types';
import type { ActivityLogService } from '../common/services/activity-log.service';
import type { FirebaseAdminService } from '../common/services/firebase-admin.service';
import { FakeFirestore } from '../testing/fake-firestore';
import { AccountsService } from './accounts.service';
import { GoalService } from './goal.service';
import { nextOccurrence } from './ledger';
import { StrategyService } from './strategy.service';
import { TransactionsService } from './transactions.service';

const USER = 'user-1';

function setup() {
  const db = new FakeFirestore();
  const firebase = {
    getFirestore: () => db,
  } as unknown as FirebaseAdminService;
  const log = {
    logActivity: () => Promise.resolve(),
  } as unknown as ActivityLogService;
  const transactions = new TransactionsService(firebase, log);
  const accounts = new AccountsService(
    firebase,
    transactions,
    log,
    new StrategyService(firebase, log),
  );
  const goals = new GoalService(firebase, log, transactions);

  const open = (data: Partial<Account>) =>
    accounts.create({ userId: USER, name: 'Test', ...data });
  const transfer = (
    accountId: string,
    toAccountId: string,
    amount: number,
    extra: Partial<Transaction> = {},
  ) =>
    transactions.create({
      userId: USER,
      accountId,
      toAccountId,
      amount,
      date: '2026-01-05',
      ...extra,
    });
  /** Saves an account as it looked before opening totals were stored. */
  const seed = async (data: Record<string, unknown>) => {
    const ref = await db
      .collection('accounts')
      .add({ userId: USER, name: 'Old', deletedAt: null, ...data });
    return ref.id;
  };
  return { db, transactions, accounts, goals, open, transfer, seed };
}

describe('investments', () => {
  it('counts each transfer into the invested amount once', async () => {
    const { accounts, transactions, open, transfer } = setup();
    const bank = await open({ type: 'bank', balance: 100000 });
    const fund = await open({ type: 'investment', balance: 10000 });
    await transfer(bank.id, fund.id, 1000);
    await transactions.recalculateAllForUser(USER);
    await transactions.recalculateAllForUser(USER);

    expect(await accounts.findOne(fund.id)).toMatchObject({
      balance: 11000,
      investedAmount: 11000,
    });
    expect((await accounts.findOne(bank.id)).balance).toBe(99000);
  });

  it('removes a deleted transfer from the invested amount', async () => {
    const { accounts, transactions, open, transfer } = setup();
    const bank = await open({ type: 'bank', balance: 5000 });
    const fund = await open({ type: 'investment', balance: 10000 });
    const tx = await transfer(bank.id, fund.id, 1000);
    await transactions.remove(tx.id, USER);
    expect(await accounts.findOne(fund.id)).toMatchObject({
      balance: 10000,
      investedAmount: 10000,
    });
  });

  it('keeps an edited market value and invested amount', async () => {
    const { accounts, transactions, open } = setup();
    const fund = await open({ type: 'investment', balance: 10000 });
    await accounts.update(fund.id, { balance: 12500, investedAmount: 9000 });
    await transactions.recalculateAllForUser(USER);
    expect(await accounts.findOne(fund.id)).toMatchObject({
      balance: 12500,
      investedAmount: 9000,
    });
  });

  it('does not change figures saved before opening totals existed', async () => {
    const { db, accounts, transactions, open, seed, transfer } = setup();
    const bank = await open({ type: 'bank', balance: 5000 });
    const id = await seed({
      type: 'investment',
      initialAmount: 10000,
      balance: 11000,
      investedAmount: 11000,
    });
    await db.collection('transactions').add({
      userId: USER,
      accountId: bank.id,
      toAccountId: id,
      amount: 1000,
      type: 'transfer',
      status: 'completed',
      date: '2025-12-01',
      deletedAt: null,
    });
    await transactions.recalculateBalances(id);
    expect((await accounts.findOne(id)).investedAmount).toBe(11000);
    await transfer(bank.id, id, 500);
    expect((await accounts.findOne(id)).investedAmount).toBe(11500);
  });
});

describe('loans', () => {
  it('keeps capital repaid before the first recorded payment', async () => {
    const { accounts, open, transfer } = setup();
    const bank = await open({ type: 'bank', balance: 100000 });
    const loan = await open({
      type: 'debt',
      initialAmount: 100000,
      repaidCapital: 40000,
      burnedInterest: 500,
    });
    expect(loan.balance).toBe(-60000);
    await transfer(bank.id, loan.id, 10000, { interestAmount: 1000 });
    expect(await accounts.findOne(loan.id)).toMatchObject({
      balance: -51000,
      repaidCapital: 49000,
      burnedInterest: 1500,
    });
  });

  it('keeps a pulsed or edited loan balance after recalculation', async () => {
    const { accounts, transactions, open } = setup();
    const loan = await open({ type: 'debt', initialAmount: 100000 });
    await accounts.batchSync(USER, {
      accounts: [{ accountId: loan.id, balance: 80000 }],
    });
    await transactions.recalculateBalances(loan.id);
    expect((await accounts.findOne(loan.id)).balance).toBe(-80000);

    await accounts.update(loan.id, { repaidCapital: 70000 }, USER);
    await transactions.recalculateBalances(loan.id);
    expect((await accounts.findOne(loan.id)).balance).toBe(-30000);
  });

  it('rejects repaying more than the loan', async () => {
    const { open } = setup();
    await expect(
      open({ type: 'debt', initialAmount: 100, repaidCapital: 200 }),
    ).rejects.toThrow('Repaid capital');
  });
});

describe('cards', () => {
  it('stores what is owed as negative and adds spending to it', async () => {
    const { accounts, transactions, open } = setup();
    const card = await open({ type: 'card', balance: 5000 });
    expect(card.balance).toBe(-5000);
    await transactions.create({
      userId: USER,
      accountId: card.id,
      amount: 1000,
      type: 'expense',
    });
    expect((await accounts.findOne(card.id)).balance).toBe(-6000);
  });

  it.each([5000, -5000])(
    'updates an older card stored as %d',
    async (stored) => {
      const { accounts, transactions, seed } = setup();
      const id = await seed({
        type: 'card',
        balance: stored,
        initialAmount: stored,
      });
      await accounts.update(id, { balance: 3000 }, USER);
      await transactions.recalculateBalances(id);
      expect((await accounts.findOne(id)).balance).toBe(-3000);
    },
  );
});

describe('wealth pulse', () => {
  async function twoPulses() {
    const ctx = setup();
    const bank = await ctx.open({ type: 'bank', balance: 1000 });
    const pulse = (balance: number, timestamp: string) =>
      ctx.accounts.batchSync(USER, {
        accounts: [{ accountId: bank.id, balance }],
        timestamp,
      });
    const first = (await pulse(2000, '2026-01-31T00:00:00Z')).snapshot;
    const second = (await pulse(9000, '2026-02-28T00:00:00Z')).snapshot;
    const balance = async () => (await ctx.accounts.findOne(bank.id)).balance;
    return { ...ctx, bank, first, second, balance };
  }

  it('keeps an excluded account out of past pulses after it is deleted', async () => {
    const { accounts, bank, open } = await twoPulses();
    const side = await open({
      type: 'cash',
      balance: 700,
      excludeFromAnalytics: true,
    });
    const kept = await open({ type: 'cash', balance: 300 });
    await accounts.batchSync(USER, {
      accounts: [{ accountId: bank.id, balance: 9000 }],
    });
    const recorded = async () =>
      (await accounts.getSnapshots(USER))
        .at(-1)
        ?.accountSnapshots.map((item) => item.accountId);
    // The app leaves it out itself while it still knows the account.
    expect(await recorded()).toContain(side.id);

    await accounts.remove(side.id, USER);
    await accounts.remove(kept.id, USER);
    expect(await recorded()).not.toContain(side.id);
    // Money that did count stays part of the past.
    expect(await recorded()).toContain(kept.id);
  });

  it('does not record closed accounts in a new pulse', async () => {
    const { accounts, bank, open } = await twoPulses();
    const old = await open({ type: 'bank', balance: 500 });
    await accounts.update(old.id, { isClosed: true }, USER);
    const { snapshot } = await accounts.batchSync(USER, {
      accounts: [{ accountId: bank.id, balance: 9000 }],
    });
    expect(snapshot.netWorth).toBe(9000);
    expect(snapshot.accountSnapshots.map((s) => s.accountId)).toEqual([
      bank.id,
    ]);
  });

  it('leaves excluded accounts out of the monthly summary', async () => {
    const { accounts, bank, open } = await twoPulses();
    const side = await open({
      type: 'bank',
      balance: 100,
      excludeFromAnalytics: true,
    });
    await accounts.batchSync(USER, {
      accounts: [
        { accountId: bank.id, balance: 9500 },
        { accountId: side.id, balance: 90000 },
      ],
    });
    expect(await accounts.getMonthlyDebrief(USER)).toMatchObject({
      netWorth: 9500,
      netWorthDelta: 500,
    });
  });

  it('leaves live balances alone when only a note changes', async () => {
    const { accounts, bank, first, balance } = await twoPulses();
    const result = await accounts.updateSnapshot(USER, first.id, {
      note: 'fixed',
      accountBalances: { [bank.id]: 2000 },
    });
    expect(result.snapshot.note).toBe('fixed');
    expect(result.updatedAccounts).toEqual([]);
    expect(await balance()).toBe(9000);
  });

  it('does not touch live balances when an old pulse changes', async () => {
    const { accounts, bank, first, balance } = await twoPulses();
    const { snapshot } = await accounts.updateSnapshot(USER, first.id, {
      accountBalances: { [bank.id]: 2500 },
    });
    expect(snapshot).toMatchObject({ netWorth: 2500, netWorthDelta: 1500 });
    await accounts.deleteSnapshot(USER, first.id);
    expect(await balance()).toBe(9000);
  });

  it('updates and rolls back the live balance for the newest pulse', async () => {
    const { accounts, transactions, bank, second, balance } = await twoPulses();
    await accounts.updateSnapshot(USER, second.id, {
      accountBalances: { [bank.id]: 9500 },
    });
    await transactions.recalculateBalances(bank.id);
    expect(await balance()).toBe(9500);
    await accounts.deleteSnapshot(USER, second.id);
    expect(await balance()).toBe(2000);
  });

  it('does not roll back an account that has moved since the pulse', async () => {
    const { accounts, bank, second, balance } = await twoPulses();
    await accounts.update(bank.id, { balance: 9900 }, USER);
    await accounts.deleteSnapshot(USER, second.id);
    expect(await balance()).toBe(9900);
  });

  it('saves nothing when any value is invalid', async () => {
    const { db, accounts, bank } = await twoPulses();
    const before = db.writes;
    for (const bad of [NaN, 'abc', '', null, Infinity, 1e15]) {
      await expect(
        accounts.batchSync(USER, {
          accounts: [{ accountId: bank.id, balance: bad as number }],
        }),
      ).rejects.toThrow('Balance');
    }
    expect(db.writes).toBe(before);
  });

  it("ignores another user's account", async () => {
    const { accounts, bank } = await twoPulses();
    await expect(
      accounts.batchSync('someone-else', {
        accounts: [{ accountId: bank.id, balance: 1 }],
      }),
    ).rejects.toThrow('None of these accounts');
  });
});

describe('deleting an account', () => {
  it('leaves money already transferred to another account', async () => {
    const { accounts, transactions, open, transfer } = setup();
    const from = await open({ type: 'bank', balance: 5000 });
    const to = await open({ type: 'bank', balance: 0 });
    await transfer(from.id, to.id, 500);
    await accounts.remove(from.id, USER);
    await transactions.recalculateBalances(to.id);
    expect((await accounts.findOne(to.id)).balance).toBe(500);
  });
});

describe('account edits', () => {
  it('ignores fields the client must not control', async () => {
    const { accounts, open } = setup();
    const bank = await open({ type: 'bank', balance: 100 });
    const updated = await accounts.update(
      bank.id,
      {
        name: ' Savings ',
        userId: 'attacker',
        valuationAdjustment: 1e6,
        initialAmount: 1e6,
      },
      USER,
    );
    expect(updated).toMatchObject({
      name: 'Savings',
      userId: USER,
      balance: 100,
      initialAmount: 100,
    });
    expect(updated.valuationAdjustment).toBeUndefined();
  });

  it('allows a balance to be set to zero', async () => {
    const { accounts, open } = setup();
    for (const type of ['bank', 'investment', 'asset', 'card'] as const) {
      const acc = await open({ type, balance: 500 });
      expect((await accounts.update(acc.id, { balance: 0 })).balance).toBe(0);
    }
  });

  it('gives an old account without an opening amount a stable balance', async () => {
    const { accounts, transactions, open, seed, transfer } = setup();
    const from = await open({ type: 'bank', balance: 5000 });
    const id = await seed({ type: 'bank', balance: 700 });
    await transfer(from.id, id, 300);
    await transactions.recalculateBalances(id);
    expect((await accounts.findOne(id)).balance).toBe(1000);
  });
});

describe('transactions', () => {
  it.each([0, -5, NaN, 'abc', undefined])('rejects amount %p', async (bad) => {
    const { open, transactions } = setup();
    const bank = await open({ type: 'bank', balance: 100 });
    await expect(
      transactions.create({
        userId: USER,
        accountId: bank.id,
        amount: bad as number,
      }),
    ).rejects.toThrow('Amount');
  });

  it("refuses another user's accounts", async () => {
    const { accounts, open, transfer } = setup();
    const mine = await open({ type: 'bank', balance: 100 });
    const theirs = await accounts.create({
      userId: 'user-2',
      name: 'X',
      type: 'bank',
    });
    await expect(transfer(mine.id, theirs.id, 10)).rejects.toThrow('denied');
    await expect(transfer(theirs.id, mine.id, 10)).rejects.toThrow('denied');
  });

  it('adds a goal transfer to progress entered by hand', async () => {
    const { db, goals, open, transfer } = setup();
    const bank = await open({ type: 'bank', balance: 1000 });
    const goal = await goals.create({
      userId: USER,
      name: 'Trip',
      targetAmount: 5000,
      currentAmount: 200,
      targetDate: '2027-01-01',
    });
    await transfer(bank.id, goal.id, 300);
    const doc = await db.collection('goals').doc(goal.id).get();
    expect(doc.data()?.currentAmount).toBe(500);
  });
});

describe('nextOccurrence', () => {
  it.each([
    ['2026-01-31', 'monthly', '2026-02-28'],
    ['2026-12-15', 'monthly', '2027-01-15'],
    ['2028-02-29', 'yearly', '2029-02-28'],
    ['2026-12-31', 'daily', '2027-01-01'],
    ['2026-02-25', 'weekly', '2026-03-04'],
  ])('%s %s -> %s', (from, frequency, expected) => {
    expect(nextOccurrence(from, frequency).slice(0, 10)).toBe(expected);
  });
});
