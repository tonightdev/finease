import type { Account } from '@repo/types';
import type { ActivityLogService } from '../common/services/activity-log.service';
import type { FirebaseAdminService } from '../common/services/firebase-admin.service';
import { FakeFirestore } from '../testing/fake-firestore';
import { AccountsService, type AccountInput } from './accounts.service';
import { StrategyService } from './strategy.service';
import { TransactionsService } from './transactions.service';

const setup = () => {
  const db = new FakeFirestore();
  const firebase = {
    getFirestore: () => db,
  } as unknown as FirebaseAdminService;
  const logActivity = jest.fn(() => Promise.resolve());
  const log = { logActivity } as unknown as ActivityLogService;
  const transactions = new TransactionsService(firebase, log);
  const accounts = new AccountsService(
    firebase,
    transactions,
    log,
    new StrategyService(firebase, log),
  );
  const read = async () => (await accounts.findAll('u'))[0] as Account;
  const create = async (extra: AccountInput = {}) =>
    (
      await accounts.create({
        userId: 'u',
        name: 'Loan',
        type: 'debt',
        initialAmount: 150000,
        repaidCapital: 50000,
        interestRate: 12,
        emi: 10000,
        emiDay: 5,
        ...extra,
      })
    ).id;
  const edit = (id: string, data: AccountInput) =>
    accounts.update(id, data, 'u');
  return { db, accounts, transactions, logActivity, read, create, edit };
};
const on = (day: string) => jest.setSystemTime(new Date(`${day}T06:00:00Z`));
beforeEach(() => jest.useFakeTimers({ doNotFake: ['nextTick'] }));
afterEach(() => jest.useRealTimers());

const fromStart: AccountInput = {
  repaidCapital: 0,
  initialAmount: 100000,
  loanTerms: { start: '2026-01-05' },
};

describe('loans with entered amounts', () => {
  it('counts an EMI once, also with many requests at once', async () => {
    const { accounts, transactions, logActivity, create, read } = setup();
    on('2026-01-10');
    const id = await create();
    expect((await read()).balance).toBe(-100000);
    on('2026-02-05');
    logActivity.mockClear();
    const lists = await Promise.all([1, 2, 3].map(() => accounts.findAll('u')));
    expect(lists.map((l) => l[0]?.balance)).toEqual([-91019, -91019, -91019]);
    expect(logActivity).toHaveBeenCalledTimes(1);
    // Replaying the history must give the same answer.
    await transactions.recalculateBalances(id);
    expect(await accounts.findOne(id)).toMatchObject({
      balance: -91019,
      repaidCapital: 58981,
      burnedInterest: 1019,
    });
  });

  it('catches up on months in which the app was not opened', async () => {
    const { create, read } = setup();
    on('2026-01-10');
    await create({ loanTerms: { daily: false } });
    on('2026-04-20');
    expect(await read()).toMatchObject({
      balance: -72729,
      burnedInterest: 2729,
    });
  });

  it('lets a new rate count from its day', async () => {
    const { create, edit, read } = setup();
    on('2026-01-10');
    const id = await create();
    on('2026-02-10');
    expect(await edit(id, { interestRate: 6 })).toMatchObject({
      balance: -91019,
      interestRate: 6,
      loan: { changes: [{ date: '2026-02-10', kind: 'rate', value: 6 }] },
    });
    on('2026-03-05');
    // 5 days at 12% (150) and 23 at 6% (344).
    expect((await read()).balance).toBe(-81513);
  });

  it('can apply a new rate and EMI from an earlier day', async () => {
    const { create, edit } = setup();
    on('2026-01-10');
    const id = await create();
    on('2026-02-10');
    const applyFrom = '2026-01-20';
    expect(
      await edit(id, { interestRate: 6, loanTerms: { applyFrom } }),
      // 15 days at 12% (493) and 16 at 6% (263).
    ).toMatchObject({ balance: -90756, burnedInterest: 756 });
    await expect(
      edit(id, { interestRate: 7, loanTerms: { applyFrom: '2026-01-10' } }),
    ).rejects.toThrow('A later rate change is saved');
    // Up to the first day it corrects what was entered.
    expect(
      await edit(id, { emi: 20000, loanTerms: { applyFrom: '2026-01-01' } }),
    ).toMatchObject({ balance: -80756, loan: { emi: 20000 } });
  });

  it('corrects the terms while nothing was counted', async () => {
    const { create, edit } = setup();
    on('2026-01-10');
    const id = await create();
    expect(await edit(id, { interestRate: 6, emi: 5000 })).toMatchObject({
      loan: { rate: 6, emi: 5000, changes: [] },
    });
  });

  it('goes on from corrected amounts', async () => {
    const { create, edit, read } = setup();
    on('2026-01-10');
    const id = await create();
    await edit(id, { repaidCapital: 100000 });
    on('2026-02-05');
    expect(await read()).toMatchObject({
      balance: -40510,
      repaidCapital: 109490,
    });
    expect(await edit(id, { burnedInterest: 5000 })).toMatchObject({
      balance: -40510,
      burnedInterest: 5000,
    });
  });

  it('does not count a month twice when the day moves', async () => {
    const { create, edit, read } = setup();
    on('2026-01-10');
    const id = await create();
    on('2026-02-10');
    await edit(id, { emiDay: 20 });
    await edit(id, { emiDay: 15 });
    on('2026-03-14');
    expect((await read()).balance).toBe(-91019);
    on('2026-03-15');
    // 38 days since the last EMI.
    expect((await read()).balance).toBe(-82156);
  });

  it('corrects the day right after adding the loan', async () => {
    const { create, edit, read } = setup();
    on('2026-01-10');
    const id = await create();
    await edit(id, { emiDay: 20 });
    on('2026-01-20');
    expect((await read()).balance).toBe(-91019);
  });

  it('never counts months before the day was added', async () => {
    const { create, edit, read } = setup();
    on('2025-01-10');
    const id = await create({ emiDay: undefined });
    on('2026-02-10');
    expect((await read()).loan).toBeNull();
    await edit(id, { emiDay: 5 });
    expect((await read()).balance).toBe(-100000);
    on('2026-03-05');
    expect((await read()).balance).toBe(-90921);
  });

  it('stops when the rate is removed and leaves closed loans alone', async () => {
    const { create, edit, read } = setup();
    on('2026-01-10');
    const id = await create();
    await edit(id, { isClosed: true });
    on('2026-02-10');
    expect((await read()).balance).toBe(-100000);
    await edit(id, { isClosed: false });
    expect((await read()).balance).toBe(-91019);
    await edit(id, { interestRate: null });
    on('2026-06-10');
    expect(await read()).toMatchObject({ balance: -91019, loan: null });
  });

  it('goes on from a balance entered in the monthly update', async () => {
    const { accounts, create, read } = setup();
    on('2026-01-10');
    const accountId = await create();
    on('2026-02-10');
    const sync = (balance: number) =>
      accounts.batchSync('u', { accounts: [{ accountId, balance }] });
    await sync(-91019);
    expect((await read()).loan?.from).toBe('2026-01-05');
    await sync(-50000);
    expect(await read()).toMatchObject({
      balance: -50000,
      repaidCapital: 100000,
      burnedInterest: 1019,
    });
    on('2026-03-05');
    expect((await read()).balance).toBe(-40460);
  });

  it('takes over loans saved by the version before', async () => {
    const { db, read } = setup();
    await db.collection('accounts').add({
      userId: 'u',
      name: 'Old',
      type: 'debt',
      balance: -100000,
      initialAmount: 150000,
      repaidCapital: 50000,
      burnedInterest: 0,
      interestRate: 12,
      emi: 10000,
      emiDay: 5,
      emiPaidTo: '2026-01-10',
    });
    on('2026-01-12');
    expect(await read()).toMatchObject({
      balance: -100000,
      loan: { from: '2026-01-05', first: '2026-02-05' },
    });
    const writes = db.writes;
    await read();
    expect(db.writes).toBe(writes);
    on('2026-02-05');
    expect((await read()).balance).toBe(-91019);
  });
});

describe('loans worked out from the start', () => {
  it('counts everything since the loan was paid out', async () => {
    const { create, edit, read } = setup();
    on('2026-03-10');
    const id = await create(fromStart);
    expect(await read()).toMatchObject({
      balance: -81857,
      initialAmount: 100000,
      repaidCapital: 18143,
      burnedInterest: 1857,
    });
    // The first full EMI comes a month later.
    expect(
      await edit(id, { loanTerms: { firstEmi: '2026-03-05' } }),
    ).toMatchObject({ balance: -90921, burnedInterest: 1940 });
    // A corrected loan amount counts from the start too.
    expect(await edit(id, { initialAmount: 200000 })).toMatchObject({
      initialAmount: 200000,
      balance: -191841,
    });
  });

  it('can switch between entered amounts and the start date', async () => {
    const { create, edit } = setup();
    on('2026-03-10');
    const id = await create({ initialAmount: 100000, repaidCapital: 0 });
    expect(
      await edit(id, { loanTerms: { start: '2026-01-05' } }),
    ).toMatchObject({ balance: -81857, loan: { fromStart: true } });
    expect(
      await edit(id, { loanTerms: { start: null }, repaidCapital: 20000 }),
    ).toMatchObject({
      balance: -80000,
      loan: { fromStart: false, from: '2026-03-05', first: '2026-04-05' },
    });
  });

  it.each([
    [{ start: '2026-03-11' }, 'The start date cannot be in the future'],
    [{ start: '2026-02-31' }, 'Start date must be a valid date'],
    [{ start: '2026-01-05', firstEmi: '2026-01-05' }, 'The first EMI must be'],
    [{ start: '2026-01-05', firstEmi: '2026-03-06' }, 'The first EMI must be'],
  ])('rejects %j', async (loanTerms, message) => {
    const { create } = setup();
    on('2026-03-10');
    await expect(create({ ...fromStart, loanTerms })).rejects.toThrow(message);
  });

  it('needs the rate, the EMI and its day', async () => {
    const { create } = setup();
    on('2026-03-10');
    await expect(create({ ...fromStart, emi: null })).rejects.toThrow(
      'Add the interest rate, EMI and EMI day',
    );
  });
});

describe('part payments and other changes', () => {
  it('adds and removes a part payment', async () => {
    const { accounts, create } = setup();
    on('2026-02-10');
    const id = await create(fromStart);
    const paid = await accounts.addLoanChange(
      id,
      { kind: 'payment', date: '2026-01-15', value: 40000 },
      'u',
    );
    // 10 days of 100000 (329) and 21 of 60000 (414).
    expect(paid).toMatchObject({ balance: -50743, repaidCapital: 49257 });
    const changeId = paid.loan?.changes[0]?.id ?? '';
    expect(await accounts.removeLoanChange(id, changeId, 'u')).toMatchObject({
      balance: -91019,
      loan: { changes: [] },
    });
    await expect(accounts.removeLoanChange(id, changeId, 'u')).rejects.toThrow(
      'already removed',
    );
    await expect(
      accounts.removeLoanChange(id, changeId, 'someone-else'),
    ).rejects.toThrow('Access denied');
  });

  it('keeps one rate for each day', async () => {
    const { accounts, create } = setup();
    on('2026-02-10');
    const id = await create(fromStart);
    const add = (value: number) =>
      accounts.addLoanChange(
        id,
        { kind: 'rate', date: '2026-02-08', value },
        'u',
      );
    await add(9);
    expect(await add(8)).toMatchObject({
      interestRate: 8,
      loan: { changes: [{ value: 8 }] },
    });
  });

  it.each([
    [{ kind: 'payment', date: '2026-02-11', value: 1 }, 'in the future'],
    [{ kind: 'payment', date: '2026-01-04', value: 1 }, '05/01/2026 or later'],
    [{ kind: 'payment', date: '2026-02-10', value: 91020 }, 'Only ₹91,019'],
    [{ kind: 'payment', date: '2026-02-10', value: 0 }, 'cannot be less'],
    [{ kind: 'payment', date: 'today', value: 1 }, 'valid date'],
    [{ kind: 'rate', date: '2026-02-10', value: 101 }, 'above 100%'],
    [{ kind: 'emi', date: '2026-02-10', value: 'x' }, 'valid number'],
    [{ kind: 'gift', date: '2026-02-10', value: 1 }, 'Unknown kind'],
  ])('rejects %j', async (input, message) => {
    const { accounts, create } = setup();
    on('2026-02-10');
    const id = await create(fromStart);
    await expect(
      accounts.addLoanChange(id, input as never, 'u'),
    ).rejects.toThrow(message);
  });

  it('needs a loan with a rate, an EMI and a day', async () => {
    const { accounts, create } = setup();
    on('2026-02-10');
    const id = await create({ emiDay: undefined });
    await expect(
      accounts.addLoanChange(
        id,
        { kind: 'payment', date: '2026-02-10', value: 1 },
        'u',
      ),
    ).rejects.toThrow('Add the interest rate');
  });
});
