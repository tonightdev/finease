import { BadRequestException } from '@nestjs/common';

/** Largest amount accepted anywhere: ₹1,00,000 crore. Catches typing slips. */
export const MAX_AMOUNT = 1e12;

/** Parses a money value, rejecting text, NaN and out-of-range numbers. */
export function parseAmount(
  value: unknown,
  field: string,
  options: { min?: number } = {},
): number {
  const isNumeric =
    typeof value === 'number' ||
    (typeof value === 'string' && value.trim() !== '');
  const parsed = isNumeric ? Number(value) : NaN;
  if (!Number.isFinite(parsed)) {
    throw new BadRequestException(`${field} must be a valid number`);
  }
  if (options.min !== undefined && parsed < options.min) {
    throw new BadRequestException(
      `${field} cannot be less than ${options.min}`,
    );
  }
  if (Math.abs(parsed) > MAX_AMOUNT) {
    throw new BadRequestException(`${field} is too large`);
  }
  return parsed;
}

/** Requires text with at least one visible character and a sensible length. */
export function parseText(value: unknown, field: string, max = 200): string {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) throw new BadRequestException(`${field} is required`);
  if (text.length > max) {
    throw new BadRequestException(
      `${field} cannot be longer than ${max} characters`,
    );
  }
  return text;
}

/** Short lower-case names such as "home" that the web app maps to something. */
export function parseId(value: unknown, field: string): string {
  if (typeof value !== 'string' || !/^[a-zA-Z][a-zA-Z-]{0,29}$/.test(value)) {
    throw new BadRequestException(`${field} is not valid`);
  }
  return value;
}

/** Requires a date that can be read; returns it unchanged. */
export function parseDate(value: unknown, field: string): string {
  const year = typeof value === 'string' ? new Date(value).getFullYear() : NaN;
  // A slip such as the year 20255 is a valid date for the computer.
  if (typeof value !== 'string' || !(year >= 1900 && year <= 2200)) {
    throw new BadRequestException(`${field} must be a valid date`);
  }
  return value;
}

/** Copies only the listed keys, dropping anything the client should not set. */
export function pick<T extends object>(
  data: T | null | undefined,
  keys: readonly string[],
): Partial<T> {
  const source = (data ?? {}) as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const key of keys) {
    if (source[key] !== undefined) result[key] = source[key];
  }
  return result as Partial<T>;
}
