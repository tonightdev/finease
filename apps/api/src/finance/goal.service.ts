import {
  Injectable,
  forwardRef,
  Inject,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { FinancialGoal } from '@repo/types';
import { FirebaseAdminService } from '../common/services/firebase-admin.service';
import { ActivityLogService } from '../common/services/activity-log.service';
import { TransactionsService } from './transactions.service';
import {
  parseAmount,
  parseDate,
  parseId,
  parseText,
  pick,
} from '../common/validation';

const EDITABLE_FIELDS = [
  'name',
  'targetAmount',
  'currentAmount',
  'targetDate',
  'startDate',
  'category',
  'icon',
] as const;

@Injectable()
export class GoalService {
  private readonly collectionName = 'goals';

  constructor(
    private readonly firebase: FirebaseAdminService,
    private readonly activityLogService: ActivityLogService,
    @Inject(forwardRef(() => TransactionsService))
    private readonly transactionsService: TransactionsService,
  ) {}

  private get db() {
    return this.firebase.getFirestore();
  }

  private get collection() {
    return this.db.collection(this.collectionName);
  }

  async findAll(userId: string): Promise<FinancialGoal[]> {
    const snapshot = await this.collection.where('userId', '==', userId).get();
    return snapshot.docs
      .map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<FinancialGoal, 'id'>),
      }))
      .filter((goal) => !goal.deletedAt);
  }

  /** Keeps only editable fields and checks every value that is present. */
  private sanitize(goal: Partial<FinancialGoal>): Partial<FinancialGoal> {
    const clean = pick(goal, EDITABLE_FIELDS);
    if (clean.name !== undefined) {
      clean.name = parseText(clean.name, 'Goal name', 100);
    }
    if (clean.targetAmount !== undefined) {
      clean.targetAmount = parseAmount(clean.targetAmount, 'Target amount', {
        min: 1,
      });
    }
    if (clean.currentAmount !== undefined) {
      clean.currentAmount = parseAmount(clean.currentAmount, 'Saved amount', {
        min: 0,
      });
    }
    if (clean.icon !== undefined) clean.icon = parseId(clean.icon, 'Icon');
    if (clean.targetDate !== undefined) {
      parseDate(clean.targetDate, 'Target date');
    }
    if (clean.startDate !== undefined) parseDate(clean.startDate, 'Start date');
    return clean;
  }

  async create(input: Partial<FinancialGoal>): Promise<FinancialGoal> {
    // A new goal needs these three; the checks explain what is missing.
    parseText(input.name, 'Goal name', 100);
    parseAmount(input.targetAmount, 'Target amount', { min: 1 });
    parseDate(input.targetDate, 'Target date');
    const goal = this.sanitize(input);
    const currentAmount = goal.currentAmount ?? 0;
    const data = {
      ...goal,
      userId: input.userId,
      currentAmount,
      // Progress entered by hand is the opening amount for later transfers.
      initialAmount: currentAmount,
      deletedAt: null,
      startDate: goal.startDate || new Date().toISOString(),
    };
    const doc = await this.collection.add(data);
    const result = { ...data, id: doc.id } as FinancialGoal;

    // Log activity
    await this.activityLogService.logActivity({
      userId: result.userId,
      action: 'create',
      entityType: 'goal',
      entityId: doc.id,
      description: `Created goal: ${result.name}`,
      metadata: { targetAmount: result.targetAmount },
    });

    return result;
  }

  async update(
    id: string,
    goal: Partial<FinancialGoal>,
    userId?: string,
  ): Promise<FinancialGoal> {
    const doc = await this.collection.doc(id).get();
    if (!doc.exists || doc.data()?.deletedAt) {
      throw new NotFoundException(`Goal with ID ${id} not found`);
    }

    const currentGoal = { ...doc.data(), id: doc.id } as FinancialGoal;
    if (userId && currentGoal.userId !== userId) {
      throw new ForbiddenException('Access denied to this goal');
    }

    const sanitizedGoal = this.sanitize(goal);
    let result: FinancialGoal = { ...currentGoal, ...sanitizedGoal };

    if (
      sanitizedGoal.currentAmount !== undefined &&
      Math.abs(sanitizedGoal.currentAmount - (currentGoal.currentAmount || 0)) >
        0.01
    ) {
      const delta =
        sanitizedGoal.currentAmount - (currentGoal.currentAmount || 0);
      const newInitial = (currentGoal.initialAmount || 0) + delta;

      await this.collection.doc(id).update({
        ...sanitizedGoal,
        initialAmount: newInitial,
      });

      // Trigger recalculation to ensure everything is consistent
      const currentAmount =
        await this.transactionsService.recalculateGoalProgress(id);
      result = {
        ...result,
        initialAmount: newInitial,
        currentAmount: currentAmount ?? result.currentAmount,
      };
    } else {
      // General update for non-financial fields
      if (Object.keys(sanitizedGoal).length > 0) {
        await this.collection.doc(id).update(sanitizedGoal);
      }
    }

    // Log activity
    await this.activityLogService.logActivity({
      userId: result.userId,
      action: 'update',
      entityType: 'goal',
      entityId: id,
      description: `Updated goal: ${result.name}`,
      previousState: currentGoal,
      newState: result,
    });

    return result;
  }

  async remove(id: string, hard = false, userId?: string): Promise<void> {
    const docRef = this.collection.doc(id);
    const goalDoc = await docRef.get();
    if (!goalDoc.exists) {
      throw new NotFoundException(`Goal with ID ${id} not found`);
    }

    const goalData = goalDoc.data() as FinancialGoal;
    if (userId && goalData.userId !== userId) {
      throw new ForbiddenException('Access denied to this goal');
    }

    if (hard) {
      await docRef.delete();
    } else {
      await docRef.update({
        deletedAt: new Date().toISOString(),
      });
    }

    // Log activity
    if (goalData?.userId) {
      await this.activityLogService.logActivity({
        userId: goalData.userId,
        action: 'delete',
        entityType: 'goal',
        entityId: id,
        description: `Deleted goal: ${goalData.name}`,
      });
    }
  }
}
