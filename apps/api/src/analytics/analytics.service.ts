import { Injectable } from '@nestjs/common';
import { AdminStats, User, ActivityLog } from '@repo/types';
import { FirebaseAdminService } from '../common/services/firebase-admin.service';

@Injectable()
export class AnalyticsService {
  constructor(private readonly firebaseAdmin: FirebaseAdminService) {}

  async getAdminStats(): Promise<AdminStats> {
    const db = this.firebaseAdmin.getFirestore();

    // Fetch real counts (only non-deleted users)
    const usersSnapshot = await db
      .collection('users')
      .where('deletedAt', '==', null)
      .get();

    // Filter non-admins in memory to bypass composite index requirement
    const userDocs = usersSnapshot.docs.filter(
      (doc) => (doc.data() as User).role !== 'admin',
    );

    const validUserIds = new Set(userDocs.map((doc) => doc.id));
    const totalUsers = userDocs.length;

    const accountsSnapshot = await db
      .collection('accounts')
      .where('deletedAt', '==', null)
      .get();
    const totalAssetsTracked = accountsSnapshot.docs.reduce(
      (sum: number, doc) => {
        const data = doc.data() as {
          userId?: string;
          balance?: number | string;
        };
        if (data.userId && !validUserIds.has(data.userId)) return sum;
        return sum + (Number(data.balance) || 0);
      },
      0,
    );

    // Fetch real recent activities from activity_logs collection
    const activitiesSnapshot = await db
      .collection('activity_logs')
      .orderBy('timestamp', 'desc')
      .limit(5)
      .get();

    const recentActivities = activitiesSnapshot.docs.map((doc) => {
      const data = doc.data() as ActivityLog;
      return {
        id: doc.id,
        ...data,
        time: this.formatRelativeTime(data.timestamp),
      };
    });

    // Calculate real user growth for last 7 days (non-admin, non-deleted)
    const last7Days: { day: string; count: number }[] = [];
    const now = new Date();
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dayName = dayNames[d.getDay()];
      const dayStart = new Date(d.setHours(0, 0, 0, 0));
      const dayEnd = new Date(d.setHours(23, 59, 59, 999));

      const count = userDocs.filter((doc) => {
        const userData = doc.data() as User;
        const createdAt = userData.createdAt;
        if (!createdAt) return false;
        const createdDate = new Date(createdAt);
        return createdDate >= dayStart && createdDate <= dayEnd;
      }).length;

      last7Days.push({ day: dayName ?? 'Unknown', count });
    }

    const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const activeUsers24h = userDocs.filter((doc) => {
      const userData = doc.data() as User;
      const activeAt = userData.lastActiveAt || userData.createdAt;
      if (!activeAt) return false;
      return new Date(activeAt) >= twentyFourHoursAgo;
    }).length;

    return {
      totalUsers,
      activeUsers24h,
      totalAssetsTracked,
      systemHealth: 'Optimal',
      recentActivities,
      userGrowth: last7Days,
    };
  }

  async getActivityLogs(limit = 100): Promise<any[]> {
    const db = this.firebaseAdmin.getFirestore();
    const snapshot = await db
      .collection('activity_logs')
      .orderBy('timestamp', 'desc')
      .limit(limit)
      .get();

    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));
  }

  private formatRelativeTime(dateString?: string): string {
    if (!dateString) return 'Sometime ago';
    const date = new Date(dateString);
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diffInSeconds < 60) return 'Just now';
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
    if (diffInSeconds < 86400)
      return `${Math.floor(diffInSeconds / 3600)}h ago`;
    return `${Math.floor(diffInSeconds / 86400)}d ago`;
  }
}
