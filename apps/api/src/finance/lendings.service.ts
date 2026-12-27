import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Lending } from '@repo/types';
import { ActivityLogService } from '../common/services/activity-log.service';
import { FirebaseAdminService } from '../common/services/firebase-admin.service';
import { parseAmount, parseDate, parseText, pick } from '../common/validation';

const EDITABLE_FIELDS = [
  'person',
  'direction',
  'amount',
  'returned',
  'date',
  'dueDate',
  'note',
] as const;

/** Money given to or taken from people. It does not change any balance. */
@Injectable()
export class LendingsService {
  constructor(
    private readonly firebase: FirebaseAdminService,
    private readonly activityLogService: ActivityLogService,
  ) {}

  private get collection() {
    return this.firebase.getFirestore().collection('lendings');
  }

  async findAll(userId: string): Promise<Lending[]> {
    const snapshot = await this.collection.where('userId', '==', userId).get();
    return snapshot.docs
      .map((doc) => ({ ...doc.data(), id: doc.id }) as Lending)
      .filter((lending) => !lending.deletedAt);
  }

  private async findOne(userId: string, id: string): Promise<Lending> {
    const doc = await this.collection.doc(id).get();
    const lending = { ...doc.data(), id: doc.id } as Lending;
    if (!doc.exists || lending.userId !== userId || lending.deletedAt) {
      throw new NotFoundException('Entry not found');
    }
    return lending;
  }

  /** Keeps only editable fields and checks every value that is present. */
  private sanitize(data: Partial<Lending>): Partial<Lending> {
    const clean = pick(data, EDITABLE_FIELDS);
    if (clean.person !== undefined) {
      clean.person = parseText(clean.person, 'Name', 100);
    }
    if (
      clean.direction !== undefined &&
      !['lent', 'borrowed'].includes(clean.direction)
    ) {
      throw new BadRequestException('Choose lent or borrowed');
    }
    if (clean.amount !== undefined) {
      clean.amount = parseAmount(clean.amount, 'Amount', { min: 1 });
    }
    if (clean.returned !== undefined) {
      clean.returned = parseAmount(clean.returned, 'Paid back', { min: 0 });
    }
    if (clean.date !== undefined) parseDate(clean.date, 'Date');
    if (clean.dueDate) parseDate(clean.dueDate, 'Due date');
    else if (clean.dueDate !== undefined) clean.dueDate = null;
    if (clean.note) clean.note = parseText(clean.note, 'Note', 200);
    else if (clean.note !== undefined) clean.note = '';
    return clean;
  }

  private assertReturned(amount: number, returned: number): void {
    if (returned > amount) {
      throw new BadRequestException(
        'The amount paid back cannot be more than the total',
      );
    }
  }

  async create(userId: string, input: Partial<Lending>): Promise<Lending> {
    const now = new Date().toISOString();
    const clean = this.sanitize({
      ...input,
      // Missing values must be reported, not skipped.
      person: input.person ?? '',
      amount: input.amount ?? 0,
      direction: input.direction ?? 'lent',
      returned: input.returned ?? 0,
      date: input.date ?? now,
      dueDate: input.dueDate ?? null,
    });
    this.assertReturned(clean.amount ?? 0, clean.returned ?? 0);
    const ref = this.collection.doc();
    const data = { ...clean, userId, createdAt: now, deletedAt: null };
    await ref.set(data);
    const created = { ...data, id: ref.id } as Lending;
    await this.log(userId, 'create', created, 'Added');
    return created;
  }

  async update(
    userId: string,
    id: string,
    input: Partial<Lending>,
  ): Promise<Lending> {
    const current = await this.findOne(userId, id);
    const clean = this.sanitize(input);
    this.assertReturned(
      clean.amount ?? current.amount,
      clean.returned ?? current.returned,
    );
    if (Object.keys(clean).length > 0) {
      await this.collection.doc(id).update(clean);
    }
    const updated = { ...current, ...clean };
    await this.log(userId, 'update', updated, 'Updated');
    return updated;
  }

  async remove(userId: string, id: string): Promise<void> {
    const current = await this.findOne(userId, id);
    await this.collection
      .doc(id)
      .update({ deletedAt: new Date().toISOString() });
    await this.log(userId, 'delete', current, 'Deleted');
  }

  private log(
    userId: string,
    action: 'create' | 'update' | 'delete',
    lending: Lending,
    word: string,
  ) {
    return this.activityLogService.logActivity({
      userId,
      action,
      entityType: 'lending',
      entityId: lending.id,
      description: `${word} ${lending.direction} money: ${lending.person}`,
    });
  }
}
