import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { FirebaseAdminService } from '../common/services/firebase-admin.service';
import { Transaction, Account, FinancialGoal } from '@repo/types';
import { ActivityLogService } from '../common/services/activity-log.service';
import { parseAmount, parseDate } from '../common/validation';
import {
  loanTotal,
  nextOccurrence,
  openingBalance,
  replayLedger,
  resolveBase,
} from './ledger';
import type { LedgerBase, LedgerResult } from './ledger';
import { commitInParts } from '../common/database';

const COUNTED_STATUSES = ['completed', 'approved'];
const TRANSACTION_TYPES = ['income', 'expense', 'transfer'];
const TRANSACTION_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'pending_confirmation',
  'completed',
];

// =============================================================================
// TransactionsService
//
// All balance mutations MUST go through recalculateBalances().
// Never update account.balance directly outside of that method.
// See TRANSACTION_LOGIC.md for full design documentation.
// =============================================================================

@Injectable()
export class TransactionsService {
  private readonly collectionName = 'transactions';
  private readonly accountsCollection = 'accounts';
  private readonly goalsCollection = 'goals';

  constructor(
    private readonly firebaseAdmin: FirebaseAdminService,
    private readonly activityLogService: ActivityLogService,
  ) {}

  private get db() {
    return this.firebaseAdmin.getFirestore();
  }

  private get collection() {
    return this.db.collection(this.collectionName);
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  /** A transfer can go to an account or to a goal; both must belong to the user. */
  private async assertDestinationOwned(
    destinationId: string,
    userId: string,
  ): Promise<void> {
    const [accountDoc, goalDoc] = await Promise.all([
      this.db.collection(this.accountsCollection).doc(destinationId).get(),
      this.db.collection(this.goalsCollection).doc(destinationId).get(),
    ]);
    const doc = [accountDoc, goalDoc].find(
      (d) => d.exists && !d.data()?.deletedAt,
    );
    if (!doc) throw new NotFoundException('Destination account not found');
    if (doc.data()?.userId !== userId) {
      throw new ForbiddenException('Access denied to destination account');
    }
  }

  private async assertAccountOwned(
    accountId: string,
    userId: string,
  ): Promise<void> {
    const doc = await this.db
      .collection(this.accountsCollection)
      .doc(accountId)
      .get();
    if (!doc.exists || doc.data()?.deletedAt) {
      throw new NotFoundException('Source account not found');
    }
    if (doc.data()?.userId !== userId) {
      throw new ForbiddenException('Access denied to source account');
    }
  }

  private validateFields(tx: Partial<Transaction>): void {
    if (tx.type !== undefined && !TRANSACTION_TYPES.includes(tx.type)) {
      throw new BadRequestException('Unknown transaction type');
    }
    if (tx.status !== undefined && !TRANSACTION_STATUSES.includes(tx.status)) {
      throw new BadRequestException('Unknown transaction status');
    }
    if (tx.date !== undefined) parseDate(tx.date, 'Date');
    if (tx.toAccountId && tx.toAccountId === tx.accountId) {
      throw new BadRequestException(
        'Source and destination accounts must be different',
      );
    }
  }

  private parseTransactionAmounts(tx: Partial<Transaction>) {
    const amount = parseAmount(tx.amount, 'Amount', { min: 0.01 });
    const interestAmount = tx.interestAmount
      ? parseAmount(tx.interestAmount, 'Interest', { min: 0 })
      : 0;
    if (interestAmount > amount) {
      throw new BadRequestException(
        `Interest portion (₹${interestAmount}) cannot be greater than total amount (₹${amount})`,
      );
    }
    return { amount, interestAmount };
  }

  /**
   * Recalculates every listed account and goal, skipping blanks and repeats.
   * Returns the running balances recorded against one transaction.
   */
  private async recalculateAffected(
    ids: (string | undefined | null)[],
    txId: string,
  ): Promise<Pick<Transaction, 'balanceAfter' | 'toBalanceAfter'>> {
    const unique = [...new Set(ids)].filter((id): id is string => !!id);
    // Each one saves its own account or goal, so they do not wait in line.
    const [ledgers] = await Promise.all([
      Promise.all(unique.map((id) => this.replayAccount(id))),
      Promise.all(unique.map((id) => this.recalculateGoalProgress(id))),
    ]);
    const stamps: Pick<Transaction, 'balanceAfter' | 'toBalanceAfter'> = {};
    for (const stamp of ledgers.flatMap((ledger) => ledger?.stamps ?? [])) {
      if (stamp.id === txId) stamps[stamp.field] = stamp.value;
    }
    return stamps;
  }

  // ---------------------------------------------------------------------------
  // CRUD
  // ---------------------------------------------------------------------------

  async findAll(
    userId: string,
    options?: { limit?: number; from?: string; to?: string },
  ): Promise<Transaction[]> {
    const snapshot = await this.collection.where('userId', '==', userId).get();
    const fromTime = options?.from ? new Date(options.from).getTime() : null;
    const toTime = options?.to ? new Date(options.to).getTime() : null;

    let results = snapshot.docs
      .map((doc) => ({ id: doc.id, ...doc.data() }) as Transaction)
      .filter((tx) => {
        if (tx.deletedAt) return false;
        if (fromTime !== null || toTime !== null) {
          const txTime = new Date(tx.date).getTime();
          if (fromTime !== null && txTime < fromTime) return false;
          if (toTime !== null && txTime > toTime) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    if (options?.limit && options.limit > 0) {
      results = results.slice(0, options.limit);
    }

    return results;
  }

  async findOne(id: string, userId?: string): Promise<Transaction> {
    const doc = await this.collection.doc(id).get();
    if (!doc.exists || doc.data()?.deletedAt) {
      throw new NotFoundException(`Transaction with ID ${id} not found`);
    }
    const data = { id: doc.id, ...doc.data() } as Transaction;
    if (userId && data.userId !== userId) {
      throw new ForbiddenException('Access denied to this transaction');
    }
    return data;
  }

  async create(transaction: Partial<Transaction>): Promise<Transaction> {
    if (!transaction.accountId) {
      throw new BadRequestException('accountId is required');
    }
    if (!transaction.userId) {
      throw new BadRequestException('userId is required');
    }

    this.validateFields(transaction);
    const { amount, interestAmount } =
      this.parseTransactionAmounts(transaction);

    // The user must own both ends of the transaction.
    await Promise.all([
      this.assertAccountOwned(transaction.accountId, transaction.userId),
      transaction.toAccountId &&
        this.assertDestinationOwned(
          transaction.toAccountId,
          transaction.userId,
        ),
    ]);

    const txRef = this.collection.doc();

    // A transaction with a destination account is always a transfer.
    const effectiveType = transaction.toAccountId
      ? 'transfer'
      : (transaction.type ?? 'expense');

    // Automated transactions start as pending_confirmation.
    const status =
      transaction.status ??
      (transaction.isAutomated ? 'pending_confirmation' : 'completed');

    // Fix the opening totals before history changes underneath them.
    await this.ensureLedgerBases([
      transaction.accountId,
      transaction.toAccountId,
    ]);

    const saved = {
      ...transaction,
      id: txRef.id,
      amount,
      interestAmount,
      type: effectiveType,
      status,
      date: transaction.date ?? new Date().toISOString(),
      deletedAt: null,
    } as Transaction;
    await txRef.set(saved);

    // Trigger recalculation after persisting.
    const stamps = COUNTED_STATUSES.includes(status)
      ? await this.recalculateAffected(
          [transaction.accountId, transaction.toAccountId],
          txRef.id,
        )
      : {};

    // Log the activity
    await this.activityLogService.logActivity({
      userId: transaction.userId,
      action: 'create',
      entityType: 'transaction',
      entityId: txRef.id,
      description: `Created ${effectiveType} transaction: ${transaction.description}`,
      metadata: { amount, type: effectiveType },
    });

    return { ...saved, ...stamps };
  }

  async update(
    id: string,
    updateData: Partial<Transaction>,
    userId?: string,
  ): Promise<Transaction> {
    const oldTx = await this.findOne(id, userId);
    const txRef = this.collection.doc(id);

    const { accountId, toAccountId } = updateData;
    await Promise.all([
      accountId &&
        accountId !== oldTx.accountId &&
        this.assertAccountOwned(accountId, oldTx.userId),
      toAccountId &&
        toAccountId !== oldTx.toAccountId &&
        this.assertDestinationOwned(toAccountId, oldTx.userId),
    ]);

    // Re-evaluate whether this is a transfer based on merged state.
    const effectiveType =
      (updateData.toAccountId ?? oldTx.toAccountId)
        ? 'transfer'
        : (updateData.type ?? oldTx.type);

    const mergedTx = { ...oldTx, ...updateData };
    this.validateFields(mergedTx);
    const { amount, interestAmount } = this.parseTransactionAmounts(mergedTx);

    // Mass assignment prevention: Strip immutable and sensitive fields
    const sanitizedUpdate = { ...updateData };
    delete sanitizedUpdate.id;
    delete sanitizedUpdate.userId;
    delete sanitizedUpdate.deletedAt;
    delete sanitizedUpdate.balanceAfter;
    delete sanitizedUpdate.toBalanceAfter;
    delete (sanitizedUpdate as Record<string, unknown>).createdAt;

    const affected = [
      oldTx.accountId,
      oldTx.toAccountId,
      updateData.accountId,
      updateData.toAccountId,
    ];
    await this.ensureLedgerBases(affected);

    const changes = {
      ...sanitizedUpdate,
      amount,
      interestAmount,
      type: effectiveType,
      lastSyncedAt: new Date().toISOString(),
    };
    await txRef.update(changes);

    // Recalculate all accounts that were or are now involved.
    const stamps = await this.recalculateAffected(affected, id);
    const updatedTx: Transaction = { ...oldTx, ...changes, ...stamps };

    // Log the activity
    await this.activityLogService.logActivity({
      userId: oldTx.userId,
      action: 'update',
      entityType: 'transaction',
      entityId: id,
      description: `Updated transaction: ${updateData.description || oldTx.description}`,
      metadata: { updateData },
      previousState: oldTx,
      newState: updatedTx,
    });

    return updatedTx;
  }

  async remove(id: string, userId?: string): Promise<void> {
    const txData = await this.findOne(id, userId);
    await this.ensureLedgerBases([txData.accountId, txData.toAccountId]);

    await this.collection
      .doc(id)
      .update({ deletedAt: new Date().toISOString() });

    if (COUNTED_STATUSES.includes(txData.status)) {
      await this.recalculateAffected(
        [txData.accountId, txData.toAccountId],
        id,
      );
    }

    // Log the activity
    await this.activityLogService.logActivity({
      userId: txData.userId,
      action: 'delete',
      entityType: 'transaction',
      entityId: id,
      description: `Deleted transaction: ${txData.description}`,
      metadata: { amount: txData.amount },
    });
  }

  /**
   * Clears an account's own history when the account is deleted.
   *
   * Transfers to another live account or goal are kept: that money really did
   * arrive there, and removing the record would take it away again.
   */
  async removeByAccountId(accountId: string): Promise<void> {
    const snapshot = await this.collection
      .where('accountId', '==', accountId)
      .where('deletedAt', '==', null)
      .get();

    const removable = snapshot.docs.filter(
      (doc) => !(doc.data() as Transaction).toAccountId,
    );
    const now = new Date().toISOString();
    await commitInParts(this.db, removable, (batch, doc) =>
      batch.update(doc.ref, { deletedAt: now }),
    );
  }

  async confirm(id: string, userId?: string): Promise<Transaction> {
    const txData = await this.findOne(id, userId);
    // Confirming twice must not schedule the next occurrence twice.
    if (COUNTED_STATUSES.includes(txData.status)) return txData;
    await this.ensureLedgerBases([txData.accountId, txData.toAccountId]);
    const batch = this.db.batch();

    batch.update(this.collection.doc(id), { status: 'completed' });

    // If recurring, schedule the next occurrence.
    if (txData.isAutomated && txData.frequency) {
      const remaining = Number(txData.recurringCount);
      if (!isNaN(remaining) && remaining > 1) {
        const nextDate = nextOccurrence(txData.date, txData.frequency);
        const existing = await this.collection
          .where('userId', '==', txData.userId)
          .where('accountId', '==', txData.accountId)
          .where('description', '==', txData.description)
          .where('date', '==', nextDate)
          .limit(1)
          .get();

        if (existing.empty) {
          const nextRef = this.collection.doc();
          batch.set(nextRef, {
            ...txData,
            id: nextRef.id,
            date: nextDate,
            status: 'pending_confirmation',
            recurringCount: remaining - 1,
          });
        }
      }
    }

    await batch.commit();

    const stamps = await this.recalculateAffected(
      [txData.accountId, txData.toAccountId],
      id,
    );
    const updatedTx: Transaction = {
      ...txData,
      status: 'completed',
      ...stamps,
    };

    // Log the activity
    await this.activityLogService.logActivity({
      userId: txData.userId,
      action: 'update',
      entityType: 'transaction',
      entityId: id,
      description: `Confirmed automated transaction: ${txData.description}`,
      metadata: { status: 'completed' },
      previousState: txData,
      newState: updatedTx,
    });

    return updatedTx;
  }

  /** Completed transactions touching an account, as source or destination. */
  private async loadHistory(accountId: string): Promise<Transaction[]> {
    const [asSource, asDestination] = await Promise.all(
      ['accountId', 'toAccountId'].map((field) =>
        this.collection
          .where(field, '==', accountId)
          .where('deletedAt', '==', null)
          .where('status', 'in', COUNTED_STATUSES)
          .get(),
      ),
    );
    const byId = new Map<string, Transaction>();
    [...(asSource?.docs ?? []), ...(asDestination?.docs ?? [])].forEach((doc) =>
      byId.set(doc.id, { ...doc.data(), id: doc.id } as Transaction),
    );
    return [...byId.values()];
  }

  /** The account's position worked out from its history, without saving it. */
  async readLedger(
    account: Account,
    history?: Transaction[],
  ): Promise<LedgerResult & { base: LedgerBase; txs: Transaction[] }> {
    const txs = history ?? (await this.loadHistory(account.id));
    const base = resolveBase(account, txs);
    return { ...replayLedger(account, base, txs), base, txs };
  }

  /**
   * Saves the opening position of accounts that do not have one yet.
   * Must run BEFORE a transaction is added, changed or removed.
   */
  private async ensureLedgerBases(
    accountIds: (string | undefined | null)[],
  ): Promise<void> {
    const ensure = async (id: string) => {
      const ref = this.db.collection(this.accountsCollection).doc(id);
      const doc = await ref.get();
      if (!doc.exists) {
        await this.ensureGoalBase(id);
        return;
      }
      const acc = { ...doc.data(), id } as Account;
      const isMissing =
        acc.initialAmount == null ||
        (acc.type === 'investment' && acc.investedBase == null) ||
        (acc.type === 'debt' &&
          (acc.repaidBase == null || acc.interestBase == null));
      if (!isMissing) return;
      const txs = await this.loadHistory(id);
      const base = resolveBase(acc, txs);
      await ref.update(this.basePatch(acc, base, txs.length > 0));
    };
    const unique = [...new Set(accountIds)].filter((id): id is string => !!id);
    await Promise.all(unique.map(ensure));
  }

  private async ensureGoalBase(goalId: string): Promise<void> {
    const ref = this.db.collection(this.goalsCollection).doc(goalId);
    const doc = await ref.get();
    const goal = doc.data() as FinancialGoal | undefined;
    if (!goal || goal.initialAmount != null) return;
    const transferred = (await this.loadHistory(goalId)).reduce(
      (sum, tx) => sum + (Number(tx.amount) || 0),
      0,
    );
    await ref.update({
      initialAmount: (Number(goal.currentAmount) || 0) - transferred,
    });
  }

  private basePatch(
    acc: Account,
    base: LedgerBase,
    hasTransactions: boolean,
  ): Partial<Account> {
    const patch: Partial<Account> = {};
    if (acc.initialAmount == null) {
      patch.initialAmount =
        acc.type === 'debt'
          ? loanTotal(acc)
          : openingBalance(acc, base, hasTransactions);
    }
    if (acc.type === 'investment') patch.investedBase = base.investedBase;
    if (acc.type === 'debt') {
      patch.repaidBase = base.repaidBase;
      patch.interestBase = base.interestBase;
    }
    return patch;
  }

  /**
   * RECALCULATION ENGINE
   *
   * Replays the account's history from its opening position (see ledger.ts) and
   * saves the result. Safe to run any number of times.
   */
  public async recalculateBalances(
    accountId: string,
  ): Promise<Account | undefined> {
    return (await this.replayAccount(accountId))?.account;
  }

  private async replayAccount(
    accountId: string,
  ): Promise<{ account: Account; stamps: LedgerResult['stamps'] } | undefined> {
    const accRef = this.db.collection(this.accountsCollection).doc(accountId);
    const [accDoc, history] = await Promise.all([
      accRef.get(),
      this.loadHistory(accountId),
    ]);
    if (!accDoc.exists) return undefined;

    const acc = { ...accDoc.data(), id: accountId } as Account;
    const ledger = await this.readLedger(acc, history);

    const accUpdate: Partial<Account> = {
      balance: ledger.balance,
      lastSyncedAt: new Date().toISOString(),
      ...this.basePatch(acc, ledger.base, ledger.txs.length > 0),
    };
    if (acc.type === 'investment') accUpdate.investedAmount = ledger.invested;
    if (acc.type === 'debt') {
      accUpdate.repaidCapital = ledger.repaid;
      accUpdate.burnedInterest = ledger.interest;
    }

    // Only write the transactions whose running balance really changed.
    const txById = new Map(ledger.txs.map((tx) => [tx.id, tx]));
    const changed = ledger.stamps.filter(
      (stamp) => txById.get(stamp.id)?.[stamp.field] !== stamp.value,
    );
    await Promise.all([
      commitInParts(this.db, changed, (batch, stamp) =>
        batch.update(this.collection.doc(stamp.id), {
          [stamp.field]: stamp.value,
        }),
      ),
      accRef.update(accUpdate),
    ]);
    return { account: { ...acc, ...accUpdate }, stamps: ledger.stamps };
  }

  // ---------------------------------------------------------------------------
  // Goal Progress
  // ---------------------------------------------------------------------------

  /** Recalculates a goal's currentAmount as the sum of all transfers into it. */
  public async recalculateGoalProgress(
    goalId: string,
  ): Promise<number | undefined> {
    const goalRef = this.db.collection(this.goalsCollection).doc(goalId);
    const goalDoc = await goalRef.get();
    if (!goalDoc.exists) return undefined;

    const goal = goalDoc.data() as FinancialGoal;
    const snapshot = await this.collection
      .where('toAccountId', '==', goalId)
      .where('deletedAt', '==', null)
      .where('status', 'in', COUNTED_STATUSES)
      .get();

    // Goals saved without an opening amount and never transferred to keep the
    // progress the user entered.
    if (goal.initialAmount == null && snapshot.empty) return undefined;

    const total = snapshot.docs.reduce(
      (sum, doc) => sum + (Number((doc.data() as Transaction).amount) || 0),
      Number(goal.initialAmount) || 0,
    );

    await goalRef.update({ currentAmount: total });
    return total;
  }

  // ---------------------------------------------------------------------------
  // Bulk Repair
  // ---------------------------------------------------------------------------

  /** Recalculates all accounts and goals for a user. Use as a "Repair Data" tool. */
  public async recalculateAllForUser(userId: string): Promise<void> {
    const [accountsSnap, goalsSnap] = await Promise.all([
      this.db
        .collection(this.accountsCollection)
        .where('userId', '==', userId)
        .where('deletedAt', '==', null)
        .get(),
      this.db
        .collection(this.goalsCollection)
        .where('userId', '==', userId)
        .where('deletedAt', '==', null)
        .get(),
    ]);

    await Promise.all([
      ...accountsSnap.docs.map((doc) => this.recalculateBalances(doc.id)),
      ...goalsSnap.docs.map((doc) => this.recalculateGoalProgress(doc.id)),
    ]);
  }
}
