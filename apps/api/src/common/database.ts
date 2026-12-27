import {
  ArgumentsHost,
  Catch,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';

/** Firestore answers that mean "try again", not "this request is wrong". */
const TEMPORARY_CODES = new Set([
  4, // took too long
  8, // too many requests
  10, // two changes at the same moment
  13, // internal
  14, // not reachable
]);

/**
 * Tells the app that the database was briefly away, so it can try again,
 * instead of an unexplained error.
 */
@Catch()
export class DatabaseErrorFilter extends BaseExceptionFilter {
  private readonly logger = new Logger('Database');

  catch(exception: unknown, host: ArgumentsHost): void {
    const code = (exception as { code?: unknown } | null)?.code;
    if (
      exception instanceof Error &&
      typeof code === 'number' &&
      TEMPORARY_CODES.has(code)
    ) {
      this.logger.error(exception.message, exception.stack);
      super.catch(
        new ServiceUnavailableException(
          'The server is busy right now. Please try again.',
        ),
        host,
      );
      return;
    }
    super.catch(exception, host);
  }
}

interface Batch {
  commit(): Promise<unknown>;
}

/** Firestore takes 500 changes at a time, so long lists are sent in parts. */
export async function commitInParts<Item, B extends Batch>(
  db: { batch(): B },
  items: Item[],
  change: (batch: B, item: Item) => void,
): Promise<void> {
  const parts: Promise<unknown>[] = [];
  for (let i = 0; i < items.length; i += 400) {
    const batch = db.batch();
    items.slice(i, i + 400).forEach((item) => change(batch, item));
    parts.push(batch.commit());
  }
  await Promise.all(parts);
}
