import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { AssetClass, ActivityType } from '@repo/types';
import { FirebaseAdminService } from '../common/services/firebase-admin.service';
import { ActivityLogService } from '../common/services/activity-log.service';
import { parseText, pick } from '../common/validation';

const EDITABLE_FIELDS = ['name', 'color'] as const;

@Injectable()
export class AssetClassesService {
  private readonly collectionName = 'asset_classes';
  private readonly accountsCollection = 'accounts';

  constructor(
    private readonly firebase: FirebaseAdminService,
    private readonly activityLogService: ActivityLogService,
  ) {}

  private get db() {
    return this.firebase.getFirestore();
  }

  private get collection() {
    return this.db.collection(this.collectionName);
  }

  async findAll(userId: string): Promise<AssetClass[]> {
    const snapshot = await this.collection.where('userId', '==', userId).get();
    return snapshot.docs
      .map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<AssetClass, 'id'>),
      }))
      .filter((assetClass) => !assetClass.deletedAt);
  }

  async create(assetClass: Partial<AssetClass>): Promise<AssetClass> {
    const docRef = await this.collection.add({
      ...pick(assetClass, EDITABLE_FIELDS),
      name: parseText(assetClass.name, 'Asset type name', 60),
      userId: assetClass.userId,
      deletedAt: null,
    });
    const doc = await docRef.get();
    return { id: doc.id, ...(doc.data() as Omit<AssetClass, 'id'>) };
  }

  async update(
    id: string,
    assetClass: Partial<AssetClass>,
    userId?: string,
  ): Promise<AssetClass> {
    const docRef = this.collection.doc(id);
    const prevDoc = await docRef.get();
    if (!prevDoc.exists) {
      throw new NotFoundException(`Asset class with ID ${id} not found`);
    }

    const currentAssetClass = {
      id: prevDoc.id,
      ...prevDoc.data(),
    } as AssetClass;

    if (userId && currentAssetClass.userId !== userId) {
      throw new ForbiddenException('Access denied to this asset class');
    }

    const sanitizedAssetClass = pick(assetClass, EDITABLE_FIELDS);
    if (sanitizedAssetClass.name !== undefined) {
      sanitizedAssetClass.name = parseText(
        sanitizedAssetClass.name,
        'Asset type name',
        60,
      );
    }

    await docRef.update(sanitizedAssetClass);
    const doc = await docRef.get();
    const updatedAssetClass = {
      id: doc.id,
      ...(doc.data() as Omit<AssetClass, 'id'>),
    };

    // Log activity
    await this.activityLogService.logActivity({
      userId: updatedAssetClass.userId,
      action: 'update' as ActivityType,
      entityType: 'asset_class',
      entityId: id,
      description: `Updated asset class: ${updatedAssetClass.name}`,
      previousState: currentAssetClass,
      newState: updatedAssetClass,
    });

    return updatedAssetClass;
  }

  async remove(id: string, userId?: string): Promise<void> {
    const docRef = this.collection.doc(id);
    const prevDoc = await docRef.get();
    if (!prevDoc.exists) {
      throw new NotFoundException(`Asset class with ID ${id} not found`);
    }

    const currentAssetClass = prevDoc.data() as AssetClass;
    if (userId && currentAssetClass.userId !== userId) {
      throw new ForbiddenException('Access denied to this asset class');
    }

    // Check if any active account is using this asset class
    const accountsSnapshot = await this.db
      .collection(this.accountsCollection)
      .where('assetType', '==', id)
      .get();

    const activeAccounts = accountsSnapshot.docs.filter(
      (doc) => !(doc.data() as { deletedAt?: string | null }).deletedAt,
    );

    if (activeAccounts.length > 0) {
      throw new BadRequestException(
        'Cannot archive Asset Class: it is still associated with one or more active accounts. Please update those accounts first.',
      );
    }

    await this.collection.doc(id).update({
      deletedAt: new Date().toISOString(),
    });
  }
}
