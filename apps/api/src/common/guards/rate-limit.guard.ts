import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';

/**
 * Slows down password guessing on the sign-in routes. Counts live in memory,
 * so each server instance keeps its own.
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  static readonly WINDOW_MS = 15 * 60 * 1000;
  /** Attempts for one email address from one network address. */
  static readonly MAX_PER_ACCOUNT = 10;
  /** Attempts for any email address from one network address. */
  static readonly MAX_PER_ADDRESS = 60;
  private static readonly MAX_KEYS = 5000;

  private readonly hits = new Map<string, { count: number; resetAt: number }>();

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const forwarded = request.headers['x-forwarded-for'];
    const address =
      (Array.isArray(forwarded) ? forwarded[0] : forwarded)
        ?.split(',')[0]
        ?.trim() ||
      request.ip ||
      'unknown';
    const body = request.body as { email?: unknown } | undefined;
    const email =
      typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';

    // Count both every time, so neither limit hides attempts from the other.
    const addressOk = this.hit(address, RateLimitGuard.MAX_PER_ADDRESS);
    const accountOk =
      !email || this.hit(`${address}|${email}`, RateLimitGuard.MAX_PER_ACCOUNT);

    if (!addressOk || !accountOk) {
      throw new HttpException(
        'Too many attempts. Please wait a few minutes and try again.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return true;
  }

  private hit(key: string, max: number): boolean {
    const now = Date.now();
    const entry = this.hits.get(key);
    if (!entry || entry.resetAt <= now) {
      if (this.hits.size >= RateLimitGuard.MAX_KEYS) this.prune(now);
      this.hits.set(key, { count: 1, resetAt: now + RateLimitGuard.WINDOW_MS });
      return true;
    }
    entry.count++;
    return entry.count <= max;
  }

  private prune(now: number): void {
    for (const [key, entry] of this.hits) {
      if (entry.resetAt <= now) this.hits.delete(key);
    }
    // Still full: drop the oldest entries, which are first in the map.
    for (const key of this.hits.keys()) {
      if (this.hits.size < RateLimitGuard.MAX_KEYS) break;
      this.hits.delete(key);
    }
  }
}
