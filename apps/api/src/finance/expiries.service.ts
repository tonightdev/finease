import * as admin from 'firebase-admin';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FirebaseAdminService } from '../common/services/firebase-admin.service';
import { Expiry, ActivityType } from '@repo/types';
import { ActivityLogService } from '../common/services/activity-log.service';
import { parseAmount, parseDate, parseText, pick } from '../common/validation';

const EDITABLE_FIELDS = [
  'name',
  'type',
  'expiryDate',
  'renewalAmount',
  'cover',
  'metadata',
] as const;

@Injectable()
export class ExpiriesService {
  private readonly collectionName = 'expiries';

  constructor(
    private readonly firebaseAdmin: FirebaseAdminService,
    private readonly activityLogService: ActivityLogService,
  ) {}

  private get collection(): admin.firestore.CollectionReference<Expiry> {
    return this.firebaseAdmin
      .getFirestore()
      .collection(
        this.collectionName,
      ) as admin.firestore.CollectionReference<Expiry>;
  }

  async getExpiries(userId: string): Promise<Expiry[]> {
    const snapshot = await this.collection.where('userId', '==', userId).get();
    return snapshot.docs
      .map((doc: admin.firestore.QueryDocumentSnapshot<Expiry>) => {
        const raw = doc.data() as unknown as Record<string, unknown>;
        const expiry: Expiry = {
          id: doc.id,
          userId: (raw.userId as string) || '',
          name: (raw.name as string) || '',
          type: (raw.type as 'policy' | 'document' | 'other') || 'other',
          expiryDate: (raw.expiryDate as string) || new Date().toISOString(),
          renewalAmount: Number(raw.renewalAmount || 0),
          cover: (raw.cover as Expiry['cover']) || null,
          metadata: (raw.metadata as Record<string, unknown>) || {},
          createdAt: (raw.createdAt as string) || new Date().toISOString(),
          deletedAt: (raw.deletedAt as string | null) || null,
        };
        return expiry;
      })
      .filter((expiry) => !expiry.deletedAt);
  }

  /** Keeps only editable fields and checks every value that is present. */
  private sanitize(data: Partial<Expiry>): Partial<Expiry> {
    const clean = pick(data, EDITABLE_FIELDS);
    if (clean.name !== undefined) clean.name = parseText(clean.name, 'Name');
    if (clean.expiryDate !== undefined) {
      parseDate(clean.expiryDate, 'Expiry date');
    }
    if (clean.renewalAmount !== undefined && clean.renewalAmount !== null) {
      clean.renewalAmount = parseAmount(clean.renewalAmount, 'Renewal amount', {
        min: 0,
      });
    }
    if (clean.type && !['policy', 'document', 'other'].includes(clean.type)) {
      throw new BadRequestException('Type must be policy, document or other');
    }
    if (clean.cover) {
      const { kind, amount } = clean.cover;
      if (!['term', 'life', 'health'].includes(kind)) {
        throw new BadRequestException('Cover must be term, life or health');
      }
      clean.cover = {
        kind,
        amount: parseAmount(amount, 'Cover amount', { min: 1 }),
      };
    }
    return clean;
  }

  async createExpiry(userId: string, input: Partial<Expiry>): Promise<Expiry> {
    parseText(input.name, 'Name');
    parseDate(input.expiryDate, 'Expiry date');
    const data = this.sanitize(input);
    const expiryRef = this.collection.doc();
    const now = new Date().toISOString();
    const newExpiry: Expiry = {
      id: expiryRef.id,
      userId,
      name: data.name ?? '',
      type: data.type ?? 'policy',
      expiryDate: data.expiryDate ?? now,
      renewalAmount: data.renewalAmount ?? 0,
      cover: data.cover ?? null,
      metadata: data.metadata ?? {},
      createdAt: now,
      deletedAt: null,
    };
    await expiryRef.set(newExpiry);
    return newExpiry;
  }

  async updateExpiry(
    userId: string,
    expiryId: string,
    data: Partial<Expiry>,
  ): Promise<Expiry> {
    const expiryRef = this.collection.doc(expiryId);
    const doc = await expiryRef.get();

    if (!doc.exists || doc.data()?.userId !== userId || doc.data()?.deletedAt) {
      throw new NotFoundException('Expiry not found');
    }

    const prevExpiry = this.mapDocToExpiry(doc);

    const clean = this.sanitize(data);
    if (Object.keys(clean).length > 0) {
      await expiryRef.update(clean);
    }
    const currentExpiry: Expiry = { ...prevExpiry, ...clean };

    // Log activity
    await this.activityLogService.logActivity({
      userId,
      action: 'update' as ActivityType,
      entityType: 'expiry',
      entityId: expiryId,
      description: `Updated expiry: ${currentExpiry.name}`,
      previousState: prevExpiry,
      newState: currentExpiry,
    });

    return currentExpiry;
  }

  private mapDocToExpiry(
    doc: admin.firestore.DocumentSnapshot<Expiry>,
  ): Expiry {
    const raw = doc.data() as unknown as Record<string, unknown>;
    return {
      id: doc.id,
      userId: (raw?.userId as string) || '',
      name: (raw?.name as string) || '',
      type: (raw?.type as 'policy' | 'document' | 'other') || 'other',
      expiryDate: (raw?.expiryDate as string) || new Date().toISOString(),
      renewalAmount: Number(raw?.renewalAmount || 0),
      cover: (raw?.cover as Expiry['cover']) || null,
      metadata: (raw?.metadata as Record<string, unknown>) || {},
      createdAt: (raw?.createdAt as string) || new Date().toISOString(),
      deletedAt: (raw?.deletedAt as string | null) || null,
    };
  }

  async deleteExpiry(
    userId: string,
    expiryId: string,
    hard = false,
  ): Promise<void> {
    const expiryRef = this.collection.doc(expiryId);
    const doc = await expiryRef.get();

    if (doc.exists && doc.data()?.userId === userId) {
      if (hard) {
        await expiryRef.delete();
      } else {
        await expiryRef.update({
          deletedAt: new Date().toISOString(),
        });
      }
    }
  }

  async getArchivedExpiries(userId: string): Promise<Expiry[]> {
    const snapshot = await this.collection.where('userId', '==', userId).get();

    return snapshot.docs
      .map((doc: admin.firestore.QueryDocumentSnapshot<Expiry>) => {
        return this.mapDocToExpiry(doc);
      })
      .filter((expiry) => !!expiry.deletedAt)
      .sort((a, b) => {
        const dateA = a.deletedAt ? new Date(a.deletedAt).getTime() : 0;
        const dateB = b.deletedAt ? new Date(b.deletedAt).getTime() : 0;
        return dateB - dateA;
      });
  }
}
