import type { Transaction } from 'firebase-admin/firestore';
import { BadRequestException, Injectable } from '@nestjs/common';
import { FirebaseAdminService } from '../common/services/firebase-admin.service';
import { BudgetStrategy, StrategyEntry } from '@repo/types';
import { ActivityLogService } from '../common/services/activity-log.service';
import { parseAmount, parseText, pick } from '../common/validation';

const EDITABLE_FIELDS = ['basis', 'protocol', 'entries'] as const;
const MAX_ENTRIES = 1000;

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
    return this.changeEntries(userId, (entries) =>
      entries.some((e) => e.id === entry.id)
        ? entries.map((e) => (e.id === entry.id ? entry : e))
        : [...entries, entry],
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
    return this.changeEntries(userId, (entries) =>
      entries.map((e) =>
        e.id === entryId ? { ...e, ...entryData, id: e.id } : e,
      ),
    );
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
