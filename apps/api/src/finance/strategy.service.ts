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

    const payload = {
      ...pick(data, EDITABLE_FIELDS),
      userId,
      updatedAt: new Date().toISOString(),
    };

    await docRef.set(payload, { merge: true });

    // Log activity
    await this.activityLogService.logActivity({
      userId,
      action: 'update',
      entityType: 'strategy',
      entityId: userId,
      description: `Saved Budget Strategy state`,
    });

    const updatedDoc = await docRef.get();
    return updatedDoc.data() as BudgetStrategy;
  }

  async addEntry(
    userId: string,
    entry: StrategyEntry,
  ): Promise<BudgetStrategy> {
    parseText(entry?.id, 'Entry id');
    parseAmount(entry.amount, 'Amount', { min: 0 });
    const docRef = this.collection.doc(userId);
    const doc = await docRef.get();
    const currentData = doc.exists ? (doc.data() as BudgetStrategy) : null;
    const entries = currentData?.entries || [];

    const newEntries = entries.some((e) => e.id === entry.id)
      ? entries.map((e) => (e.id === entry.id ? entry : e))
      : [...entries, entry];
    return this.saveStrategy(userId, { entries: newEntries });
  }

  async updateEntry(
    userId: string,
    entryId: string,
    entryData: Partial<StrategyEntry>,
  ): Promise<BudgetStrategy> {
    if (entryData.amount !== undefined) {
      parseAmount(entryData.amount, 'Amount', { min: 0 });
    }
    const docRef = this.collection.doc(userId);
    const doc = await docRef.get();
    const currentData = doc.exists ? (doc.data() as BudgetStrategy) : null;
    const entries = currentData?.entries || [];

    const newEntries = entries.map((e) =>
      e.id === entryId ? { ...e, ...entryData, id: e.id } : e,
    );
    return this.saveStrategy(userId, { entries: newEntries });
  }

  async removeEntry(userId: string, entryId: string): Promise<BudgetStrategy> {
    const docRef = this.collection.doc(userId);
    const doc = await docRef.get();
    const currentData = doc.exists ? (doc.data() as BudgetStrategy) : null;
    const entries = currentData?.entries || [];

    const newEntries = entries.filter((e) => e.id !== entryId);
    return this.saveStrategy(userId, { entries: newEntries });
  }
}
