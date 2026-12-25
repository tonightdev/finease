import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { FirebaseAdminService } from '../common/services/firebase-admin.service';
import { Simulation } from '@repo/types';
import { ActivityLogService } from '../common/services/activity-log.service';
import { parseText, pick } from '../common/validation';

const EDITABLE_FIELDS = ['name', 'accounts', 'expenses', 'status'] as const;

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
    for (const list of [clean.accounts, clean.expenses]) {
      if (list !== undefined && (!Array.isArray(list) || list.length > 500)) {
        throw new BadRequestException('Simulation data is not valid');
      }
    }
    return clean;
  }

  async create(plan: Partial<Simulation>): Promise<Simulation> {
    parseText(plan.name, 'Name');
    const docRef = await this.collection.add({
      ...this.sanitize(plan),
      userId: plan.userId,
      createdAt: plan.createdAt || new Date().toISOString(),
      deletedAt: null,
      status: plan.status || 'ongoing',
    });
    const doc = await docRef.get();
    const result = { id: doc.id, ...doc.data() } as Simulation;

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
    await this.findOne(id, userId);

    await this.collection.doc(id).update({ ...this.sanitize(plan) });

    const updatedPlan = await this.findOne(id, userId);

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
