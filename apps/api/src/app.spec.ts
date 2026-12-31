import { Logger, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { FirebaseAdminService } from './common/services/firebase-admin.service';
import { FakeFirestore } from './testing/fake-firestore';

// Starts the whole API on an in-memory database and calls it over HTTP.
describe('API', () => {
  let app: INestApplication<Server>;
  let db: FakeFirestore;
  let visitor = 0;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-secret';
    process.env.CRON_SECRET = 'cron-secret';
    process.env.VAPID_PUBLIC_KEY = '';
    db = new FakeFirestore();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(FirebaseAdminService)
      .useValue({ getFirestore: () => db })
      .compile();
    app = moduleRef.createNestApplication<INestApplication<Server>>();
    configureApp(app);
    // One open server, so several requests can run at the same time.
    await app.listen(0);
  });

  afterAll(() => app.close());

  it('answers the local website only on a developer computer', async () => {
    const before = { ...process.env };
    const status = async (origin: string, env: NodeJS.ProcessEnv) => {
      process.env = { ...before, FRONTEND_URL: 'https://live.test', ...env };
      const moduleRef = await Test.createTestingModule({}).compile();
      const small = moduleRef.createNestApplication<INestApplication<Server>>();
      try {
        configureApp(small);
        await small.init();
        const res = await request(small.getHttpServer())
          .options('/')
          .set('Origin', origin)
          .set('Access-Control-Request-Method', 'GET');
        return res.headers['access-control-allow-origin'];
      } finally {
        await small.close();
        process.env = before;
      }
    };
    const local = 'http://localhost:3000';
    expect(await status(local, {})).toBe(local);
    expect(await status('http://localhost.evil.test', {})).toBeUndefined();
    expect(await status(local, { NODE_ENV: 'production' })).toBeUndefined();
    expect(await status(local, { VERCEL: '1' })).toBeUndefined();
    const live = 'https://live.test';
    expect(await status(live, { NODE_ENV: 'production' })).toBe(live);
  });

  type Method = 'get' | 'post' | 'put' | 'delete';
  const call = async (
    method: Method,
    path: string,
    options: { token?: string; body?: object; ip?: string } = {},
  ) => {
    const req = request(app.getHttpServer())
      [method](path)
      .set('x-forwarded-for', options.ip ?? '10.0.0.1');
    if (options.token) req.set('Authorization', `Bearer ${options.token}`);
    const res = await req.send(options.body);
    return { status: res.status, body: res.body as Record<string, any> };
  };

  async function newUser(role = 'user') {
    const ip = `10.1.0.${++visitor}`;
    const email = `person${visitor}@example.com`;
    const password = 'correct-horse';
    const { body } = await call('post', '/auth/signup', {
      body: { name: 'Person', email, password },
      ip,
    });
    const uid = (body.user as { id: string }).id;
    let token = body.token as string;
    if (role === 'admin') {
      await db.collection('users').doc(uid).update({ role });
      const login = await call('post', '/auth/login', {
        body: { email, password },
        ip,
      });
      token = login.body.token as string;
    }
    return { uid, token, email, password, ip };
  }

  it.each([
    ['get', '/finance/accounts'],
    ['get', '/finance/snapshots'],
    ['get', '/vault/items'],
    ['get', '/admin/users'],
    ['post', '/auth/notifications/dispatch-daily'],
  ] as const)('%s %s needs a login', async (method, path) => {
    expect((await call(method, path)).status).toBe(401);
  });

  it('sends safe headers with every answer', async () => {
    const { headers } = await request(app.getHttpServer()).get(
      '/finance/accounts',
    );
    expect(headers).toMatchObject({
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
    });
    expect(headers).not.toHaveProperty('x-powered-by');
  });

  it('only accepts public addresses for notifications', async () => {
    const { token } = await newUser();
    const keys = { p256dh: 'a', auth: 'b' };
    const add = async (endpoint: unknown) =>
      (
        await call('post', '/auth/notifications/subscribe', {
          token,
          body: { endpoint, keys },
        })
      ).status;
    for (const wrong of [
      'http://push.example.com/a',
      'https://localhost/a',
      'https://127.0.0.1/a',
      'https://[::1]/a',
      'https://2130706433/a',
      'https://metadata.google.internal/a',
      'https://push.example.com:8443/a',
      'nope',
      5,
    ]) {
      expect(await add(wrong)).toBe(400);
    }
    for (const right of [
      'https://fcm.googleapis.com/fcm/send/abc',
      'https://web.push.apple.com/abc',
      'https://updates.push.services.mozilla.com/wpush/v2/abc',
      'https://wns2-by3p.notify.windows.com/w/?token=abc',
    ]) {
      expect(await add(right)).toBe(201);
    }
  });

  it('no longer serves the open analytics route', async () => {
    const { uid } = await newUser();
    expect((await call('get', `/analytics/dashboard/${uid}`)).status).toBe(404);
  });

  describe('sign up and sign in', () => {
    it.each([
      ['a missing name', { name: ' ' }],
      ['a bad email', { email: 'nope' }],
      ['a short password', { password: 'short' }],
      ['no password', { password: undefined }],
    ])('rejects %s', async (_label, change) => {
      const res = await call('post', '/auth/signup', {
        body: {
          name: 'A',
          email: 'a@example.com',
          password: 'long-enough',
          ...change,
        },
        ip: '10.2.0.1',
      });
      expect(res.status).toBe(400);
    });

    it('treats email capitals as the same address', async () => {
      const { email, password, ip } = await newUser();
      const upper = email.toUpperCase();
      const login = await call('post', '/auth/login', {
        body: { email: ` ${upper} `, password },
        ip,
      });
      expect(login.status).toBe(201);
      expect(login.body.user).not.toHaveProperty('password');
      const again = await call('post', '/auth/signup', {
        body: { name: 'B', email: upper, password },
        ip,
      });
      expect(again.status).toBe(409);
    });

    it('still accepts an older account saved with capitals', async () => {
      const { uid, password } = await newUser();
      await db.collection('users').doc(uid).update({ email: 'Old@Mail.com' });
      const login = await call('post', '/auth/login', {
        body: { email: 'Old@Mail.com', password },
        ip: '10.2.0.2',
      });
      expect(login.status).toBe(201);
    });

    it('stops repeated password guesses', async () => {
      const { email } = await newUser();
      const statuses: number[] = [];
      for (let i = 0; i < 11; i++) {
        const res = await call('post', '/auth/login', {
          body: { email, password: 'wrong' },
          ip: '10.2.0.3',
        });
        statuses.push(res.status);
      }
      expect(statuses.slice(0, 10)).toEqual(Array(10).fill(401));
      expect(statuses[10]).toBe(429);
    });

    it('signs out every device after a password change', async () => {
      const { email, password, token, ip } = await newUser();
      expect((await call('get', '/finance/accounts', { token })).status).toBe(
        200,
      );
      const reset = await call('post', '/auth/reset-password', {
        body: { email, currentPassword: password, newPassword: 'new-password' },
        ip,
      });
      expect(reset.status).toBe(201);
      expect((await call('get', '/finance/accounts', { token })).status).toBe(
        401,
      );
    });
  });

  describe('sessions', () => {
    it('lists sessions without their tokens and can end one', async () => {
      const { email, password, token, ip } = await newUser();
      const other = await call('post', '/auth/login', {
        body: { email, password },
        ip,
      });
      const otherToken = other.body.token as string;
      const list = await call('get', '/auth/sessions', { token });
      const sessions = list.body as unknown as {
        id: string;
        isCurrent: boolean;
      }[];
      expect(JSON.stringify(sessions)).not.toContain(token);
      expect(sessions.filter((s) => s.isCurrent)).toHaveLength(1);

      const target = sessions.find((s) => !s.isCurrent);
      await call('post', '/auth/sessions/revoke', {
        token,
        body: { id: target?.id },
      });
      const after = await call('get', '/auth/sessions', { token: otherToken });
      expect(after.status).toBe(401);
      expect((await call('get', '/auth/sessions', { token })).status).toBe(200);
    });

    it('refreshes a session and retires the old token', async () => {
      const { token } = await newUser();
      const res = await call('post', '/auth/refresh', { body: { token } });
      expect(res.status).toBe(201);
      const fresh = res.body.token as string;
      expect(
        (await call('get', '/finance/accounts', { token: fresh })).status,
      ).toBe(200);
    });
  });

  describe('when something goes wrong', () => {
    afterEach(() => jest.restoreAllMocks());

    const away = () =>
      jest.spyOn(db, 'collection').mockImplementation(() => {
        throw Object.assign(new Error('UNAVAILABLE'), { code: 14 });
      });

    it('asks to try again, and signs nobody out, while the database is away', async () => {
      const { token } = await newUser();
      jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
      const spy = away();
      const open = await call('get', '/finance/accounts', { token });
      const refresh = await call('post', '/auth/refresh', { body: { token } });
      expect([open.status, refresh.status]).toEqual([503, 503]);
      expect(open.body.message).toMatch(/try again/);
      spy.mockRestore();
      expect((await call('get', '/finance/accounts', { token })).status).toBe(
        200,
      );
    });

    it.each([
      '/finance/accounts',
      '/finance/goals',
      '/finance/transactions',
      '/finance/expiries',
      '/finance/lendings',
      '/finance/categories',
      '/finance/yearly-expenses',
      '/finance/strategy/entries',
      '/auth/signup',
    ])('answers a request without data to %s with a reason', async (path) => {
      const { token } = await newUser();
      expect((await call('post', path, { token })).status).toBe(400);
    });

    it('keeps every plan entry when several are saved at once', async () => {
      const { token } = await newUser();
      await Promise.all(
        ['a', 'b', 'c', 'd'].map((id) =>
          call('post', '/finance/strategy/entries', {
            token,
            body: { id, name: id, amount: 10 },
          }),
        ),
      );
      const { body } = await call('get', '/finance/strategy', { token });
      expect(body.entries).toHaveLength(4);
    });

    it('refuses a date with a mistyped year', async () => {
      const { token } = await newUser();
      const res = await call('post', '/finance/goals', {
        token,
        body: { name: 'Trip', targetAmount: 100, targetDate: '+020255-01-01' },
      });
      expect(res.status).toBe(400);
    });
  });

  it('keeps protected profile fields unchanged', async () => {
    const { token } = await newUser();
    const res = await call('put', '/finance/profile', {
      token,
      body: { displayName: 'New', role: 'admin', status: 'x', junk: 1 },
    });
    expect(res.body).toMatchObject({ displayName: 'New', role: 'user' });
    expect(res.body).not.toHaveProperty('junk');
    expect(res.body).not.toHaveProperty('password');
  });

  it('saves the widgets on Home and refuses broken ones', async () => {
    const { token } = await newUser();
    const save = (homeWidgets: unknown) =>
      call('put', '/finance/profile', {
        token,
        body: { preferences: { theme: 'dark', homeWidgets } },
      });
    const good = { order: ['split', 'milestone'], hidden: ['health'] };
    expect((await save(good)).status).toBe(200);
    const { body } = await call('get', '/finance/profile', { token });
    expect(body.preferences).toEqual({ theme: 'dark', homeWidgets: good });
    expect((await save({ order: 'split', hidden: [] })).status).toBe(400);
    expect((await save({ order: ['<b>'], hidden: [] })).status).toBe(400);
    expect((await save(null)).status).toBe(400);
  });

  it('saves an icon with a category and a goal, and checks it', async () => {
    const { token } = await newUser();
    const category = { name: 'Food', color: '#fff', icon: 'food' };
    const goal = {
      name: 'Car',
      targetAmount: 10,
      targetDate: '2030-01-01',
      icon: 'car',
    };
    for (const [path, item] of [
      ['/finance/categories', category],
      ['/finance/goals', goal],
    ] as const) {
      const made = await call('post', path, { token, body: item });
      expect(made.body.icon).toBe(item.icon);
      const id = made.body.id as string;
      const edit = (icon: string) =>
        call('put', `${path}/${id}`, { token, body: { icon } });
      expect((await edit('home')).body.icon).toBe('home');
      expect((await edit('<script>')).status).toBe(400);
      // Without an icon the name decides, so it stays optional.
      const plain = await call('post', path, {
        token,
        body: { ...item, icon: undefined },
      });
      expect(plain.status).toBe(201);
    }
  });

  it('checks the other preferences', async () => {
    const { token } = await newUser();
    const save = async (preferences: object) =>
      (await call('put', '/finance/profile', { token, body: { preferences } }))
        .status;
    expect(await save({ inflation: 6, healthCoverTarget: 5e5 })).toBe(200);
    expect(await save({ inflation: null })).toBe(200);
    expect(await save({ inflation: 51 })).toBe(400);
    expect(await save({ inflation: 'lots' })).toBe(400);
    expect(await save({ healthCoverTarget: -1 })).toBe(400);
  });

  it('saves the rate and payment of a loan, and can clear them', async () => {
    const { token } = await newUser();
    const loan = await call('post', '/finance/accounts', {
      token,
      body: {
        name: 'Home',
        type: 'debt',
        initialAmount: 1000,
        interestRate: 8.5,
        emi: 20,
      },
    });
    expect(loan.body).toMatchObject({ interestRate: 8.5, emi: 20 });
    const edit = (body: object) =>
      call('put', `/finance/accounts/${loan.body.id}`, { token, body });
    expect((await edit({ interestRate: 101 })).status).toBe(400);
    expect((await edit({ emi: -1 })).status).toBe(400);
    const cleared = await edit({ interestRate: null, emi: null });
    expect(cleared.body).toMatchObject({
      interestRate: null,
      emi: null,
      balance: -1000,
    });
  });

  it('checks the EMI day of a loan', async () => {
    const { token } = await newUser();
    const add = (emiDay: unknown) =>
      call('post', '/finance/accounts', {
        token,
        body: { name: 'Home', type: 'debt', initialAmount: 1000, emiDay },
      });
    expect((await add(5)).body).toMatchObject({ emiDay: 5 });
    for (const wrong of [0, 32, 1.5, 'x']) {
      expect((await add(wrong)).status).toBe(400);
    }
  });

  it('saves and checks the cover of a policy', async () => {
    const { token } = await newUser();
    const add = (cover?: unknown) =>
      call('post', '/finance/expiries', {
        token,
        body: { name: 'Term plan', expiryDate: '2030-01-01', cover },
      });
    const cover = { kind: 'term', amount: 1e7 };
    const made = await add({ ...cover, junk: 1 });
    expect(made.body.cover).toEqual(cover);
    const list = await call('get', '/finance/expiries', { token });
    expect((list.body as unknown as object[])[0]).toMatchObject({ cover });
    expect((await add()).body.cover).toBeNull();
    expect((await add({ kind: 'pet', amount: 5 })).status).toBe(400);
    expect((await add({ kind: 'life', amount: 0 })).status).toBe(400);
    const cleared = await call('put', `/finance/expiries/${made.body.id}`, {
      token,
      body: { cover: null },
    });
    expect(cleared.body.cover).toBeNull();
  });

  describe('lent and borrowed', () => {
    const entry = { person: 'Asha', direction: 'lent', amount: 5000 };

    it('adds, pays back and deletes an entry', async () => {
      const { token } = await newUser();
      const made = await call('post', '/finance/lendings', {
        token,
        body: { ...entry, dueDate: '2030-01-01', userId: 'other' },
      });
      expect(made.status).toBe(201);
      expect(made.body).toMatchObject({ ...entry, returned: 0 });
      const path = `/finance/lendings/${made.body.id}`;
      const paid = await call('put', path, { token, body: { returned: 5000 } });
      expect(paid.body.returned).toBe(5000);
      expect(
        (await call('put', path, { token, body: { returned: 5001 } })).status,
      ).toBe(400);
      expect(
        (await call('put', path, { token, body: { amount: 10 } })).status,
      ).toBe(400);
      expect((await call('delete', path, { token })).status).toBe(200);
      const list = await call('get', '/finance/lendings', { token });
      expect(list.body).toEqual([]);
    });

    it('refuses incomplete entries and other people', async () => {
      const mine = await newUser();
      const other = await newUser();
      const add = async (body: object) =>
        (await call('post', '/finance/lendings', { token: mine.token, body }))
          .status;
      expect(await add({ ...entry, person: ' ' })).toBe(400);
      expect(await add({ ...entry, amount: undefined })).toBe(400);
      expect(await add({ ...entry, direction: 'gift' })).toBe(400);
      expect(await add({ ...entry, dueDate: 'soon' })).toBe(400);
      const made = await call('post', '/finance/lendings', {
        token: mine.token,
        body: entry,
      });
      const path = `/finance/lendings/${made.body.id}`;
      const { token } = other;
      expect(
        (await call('put', path, { token, body: { amount: 1 } })).status,
      ).toBe(404);
      expect((await call('delete', path, { token })).status).toBe(404);
      expect((await call('get', '/finance/lendings', { token })).body).toEqual(
        [],
      );
      expect((await call('get', '/finance/lendings')).status).toBe(401);
    });
  });

  describe('money routes', () => {
    it('runs a full account, pulse and undo cycle', async () => {
      const { token } = await newUser();
      const post = (path: string, body: object) =>
        call('post', path, { token, body });
      const account = await post('/finance/accounts', {
        name: 'Bank',
        type: 'bank',
        balance: 1000,
      });
      expect(account.status).toBe(201);
      const accountId = account.body.id as string;
      const pulse = await post('/finance/accounts/batch-sync', {
        accounts: [{ accountId, balance: 1500 }],
      });
      expect(pulse.body.snapshot).toMatchObject({
        netWorth: 1500,
        netWorthDelta: 500,
      });
      const id = (pulse.body.snapshot as { id: string }).id;
      await call('delete', `/finance/snapshots/${id}`, { token });
      const list = await call('get', '/finance/accounts', { token });
      expect(list.body).toMatchObject([{ balance: 1000 }]);
      expect((await call('get', '/finance/debrief', { token })).status).toBe(
        200,
      );
    });

    it.each([
      ['/finance/accounts', { name: '', type: 'bank' }],
      ['/finance/accounts', { name: 'A', type: 'rocket' }],
      ['/finance/accounts', { name: 'A', type: 'bank', balance: 'abc' }],
      [
        '/finance/goals',
        { name: 'A', targetAmount: 0, targetDate: '2027-01-01' },
      ],
      ['/finance/goals', { name: 'A', targetAmount: 5, targetDate: '' }],
      ['/finance/expiries', { name: 'A', expiryDate: 'soon' }],
      ['/finance/yearly-expenses', { title: 'A', yearlyAmount: -1 }],
      ['/finance/categories', { name: ' ' }],
      ['/finance/asset-classes', { color: '#fff' }],
      ['/finance/simulations', {}],
      ['/finance/accounts/batch-sync', { accounts: [] }],
      ['/vault/items', { title: 'A', encryptedPassword: 5, iv: 'x' }],
    ])('rejects bad data sent to %s: %j', async (path, body) => {
      const { token } = await newUser();
      expect((await call('post', path, { token, body })).status).toBe(400);
    });

    it("cannot read or change another user's records", async () => {
      const owner = await newUser();
      const other = await newUser();
      const make = async (path: string, body: object) =>
        (await call('post', path, { token: owner.token, body })).body
          .id as string;
      const account = await make('/finance/accounts', {
        name: 'Secret bank',
        type: 'bank',
        balance: 1,
      });
      const expiry = await make('/finance/expiries', {
        name: 'Policy',
        expiryDate: '2027-01-01',
      });
      const attempts = await Promise.all([
        call('put', `/finance/accounts/${account}`, {
          token: other.token,
          body: { name: 'x' },
        }),
        call('put', `/finance/expiries/${expiry}`, {
          token: other.token,
          body: { name: 'x' },
        }),
      ]);
      expect(attempts.map((a) => a.status)).toEqual([403, 404]);

      const linked = await call('post', '/finance/yearly-expenses', {
        token: other.token,
        body: { title: 'A', yearlyAmount: 5, accountId: account },
      });
      expect(JSON.stringify(linked.body)).not.toContain('Secret bank');
    });

    it('cannot move an expiry to another user', async () => {
      const { token, uid } = await newUser();
      const { body } = await call('post', '/finance/expiries', {
        token,
        body: { name: 'Policy', expiryDate: '2027-01-01' },
      });
      const res = await call('put', `/finance/expiries/${body.id as string}`, {
        token,
        body: { name: 'Policy 2', userId: 'someone-else' },
      });
      expect(res.body).toMatchObject({ name: 'Policy 2', userId: uid });
    });
  });

  it('keeps bills in the plan and follows the EMI of a linked loan', async () => {
    const { token } = await newUser();
    const other = await newUser();
    const post = (path: string, body: object, as = token) =>
      call('post', path, { token: as, body });
    const put = (id: string, body: object, as = token) =>
      call('put', `/finance/strategy/entries/${id}`, { token: as, body });
    const entry = async (id: string) => {
      const { body } = await call('get', '/finance/strategy', { token });
      return (body.entries as Record<string, unknown>[]).find(
        (e) => e.id === id,
      );
    };
    const bill = {
      id: 'rent',
      type: 'outflow',
      amount: '20000',
      isMonthly: true,
      description: 'Rent',
      accountId: 'a',
      accountName: 'HDFC',
    };
    // Entries without a due day are stored exactly as before.
    await post('/finance/strategy/entries', bill);
    expect(await entry('rent')).toEqual(bill);

    // Fields that are not known are left out, wrong values are refused.
    expect((await put('rent', { dueDay: 5, isAdmin: true })).status).toBe(200);
    expect(await entry('rent')).toEqual({ ...bill, dueDay: 5 });
    for (const wrong of [
      { dueDay: 0 },
      { dueDay: 32 },
      { dueDay: 1.5 },
      { paidFor: '2026-13' },
      { paidFor: 5 },
      { type: 'other' },
      { description: { a: 1 } },
      { amount: -1 },
      { loanId: 'nothing' },
    ]) {
      expect((await put('rent', wrong)).status).toBe(400);
    }
    await put('rent', { paidFor: '2026-12' });
    expect(await entry('rent')).toMatchObject({ paidFor: '2026-12' });
    await put('rent', { description: 'Home rent' });
    expect(await entry('rent')).toMatchObject({
      dueDay: 5,
      paidFor: '2026-12',
    });
    // Only money that goes out each month is a bill.
    await put('rent', { isMonthly: false });
    expect(await entry('rent')).toEqual({
      ...bill,
      description: 'Home rent',
      isMonthly: false,
    });

    const loan = {
      name: 'Home loan',
      type: 'debt',
      balance: -1000000,
      interestRate: 9,
      emi: 12000,
      emiDay: 7,
    };
    const mine = (await post('/finance/accounts', loan)).body.id as string;
    const theirs = (await post('/finance/accounts', loan, other.token)).body
      .id as string;
    await post('/finance/strategy/entries', { ...bill, id: 'emi' });
    expect((await put('emi', { loanId: theirs })).status).toBe(400);
    expect((await put('emi', { loanId: mine })).status).toBe(200);
    const linked = { loanId: mine, amount: '12000', dueDay: 7 };
    expect(await entry('emi')).toMatchObject(linked);
    // The amount cannot be changed here while the loan decides it.
    await put('emi', { amount: '1', dueDay: 1, description: 'EMI' });
    expect(await entry('emi')).toMatchObject({ ...linked, description: 'EMI' });
    const change = await call('put', `/finance/accounts/${mine}`, {
      token,
      body: { emi: 15000, emiDay: 9 },
    });
    expect(change.status).toBe(200);
    expect(await entry('emi')).toMatchObject({ amount: '15000', dueDay: 9 });
    // A loan is linked once, so its EMI is never counted twice.
    await post('/finance/strategy/entries', {
      ...bill,
      id: 'emi2',
      loanId: mine,
    });
    expect((await entry('emi'))?.loanId).toBeNull();
    expect(await entry('emi2')).toMatchObject({ amount: '15000', dueDay: 9 });
    await put('emi2', { loanId: null, amount: '16000' });
    expect(await entry('emi2')).toMatchObject({ amount: '16000', dueDay: 9 });
  });

  it('keeps the plan transfer right when yearly bills change', async () => {
    const { token } = await newUser();
    const other = await newUser();
    const post = async (path: string, body: object) =>
      (await call('post', path, { token, body })).body.id as string;
    const bank = (name: string) =>
      post('/finance/accounts', { name, type: 'bank', balance: 1 });
    const [a, b] = [await bank('A'), await bank('B')];
    for (const id of [a, b]) {
      await post('/finance/strategy/entries', {
        id: `yearly-transfer-${id}`,
        type: 'transfer',
        amount: '0',
        toAccountId: id,
      });
    }
    const amounts = async () => {
      const { body } = await call('get', '/finance/strategy', { token });
      return (body.entries as { id: string; amount: string }[]).map((e) => [
        e.id === `yearly-transfer-${a}` ? 'A' : 'B',
        e.amount,
      ]);
    };
    const bill = (yearlyAmount: number, accountId = a) =>
      post('/finance/yearly-expenses', { title: 'X', yearlyAmount, accountId });
    const put = (id: string, body: object, as = token) =>
      call('put', `/finance/yearly-expenses/${id}`, { token: as, body });

    // Saved at the same time, and still both are counted.
    const [one, two] = await Promise.all([bill(1200), bill(2400)]);
    expect(await amounts()).toEqual([
      ['A', '300'],
      ['B', '0'],
    ]);
    await Promise.all([
      put(one, { yearlyAmount: 12000 }),
      put(two, { yearlyAmount: 6000 }),
    ]);
    expect((await amounts())[0]).toEqual(['A', '1500']);

    const moved = await put(two, { accountId: b, title: 'Moved' });
    expect(moved.body).toMatchObject({
      id: two,
      title: 'Moved',
      yearlyAmount: 6000,
      accountName: 'B',
    });
    expect(await amounts()).toEqual([
      ['A', '1000'],
      ['B', '500'],
    ]);

    expect((await put(one, { yearlyAmount: 1 }, other.token)).status).toBe(404);
    expect((await put('nothing', { yearlyAmount: 1 })).status).toBe(404);
    const remove = (id: string, query = '') =>
      call('delete', `/finance/yearly-expenses/${id}${query}`, { token });
    await remove(one);
    expect(await amounts()).toEqual([['B', '500']]);
    expect((await put(one, { yearlyAmount: 1 })).status).toBe(404);
    expect((await remove(two, '?hard=true')).status).toBe(200);
    expect(await amounts()).toEqual([]);
    const list = await call('get', '/finance/yearly-expenses', { token });
    expect(list.body).toEqual([]);
  });

  it('saves the parts of a simulation and refuses broken ones', async () => {
    const { token } = await newUser();
    const { body } = await call('post', '/finance/simulations', {
      token,
      body: { name: 'New car' },
    });
    expect(body).toMatchObject({ accounts: [], expenses: [] });
    const put = (data: object) =>
      call('put', `/finance/simulations/${body.id as string}`, {
        token,
        body: data,
      });
    const account = { id: 'a1', name: 'Savings', balance: 5000.5 };
    const expense = { id: 'e1', name: 'Tyres', amount: 900, accountId: 'a1' };

    const saved = await put({
      accounts: [{ ...account, extra: 1 }],
      expenses: [expense, { ...expense, id: 'e2', accountId: '' }],
      status: 'completed',
    });
    expect(saved.status).toBe(200);
    expect(saved.body.accounts).toEqual([account]);
    expect(saved.body.expenses).toMatchObject([
      { accountId: 'a1', isPaid: false },
      { accountId: '' },
    ]);

    const broken = [
      { accounts: 'none' },
      { accounts: [null] },
      { accounts: [{ ...account, name: ' ' }] },
      { accounts: [{ ...account, balance: 'abc' }] },
      { accounts: [{ ...account, balance: -1 }] },
      { accounts: [{ ...account, balance: 1e13 }] },
      { accounts: [{ ...account, id: undefined }] },
      { expenses: [{ ...expense, amount: null }] },
      { expenses: [{ ...expense, amount: -5 }] },
      { status: 'paused' },
      { name: '' },
    ];
    for (const data of broken) expect((await put(data)).status).toBe(400);
  });

  it('does not overwrite an existing vault', async () => {
    const { token } = await newUser();
    const body = { vaultSalt: 's', passwordVerifier: 'p', verifierIv: 'i' };
    expect((await call('post', '/vault/setup', { token, body })).status).toBe(
      201,
    );
    expect((await call('post', '/vault/setup', { token, body })).status).toBe(
      409,
    );
  });

  describe('admin and scheduled jobs', () => {
    it('keeps ordinary users out', async () => {
      const { token } = await newUser();
      for (const [method, path] of [
        ['get', '/admin/users'],
        ['post', '/auth/notifications/dispatch-daily'],
      ] as const) {
        expect((await call(method, path, { token })).status).toBe(403);
      }
    });

    it('only purges deleted items from known collections', async () => {
      const { token } = await newUser('admin');
      const user = await newUser();
      const { body } = await call('post', '/finance/accounts', {
        token: user.token,
        body: { name: 'Live', type: 'bank' },
      });
      const id = body.id as string;
      const purge = (path: string) =>
        call('delete', `/admin/purge/${path}`, { token });
      expect((await purge(`users/${user.uid}`)).status).toBe(400);
      expect((await purge(`accounts/${id}`)).status).toBe(400);
      await call('delete', `/finance/accounts/${id}`, { token: user.token });
      expect((await purge(`accounts/${id}`)).status).toBe(200);
    });

    it('signs out a deactivated user and blocks new logins', async () => {
      const { token } = await newUser('admin');
      const user = await newUser();
      await call('put', `/admin/users/${user.uid}`, {
        token,
        body: { status: 'inactive' },
      });
      const old = await call('get', '/finance/accounts', { token: user.token });
      expect(old.status).toBe(401);
      const login = await call('post', '/auth/login', {
        body: user,
        ip: user.ip,
      });
      expect(login.status).toBe(401);
    });

    it('runs the daily job only with the secret', async () => {
      const run = async (name: string, value: string) =>
        (
          await request(app.getHttpServer())
            .get('/auth/notifications/cron/daily')
            .set(name, value)
        ).status;
      expect(await run('x-cron-secret', 'pwa-sync')).toBe(401);
      expect(await run('x-vercel-cron', '1')).toBe(401);
      expect(await run('authorization', 'Bearer cron-secret')).toBe(200);
    });
  });
});
