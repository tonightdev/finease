import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { FirebaseAdminService } from '../common/services/firebase-admin.service';
import type { SimAccount, SimExpense, Simulation } from '@repo/types';
import { ActivityLogService } from '../common/services/activity-log.service';
import { parseAmount, parseDate, parseText, pick } from '../common/validation';

const EDITABLE_FIELDS = ['name', 'accounts', 'expenses', 'status'] as const;

/** Checks a list of accounts or expenses and keeps only the known fields. */
function parseList<T>(list: unknown, read: (item: Partial<T>) => T): T[] {
  if (
    !Array.isArray(list) ||
    list.length > 500 ||
    list.some((item) => !item || typeof item !== 'object')
  ) {
    throw new BadRequestException('Simulation data is not valid');
  }
  return list.map((item: Partial<T>) => read(item));
}

const parseAccount = (a: Partial<SimAccount>): SimAccount => {
  const name = parseText(a.name, 'Account name');
  return {
    id: parseText(a.id, 'Account ID', 100),
    name,
    balance: parseAmount(a.balance, `Balance of "${name}"`, { min: 0 }),
  };
};

const parseExpense = (e: Partial<SimExpense>): SimExpense => {
  const name = parseText(e.name, 'Expense name');
  return {
    id: parseText(e.id, 'Expense ID', 100),
    name,
    amount: parseAmount(e.amount, `Amount of "${name}"`, { min: 0 }),
    // Empty when its account was removed from the simulation.
    accountId: e.accountId ? parseText(e.accountId, 'Account', 100) : '',
    isPaid: e.isPaid === true,
  };
};

@Injectable()
export class SimulationsService {
  private readonly collectionName = 'simulations';

  constructor(
    private readonly firebaseAdmin: FirebaseAdminService,
    private readonly activityLogService: ActivityLogService,
  ) {}

  private get collection() {
    return this.firebaseAdmin.getFirestore().collection(this.collectionName);
  }

  async findAll(userId: string): Promise<Simulation[]> {
    const snapshot = await this.collection.where('userId', '==', userId).get();
    return snapshot.docs
      .map((doc) => ({ id: doc.id, ...doc.data() }) as Simulation)
      .filter((plan) => !plan.deletedAt);
  }

  async findOne(id: string, userId?: string): Promise<Simulation> {
    const doc = await this.collection.doc(id).get();
    if (!doc.exists || doc.data()?.deletedAt) {
      throw new NotFoundException(`Simulation with ID ${id} not found`);
    }
    const data = { id: doc.id, ...doc.data() } as Simulation;
    if (userId && data.userId !== userId) {
      throw new ForbiddenException('Access denied to this simulation');
    }
    return data;
  }

  /** Keeps only editable fields and checks every value that is present. */
  private sanitize(plan: Partial<Simulation>): Partial<Simulation> {
    const clean = pick(plan, EDITABLE_FIELDS);
    if (clean.name !== undefined) clean.name = parseText(clean.name, 'Name');
    if (clean.accounts !== undefined) {
      clean.accounts = parseList(clean.accounts, parseAccount);
    }
    if (clean.expenses !== undefined) {
      clean.expenses = parseList(clean.expenses, parseExpense);
    }
    if (
      clean.status !== undefined &&
      !['ongoing', 'completed'].includes(clean.status)
    ) {
      throw new BadRequestException('Status is not valid');
    }
    return clean;
  }

  async create(plan: Partial<Simulation>): Promise<Simulation> {
    parseText(plan.name, 'Name');
    const data = {
      accounts: [],
      expenses: [],
      ...this.sanitize(plan),
      userId: plan.userId,
      createdAt: plan.createdAt
        ? parseDate(plan.createdAt, 'Created date')
        : new Date().toISOString(),
      deletedAt: null,
      status: plan.status || 'ongoing',
    };
    const doc = await this.collection.add(data);
    const result = { ...data, id: doc.id } as Simulation;

    // Log activity
    if (result.userId) {
      await this.activityLogService.logActivity({
        userId: result.userId,
        action: 'create',
        entityType: 'simulation',
        entityId: doc.id,
        description: `Created simulation: ${result.name}`,
      });
    }

    return result;
  }

  async update(
    id: string,
    plan: Partial<Simulation>,
    userId?: string,
  ): Promise<Simulation> {
    const clean = this.sanitize(plan);
    const current = await this.findOne(id, userId);
    if (Object.keys(clean).length > 0) {
      await this.collection.doc(id).update({ ...clean });
    }
    const updatedPlan = { ...current, ...clean };

    // Log activity
    if (updatedPlan.userId) {
      await this.activityLogService.logActivity({
        userId: updatedPlan.userId,
        action: 'update',
        entityType: 'simulation',
        entityId: id,
        description: `Updated simulation: ${updatedPlan.name}`,
      });
    }

    return updatedPlan;
  }

  async remove(id: string, hard = false, userId?: string): Promise<void> {
    const plan = await this.findOne(id, userId);
    const docRef = this.collection.doc(id);

    if (hard) {
      await docRef.delete();
    } else {
      await docRef.update({
        deletedAt: new Date().toISOString(),
      });
    }

    // Log activity
    if (plan.userId) {
      await this.activityLogService.logActivity({
        userId: plan.userId,
        action: 'delete',
        entityType: 'simulation',
        entityId: id,
        description: `Deleted simulation: ${plan.name}`,
      });
    }
  }
}
