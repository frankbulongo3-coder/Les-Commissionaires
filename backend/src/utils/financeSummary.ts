import { config } from '../config';

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export function getStoreExchangeRate(data: any): number {
  const configured = Number(data?.settings?.exchange_rate_usd_to_cdf);
  return Number.isFinite(configured) && configured > 0
    ? configured
    : config.exchangeRateUsdToCdf;
}

function toUsd(amount: number, currency: string | undefined, rate: number): number {
  const value = Number(amount || 0);
  return currency === 'CDF' ? value / rate : value;
}

/**
 * A deal is considered finalized only when:
 * - its payment has been confirmed, and
 * - the visit/inspection has been validated (confirmed) or completed.
 *
 * Pending payments, unvalidated visits, pending offers and cancelled bookings
 * must never contribute to financial totals.
 */
export function isFinishedBooking(booking: any): boolean {
  return Boolean(booking) &&
    ['confirmed', 'completed'].includes(booking.booking_status) &&
    booking.payment_status === 'confirmed';
}

function getFinishedBookings(data: any): any[] {
  const refundedBookingIds = new Set(
    (data?.payments || [])
      .filter((payment: any) => payment.status === 'refunded' && payment.booking_id)
      .map((payment: any) => payment.booking_id)
  );
  return (data?.bookings || [])
    .filter(isFinishedBooking)
    .filter((booking: any) => !refundedBookingIds.has(booking.id));
}

export function getFinishedBookingIds(data: any): Set<string> {
  return new Set(getFinishedBookings(data).map((booking: any) => booking.id));
}

export function getFinishedFinanceSummary(data: any) {
  const rate = getStoreExchangeRate(data);
  const finishedBookings = getFinishedBookings(data);
  const finishedIds = new Set(finishedBookings.map((booking: any) => booking.id));

  const finishedPayments = (data?.payments || []).filter((payment: any) =>
    payment.status === 'confirmed' &&
    payment.booking_id &&
    finishedIds.has(payment.booking_id)
  );

  const finishedCommissions = (data?.commissions || []).filter((commission: any) =>
    commission.booking_id && finishedIds.has(commission.booking_id)
  );
  const recognizedCommissions = finishedCommissions.filter((commission: any) =>
    ['approved', 'paid'].includes(commission.status)
  );
  const paidCommissions = finishedCommissions.filter((commission: any) => commission.status === 'paid');
  const pendingCommissions = finishedCommissions.filter((commission: any) =>
    ['approved', 'pending'].includes(commission.status)
  );

  const totalRevenue = finishedPayments.reduce(
    (sum: number, payment: any) => sum + toUsd(payment.amount, payment.currency, rate),
    0
  );
  const totalCommissions = recognizedCommissions.reduce(
    (sum: number, commission: any) => sum + toUsd(commission.total_commission_amount, commission.currency, rate),
    0
  );
  const platformEarnings = recognizedCommissions.reduce(
    (sum: number, commission: any) => sum + toUsd(commission.platform_amount, commission.currency, rate),
    0
  );
  const agentPayouts = paidCommissions.reduce(
    (sum: number, commission: any) => sum + toUsd(commission.agent_amount, commission.currency, rate),
    0
  );
  const pendingAgentPayouts = pendingCommissions.reduce(
    (sum: number, commission: any) => sum + toUsd(commission.agent_amount, commission.currency, rate),
    0
  );

  return {
    finished_deals: finishedBookings.length,
    total_payments: finishedPayments.length,
    total_revenue: round(totalRevenue),
    total_commissions: round(totalCommissions),
    platform_net_earnings: round(platformEarnings),
    agent_payouts: round(agentPayouts),
    pending_agent_payouts: round(pendingAgentPayouts),
    currency: 'USD',
    exchange_rate: rate
  };
}

export function getUserFinanceSummary(data: any, userId: string) {
  const rate = getStoreExchangeRate(data);
  const finishedBookings = getFinishedBookings(data);
  const finishedIds = new Set(finishedBookings.map((booking: any) => booking.id));
  const myFinishedBookings = finishedBookings.filter((booking: any) =>
    booking.customer_id === userId ||
    booking.agent_id === userId ||
    booking.owner_id === userId
  );
  const myFinishedIds = new Set(myFinishedBookings.map((booking: any) => booking.id));

  const myPayments = (data?.payments || []).filter((payment: any) =>
    payment.status === 'confirmed' &&
    payment.user_id === userId &&
    payment.booking_id &&
    myFinishedIds.has(payment.booking_id)
  );
  const paidVisitFees = myPayments.reduce(
    (sum: number, payment: any) => sum + toUsd(payment.amount, payment.currency, rate),
    0
  );

  const myFinishedCommissions = (data?.commissions || []).filter((commission: any) =>
    commission.agent_id === userId &&
    commission.booking_id &&
    finishedIds.has(commission.booking_id)
  );
  const recognizedCommissions = myFinishedCommissions.filter((commission: any) =>
    ['approved', 'paid'].includes(commission.status)
  );
  const paidCommissions = myFinishedCommissions.filter((commission: any) => commission.status === 'paid');
  const pendingCommissions = myFinishedCommissions.filter((commission: any) =>
    ['approved', 'pending'].includes(commission.status)
  );

  const commissionsEarned = recognizedCommissions.reduce(
    (sum: number, commission: any) => sum + toUsd(commission.agent_amount, commission.currency, rate),
    0
  );
  const commissionsPaid = paidCommissions.reduce(
    (sum: number, commission: any) => sum + toUsd(commission.agent_amount, commission.currency, rate),
    0
  );
  const pendingCommissionsTotal = pendingCommissions.reduce(
    (sum: number, commission: any) => sum + toUsd(commission.agent_amount, commission.currency, rate),
    0
  );

  return {
    finished_deals: myFinishedBookings.length,
    paid_visit_fees: round(paidVisitFees),
    commissions_earned: round(commissionsEarned),
    commissions_paid: round(commissionsPaid),
    pending_commissions: round(pendingCommissionsTotal),
    activity_total: round(paidVisitFees + commissionsEarned),
    currency: 'USD',
    exchange_rate: rate
  };
}
