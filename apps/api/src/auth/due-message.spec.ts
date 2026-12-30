import type { StrategyEntry } from '@repo/types';
import { generateVAPIDKeys } from 'web-push';
import type { FirebaseAdminService } from '../common/services/firebase-admin.service';
import { todayInIndia } from '../finance/loan-terms';
import { FakeFirestore } from '../testing/fake-firestore';
import { NotificationsService } from './notifications.service';
import { dueMessage, type DueSources } from './due-message';

const make = (sources: object, today = '2026-12-10') =>
  dueMessage(
    {
      expiries: [],
      lendings: [],
      entries: [],
      yearly: [],
      loans: [],
      ...sources,
    } as DueSources,
    new Date(`${today}T05:30:00Z`),
    today,
  );
const bill = (dueDay: number, extra: Partial<StrategyEntry> = {}) => ({
  id: 'b',
  type: 'outflow',
  amount: '1',
  description: 'Rent',
  dueDay,
  ...extra,
});
const inTwoDays = '2026-12-12';

describe('daily reminder', () => {
  it('is quiet when nothing is due', () => {
    expect(make({})).toBeNull();
    for (const entry of [
      bill(11),
      bill(9),
      bill(10, { paidFor: '2026-12' }),
      bill(10, { isMonthly: false }),
      bill(10, { type: 'income' }),
      bill(10, { dueDay: null }),
    ]) {
      expect(make({ entries: [entry] })).toBeNull();
    }
  });

  it('announces a bill two days ahead and on the day', () => {
    expect(make({ entries: [bill(12)] })).toEqual({
      title: 'Bill due soon',
      body: 'Rent is due in 2 days.',
      url: '/plans?tab=Monthly',
    });
    expect(make({ entries: [bill(10, { paidFor: '2026-11' })] })?.body).toBe(
      'Rent is due today.',
    );
  });

  it('knows short months and the next month', () => {
    const due = (day: number, today: string, extra = {}) =>
      make({ entries: [bill(day, extra)] }, today)?.body;
    expect(due(31, '2027-02-28')).toBe('Rent is due today.');
    expect(due(30, '2027-02-26')).toBe('Rent is due in 2 days.');
    expect(due(31, '2027-02-27')).toBeUndefined();
    // Paid in December, due again on 1 January.
    expect(due(1, '2026-12-30', { paidFor: '2026-12' })).toBe(
      'Rent is due in 2 days.',
    );
  });

  it('announces an EMI only while the loan runs', () => {
    const entries = [bill(12, { loanId: 'l' })];
    const loan = { id: 'l', balance: -5 };
    expect(make({ entries, loans: [loan] })).not.toBeNull();
    for (const loans of [
      [],
      [{ ...loan, balance: 0 }],
      [{ ...loan, isClosed: true }],
      [{ ...loan, deletedAt: 'x' }],
    ]) {
      expect(make({ entries, loans })).toBeNull();
    }
  });

  it('puts everything into one message', () => {
    const message = make({
      entries: [bill(12)],
      expiries: [
        { name: 'Passport', expiryDate: inTwoDays },
        { name: 'Old', expiryDate: '2026-12-01' },
        { name: 'Gone', expiryDate: inTwoDays, deletedAt: 'x' },
      ],
      lendings: [
        {
          person: 'Asha',
          direction: 'lent',
          amount: 5,
          returned: 0,
          dueDate: inTwoDays,
        },
        {
          person: 'Ravi',
          direction: 'borrowed',
          amount: 5,
          returned: 5,
          dueDate: inTwoDays,
        },
      ],
    });
    expect(message).toEqual({
      title: '3 things are due soon',
      body: 'Rent is due in 2 days. Passport runs out in the next 3 days. And 1 more.',
      url: '/dashboard',
    });
  });

  it('announces yearly bills on the 1st of their month', () => {
    const yearly = [
      { title: 'Car insurance', month: 5 },
      { title: 'Other', month: 6 },
    ];
    expect(make({ yearly }, '2026-05-01')).toEqual({
      title: 'Yearly bill this month',
      body: 'Car insurance is due this month.',
      url: '/plans?tab=Yearly',
    });
    expect(make({ yearly }, '2026-05-02')).toBeNull();
  });
});

it('sends each person one message a day from their own data', async () => {
  const { publicKey, privateKey } = generateVAPIDKeys();
  process.env.VAPID_PUBLIC_KEY = publicKey;
  process.env.VAPID_PRIVATE_KEY = privateKey;
  const db = new FakeFirestore();
  const service = new NotificationsService({
    getFirestore: () => db,
  } as unknown as FirebaseAdminService);
  const send = jest
    .spyOn(service, 'sendNotification')
    .mockResolvedValue({ success: true });
  const dueDay = Number(todayInIndia().slice(8));
  for (const id of ['a', 'b']) {
    await db
      .collection('users')
      .doc(id)
      .set({ notificationsEnabled: true, pushSubscription: { endpoint: 'x' } });
    await db
      .collection('strategies')
      .doc(id)
      .set({
        entries: [
          bill(dueDay, { description: `Rent ${id}` }),
          bill(dueDay, { description: 'EMI', loanId: 'loan-a' }),
        ],
      });
  }
  // Only the first person has this loan.
  await db
    .collection('accounts')
    .doc('loan-a')
    .set({ userId: 'a', type: 'debt', balance: -100 });
  await service.dispatchDailyNotifications();
  await service.dispatchDailyNotifications();
  const sent = send.mock.calls.map(([user, message]) => [user, message.body]);
  expect(sent.sort()).toEqual([
    ['a', expect.stringMatching(/^Rent a is due today. EMI is due today/)],
    ['b', expect.stringMatching(/^Rent b is due today/)],
  ]);
  expect(sent[1]?.[1]).not.toContain('EMI');
});
