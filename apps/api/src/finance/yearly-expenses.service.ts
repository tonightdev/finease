import * as admin from 'firebase-admin';
import {
  BadRequestException,
  HttpException,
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

    return {
      ...item,
      accountName: await this.accountName(userId, item.accountId),
    };
  }

  private async accountName(
    userId: string,
    accountId: string,
  ): Promise<string> {
    try {
      return (await this.accountsService.findOne(accountId, userId)).name;
    } catch (error) {
      // Deleted or not theirs. A database problem is not the same thing.
      if (accountId && !(error instanceof HttpException)) throw error;
      return 'Unlinked Node';
    }
  }

  private parseAccountId(value: unknown): string {
    if (value === undefined || value === null || value === '') return '';
    return parseText(value, 'Account', 100);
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

    const accountId = this.parseAccountId(data.accountId);
    let accountName = data.accountName;
    if (accountName) accountName = parseText(accountName, 'Account name');
    else if (accountId) accountName = await this.accountName(userId, accountId);

    const newExpense: YearlyExpense = {
      id: docRef.id,
      userId,
      title,
      yearlyAmount,
      month,
      accountId,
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
    const finalUpdate: Partial<YearlyExpense> = {};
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
      finalUpdate.accountId = this.parseAccountId(data.accountId);
    }
    finalUpdate.accountName = await this.accountName(
      userId,
      finalUpdate.accountId ?? prevState.accountId,
    );

    await expenseRef.update(finalUpdate);
    const updated: YearlyExpense = { ...prevState, ...finalUpdate };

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

    const [strategy, snapshot] = await Promise.all([
      this.strategyService.getStrategy(userId),
      this.collection.where('userId', '==', userId).get(),
    ]);
    const expenses = snapshot.docs
      .map((doc) => doc.data())
      .filter((expense) => !expense.deletedAt);

    // The monthly amount each linked transfer should have now.
    const amounts = new Map<string, number>();
    for (const accountId of uniqueIds) {
      const transfer = strategy?.entries?.find(
        (e) =>
          e?.type === 'transfer' &&
          (e.id === `yearly-transfer-${accountId}` ||
            (e.toAccountId === accountId &&
              e.id?.startsWith('yearly-transfer-'))),
      );
      if (!transfer) continue;
      const monthly = Math.round(
        expenses
          .filter((expense) => expense.accountId === accountId)
          .reduce((sum, e) => sum + (Number(e.yearlyAmount) || 0) / 12, 0),
      );
      if (monthly <= 0 || String(monthly) !== transfer.amount) {
        amounts.set(transfer.id, monthly);
      }
    }
    if (amounts.size === 0) return;

    await this.strategyService.changeEntries(userId, (entries) =>
      entries
        .filter((e) => (amounts.get(e.id) ?? 1) > 0)
        .map((e) => {
          const amount = amounts.get(e.id);
          return amount === undefined ? e : { ...e, amount: String(amount) };
        }),
    );
  }
}
