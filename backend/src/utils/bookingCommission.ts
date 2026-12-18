import { uuidv4 } from './uuid';

/**
 * Creates the commission record for a paid and validated visit/inspection.
 * The function is idempotent so payment confirmation and booking validation
 * can both call it safely.
 */
export function ensureBookingVisitCommission(data: any, booking: any): boolean {
  if (!data || !booking || !booking.agent_id) return false;
  if (!Array.isArray(data.commissions)) data.commissions = [];
  if (data.commissions.some((commission: any) => commission.booking_id === booking.id)) {
    return false;
  }

  const platformShare = Math.round(booking.fee_amount * 0.3 * 100) / 100;
  const agentShare = Math.round((booking.fee_amount - platformShare) * 100) / 100;

  data.commissions.unshift({
    id: uuidv4(),
    booking_id: booking.id,
    agent_id: booking.agent_id,
    total_commission_amount: booking.fee_amount,
    platform_amount: platformShare,
    agent_amount: agentShare,
    seller_proceeds: 0,
    currency: booking.currency,
    status: 'approved',
    notes: `Commission sur frais de visite/inspection (${booking.booking_type})`,
    created_at: new Date().toISOString()
  });
  return true;
}
