import { timingSafeEqual } from 'crypto';
import { BookingStatus, PaymentStatus } from '../types';

const paymentStatuses = new Set<string>(['pending', 'processing', 'confirmed', 'failed', 'cancelled', 'refunded']);
const bookingStatuses = new Set<string>(['pending', 'confirmed', 'completed', 'cancelled', 'rescheduled']);

export function isPaymentStatus(value: unknown): value is PaymentStatus {
  return typeof value === 'string' && paymentStatuses.has(value);
}

export function canTransitionPayment(
  current: PaymentStatus,
  next: PaymentStatus,
  source: 'admin' | 'provider'
): boolean {
  if (source === 'provider' && (!['confirmed', 'failed'].includes(next) || !['pending', 'processing'].includes(current))) {
    return false;
  }

  const transitions: Record<PaymentStatus, PaymentStatus[]> = {
    pending: ['processing', 'confirmed', 'failed', 'cancelled'],
    processing: ['confirmed', 'failed', 'cancelled'],
    confirmed: ['refunded'],
    failed: ['processing'],
    cancelled: ['processing'],
    refunded: []
  };
  return transitions[current].includes(next);
}

export function isBookingStatus(value: unknown): value is BookingStatus {
  return typeof value === 'string' && bookingStatuses.has(value);
}

export function canUpdateBooking(
  userId: string,
  roles: string[],
  booking: { customer_id: string; owner_id?: string; agent_id?: string }
): boolean {
  const isAdmin = roles.some(role => role === 'admin' || role === 'super_admin');
  const hasAgentRole = roles.some(role =>
    role === 'commissionaire' || role === 'real_estate_agent' || role === 'automotive_agent'
  );
  return isAdmin || booking.customer_id === userId || booking.owner_id === userId ||
    (hasAgentRole && booking.agent_id === userId);
}

export function canTransitionBooking(current: BookingStatus, next: BookingStatus): boolean {
  const transitions: Record<BookingStatus, BookingStatus[]> = {
    pending: ['confirmed', 'cancelled', 'rescheduled'],
    confirmed: ['completed', 'cancelled', 'rescheduled'],
    rescheduled: ['confirmed', 'cancelled'],
    completed: [],
    cancelled: []
  };
  return current === next || transitions[current].includes(next);
}

export function pickAllowedFields<T extends object>(
  input: unknown,
  fields: readonly (keyof T)[]
): Partial<T> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};

  const source = input as Record<string, unknown>;
  const updates: Record<string, unknown> = {};
  for (const field of fields) {
    const key = String(field);
    if (Object.prototype.hasOwnProperty.call(source, key)) {
      updates[key] = source[key];
    }
  }
  return updates as Partial<T>;
}

export function isAllowedCorsOrigin(
  origin: string | undefined,
  sameOrigin: boolean,
  allowedOrigins: string[]
): boolean {
  return !origin || sameOrigin || allowedOrigins.includes(origin) || allowedOrigins.includes('*');
}

export function matchesSecret(expectedSecret: string, suppliedSecret: string): boolean {
  const expected = Buffer.from(expectedSecret);
  const supplied = Buffer.from(suppliedSecret);
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}
