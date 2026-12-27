import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { User, ActivityType } from '@repo/types';
import { FirebaseAdminService } from '../services/firebase-admin.service';
import { ActivityLogService } from './activity-log.service';
import { commitInParts } from '../database';
import { parseAmount, parseId, parseText, pick } from '../validation';

/** What people may change about themselves. Never role, email or password. */
const PROFILE_FIELDS = [
  'displayName',
  'gender',
  'dob',
  'phone',
  'monthStartDate',
  'budgetTargets',
  'hasOnboarded',
  'preferences',
] as const;

@Injectable()
export class UsersService {
  private readonly collectionName = 'users';

  constructor(
    private readonly firebaseAdmin: FirebaseAdminService,
    private readonly activityLogService: ActivityLogService,
  ) {}

  getFirestore() {
    return this.firebaseAdmin.getFirestore();
  }

  private get collection() {
    return this.firebaseAdmin.getFirestore().collection(this.collectionName);
  }

  async findOne(uid: string): Promise<User> {
    const doc = await this.collection.doc(uid).get();
    const rawData = doc.data();
    if (!doc.exists || !rawData || rawData.deletedAt) {
      throw new NotFoundException(`User with UID ${uid} not found`);
    }
    const data = rawData as Partial<User> & { password?: string };
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _pw, ...userData } = data;
    return { id: doc.id, ...userData } as User;
  }

  async findAll(): Promise<User[]> {
    const snapshot = await this.collection.where('deletedAt', '==', null).get();
    return snapshot.docs.map((doc) => {
      const data = doc.data() as Partial<User> & { password?: string };
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password: _pw, ...userData } = data;
      return { id: doc.id, ...userData } as User;
    });
  }

  /** Saves the signed-in user's own changes, keeping only allowed fields. */
  async updateOwnProfile(uid: string, data: Partial<User>): Promise<User> {
    const clean = pick(data, PROFILE_FIELDS);
    if (clean.displayName !== undefined) {
      clean.displayName = parseText(clean.displayName, 'Name', 100);
    }
    for (const field of ['gender', 'dob', 'phone'] as const) {
      const value: unknown = clean[field];
      if (value === undefined || value === null) continue;
      if (typeof value !== 'string' || value.length > 40) {
        throw new BadRequestException('Profile details are not valid');
      }
    }
    if (
      clean.preferences !== undefined &&
      (clean.preferences === null || typeof clean.preferences !== 'object')
    ) {
      throw new BadRequestException('Preferences are not valid');
    }
    if (clean.monthStartDate !== undefined) {
      const day = Number(clean.monthStartDate);
      if (!Number.isInteger(day) || day < 1 || day > 31) {
        throw new BadRequestException('Month start day must be 1 to 31');
      }
      clean.monthStartDate = day;
    }
    if (clean.budgetTargets) {
      const { needs, wants, savings } = clean.budgetTargets;
      const parts = [needs, wants, savings].map((value) =>
        parseAmount(value, 'Budget target', { min: 0 }),
      );
      if (parts.some((value) => value > 100)) {
        throw new BadRequestException('Budget targets cannot be above 100%');
      }
    }
    const widgets = clean.preferences?.homeWidgets;
    if (clean.preferences && widgets !== undefined) {
      const ids = (value: unknown) => {
        if (!Array.isArray(value) || value.length > 30) {
          throw new BadRequestException('Home widgets are not valid');
        }
        return value.map((id) => parseId(id, 'Home widget'));
      };
      clean.preferences = {
        ...clean.preferences,
        homeWidgets: {
          order: ids(widgets?.order),
          hidden: ids(widgets?.hidden),
        },
      };
    }
    if (clean.preferences) {
      const { inflation, healthCoverTarget } = clean.preferences;
      // Null goes back to the official rate.
      if (inflation !== undefined && inflation !== null) {
        const rate = parseAmount(inflation, 'Inflation', { min: 0 });
        if (rate > 50) {
          throw new BadRequestException('Inflation cannot be above 50%');
        }
      }
      if (healthCoverTarget !== undefined) {
        parseAmount(healthCoverTarget, 'Health cover', { min: 0 });
      }
    }
    return this.update(uid, clean);
  }

  async update(uid: string, data: Partial<User>): Promise<User> {
    const currentUser = await this.findOne(uid);

    await this.collection.doc(uid).set(
      {
        ...data,
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );
    const updatedUser = await this.findOne(uid);

    // Log activity
    await this.activityLogService.logActivity({
      userId: uid,
      action: 'update' as ActivityType,
      entityType: 'profile',
      entityId: uid,
      description: `Updated profile details`,
      metadata: { updateData: data },
      previousState: currentUser,
      newState: updatedUser,
    });

    return updatedUser;
  }

  async enableTourForAll(adminId: string): Promise<{ updatedCount: number }> {
    const snapshot = await this.collection.get();
    const count = snapshot.docs.length;
    await commitInParts(this.getFirestore(), snapshot.docs, (batch, doc) =>
      batch.update(doc.ref, {
        hasOnboarded: false,
        updatedAt: new Date().toISOString(),
      }),
    );

    // Log the global action
    await this.activityLogService.logActivity({
      userId: adminId,
      action: 'update' as ActivityType,
      entityType: 'system',
      description: `Enabled feature tour for all ${count} users`,
    });

    return { updatedCount: count };
  }
}
