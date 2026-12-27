import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { Category } from '@repo/types';
import { FirebaseAdminService } from '../common/services/firebase-admin.service';
import { ActivityLogService } from '../common/services/activity-log.service';
import { parseId, parseText, pick } from '../common/validation';

const EDITABLE_FIELDS = [
  'name',
  'color',
  'type',
  'parentType',
  'icon',
] as const;

@Injectable()
export class CategoriesService {
  private readonly collectionName = 'categories';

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

  async findAll(userId: string): Promise<Category[]> {
    const snapshot = await this.collection.where('userId', '==', userId).get();
    return snapshot.docs
      .map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<Category, 'id'>),
      }))
      .filter((category) => !category.deletedAt);
  }

  async findOne(id: string, userId?: string): Promise<Category | null> {
    const doc = await this.collection.doc(id).get();
    if (!doc.exists) return null;
    const data = { id: doc.id, ...(doc.data() as Omit<Category, 'id'>) };
    if (userId && data.userId !== userId) {
      throw new ForbiddenException('Access denied to this category');
    }
    return data;
  }

  async create(category: Partial<Category>): Promise<Category> {
    const data = {
      ...pick(category, EDITABLE_FIELDS),
      name: parseText(category.name, 'Category name', 60),
      ...(category.icon !== undefined && {
        icon: parseId(category.icon, 'Icon'),
      }),
      userId: category.userId,
      deletedAt: null,
    };
    const doc = await this.collection.add(data);
    const result = { ...data, id: doc.id } as Category;

    // Log activity
    await this.activityLogService.logActivity({
      userId: result.userId,
      action: 'create',
      entityType: 'category',
      entityId: doc.id,
      description: `Created category: ${result.name}`,
    });

    return result;
  }

  async update(
    id: string,
    category: Partial<Category>,
    userId?: string,
  ): Promise<Category> {
    const currentCategory = await this.findOne(id, userId);
    if (!currentCategory) {
      throw new NotFoundException(`Category with ID ${id} not found.`);
    }

    const sanitizedCategory = pick(category, EDITABLE_FIELDS);
    if (sanitizedCategory.name !== undefined) {
      sanitizedCategory.name = parseText(
        sanitizedCategory.name,
        'Category name',
        60,
      );
    }

    if (sanitizedCategory.icon !== undefined) {
      sanitizedCategory.icon = parseId(sanitizedCategory.icon, 'Icon');
    }

    if (Object.keys(sanitizedCategory).length > 0) {
      await this.collection.doc(id).update(sanitizedCategory);
    }
    const updatedCategory = { ...currentCategory, ...sanitizedCategory };

    // Log activity
    await this.activityLogService.logActivity({
      userId: updatedCategory.userId,
      action: 'update',
      entityType: 'category',
      entityId: id,
      description: `Updated category: ${updatedCategory.name}`,
      previousState: currentCategory,
      newState: updatedCategory,
    });

    return updatedCategory;
  }

  async remove(id: string, userId?: string): Promise<void> {
    const category = await this.findOne(id, userId);
    if (!category) {
      throw new NotFoundException(`Category with ID ${id} not found.`);
    }

    // Archived, not erased, so past entries keep their category.
    await this.collection.doc(id).update({
      deletedAt: new Date().toISOString(),
    });

    // Log activity
    await this.activityLogService.logActivity({
      userId: category.userId,
      action: 'delete',
      entityType: 'category',
      entityId: id,
      description: `Deleted category: ${category.name}`,
    });
  }
}
