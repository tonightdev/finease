import {
  Controller,
  Get,
  Put,
  Post,
  Body,
  Param,
  UseGuards,
  Delete,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { AuthGuard } from '../common/guards/auth.guard';
import { AdminGuard } from '../common/guards/admin.guard';
import { UsersService } from '../common/services/users.service';
import { AnalyticsService } from '../analytics/analytics.service';
import { AuthService } from '../auth/auth.service';
import { User, AdminStats, ActivityType } from '@repo/types';
import type { RequestWithUser } from '../common/interfaces/request.interface';
import { ActivityLogService } from '../common/services/activity-log.service';
import { Req } from '@nestjs/common';

/** Collections whose deleted items an admin can view and erase. */
const PURGEABLE_COLLECTIONS = [
  'accounts',
  'transactions',
  'goals',
  'categories',
  'asset_classes',
  'reminders',
  'yearly_expenses',
  'expiries',
  'simulations',
  'lendings',
];

/** Everything stored per user, for complete removal. */
const USER_COLLECTIONS = [
  ...PURGEABLE_COLLECTIONS,
  'wealth_snapshots',
  'vault_items',
  'activity_logs',
  'sessions',
];

/** Collections holding one document per user, named after the user. */
const USER_DOCUMENTS = ['strategies', 'vault_settings'];

@Controller('admin')
@UseGuards(AuthGuard, AdminGuard)
export class AdminController {
  constructor(
    private readonly usersService: UsersService,
    private readonly analyticsService: AnalyticsService,
    private readonly authService: AuthService,
    private readonly activityLogService: ActivityLogService,
  ) {}

  @Get('users')
  async getAllUsers(): Promise<Omit<User, 'password'>[]> {
    const users = await this.usersService.findAll();
    return users.map((user) => {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password, ...rest } = user as User & { password?: string };
      return rest as Omit<User, 'password'>;
    });
  }

  @Put('users/:uid')
  async updateUser(
    @Param('uid') uid: string,
    @Body() data: { role?: string; status?: string },
    @Req() req: RequestWithUser,
  ): Promise<User> {
    const updates: Pick<Partial<User>, 'role' | 'status'> = {};
    if (data.role !== undefined) {
      if (data.role !== 'user' && data.role !== 'admin') {
        throw new BadRequestException('Unknown role');
      }
      updates.role = data.role;
    }
    if (data.status !== undefined) {
      if (data.status !== 'active' && data.status !== 'inactive') {
        throw new BadRequestException('Unknown status');
      }
      updates.status = data.status;
    }
    if (Object.keys(updates).length === 0) {
      throw new BadRequestException('Nothing to update');
    }
    const losesAccess =
      updates.status === 'inactive' || updates.role === 'user';
    if (losesAccess && uid === req.user.uid) {
      throw new BadRequestException('You cannot remove your own access');
    }

    const user = await this.usersService.update(uid, updates);
    // The role travels inside the token, so old tokens must stop working.
    if (losesAccess) await this.authService.revokeAllSessions(uid);
    return user;
  }

  @Get('stats')
  async getAdminStats(): Promise<AdminStats> {
    return this.analyticsService.getAdminStats();
  }

  @Put('users/:uid/reset-onboarding')
  async resetUserOnboarding(@Param('uid') uid: string) {
    return this.usersService.update(uid, { hasOnboarded: false });
  }

  @Get('users/:uid/deleted-items')
  async getDeletedItems(
    @Param('uid') uid: string,
  ): Promise<Record<string, any>[]> {
    const db = this.usersService.getFirestore();
    const collections = PURGEABLE_COLLECTIONS;
    const results: Record<string, any>[] = [];

    for (const collectionName of collections) {
      const snapshot = await db
        .collection(collectionName)
        .where('userId', '==', uid)
        .get();

      snapshot.docs.forEach((doc) => {
        const data = doc.data();
        if (data.deletedAt) {
          results.push({
            id: doc.id,
            collection: collectionName,
            ...data,
          });
        }
      });
    }

    return results;
  }

  @Delete('purge/user/:uid')
  async purgeUserRecords(
    @Param('uid') uid: string,
    @Req() req: RequestWithUser,
  ) {
    const db = this.usersService.getFirestore();
    const collections = PURGEABLE_COLLECTIONS;
    let totalPurged = 0;

    for (const collectionName of collections) {
      const snapshot = await db
        .collection(collectionName)
        .where('userId', '==', uid)
        .get();

      const batch = db.batch();
      let count = 0;
      snapshot.docs.forEach((doc) => {
        const data = doc.data();
        if (data.deletedAt) {
          batch.delete(doc.ref);
          count++;
        }
      });

      if (count > 0) {
        await batch.commit();
        totalPurged += count;
      }
    }

    await this.activityLogService.logActivity({
      userId: req.user.uid,
      action: 'delete' as ActivityType,
      entityType: 'user_data',
      entityId: uid,
      description: `Admin purged all soft-deleted records for user ${uid}. Total items: ${totalPurged}`,
    });

    return {
      message: `Successfully purged ${totalPurged} soft-deleted records for user ${uid}`,
      totalPurged,
    };
  }

  @Delete('purge/:collection/:id')
  async purgeItem(
    @Param('collection') collection: string,
    @Param('id') id: string,
    @Req() req: RequestWithUser,
  ) {
    if (!PURGEABLE_COLLECTIONS.includes(collection)) {
      throw new BadRequestException('This collection cannot be purged');
    }
    const db = this.usersService.getFirestore();
    const doc = await db.collection(collection).doc(id).get();
    const itemData = doc.data();
    if (!itemData) throw new NotFoundException('Item not found');
    if (!itemData.deletedAt) {
      throw new BadRequestException('Only deleted items can be purged');
    }

    await db.collection(collection).doc(id).delete();

    await this.activityLogService.logActivity({
      userId: req.user.uid,
      action: 'delete' as ActivityType,
      entityType: collection,
      entityId: id,
      description: `Admin purged item ${id} from ${collection}`,
      previousState: itemData,
    });

    return { message: `Item ${id} purged from ${collection}` };
  }

  @Delete('users/:uid')
  async hardDeleteUser(@Param('uid') uid: string, @Req() req: RequestWithUser) {
    const db = this.usersService.getFirestore();
    const collections = USER_COLLECTIONS;
    let totalPurged = 0;

    for (const collectionName of collections) {
      const snapshot = await db
        .collection(collectionName)
        .where('userId', '==', uid)
        .get();

      const docs = snapshot.docs;
      for (let i = 0; i < docs.length; i += 500) {
        const batch = db.batch();
        const chunk = docs.slice(i, i + 500);
        chunk.forEach((doc) => batch.delete(doc.ref));
        await batch.commit();
        totalPurged += chunk.length;
      }
    }

    for (const name of USER_DOCUMENTS) {
      await db.collection(name).doc(uid).delete();
      totalPurged++;
    }

    // Finally delete the user document
    await db.collection('users').doc(uid).delete();
    totalPurged++;

    await this.activityLogService.logActivity({
      userId: req.user.uid,
      action: 'delete' as ActivityType,
      entityType: 'user_hard_delete',
      entityId: uid,
      description: `Admin performed a HARD DELETE of user ${uid}. Total records destroyed: ${totalPurged}`,
    });

    return {
      message: `User ${uid} and all associated ${totalPurged} records have been permanently destroyed.`,
      totalPurged,
    };
  }

  @Post('users/:uid/nuclear-purge')
  async nuclearPurge(@Param('uid') uid: string, @Req() req: RequestWithUser) {
    const db = this.usersService.getFirestore();
    const collections = USER_COLLECTIONS;
    let totalPurged = 0;

    for (const collectionName of collections) {
      const snapshot = await db
        .collection(collectionName)
        .where('userId', '==', uid)
        .get();

      const docs = snapshot.docs;
      for (let i = 0; i < docs.length; i += 500) {
        const batch = db.batch();
        const chunk = docs.slice(i, i + 500);
        chunk.forEach((doc) => batch.delete(doc.ref));
        await batch.commit();
        totalPurged += chunk.length;
      }
    }

    for (const name of USER_DOCUMENTS) {
      await db.collection(name).doc(uid).delete();
      totalPurged++;
    }

    // Reset user document instead of deleting it
    await db.collection('users').doc(uid).update({
      hasOnboarded: false,
      lastActiveAt: null,
      updatedAt: new Date().toISOString(),
      // Keep email, displayName, role, etc.
    });

    await this.activityLogService.logActivity({
      userId: req.user.uid,
      action: 'update' as ActivityType,
      entityType: 'user_nuclear_purge',
      entityId: uid,
      description: `Admin executed NUCLEAR PURGE PROTOCOL for user ${uid}. Data sanitized, identity preserved.`,
    });

    return {
      message: `Nuclear Purge complete for user ${uid}. All data fragments destroyed, user profile reset to fresh state.`,
      totalPurged,
    };
  }

  @Post('users/enable-tour')
  async enableTourForAll(@Req() req: RequestWithUser) {
    return this.usersService.enableTourForAll(req.user.uid);
  }

  @Put('bulk-soft-delete-migration')
  async migrateToSoftDelete(@Req() req: RequestWithUser) {
    const db = this.usersService.getFirestore();
    const collections = [
      'users',
      'accounts',
      'transactions',
      'goals',
      'categories',
      'asset_classes',
      'reminders',
    ];
    let totalUpdated = 0;

    for (const collectionName of collections) {
      const snapshot = await db.collection(collectionName).get();
      const batch = db.batch();
      let count = 0;

      snapshot.docs.forEach((doc) => {
        const data = doc.data() as { deletedAt?: string | null };
        if (data.deletedAt === undefined) {
          batch.update(doc.ref, { deletedAt: null });
          count++;
        }
      });

      if (count > 0) {
        await batch.commit();
        totalUpdated += count;
      }
    }

    await this.activityLogService.logActivity({
      userId: req.user.uid,
      action: 'update' as ActivityType,
      entityType: 'system',
      description: `Admin initiated bulk soft-delete migration. Total records updated: ${totalUpdated}`,
    });

    return {
      message: `Soft delete field initialized for ${totalUpdated} records across ${collections.length} collections.`,
      totalUpdated,
    };
  }

  @Post('impersonate/:uid')
  async impersonate(@Param('uid') uid: string, @Req() req: RequestWithUser) {
    const userAgent = req.headers['user-agent'] as string;
    const ipAddress = (req.headers['x-forwarded-for'] as string) || req.ip;
    const token = await this.authService.generateTokenForUser(uid, {
      userAgent,
      ipAddress,
    });

    await this.activityLogService.logActivity({
      userId: req.user.uid,
      action: 'login' as ActivityType,
      entityType: 'user',
      entityId: uid,
      description: `Admin impersonated user ${uid}`,
    });

    return { token };
  }

  @Get('activities')
  async getActivityLogs() {
    return this.analyticsService.getActivityLogs(100);
  }
}
