import type { Transaction } from 'firebase-admin/firestore';
import { BadRequestException, Injectable } from '@nestjs/common';
import { FirebaseAdminService } from '../common/services/firebase-admin.service';
import { Account, BudgetStrategy, StrategyEntry } from '@repo/types';
import { ActivityLogService } from '../common/services/activity-log.service';
import { parseAmount, parseText, pick } from '../common/validation';

const EDITABLE_FIELDS = ['basis', 'protocol', 'entries'] as const;
const MAX_ENTRIES = 1000;

const TEXT_FIELDS = [
  'id',
  'description',
  'categoryId',
  'categoryName',
  'parentType',
  'type',
  'accountId',
  'accountName',
  'toAccountId',
  'toAccountName',
] as const;
const ENTRY_TYPES = ['income', 'outflow', 'transfer'];

/** Keeps only the known fields of an entry and checks each that is present. */
function cleanEntry(input: Partial<StrategyEntry>): Partial<StrategyEntry> {
  const clean: Partial<StrategyEntry> = {};
  const source = input as Record<string, unknown>;
  const bad = () => new BadRequestException('Strategy entries are not valid');
  for (const field of TEXT_FIELDS) {
    const value = source[field];
    if (value === undefined || value === null) continue;
    if (typeof value !== 'string' || value.length > 300) throw bad();
    Object.assign(clean, { [field]: value });
  }
  if (clean.type !== undefined && !ENTRY_TYPES.includes(clean.type)) {
    throw bad();
  }
  if (source.amount !== undefined && source.amount !== null) {
    if (!['string', 'number'].includes(typeof source.amount)) throw bad();
    clean.amount = String(source.amount as string | number).slice(0, 40);
  }
  if (typeof source.isMonthly === 'boolean') clean.isMonthly = source.isMonthly;

  const { dueDay, paidFor, loanId } = source;
  if (dueDay === null) clean.dueDay = null;
  else if (dueDay !== undefined) {
    const day = Number(dueDay);
    if (!Number.isInteger(day) || day < 1 || day > 31) {
      throw new BadRequestException('Due day must be 1 to 31');
    }
    clean.dueDay = day;
  }
  if (paidFor === null) clean.paidFor = null;
  else if (paidFor !== undefined) {
    if (
      typeof paidFor !== 'string' ||
      !/^\d{4}-(0[1-9]|1[0-2])$/.test(paidFor)
    ) {
      throw new BadRequestException('Paid month is not valid');
    }
    clean.paidFor = paidFor;
  }
  if (loanId === null) clean.loanId = null;
  else if (loanId !== undefined) clean.loanId = parseText(loanId, 'Loan', 100);
  return clean;
}

/** Only money that goes out every month can be a bill. */
function asBill(entry: StrategyEntry): StrategyEntry {
  if (entry.type === 'outflow' && (entry.isMonthly ?? true)) return entry;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { dueDay, paidFor, loanId, ...rest } = entry;
  return rest;
}

@Injectable()
export class StrategyService {
  private readonly collectionName = 'strategies';

  constructor(
    private readonly firebaseAdmin: FirebaseAdminService,
    private readonly activityLogService: ActivityLogService,
  ) {}

  private get collection() {
    return this.firebaseAdmin.getFirestore().collection(this.collectionName);
  }

  async getStrategy(userId: string): Promise<BudgetStrategy | null> {
    const doc = await this.collection.doc(userId).get();
    if (!doc.exists) {
      return null;
    }
    return doc.data() as BudgetStrategy;
  }

  async saveStrategy(
    userId: string,
    data: Partial<BudgetStrategy>,
  ): Promise<BudgetStrategy> {
    const docRef = this.collection.doc(userId);

    if (
      data.entries !== undefined &&
      (!Array.isArray(data.entries) || data.entries.length > MAX_ENTRIES)
    ) {
      throw new BadRequestException('Strategy entries are not valid');
    }

    // Each change is saved on top of the list, so a broken line would stay.
    if (
      data.entries?.some((e) => !e || typeof e !== 'object' || Array.isArray(e))
    ) {
      throw new BadRequestException('Strategy entries are not valid');
    }

    const payload = {
      ...pick(data, EDITABLE_FIELDS),
      ...(data.entries ? { entries: data.entries.map(cleanEntry) } : {}),
      userId,
      updatedAt: new Date().toISOString(),
    };

    await docRef.set(payload, { merge: true });

    await this.logSaved(userId);

    const updatedDoc = await docRef.get();
    return updatedDoc.data() as BudgetStrategy;
  }

  async addEntry(
    userId: string,
    entry: StrategyEntry,
  ): Promise<BudgetStrategy> {
    parseText(entry?.id, 'Entry id');
    parseAmount(entry.amount, 'Amount', { min: 0 });
    return this.saveEntry(userId, cleanEntry(entry), (entries, saved) =>
      entries.some((e) => e.id === saved.id)
        ? entries.map((e) => (e.id === saved.id ? asBill(saved) : e))
        : [...entries, asBill(saved)],
    );
  }

  async updateEntry(
    userId: string,
    entryId: string,
    entryData: Partial<StrategyEntry>,
  ): Promise<BudgetStrategy> {
    if (entryData.amount !== undefined) {
      parseAmount(entryData.amount, 'Amount', { min: 0 });
    }
    return this.saveEntry(userId, cleanEntry(entryData), (entries, saved) =>
      entries.map((e) => {
        if (e.id !== entryId) return e;
        const next = { ...e, ...saved, id: e.id };
        // While linked, only the loan decides the amount and the day.
        if (e.loanId && saved.loanId === undefined) {
          next.amount = e.amount;
          next.dueDay = e.dueDay;
        }
        return asBill(next);
      }),
    );
  }

  /** An entry linked to a loan takes its amount and day from the loan. */
  private async saveEntry(
    userId: string,
    entry: Partial<StrategyEntry>,
    change: (entries: StrategyEntry[], saved: StrategyEntry) => StrategyEntry[],
  ): Promise<BudgetStrategy> {
    const { loanId } = entry;
    if (loanId) {
      const doc = await this.firebaseAdmin
        .getFirestore()
        .collection('accounts')
        .doc(loanId)
        .get();
      const loan = doc.data() as Account | undefined;
      if (loan?.userId !== userId || loan.deletedAt || loan.type !== 'debt') {
        throw new BadRequestException('This loan was not found');
      }
      if (!loan.emi || !loan.emiDay) {
        throw new BadRequestException('Add the EMI and EMI day of the loan');
      }
      entry = { ...entry, amount: String(loan.emi), dueDay: loan.emiDay };
    }
    return this.changeEntries(userId, (entries) =>
      change(
        // A loan has one EMI, so it can be linked once.
        loanId
          ? entries.map((e) =>
              e.loanId === loanId ? { ...e, loanId: null } : e,
            )
          : entries,
        entry as StrategyEntry,
      ),
    );
  }

  /** Called when the EMI of a loan changes, so the plan keeps up. */
  async followLoan(loan: Account): Promise<void> {
    const { emi, emiDay } = loan;
    if (!emi) return;
    await this.firebaseAdmin
      .getFirestore()
      .runTransaction(async (transaction) => {
        const plan = await this.readIn(transaction, loan.userId);
        const entries = (plan?.entries ?? []).filter(Boolean);
        const linked = entries.find((e) => e.loanId === loan.id);
        if (!linked) return;
        const amount = String(emi);
        const dueDay = emiDay ?? linked.dueDay;
        if (linked.amount === amount && linked.dueDay === dueDay) return;
        this.writeIn(
          transaction,
          loan.userId,
          plan,
          entries.map((e) => (e === linked ? { ...e, amount, dueDay } : e)),
        );
      });
  }

  removeEntry(userId: string, entryId: string): Promise<BudgetStrategy> {
    return this.changeEntries(userId, (entries) =>
      entries.filter((e) => e.id !== entryId),
    );
  }

  /**
   * Reads and saves the list in one step. All entries live in one record, so
   * without this two changes at the same moment would erase one another.
   */
  async changeEntries(
    userId: string,
    change: (entries: StrategyEntry[]) => StrategyEntry[],
  ): Promise<BudgetStrategy> {
    const saved = await this.firebaseAdmin
      .getFirestore()
      .runTransaction(async (transaction) => {
        const current = await this.readIn(transaction, userId);
        const entries = change((current?.entries ?? []).filter(Boolean));
        return this.writeIn(transaction, userId, current, entries);
      });
    await this.logSaved(userId);
    return saved;
  }

  /** The plan as part of a larger change. */
  async readIn(
    transaction: Transaction,
    userId: string,
  ): Promise<BudgetStrategy | undefined> {
    const doc = await transaction.get(this.collection.doc(userId));
    return doc.data() as BudgetStrategy | undefined;
  }

  writeIn(
    transaction: Transaction,
    userId: string,
    current: BudgetStrategy | undefined,
    entries: StrategyEntry[],
  ): BudgetStrategy {
    if (entries.length > MAX_ENTRIES) {
      throw new BadRequestException('Too many entries');
    }
    const patch = { entries, userId, updatedAt: new Date().toISOString() };
    transaction.set(this.collection.doc(userId), patch, { merge: true });
    return { ...current, ...patch } as BudgetStrategy;
  }

  logSaved(userId: string): Promise<void> {
    return this.activityLogService.logActivity({
      userId,
      action: 'update',
      entityType: 'strategy',
      entityId: userId,
      description: `Saved Budget Strategy state`,
    });
  }
}
