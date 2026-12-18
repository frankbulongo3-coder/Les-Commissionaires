import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { CommissionService } from '../services/commissionService';
import { db } from '../db';
import { Currency } from '../types';
import { getFinishedBookingIds } from '../utils/financeSummary';

export class CommissionController {
  public static preview(req: AuthenticatedRequest, res: Response): void {
    try {
      const { listing_type, transaction_type, amount, currency } = req.query;

      if (!listing_type || !transaction_type || !amount) {
        res.status(400).json({ success: false, error: 'listing_type, transaction_type et amount requis' });
        return;
      }

      const calculation = CommissionService.calculate(
        listing_type as any,
        transaction_type as string,
        parseFloat(amount as string),
        (currency as Currency) || 'USD'
      );

      res.json({ success: true, calculation });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur lors du calcul de la commission' });
    }
  }

  public static getAgentCommissions(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const data = db.getData();
      const commissions = data.commissions.filter(c => c.agent_id === req.user!.id);
      const finishedIds = getFinishedBookingIds(data);
      const finishedCommissions = commissions.filter(c =>
        c.booking_id && finishedIds.has(c.booking_id)
      );

      const totalEarned = finishedCommissions
        .filter(c => c.status === 'paid' || c.status === 'approved')
        .reduce((sum, c) => sum + c.agent_amount, 0);

      const totalPending = finishedCommissions
        .filter(c => c.status === 'pending' || c.status === 'approved')
        .reduce((sum, c) => sum + c.agent_amount, 0);

      const totalPaid = finishedCommissions
        .filter(c => c.status === 'paid')
        .reduce((sum, c) => sum + c.agent_amount, 0);

      res.json({
        success: true,
        summary: {
          total_earned: Math.round(totalEarned * 100) / 100,
          total_pending: Math.round(totalPending * 100) / 100,
          total_paid: Math.round(totalPaid * 100) / 100,
          count: commissions.length
        },
        commissions
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur commissions' });
    }
  }

  public static getAllCommissions(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const data = db.getData();
      const commissions = data.commissions.map(c => {
        const agent = data.users.find(u => u.id === c.agent_id);
        return {
          ...c,
          agent_name: agent?.full_name || 'Commissionnaire non assigné'
        };
      });

      const finishedIds = getFinishedBookingIds(data);
      const finishedCommissions = commissions.filter(c =>
        c.booking_id && finishedIds.has(c.booking_id)
      );
      const recognizedCommissions = finishedCommissions.filter(c =>
        ['approved', 'paid'].includes(c.status)
      );
      const paidCommissions = finishedCommissions.filter(c => c.status === 'paid');
      const pendingCommissions = finishedCommissions.filter(c =>
        ['approved', 'pending'].includes(c.status)
      );

      const totalPlatformRevenue = recognizedCommissions.reduce((sum, c) => sum + c.platform_amount, 0);
      const totalAgentPayouts = paidCommissions.reduce((sum, c) => sum + c.agent_amount, 0);
      const totalAgentPending = pendingCommissions.reduce((sum, c) => sum + c.agent_amount, 0);

      res.json({
        success: true,
        summary: {
          total_platform_revenue: Math.round(totalPlatformRevenue * 100) / 100,
          total_agent_payouts: Math.round(totalAgentPayouts * 100) / 100,
          total_agent_pending: Math.round(totalAgentPending * 100) / 100,
          total_transactions: finishedCommissions.length
        },
        commissions
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur commissions admin' });
    }
  }

  public static updateStatus(req: AuthenticatedRequest, res: Response): void {
    try {
      const { id } = req.params;
      const { status } = req.body;

      const data = db.getData();
      const commission = data.commissions.find(c => c.id === id);

      if (!commission) {
        res.status(404).json({ success: false, error: 'Ligne de commission introuvable' });
        return;
      }

      commission.status = status;
      if (status === 'paid') {
        commission.paid_at = new Date().toISOString();
      }

      db.save(data);

      res.json({
        success: true,
        message: `Commission mise à jour avec le statut: ${status}`,
        commission
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur mise à jour commission' });
    }
  }
}
