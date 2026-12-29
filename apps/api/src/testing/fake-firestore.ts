/**
 * In-memory stand-in for the small part of Firestore the services use.
 * For unit tests only: nothing here touches a real database.
 */
type Data = Record<string, unknown>;
type Filter = [field: string, op: string, value: unknown];

export class FakeFirestore {
  private readonly store = new Map<string, Map<string, Data>>();
  private nextId = 0;
  private queue: Promise<unknown> = Promise.resolve();
  /** Number of document writes, to check that no-op changes stay no-ops. */
  writes = 0;

  private table(name: string): Map<string, Data> {
    let table = this.store.get(name);
    if (!table) this.store.set(name, (table = new Map<string, Data>()));
    return table;
  }

  /** Matches the app's `ignoreUndefinedProperties` setting. */
  private static clean(data: Data): Data {
    return Object.fromEntries(
      Object.entries(data).filter(([, value]) => value !== undefined),
    );
  }

  private snapshot(table: string, id: string) {
    const data = this.table(table).get(id);
    return {
      id,
      ref: this.doc(table, id),
      exists: data !== undefined,
      data: () => (data ? { ...data } : undefined),
    };
  }

  private doc(table: string, id = `id-${++this.nextId}`) {
    const rows = this.table(table);
    return {
      id,
      get: () => Promise.resolve().then(() => this.snapshot(table, id)),
      set: (data: Data, options?: { merge?: boolean }) =>
        Promise.resolve().then(() => {
          this.writes++;
          rows.set(
            id,
            options?.merge
              ? { ...rows.get(id), ...FakeFirestore.clean(data) }
              : FakeFirestore.clean(data),
          );
        }),
      create: (data: Data) =>
        Promise.resolve().then(() => {
          if (rows.has(id)) throw new Error(`Already exists ${table}/${id}`);
          this.writes++;
          rows.set(id, FakeFirestore.clean(data));
        }),
      update: (data: Data) =>
        Promise.resolve().then(() => {
          if (!rows.has(id)) throw new Error(`No document ${table}/${id}`);
          if (Object.keys(FakeFirestore.clean(data)).length === 0) {
            throw new Error('At least one field must be updated');
          }
          this.writes++;
          rows.set(id, { ...rows.get(id), ...FakeFirestore.clean(data) });
        }),
      delete: () =>
        Promise.resolve().then(() => {
          this.writes++;
          rows.delete(id);
        }),
    };
  }

  private query(table: string, filters: Filter[], max = Infinity) {
    return {
      where: (field: string, op: string, value: unknown) =>
        this.query(table, [...filters, [field, op, value]], max),
      limit: (count: number) => this.query(table, filters, count),
      /** Rows stay in the order they were added. */
      orderBy: () => this.query(table, filters, max),
      get: () =>
        Promise.resolve().then(() => {
          const docs = [...this.table(table)]
            .filter(([, row]) =>
              filters.every(([field, op, value]) =>
                op === 'in'
                  ? (value as unknown[]).includes(row[field])
                  : row[field] === value,
              ),
            )
            .slice(0, max)
            .map(([id]) => this.snapshot(table, id));
          return { docs, empty: docs.length === 0, size: docs.length };
        }),
    };
  }

  collection(table: string) {
    return {
      ...this.query(table, []),
      doc: (id?: string) => this.doc(table, id),
      add: async (data: Data) => {
        const ref = this.doc(table);
        await ref.set(data);
        return ref;
      },
    };
  }

  /** One after the other, as Firestore does for the same document. */
  runTransaction<T>(
    run: (transaction: {
      /** A document or a query. */
      get: <R>(source: { get: () => Promise<R> }) => Promise<R>;
      update: (ref: ReturnType<FakeFirestore['doc']>, data: Data) => void;
      set: (
        ref: ReturnType<FakeFirestore['doc']>,
        data: Data,
        options?: { merge?: boolean },
      ) => void;
      delete: (ref: ReturnType<FakeFirestore['doc']>) => void;
    }) => Promise<T>,
  ): Promise<T> {
    const result = this.queue.then(async () => {
      const changes: (() => Promise<void>)[] = [];
      const value = await run({
        get: (source) => source.get(),
        update: (ref, data) => {
          changes.push(() => ref.update(data));
        },
        set: (ref, data, options) => {
          changes.push(() => ref.set(data, options));
        },
        delete: (ref) => {
          changes.push(() => ref.delete());
        },
      });
      for (const change of changes) await change();
      return value;
    });
    this.queue = result.catch(() => undefined);
    return result;
  }

  batch() {
    type Ref = ReturnType<FakeFirestore['doc']>;
    const operations: (() => Promise<void>)[] = [];
    return {
      set: (ref: Ref, data: Data) => operations.push(() => ref.set(data)),
      update: (ref: Ref, data: Data) => operations.push(() => ref.update(data)),
      delete: (ref: Ref) => operations.push(() => ref.delete()),
      commit: async () => {
        for (const run of operations) await run();
      },
    };
  }
}
