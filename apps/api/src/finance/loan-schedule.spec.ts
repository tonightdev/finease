import { readFileSync } from 'fs';
import { join } from 'path';
import type { LoanChange, LoanSchedule } from '@repo/types';
import { dueAfter, dueUpTo, runLoan } from './loan-schedule';
import { todayInIndia } from './loan-terms';

const change = (
  date: string,
  kind: LoanChange['kind'],
  value: number,
): LoanChange => ({ id: `${date}-${kind}`, date, kind, value });

const loan = (extra: Partial<LoanSchedule> = {}): LoanSchedule => ({
  from: '2026-01-05',
  left: 100000,
  repaid: 50000,
  interest: 1000,
  rate: 12,
  emi: 10000,
  day: 5,
  first: '2026-02-05',
  fullFrom: '2026-02-05',
  daily: true,
  fromStart: false,
  changes: [],
  ...extra,
});

it('is the same in the API and the web app', () => {
  // The two apps only differ in quotes, line breaks and trailing commas.
  const read = (path: string) =>
    readFileSync(join(__dirname, path), 'utf8')
      .replace(/'/g, '"')
      .replace(/\s+/g, '')
      .replace(/,([)}\]])/g, '$1');
  expect(read('loan-schedule.ts')).toBe(
    read('../../../web/lib/loanSchedule.ts'),
  );
});

describe('due dates', () => {
  it.each([
    ['2026-01-04', 5, '2026-01-05'],
    ['2026-01-05', 5, '2026-02-05'],
    ['2026-12-26', 5, '2027-01-05'],
    ['2026-01-31', 31, '2026-02-28'],
    ['2026-02-28', 31, '2026-03-31'],
    ['2028-01-31', 30, '2028-02-29'],
  ])('after %s with day %i comes %s', (after, day, next) => {
    expect(dueAfter(after, day)).toBe(next);
  });

  it('finds the last one up to a day', () => {
    expect(dueUpTo('2026-01-05', 5)).toBe('2026-01-05');
    expect(dueUpTo('2026-01-04', 5)).toBe('2025-12-05');
    expect(dueUpTo('2026-03-30', 31)).toBe('2026-02-28');
  });

  it('uses the day in India', () => {
    expect(todayInIndia(new Date('2026-01-04T19:00:00Z'))).toBe('2026-01-05');
  });
});

describe('running a loan', () => {
  it('counts interest by the day and rounds to the rupee', () => {
    expect(runLoan(loan(), '2026-02-04')).toMatchObject({
      left: 100000,
      lastDue: null,
      nextDue: '2026-02-05',
    });
    // 100000 x 12% x 31 / 365 = 1019.18, then 91019 x 12% x 28 / 365 = 837.87
    const run = runLoan(loan(), '2026-03-05');
    expect(run.rows.map((r) => [r.interest, r.principal, r.left])).toEqual([
      [1019, 8981, 91019],
      [838, 9162, 81857],
    ]);
    expect(run).toMatchObject({
      repaid: 68143,
      interest: 2857,
      lastDue: '2026-03-05',
      nextDue: '2026-04-05',
      stuck: false,
    });
  });

  it('uses 366 days for an EMI in a leap year', () => {
    const run = runLoan(
      loan({
        from: '2027-12-05',
        first: '2028-01-05',
        fullFrom: '2028-01-05',
      }),
      '2028-01-05',
    );
    // 100000 x 12% x 31 / 366 = 1016.39
    expect(run.rows[0]?.interest).toBe(1016);
  });

  it('can take a twelfth of the yearly interest each month', () => {
    const run = runLoan(loan({ daily: false }), '2026-04-05');
    expect(run.rows.map((r) => r.interest)).toEqual([1000, 910, 819]);
  });

  it('only takes interest before the first full EMI', () => {
    const run = runLoan(
      loan({ from: '2026-01-20', fullFrom: '2026-03-05' }),
      '2026-03-05',
    );
    // 16 days of interest: 526.03
    expect(run.rows).toMatchObject([
      { kind: 'interest', paid: 526, principal: 0, left: 100000 },
      { kind: 'due', paid: 10000, interest: 921, left: 90921 },
    ]);
  });

  it('splits a month at a part payment and a new rate', () => {
    const run = runLoan(
      loan({
        changes: [
          change('2026-01-25', 'rate', 6),
          change('2026-01-15', 'payment', 40000),
        ],
      }),
      '2026-02-05',
    );
    // 10 days of 100000 at 12% (329), 10 of 60000 at 12% (197), 11 at 6% (108)
    expect(run.rows).toMatchObject([
      { kind: 'payment', principal: 40000, interest: 0, left: 60000 },
      { kind: 'rate', paid: 0, rate: 6 },
      { kind: 'due', interest: 634, principal: 9366, left: 50634 },
    ]);
  });

  it('counts a change on an EMI date after that EMI', () => {
    const run = runLoan(
      loan({
        changes: [
          change('2026-02-05', 'payment', 41019),
          change('2026-02-05', 'emi', 20000),
        ],
      }),
      '2026-03-05',
    );
    expect(run.rows.map((r) => [r.kind, r.paid, r.left])).toEqual([
      ['due', 10000, 91019],
      ['payment', 41019, 50000],
      ['emi', 0, 50000],
      ['due', 20000, 30460],
    ]);
  });

  it('ends at zero with a smaller last EMI', () => {
    const run = runLoan(loan());
    expect(run).toMatchObject({ left: 0, nextDue: null, stuck: false });
    expect(run.repaid).toBe(150000);
    expect(run.rows.at(-1)?.paid).toBeLessThan(10000);
  });

  it('still asks for the interest after an early payoff', () => {
    const run = runLoan(
      loan({ changes: [change('2026-01-15', 'payment', 500000)] }),
    );
    expect(run.rows).toMatchObject([
      { kind: 'payment', paid: 100000, left: 0 },
      { kind: 'due', paid: 329, left: 0 },
    ]);
  });

  it('says when a loan never ends', () => {
    const small = runLoan(loan({ emi: 500 }));
    expect(small).toMatchObject({ stuck: true, left: 100000 });
    expect(small.rows.length).toBeLessThan(20);
    // A higher EMI later on still ends it.
    expect(
      runLoan(loan({ emi: 500, changes: [change('2026-06-10', 'emi', 10000)] }))
        .stuck,
    ).toBe(false);
  });

  it('works without interest', () => {
    const run = runLoan(loan({ rate: 0 }));
    expect(run.rows).toHaveLength(10);
    expect(run.interest).toBe(1000);
  });

  it('tries out changes without keeping them', () => {
    const plan = loan();
    const once = runLoan(plan, undefined, [
      change('2026-01-05', 'payment', 50000),
    ]);
    expect(once.rows.filter((r) => r.kind === 'due').length).toBeLessThan(
      runLoan(plan).rows.length,
    );
    expect(plan.changes).toEqual([]);
  });
});
