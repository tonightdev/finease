import * as admin from 'firebase-admin';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FirebaseAdminService } from '../common/services/firebase-admin.service';
import { YearlyExpense, ActivityType } from '@repo/types';
import { ActivityLogService } from '../common/services/activity-log.service';
import { parseAmount, parseText } from '../common/validation';
import { AccountsService } from './accounts.service';
import { StrategyService } from './strategy.service';

@Injectable()
export class YearlyExpensesService {
  private readonly collectionName = 'yearly_expenses';

  constructor(
    private readonly firebaseAdmin: FirebaseAdminService,
    private readonly activityLogService: ActivityLogService,
    private readonly accountsService: AccountsService,
    private readonly strategyService: StrategyService,
  ) {}

  private get collection(): admin.firestore.CollectionReference<YearlyExpense> {
    return this.firebaseAdmin
      .getFirestore()
      .collection(
        this.collectionName,
      ) as admin.firestore.CollectionReference<YearlyExpense>;
  }

  async findAll(userId: string): Promise<YearlyExpense[]> {
    const snapshot = await this.collection.where('userId', '==', userId).get();
    const items = snapshot.docs
      .map((doc) => {
        const data = doc.data();
        return {
          ...data,
          id: doc.id,
        } as YearlyExpense;
      })
      .filter((item) => !item.deletedAt);

    const needsHydration = items.some((item) => !item.accountName);
    if (!needsHydration) {
      return items;
    }

    // Hydrate missing account names
    const accounts = await this.accountsService.findAll(userId);
    return items.map((item) => {
      if (item.accountName) return item;
      const account = accounts.find((a) => a.id === item.accountId);
      return {
        ...item,
        accountName: account?.name || 'Unlinked Node',
      };
    });
  }

  async findOne(userId: string, id: string): Promise<YearlyExpense> {
    const doc = await this.collection.doc(id).get();
    if (!doc.exists || doc.data()?.userId !== userId || doc.data()?.deletedAt) {
      throw new NotFoundException(`Yearly expense with ID ${id} not found`);
    }
    const item = { id: doc.id, ...doc.data() } as YearlyExpense;

    // Hydrate account name
    try {
      const account = await this.accountsService.findOne(
        item.accountId,
        userId,
      );
      return { ...item, accountName: account.name };
    } catch {
      return { ...item, accountName: 'Unlinked Node' };
    }
  }

  /** Months are saved as 0 to 12 because older entries used both styles. */
  private parseMonth(month: unknown): number | null {
    if (month === undefined || month === null) return null;
    const value = Number(month);
    if (!Number.isInteger(value) || value < 0 || value > 12) {
      throw new BadRequestException('Month is not valid');
    }
    return value;
  }

  async create(
    userId: string,
    data: Partial<YearlyExpense>,
  ): Promise<YearlyExpense> {
    const title = parseText(data.title, 'Title');
    const yearlyAmount = parseAmount(data.yearlyAmount, 'Yearly amount', {
      min: 0.01,
    });
    const month = this.parseMonth(data.month);
    const docRef = this.collection.doc();
    const now = new Date().toISOString();

    let accountName = data.accountName;
    if (!accountName && data.accountId) {
      try {
        const account = await this.accountsService.findOne(
          data.accountId,
          userId,
        );
        accountName = account.name;
      } catch {
        accountName = 'Unlinked Node';
      }
    }

    const newExpense: YearlyExpense = {
      id: docRef.id,
      userId,
      title,
      yearlyAmount,
      month,
      accountId: data.accountId || '',
      ...(accountName ? { accountName } : {}),
      createdAt: now,
      deletedAt: null,
    };

    await docRef.set(newExpense);

    // Log activity
    await this.activityLogService.logActivity({
      userId,
      action: 'create' as ActivityType,
      entityType: 'yearly_expense',
      entityId: docRef.id,
      description: `Created yearly commitment: ${newExpense.title}`,
      metadata: { amount: newExpense.yearlyAmount },
    });

    await this.syncLinkedStrategyTransfers(userId, [newExpense.accountId]);

    return newExpense;
  }

  async update(
    userId: string,
    id: string,
    data: Partial<YearlyExpense>,
  ): Promise<YearlyExpense> {
    const expenseRef = this.collection.doc(id);
    const doc = await expenseRef.get();

    if (!doc.exists || doc.data()?.userId !== userId || doc.data()?.deletedAt) {
      throw new NotFoundException(`Yearly expense with ID ${id} not found`);
    }

    const prevState = { id: doc.id, ...doc.data() } as YearlyExpense;
    const finalUpdate: admin.firestore.UpdateData<YearlyExpense> = {};
    if (data.title !== undefined)
      finalUpdate.title = parseText(data.title, 'Title');
    if (data.yearlyAmount !== undefined)
      finalUpdate.yearlyAmount = parseAmount(
        data.yearlyAmount,
        'Yearly amount',
        { min: 0.01 },
      );
    if (data.month !== undefined) {
      finalUpdate.month = this.parseMonth(data.month);
    }
    if (data.accountId !== undefined) {
      finalUpdate.accountId = data.accountId;
      try {
        const account = await this.accountsService.findOne(
          data.accountId,
          userId,
        );
        finalUpdate.accountName = account.name;
      } catch {
        finalUpdate.accountName = 'Unlinked Node';
      }
    }
    if (data.deletedAt !== undefined) finalUpdate.deletedAt = data.deletedAt;

    await expenseRef.update(finalUpdate);
    const updated = await this.findOne(userId, id);

    // Log activity
    await this.activityLogService.logActivity({
      userId,
      action: 'update' as ActivityType,
      entityType: 'yearly_expense',
      entityId: id,
      description: `Updated yearly commitment: ${updated.title}`,
      previousState: prevState,
      newState: updated,
    });

    await this.syncLinkedStrategyTransfers(userId, [
      prevState.accountId,
      updated.accountId,
    ]);

    return updated;
  }

  async remove(userId: string, id: string, hard = false): Promise<void> {
    const expenseRef = this.collection.doc(id);
    const doc = await expenseRef.get();

    if (!doc.exists || doc.data()?.userId !== userId) {
      throw new NotFoundException(`Yearly expense with ID ${id} not found`);
    }

    const item = doc.data() as YearlyExpense;

    if (hard) {
      await expenseRef.delete();
    } else {
      await expenseRef.update({
        deletedAt: new Date().toISOString(),
      } as admin.firestore.UpdateData<YearlyExpense>);
    }

    await this.syncLinkedStrategyTransfers(userId, [item.accountId]);

    // Log activity
    await this.activityLogService.logActivity({
      userId,
      action: 'delete' as ActivityType,
      entityType: 'yearly_expense',
      entityId: id,
      description: `Deleted yearly commitment: ${item.title}`,
    });
  }

  private async syncLinkedStrategyTransfers(
    userId: string,
    accountIds: string[],
  ): Promise<void> {
    const uniqueIds = Array.from(new Set(accountIds.filter(Boolean)));
    if (uniqueIds.length === 0) return;

    const strategy = await this.strategyService.getStrategy(userId);
    const entries = strategy?.entries || [];
    if (entries.length === 0) return;

    const snapshot = await this.collection.where('userId', '==', userId).get();
    const activeExpenses = snapshot.docs
      .map((doc) => ({ ...doc.data(), id: doc.id }) as YearlyExpense)
      .filter((exp) => !exp.deletedAt);

    for (const accId of uniqueIds) {
      const existingEntry = entries.find(
        (e) =>
          e.type === 'transfer' &&
          (e.id === `yearly-transfer-${accId}` ||
            (e.toAccountId === accId && e.id?.startsWith('yearly-transfer-'))),
      );
      if (!existingEntry) continue;

      const monthlyPlan = Math.round(
        activeExpenses
          .filter((exp) => exp.accountId === accId)
          .reduce((sum, exp) => sum + (Number(exp.yearlyAmount) || 0) / 12, 0),
      );

      if (monthlyPlan <= 0) {
        await this.strategyService.removeEntry(userId, existingEntry.id);
      } else if (String(monthlyPlan) !== existingEntry.amount) {
        await this.strategyService.updateEntry(userId, existingEntry.id, {
          amount: String(monthlyPlan),
        });
      }
    }
  }
}
