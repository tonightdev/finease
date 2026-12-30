import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { FirebaseAdminService } from '../common/services/firebase-admin.service';
import {
  Account,
  LoanChange,
  LoanSchedule,
  LoanTerms,
  BatchSyncAccountsDto,
  WealthSnapshot,
  AccountSnapshotItem,
  MonthlyDebrief,
} from '@repo/types';
import { TransactionsService } from './transactions.service';
import { StrategyService } from './strategy.service';
import { ActivityLogService } from '../common/services/activity-log.service';
import { parseAmount, parseDate, parseText, pick } from '../common/validation';
import { isLiability, signedBalance } from './ledger';
import { runLoan } from './loan-schedule';
import {
  addLoanChange,
  editLoan,
  loanPatch,
  loanUpdate,
  restartLoan,
  todayInIndia,
} from './loan-terms';

/** What the form sends: the account, and for a loan how it is worked out. */
export type AccountInput = Partial<Account> & { loanTerms?: LoanTerms };

const ACCOUNT_TYPES = ['bank', 'cash', 'debt', 'investment', 'card', 'asset'];

/** The only account fields a client may set. Everything else is derived. */
const EDITABLE_FIELDS = [
  'name',
  'assetType',
  'institutionName',
  'currency',
  'balance',
  'investedAmount',
  'initialAmount',
  'repaidCapital',
  'burnedInterest',
  'minimumBalance',
  'maxLimit',
  'interestRate',
  'emi',
  'emiDay',
  'excludeFromAnalytics',
  'isClosed',
] as const;

/** Money fields that can never be negative. */
const NON_NEGATIVE_FIELDS = [
  'investedAmount',
  'repaidCapital',
  'burnedInterest',
  'minimumBalance',
  'maxLimit',
  'interestRate',
  'emi',
] as const;

const isSameAmount = (a: unknown, b: unknown): boolean =>
  Math.abs((Number(a) || 0) - (Number(b) || 0)) <= 0.01;

@Injectable()
export class AccountsService {
  private readonly logger = new Logger(AccountsService.name);
  private readonly collectionName = 'accounts';

  constructor(
    private readonly firebaseAdmin: FirebaseAdminService,
    private readonly transactionsService: TransactionsService,
    private readonly activityLogService: ActivityLogService,
    private readonly strategyService: StrategyService,
  ) {}

  private get collection() {
    return this.firebaseAdmin.getFirestore().collection(this.collectionName);
  }

  /** Keeps the plan in Strategies right when the EMI or its day changed. */
  private async planFollows(before: Account, after: Account): Promise<void> {
    if (
      after.type !== 'debt' ||
      (before.emi === after.emi && before.emiDay === after.emiDay)
    ) {
      return;
    }
    try {
      await this.strategyService.followLoan(after);
    } catch (error) {
      // The loan itself is saved, so its change must not be reported as failed.
      this.logger.error(`Could not update the plan for ${after.id}`, error);
    }
  }

  async findAll(userId: string): Promise<Account[]> {
    const snapshot = await this.collection.where('userId', '==', userId).get();
    const accounts = snapshot.docs
      .map((doc) => ({ id: doc.id, ...doc.data() }) as Account)
      .filter((account) => !account.deletedAt);
    return Promise.all(accounts.map((account) => this.syncLoan(account)));
  }

  /**
   * Brings a loan up to date with the EMIs that came due since the last time.
   * Runs whenever accounts are read, so it does not depend on a daily job.
   */
  private async syncLoan(account: Account): Promise<Account> {
    const today = todayInIndia();
    try {
      if (!loanUpdate(account, today)) return account;
      const ref = this.collection.doc(account.id);
      // Several requests can arrive at once; only the first writes and logs.
      const { loan, updated } = await this.firebaseAdmin
        .getFirestore()
        .runTransaction(async (transaction) => {
          const doc = await transaction.get(ref);
          const loan = { id: doc.id, ...doc.data() } as Account;
          const patch = loan.deletedAt ? null : loanUpdate(loan, today);
          if (patch) transaction.update(ref, { ...patch });
          return { loan, updated: patch && { ...loan, ...patch } };
        });
      if (!updated) return loan;
      await this.planFollows(loan, updated);
      await this.activityLogService.logActivity({
        userId: loan.userId,
        action: 'update',
        entityType: 'account',
        entityId: loan.id,
        description: `Counted EMIs for ${loan.name}: ₹${Math.abs(updated.balance).toLocaleString('en-IN')} left`,
        previousState: loan,
        newState: updated,
      });
      return updated;
    } catch (error) {
      // The loan can still be shown; the EMI is counted on the next read.
      this.logger.error(`Could not count the EMI of ${account.id}`, error);
      return account;
    }
  }

  /** Changes the schedule of a loan and everything that follows from it. */
  private async changeLoan(
    id: string,
    userId: string,
    describe: (account: Account) => string,
    change: (loan: LoanSchedule, today: string) => LoanSchedule,
  ): Promise<Account> {
    await this.syncLoan(await this.findOne(id, userId));
    const today = todayInIndia();
    const ref = this.collection.doc(id);
    const { before, after } = await this.firebaseAdmin
      .getFirestore()
      .runTransaction(async (transaction) => {
        const doc = await transaction.get(ref);
        const before = { id: doc.id, ...doc.data() } as Account;
        if (before.type !== 'debt' || before.isClosed || !before.loan) {
          throw new BadRequestException(
            'Add the interest rate, EMI and EMI day of the loan first',
          );
        }
        const patch = {
          ...loanPatch(change(before.loan, today), today),
          lastSyncedAt: new Date().toISOString(),
        };
        transaction.update(ref, patch);
        return { before, after: { ...before, ...patch } };
      });
    await this.planFollows(before, after);
    await this.activityLogService.logActivity({
      userId,
      action: 'update',
      entityType: 'account',
      entityId: id,
      description: describe(after),
      previousState: before,
      newState: after,
    });
    return after;
  }

  addLoanChange(
    id: string,
    input: Partial<LoanChange>,
    userId: string,
  ): Promise<Account> {
    return this.changeLoan(
      id,
      userId,
      (account) => `Added a change to ${account.name}`,
      (loan, today) => addLoanChange(loan, input, today),
    );
  }

  removeLoanChange(
    id: string,
    changeId: string,
    userId: string,
  ): Promise<Account> {
    return this.changeLoan(
      id,
      userId,
      (account) => `Removed a change from ${account.name}`,
      (loan) => {
        const changes = loan.changes.filter((c) => c.id !== changeId);
        if (changes.length === loan.changes.length) {
          throw new NotFoundException('This change was already removed');
        }
        return { ...loan, changes };
      },
    );
  }

  async findOne(id: string, userId?: string): Promise<Account> {
    const doc = await this.collection.doc(id).get();
    if (!doc.exists || doc.data()?.deletedAt) {
      throw new NotFoundException(`Account with ID ${id} not found`);
    }
    const data = { id: doc.id, ...doc.data() } as Account;
    if (userId && data.userId !== userId) {
      throw new ForbiddenException('Access denied to this account');
    }
    return data;
  }

  /** Keeps only editable fields and checks every value that is present. */
  private sanitize(account: Partial<Account>): Partial<Account> {
    const clean = pick(account, EDITABLE_FIELDS);
    if (clean.name !== undefined) {
      clean.name = parseText(clean.name, 'Account name', 100);
    }
    if (clean.balance !== undefined) {
      clean.balance = parseAmount(clean.balance, 'Balance');
    }
    if (clean.initialAmount !== undefined && clean.initialAmount !== null) {
      clean.initialAmount = parseAmount(clean.initialAmount, 'Initial amount');
    }
    for (const field of NON_NEGATIVE_FIELDS) {
      if (clean[field] === undefined || clean[field] === null) continue;
      clean[field] = parseAmount(clean[field], field, { min: 0 });
    }
    if ((clean.interestRate ?? 0) > 100) {
      throw new BadRequestException('Interest rate cannot be above 100%');
    }
    if (clean.emiDay !== undefined && clean.emiDay !== null) {
      const day = Number(clean.emiDay);
      if (!Number.isInteger(day) || day < 1 || day > 31) {
        throw new BadRequestException('EMI day must be 1 to 31');
      }
      clean.emiDay = day;
    }
    return clean;
  }

  private assertLoanAmounts(totalLoan: number, repaid: number): void {
    if (totalLoan <= 0) {
      throw new BadRequestException('Loan amount must be greater than zero');
    }
    if (repaid > totalLoan) {
      throw new BadRequestException(
        'Repaid capital cannot be more than the loan amount',
      );
    }
  }

  async create(account: AccountInput): Promise<Account> {
    if (!account.type || !ACCOUNT_TYPES.includes(account.type)) {
      throw new BadRequestException('Unknown account type');
    }
    const type = account.type;
    const clean = this.sanitize(account);
    const name = parseText(clean.name, 'Account name', 100);

    let balance = signedBalance(type, clean.balance ?? 0);
    let initialAmount = clean.initialAmount ?? balance;
    const repaidCapital = clean.repaidCapital ?? 0;
    const burnedInterest = clean.burnedInterest ?? 0;

    if (type === 'debt') {
      initialAmount =
        initialAmount > 0 ? initialAmount : Math.abs(balance) + repaidCapital;
      this.assertLoanAmounts(initialAmount, repaidCapital);
      balance = -(initialAmount - repaidCapital) || 0;
    } else {
      // Opening amount and balance are the same thing on a new account.
      initialAmount = clean.balance !== undefined ? balance : initialAmount;
      balance = initialAmount;
    }

    const investedAmount =
      clean.investedAmount ?? (type === 'investment' ? balance : undefined);

    // With a rate, an EMI and its day, the loan counts its own EMIs.
    const today = todayInIndia();
    const loan =
      type === 'debt'
        ? editLoan(
            null,
            { ...clean, initialAmount, repaidCapital, burnedInterest },
            account.loanTerms ?? {},
            today,
          )
        : null;

    const data = {
      ...clean,
      name,
      type,
      userId: account.userId,
      initialAmount,
      balance,
      repaidCapital,
      burnedInterest,
      ...(investedAmount !== undefined ? { investedAmount } : {}),
      ...(type === 'investment' ? { investedBase: investedAmount } : {}),
      ...(type === 'debt'
        ? {
            repaidBase: repaidCapital,
            interestBase: burnedInterest,
            loan,
          }
        : {}),
      ...(loan ? loanPatch(loan, today) : {}),
      deletedAt: null,
      lastSyncedAt: new Date().toISOString(),
    };
    const doc = await this.collection.add(data);
    const result = { ...data, id: doc.id } as Account;

    // Log activity
    await this.activityLogService.logActivity({
      userId: result.userId,
      action: 'create',
      entityType: 'account',
      entityId: doc.id,
      description: `Created account: ${result.name} (${result.type})`,
      metadata: { balance: result.balance, type: result.type },
    });

    return result;
  }

  /**
   * Fields to save so an account shows `target` now AND still does after its
   * history is replayed. Every direct balance change goes through here.
   */
  private async balancePatch(
    acc: Account,
    target: number,
  ): Promise<Partial<Account>> {
    const balance = signedBalance(acc.type, target);
    const current = Number(acc.balance) || 0;

    if (acc.type === 'debt') {
      const owed = Math.abs(balance);
      const repaid = Number(acc.repaidCapital) || 0;
      const total = Number(acc.initialAmount) || owed + repaid;
      // Owing less means more was repaid. Owing more than the whole loan means
      // the loan itself grew.
      const fits = owed <= total;
      const patch: Partial<Account> = {
        balance,
        initialAmount: fits ? total : owed + repaid,
        repaidCapital: fits ? total - owed : repaid,
        repaidBase: null, // worked out again from the new total
      };
      if (!acc.loan || acc.isClosed) return patch;
      if (isSameAmount(balance, current)) return { balance };
      // From here on the EMIs count from the new balance.
      const today = todayInIndia();
      const now = runLoan(acc.loan, today);
      return loanPatch(
        restartLoan(
          acc.loan,
          {
            left: owed,
            repaid: Number(patch.repaidCapital) || 0,
            interest: now.interest,
          },
          {
            rate: now.rate,
            emi: now.emi,
            day: acc.loan.day,
            daily: acc.loan.daily,
          },
          today,
        ),
        today,
      );
    }

    if (acc.type === 'investment' && acc.initialAmount != null) {
      const adjustment = Number(acc.valuationAdjustment) || 0;
      return {
        balance,
        valuationAdjustment: adjustment + balance - current,
      };
    }

    if (acc.type === 'card' || acc.initialAmount == null) {
      // The stored balance may predate the sign rule, so measure from history.
      const ledger = await this.transactionsService.readLedger(acc);
      const adjustment = Number(acc.valuationAdjustment) || 0;
      return {
        balance,
        valuationAdjustment: adjustment + balance - ledger.balance,
      };
    }

    return {
      balance,
      initialAmount: Number(acc.initialAmount) + balance - current,
    };
  }

  async update(
    id: string,
    account: AccountInput,
    userId?: string,
  ): Promise<Account> {
    // EMIs that are already due still follow the old rate and amount.
    const currentAccount = await this.syncLoan(await this.findOne(id, userId));
    if (account.type !== undefined && account.type !== currentAccount.type) {
      throw new BadRequestException('Account type cannot be changed');
    }

    const { balance: newBalance, ...fields } = this.sanitize(account);
    const type = currentAccount.type;
    const updateData: Partial<Account> = { ...fields };

    if (type === 'debt') {
      const totalLoan =
        fields.initialAmount ?? (Number(currentAccount.initialAmount) || 0);
      const repaid =
        fields.repaidCapital ?? (Number(currentAccount.repaidCapital) || 0);
      const changesLoan =
        !isSameAmount(totalLoan, currentAccount.initialAmount) ||
        !isSameAmount(repaid, currentAccount.repaidCapital);
      if (changesLoan) this.assertLoanAmounts(totalLoan, repaid);

      // An edited total replaces the old one, so its base is worked out again.
      if (!isSameAmount(repaid, currentAccount.repaidCapital)) {
        updateData.repaidBase = null;
      }
      if (
        fields.burnedInterest !== undefined &&
        !isSameAmount(fields.burnedInterest, currentAccount.burnedInterest)
      ) {
        updateData.interestBase = null;
      }
      if (!(fields.isClosed ?? currentAccount.isClosed)) {
        const today = todayInIndia();
        // A closed loan is opened again as if it had never been closed.
        const open = { ...currentAccount, isClosed: false };
        const loan = editLoan(
          { ...open, ...loanUpdate(open, today) },
          fields,
          account.loanTerms ?? {},
          today,
        );
        Object.assign(updateData, loan ? loanPatch(loan, today) : { loan });
      }
    } else {
      // Only loans expose these; elsewhere they are internal bookkeeping.
      delete updateData.initialAmount;
      delete updateData.repaidCapital;
      delete updateData.burnedInterest;
      if (
        type === 'investment' &&
        fields.investedAmount !== undefined &&
        !isSameAmount(fields.investedAmount, currentAccount.investedAmount)
      ) {
        updateData.investedBase = null;
      }
    }

    const balanceChanged =
      type !== 'debt' &&
      newBalance !== undefined &&
      !isSameAmount(
        signedBalance(type, newBalance),
        signedBalance(type, currentAccount.balance),
      );

    if (balanceChanged && (type === 'bank' || type === 'cash')) {
      // Bank and cash keep a visible adjustment entry in their history.
      const delta = newBalance - (Number(currentAccount.balance) || 0);
      await this.transactionsService.create({
        userId: currentAccount.userId,
        accountId: id,
        amount: Math.abs(delta),
        type: delta > 0 ? 'income' : 'expense',
        category: 'Valuation Adjustment',
        description: `Manual adjustment to match ${newBalance.toLocaleString()} valuation`,
        date: new Date().toISOString(),
        status: 'completed',
        metadata: {
          isSystemAdjustment: true,
          previousBalance: currentAccount.balance,
          newBalance,
        },
      });
    } else if (balanceChanged) {
      Object.assign(
        updateData,
        await this.balancePatch(currentAccount, newBalance),
      );
    }

    const changes = { ...updateData, lastSyncedAt: new Date().toISOString() };
    await this.collection.doc(id).update(changes);
    const saved = { ...currentAccount, ...changes };
    const [recalculated] = await Promise.all([
      type === 'debt' || type === 'investment' || balanceChanged
        ? this.transactionsService.recalculateBalances(id)
        : undefined,
      this.planFollows(currentAccount, saved),
    ]);
    const updatedAccount = recalculated ?? saved;

    // Log activity
    await this.activityLogService.logActivity({
      userId: updatedAccount.userId,
      action: 'update',
      entityType: 'account',
      entityId: id,
      description: `Updated account: ${updatedAccount.name}`,
      metadata: { updateData: this.sanitize(account) },
      previousState: currentAccount,
      newState: updatedAccount,
    });

    return updatedAccount;
  }

  async remove(id: string, userId?: string): Promise<void> {
    const account = await this.findOne(id, userId);
    // Its own transactions are deleted with it.
    await Promise.all([
      this.transactionsService.removeByAccountId(id),
      this.collection.doc(id).update({ deletedAt: new Date().toISOString() }),
    ]);

    // Log activity
    await this.activityLogService.logActivity({
      userId: account.userId,
      action: 'delete',
      entityType: 'account',
      entityId: id,
      description: `Deleted account: ${account.name}`,
    });
  }

  /**
   * BATCH SYNC: Updates multiple account balances in a single atomic transaction
   * and generates a point-in-time WealthSnapshot for instant monthly tracking.
   */
  async batchSync(
    userId: string,
    dto: BatchSyncAccountsDto,
  ): Promise<{ updatedAccounts: Account[]; snapshot: WealthSnapshot }> {
    if (!Array.isArray(dto?.accounts) || dto.accounts.length === 0) {
      throw new BadRequestException('At least one account is required');
    }
    // Check everything first so a bad value never leaves a half-saved pulse.
    const targets = new Map<string, number>();
    for (const item of dto.accounts) {
      if (typeof item?.accountId !== 'string') {
        throw new BadRequestException('Account is not valid');
      }
      targets.set(item.accountId, parseAmount(item.balance, 'Balance'));
    }
    const note = this.parseNote(dto.note);

    const firestore = this.firebaseAdmin.getFirestore();
    const batch = firestore.batch();
    const now = this.parseTimestamp(dto.timestamp);
    const today = now.split('T')[0] || now;

    // Closed accounts are not part of today's figures, so not of the pulse.
    const existingAccounts = (await this.findAll(userId)).filter(
      (a) => !a.isClosed || targets.has(a.id),
    );
    const previousBalances = new Map<string, number>();
    let previousTotalAssets = 0;
    let previousTotalLiabilities = 0;

    existingAccounts.forEach((a) => {
      const bal = Number(a.balance) || 0;
      previousBalances.set(a.id, bal);
      if (['debt', 'card'].includes(a.type)) {
        previousTotalLiabilities += Math.abs(bal);
      } else {
        previousTotalAssets += Math.max(0, bal);
      }
    });
    const previousNetWorth = previousTotalAssets - previousTotalLiabilities;

    const accountMap = new Map(existingAccounts.map((a) => [a.id, a]));
    const updatedAccounts: Account[] = [];

    const syncable = existingAccounts.filter((a) => targets.has(a.id));
    if (syncable.length === 0) {
      throw new NotFoundException('None of these accounts were found');
    }
    const patches = await Promise.all(
      syncable.map((acc) => this.balancePatch(acc, targets.get(acc.id) ?? 0)),
    );
    syncable.forEach((acc, index) => {
      const patch = { ...patches[index], lastSyncedAt: now };
      batch.update(this.collection.doc(acc.id), patch);
      const updatedAcc = { ...acc, ...patch } as Account;
      updatedAccounts.push(updatedAcc);
      accountMap.set(acc.id, updatedAcc);
    });

    // Compute Wealth Snapshot
    const accountSnapshots: AccountSnapshotItem[] = Array.from(
      accountMap.values(),
    ).map((a) => {
      const bal = Number(a.balance) || 0;
      const prevBal = previousBalances.get(a.id) ?? bal;
      return {
        accountId: a.id,
        accountName: a.name,
        type: a.type,
        previousBalance: prevBal,
        balance: bal,
        delta: bal - prevBal,
      };
    });
    const totals = this.sumTotals(accountSnapshots);
    const { netWorth, totalAssets, totalLiabilities } = totals;
    const netWorthDelta = netWorth - previousNetWorth;

    const snapshotRef = firestore.collection('wealth_snapshots').doc();
    const snapshot: WealthSnapshot = {
      id: snapshotRef.id,
      userId,
      date: today,
      ...totals,
      previousNetWorth,
      netWorthDelta,
      accountSnapshots,
      note: note || 'Monthly update',
      createdAt: now,
    };

    batch.set(snapshotRef, snapshot);
    await batch.commit();

    await this.activityLogService.logActivity({
      userId,
      action: 'update',
      entityType: 'account',
      description: `Monthly update: Updated ${updatedAccounts.length} accounts. Net Worth: ₹${netWorth.toLocaleString()}`,
      metadata: {
        accountsUpdated: updatedAccounts.length,
        netWorth,
        totalAssets,
        totalLiabilities,
      },
    });

    return { updatedAccounts, snapshot };
  }

  private parseNote(note: unknown): string {
    if (note === undefined || note === null) return '';
    if (typeof note !== 'string' || note.length > 500) {
      throw new BadRequestException(
        'Note must be text of 500 characters or less',
      );
    }
    return note.trim();
  }

  /** Uses the client's time when sensible; a pulse cannot be in the future. */
  private parseTimestamp(timestamp?: string): string {
    if (!timestamp) return new Date().toISOString();
    const time = new Date(parseDate(timestamp, 'Timestamp')).getTime();
    if (time > Date.now() + 24 * 60 * 60 * 1000) {
      throw new BadRequestException('Timestamp cannot be in the future');
    }
    return new Date(time).toISOString();
  }

  private sumTotals(items: Pick<AccountSnapshotItem, 'type' | 'balance'>[]) {
    let totalAssets = 0;
    let totalLiabilities = 0;
    let liquidCapital = 0;
    let investedCapital = 0;
    for (const { type, balance } of items) {
      const value = Number(balance) || 0;
      if (isLiability(type)) {
        totalLiabilities += Math.abs(value);
        continue;
      }
      const owned = Math.max(0, value);
      totalAssets += owned;
      if (type === 'bank' || type === 'cash') liquidCapital += owned;
      if (type === 'investment') investedCapital += owned;
    }
    return {
      netWorth: totalAssets - totalLiabilities,
      totalAssets,
      totalLiabilities,
      liquidCapital,
      investedCapital,
    };
  }

  /** Newest first; pulses on the same day are ordered by when they were saved. */
  private async loadSnapshots(userId: string): Promise<WealthSnapshot[]> {
    const snapshot = await this.firebaseAdmin
      .getFirestore()
      .collection('wealth_snapshots')
      .where('userId', '==', userId)
      .get();
    const time = (value?: string) => new Date(value || 0).getTime() || 0;
    return snapshot.docs
      .map((doc) => ({ ...doc.data(), id: doc.id }) as WealthSnapshot)
      .sort(
        (a, b) =>
          time(b.date) - time(a.date) || time(b.createdAt) - time(a.createdAt),
      );
  }

  private async findSnapshot(
    userId: string,
    snapshotId: string,
  ): Promise<WealthSnapshot> {
    const doc = await this.firebaseAdmin
      .getFirestore()
      .collection('wealth_snapshots')
      .doc(snapshotId)
      .get();
    if (!doc.exists) throw new NotFoundException('Wealth snapshot not found');
    const data = { ...doc.data(), id: doc.id } as WealthSnapshot;
    if (data.userId !== userId) {
      throw new ForbiddenException('Access denied to this snapshot');
    }
    return data;
  }

  async getSnapshots(
    userId: string,
    limitCount = 12,
  ): Promise<WealthSnapshot[]> {
    const [snapshots, hidden] = await Promise.all([
      this.loadSnapshots(userId),
      this.deletedExcludedIds(userId),
    ]);
    return snapshots
      .slice(0, limitCount)
      .reverse()
      .map((snapshot) =>
        hidden.size === 0 || !snapshot.accountSnapshots
          ? snapshot
          : {
              ...snapshot,
              accountSnapshots: snapshot.accountSnapshots.filter(
                (item) => !hidden.has(item.accountId),
              ),
            },
      );
  }

  /**
   * Accounts that were excluded from analytics when they were deleted. The app
   * no longer receives them, so without this they would come back in its charts.
   */
  private async deletedExcludedIds(userId: string): Promise<Set<string>> {
    const accounts = await this.collection.where('userId', '==', userId).get();
    return new Set(
      accounts.docs
        .filter((doc) => {
          const data = doc.data();
          return !!data.deletedAt && !!data.excludeFromAnalytics;
        })
        .map((doc) => doc.id),
    );
  }

  /**
   * Changing a pulse only touches live balances when it is the newest pulse and
   * the account has not moved since. Older pulses are history.
   */
  private async liveAccountsFor(
    userId: string,
    snapshot: WealthSnapshot,
  ): Promise<Map<string, Account>> {
    const [snapshots, accounts] = await Promise.all([
      this.loadSnapshots(userId),
      this.findAll(userId),
    ]);
    if (snapshots[0]?.id !== snapshot.id) return new Map();

    const recorded = new Map(
      (snapshot.accountSnapshots ?? []).map((s) => [s.accountId, s.balance]),
    );
    return new Map(
      accounts
        .filter(
          (a) =>
            recorded.has(a.id) && isSameAmount(a.balance, recorded.get(a.id)),
        )
        .map((a) => [a.id, a]),
    );
  }

  async deleteSnapshot(
    userId: string,
    snapshotId: string,
  ): Promise<{ success: boolean; id: string; revertedAccounts: Account[] }> {
    const firestore = this.firebaseAdmin.getFirestore();
    const snapshot = await this.findSnapshot(userId, snapshotId);
    const live = await this.liveAccountsFor(userId, snapshot);

    const batch = firestore.batch();
    const revertedAccounts: Account[] = [];
    for (const item of snapshot.accountSnapshots ?? []) {
      const acc = live.get(item.accountId);
      if (
        !acc ||
        item.previousBalance === undefined ||
        isSameAmount(item.previousBalance, item.balance)
      ) {
        continue;
      }
      const patch = {
        ...(await this.balancePatch(acc, Number(item.previousBalance) || 0)),
        lastSyncedAt: new Date().toISOString(),
      };
      batch.update(this.collection.doc(acc.id), patch);
      revertedAccounts.push({ ...acc, ...patch });
    }

    batch.delete(firestore.collection('wealth_snapshots').doc(snapshotId));
    await batch.commit();

    return { success: true, id: snapshotId, revertedAccounts };
  }

  async updateSnapshot(
    userId: string,
    snapshotId: string,
    dto: { note?: string; accountBalances?: Record<string, number> },
  ): Promise<{ snapshot: WealthSnapshot; updatedAccounts: Account[] }> {
    const data = await this.findSnapshot(userId, snapshotId);
    const updateData: Partial<WealthSnapshot> = {};
    const updatedAccounts: Account[] = [];

    if (dto.note !== undefined) updateData.note = this.parseNote(dto.note);

    // The form sends every balance, so work out which ones were really edited.
    const edits = new Map<string, number>();
    for (const item of data.accountSnapshots ?? []) {
      const sent = dto.accountBalances?.[item.accountId];
      if (sent === undefined) continue;
      const value = signedBalance(item.type, parseAmount(sent, 'Balance'));
      if (!isSameAmount(value, signedBalance(item.type, item.balance))) {
        edits.set(item.accountId, value);
      }
    }

    const firestore = this.firebaseAdmin.getFirestore();
    const batch = firestore.batch();

    if (edits.size > 0) {
      const live = await this.liveAccountsFor(userId, data);
      for (const [accountId, value] of edits) {
        const acc = live.get(accountId);
        if (!acc) continue;
        const patch = {
          ...(await this.balancePatch(acc, value)),
          lastSyncedAt: new Date().toISOString(),
        };
        batch.update(this.collection.doc(accountId), patch);
        updatedAccounts.push({ ...acc, ...patch });
      }

      const accountSnapshots = data.accountSnapshots.map((item) => {
        const value = edits.get(item.accountId);
        if (value === undefined) return item;
        const previous = Number(item.previousBalance ?? item.balance) || 0;
        return { ...item, balance: value, delta: value - previous };
      });
      const totals = this.sumTotals(accountSnapshots);
      Object.assign(updateData, totals, {
        accountSnapshots,
        netWorthDelta: totals.netWorth - Number(data.previousNetWorth ?? 0),
      });
    }

    if (Object.keys(updateData).length > 0) {
      batch.update(
        firestore.collection('wealth_snapshots').doc(snapshotId),
        updateData,
      );
      await batch.commit();
    }

    return { snapshot: { ...data, ...updateData }, updatedAccounts };
  }

  async getMonthlyDebrief(userId: string): Promise<MonthlyDebrief> {
    const now = new Date();
    const period = now.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });

    try {
      // 1. Fetch current accounts - strictly Liquid Cash & Bank accounts only
      const firestore = this.firebaseAdmin.getFirestore();
      const [accounts, snapshots, activity] = await Promise.all([
        this.findAll(userId),
        this.getSnapshots(userId, 5),
        // Optional: without it the figures come from the monthly updates.
        Promise.all([
          firestore.collection('users').doc(userId).get(),
          firestore
            .collection('transactions')
            .where('userId', '==', userId)
            .get(),
        ]).catch((error: unknown) => {
          this.logger.warn(`Debrief without transactions: ${String(error)}`);
          return null;
        }),
      ]);
      const excludedIds = new Set(
        accounts.filter((a) => a.excludeFromAnalytics).map((a) => a.id),
      );
      const liquidAccounts = accounts.filter(
        (a) =>
          !a.isClosed &&
          !a.excludeFromAnalytics &&
          (a.type === 'bank' || a.type === 'cash'),
      );

      let bankBalance = 0;
      let cashBalance = 0;

      for (const a of liquidAccounts) {
        const bal = Number(a.balance) || 0;
        if (a.type === 'bank') {
          bankBalance += Math.max(0, bal);
        } else if (a.type === 'cash') {
          cashBalance += Math.max(0, bal);
        }
      }

      const liquidBalance = Number(bankBalance + cashBalance) || 0;

      // 2. Fetch historical snapshots & extract liquid accounts changes
      const sortedDesc = [...snapshots].sort((a, b) => {
        const timeB = new Date(b.date || b.createdAt || 0).getTime() || 0;
        const timeA = new Date(a.date || a.createdAt || 0).getTime() || 0;
        return timeB - timeA;
      });

      let liquidDelta = 0;
      let percentageDelta = 0;
      let topGainer: MonthlyDebrief['topGainer'] = null;
      let topLeak: MonthlyDebrief['topLeak'] = null;
      const hasSufficientData = sortedDesc.length > 0;

      const latest = sortedDesc[0];

      let pulseInflow = 0;
      let pulseOutflow = 0;

      if (
        latest &&
        latest.accountSnapshots &&
        latest.accountSnapshots.length > 0
      ) {
        // Liquid accounts only, without those excluded from analytics
        const liquidSnapshots = latest.accountSnapshots.filter(
          (s) =>
            (s.type === 'bank' || s.type === 'cash') &&
            !excludedIds.has(s.accountId),
        );

        liquidDelta = liquidSnapshots.reduce(
          (sum, s) => sum + (Number(s.delta) || 0),
          0,
        );

        const gainers = liquidSnapshots
          .filter((s) => Number(s.delta) > 0)
          .sort((a, b) => Number(b.delta) - Number(a.delta));
        const firstGainer = gainers[0];
        if (firstGainer) {
          topGainer = {
            accountId: firstGainer.accountId,
            accountName: firstGainer.accountName,
            delta: Number(firstGainer.delta) || 0,
            type: firstGainer.type,
          };
        }
        pulseInflow = gainers.reduce(
          (sum, s) => sum + (Number(s.delta) || 0),
          0,
        );

        const decliners = liquidSnapshots
          .filter((s) => Number(s.delta) < 0)
          .sort((a, b) => Number(a.delta) - Number(b.delta));
        const firstDecliner = decliners[0];
        if (firstDecliner) {
          topLeak = {
            accountId: firstDecliner.accountId,
            accountName: firstDecliner.accountName,
            delta: Number(firstDecliner.delta) || 0,
            type: firstDecliner.type,
          };
        }
        pulseOutflow = decliners.reduce(
          (sum, s) => sum + Math.abs(Number(s.delta) || 0),
          0,
        );
      }

      // Check transactions if available, otherwise safely fall back to pulse flow
      let txInflow = 0;
      let txOutflow = 0;
      if (activity) {
        const [userDoc, txSnapshot] = activity;
        const userData = userDoc.exists ? userDoc.data() : null;
        const monthStartDate = (userData?.monthStartDate as number) || 1;

        let currentFiscalStart = new Date(
          now.getFullYear(),
          now.getMonth(),
          monthStartDate,
        );
        if (now < currentFiscalStart) {
          currentFiscalStart = new Date(
            now.getFullYear(),
            now.getMonth() - 1,
            monthStartDate,
          );
        }
        const startDateStr = currentFiscalStart.toISOString().slice(0, 10);
        for (const doc of txSnapshot.docs) {
          const tx = doc.data() as Record<string, unknown>;
          if (tx.deletedAt || tx.status === 'pending_confirmation') continue;
          if (excludedIds.has(tx.accountId as string)) continue;
          const metadata = tx.metadata as Record<string, unknown> | undefined;
          if (
            metadata?.isSystemAdjustment ||
            tx.category === 'Valuation Adjustment'
          )
            continue;
          const txDate =
            typeof tx.date === 'string'
              ? tx.date
              : tx.date instanceof Date
                ? tx.date.toISOString()
                : '';
          if (txDate && txDate < startDateStr) continue;
          if (tx.type === 'income') txInflow += Number(tx.amount) || 0;
          if (tx.type === 'expense') txOutflow += Number(tx.amount) || 0;
        }
      }

      const inflow = txInflow > 0 || txOutflow > 0 ? txInflow : pulseInflow;
      const outflow = txInflow > 0 || txOutflow > 0 ? txOutflow : pulseOutflow;
      const netCashFlow = inflow - outflow;
      const savingsRate =
        inflow > 0
          ? Math.max(-100, Math.min(100, (netCashFlow / inflow) * 100))
          : 0;

      const baseLiquid = liquidBalance - liquidDelta;
      percentageDelta = baseLiquid > 0 ? (liquidDelta / baseLiquid) * 100 : 0;

      // 3. Executive Insight
      let insight = `₹${liquidBalance.toLocaleString('en-IN')} liquid reserves across ${liquidAccounts.length} accounts.`;
      if (liquidDelta > 0) {
        insight = `+₹${Math.abs(liquidDelta).toLocaleString('en-IN')} (+${percentageDelta.toFixed(1)}%) expansion. ${topGainer ? `${topGainer.accountName} led inflows.` : 'Disciplined preservation.'}`;
      } else if (liquidDelta < 0) {
        insight = `-₹${Math.abs(liquidDelta).toLocaleString('en-IN')} (-${Math.abs(percentageDelta).toFixed(1)}%) outflow. ${topLeak ? `${topLeak.accountName} saw largest drop.` : ''}`;
      }

      return {
        period,
        netWorth: liquidBalance,
        netWorthDelta: liquidDelta,
        percentageDelta,
        inflow,
        outflow,
        netCashFlow,
        savingsRate: Number(savingsRate.toFixed(1)),
        topGainer,
        topLeak,
        insight,
        hasSufficientData,
      };
    } catch (err) {
      this.logger.error(
        `Failed to generate monthly debrief for user ${userId}: ${err instanceof Error ? err.message : String(err)}`,
      );
      return {
        period,
        netWorth: 0,
        netWorthDelta: 0,
        percentageDelta: 0,
        inflow: 0,
        outflow: 0,
        netCashFlow: 0,
        savingsRate: 0,
        topGainer: null,
        topLeak: null,
        insight: 'Complete your monthly update to see cash flow analytics.',
        hasSufficientData: false,
      };
    }
  }

  async getPulseSchedule(
    userId: string,
  ): Promise<{ cadence: string; targetDay: number; nextPulseDate: string }> {
    const userDoc = await this.firebaseAdmin
      .getFirestore()
      .collection('users')
      .doc(userId)
      .get();
    const userData = userDoc.data();
    const targetDay = Number(userData?.monthStartDate) || 1;
    const cadence = (userData?.pulseCadence as string) || 'monthly';

    // Day 31 falls on the last day of shorter months.
    const now = new Date();
    const inMonth = (offset: number) => {
      const lastDay = new Date(
        now.getFullYear(),
        now.getMonth() + offset + 1,
        0,
      ).getDate();
      return new Date(
        now.getFullYear(),
        now.getMonth() + offset,
        Math.min(targetDay, lastDay),
      );
    };
    let nextDate = inMonth(0);
    if (now.getDate() >= nextDate.getDate()) nextDate = inMonth(1);
    const pad = (value: number) => String(value).padStart(2, '0');

    return {
      cadence,
      targetDay,
      nextPulseDate: `${nextDate.getFullYear()}-${pad(nextDate.getMonth() + 1)}-${pad(nextDate.getDate())}`,
    };
  }

  async updatePulseSchedule(
    userId: string,
    data: { cadence?: string; targetDay?: number },
  ): Promise<{ success: boolean; nextPulseDate: string }> {
    const userRef = this.firebaseAdmin
      .getFirestore()
      .collection('users')
      .doc(userId);
    const updates: Record<string, unknown> = {};
    if (data.cadence) {
      updates.pulseCadence = parseText(data.cadence, 'Cadence', 20);
    }
    if (data.targetDay !== undefined) {
      const day = Number(data.targetDay);
      if (!Number.isInteger(day) || day < 1 || day > 31) {
        throw new BadRequestException('Day must be between 1 and 31');
      }
      updates.monthStartDate = day;
    }

    await userRef.set(updates, { merge: true });

    const schedule = await this.getPulseSchedule(userId);
    return {
      success: true,
      nextPulseDate: schedule.nextPulseDate,
    };
  }
}
