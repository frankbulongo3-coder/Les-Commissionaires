import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { PaymentService } from '../services/paymentService';
import { UniPayService } from '../services/unipayService';
import { db } from '../db';
import { config } from '../config';
import { isPaymentStatus, matchesSecret } from '../utils/securityRules';
import { getStoreExchangeRate, getUserFinanceSummary } from '../utils/financeSummary';

export class PaymentController {
  public static async initiate(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const { booking_id, transaction_id, amount, currency, payment_method, customer_phone } = req.body;

      const allowedMethods = ['mpesa', 'airtel_money', 'orange_money', 'bank_transfer', 'cash_agency'];
      if (!amount || !payment_method || !allowedMethods.includes(payment_method)) {
        res.status(400).json({ success: false, error: 'Montant et méthode de paiement obligatoires' });
        return;
      }

      const numericAmount = Number(amount);
      if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
        res.status(400).json({ success: false, error: 'Le montant du paiement est invalide' });
        return;
      }

      let expectedCurrency: 'USD' | 'CDF' = currency === 'CDF' ? 'CDF' : 'USD';
      if (booking_id) {
        const data = db.getData();
        const booking = data.bookings.find(item => item.id === booking_id);
        if (!booking) {
          res.status(404).json({ success: false, error: 'Réservation introuvable' });
          return;
        }
        const isAdmin = req.user.roles.some(role => ['admin', 'super_admin'].includes(role));
        if (booking.customer_id !== req.user.id && !isAdmin) {
          res.status(403).json({ success: false, error: 'Cette réservation n’appartient pas à votre compte' });
          return;
        }
        if (Math.abs(Number(booking.fee_amount) - numericAmount) > 0.001) {
          res.status(400).json({
            success: false,
            error: 'Le montant doit correspondre exactement aux frais de la réservation.'
          });
          return;
        }
        if (data.payments.some(payment => payment.booking_id === booking_id && payment.status === 'confirmed')) {
          res.status(409).json({ success: false, error: 'Cette réservation est déjà payée' });
          return;
        }
        expectedCurrency = booking.currency;
      }

      const result = await PaymentService.initiatePayment({
        userId: req.user.id,
        bookingId: booking_id,
        transactionId: transaction_id,
        amount: numericAmount,
        currency: expectedCurrency,
        paymentMethod: payment_method,
        customerPhone: customer_phone || req.user.phone
      });

      res.status(201).json({
        success: true,
        message: 'Demande de paiement générée avec succès',
        ...result
      });
    } catch (error) {
      console.error('Payment initiate error:', error);
      res.status(500).json({ success: false, error: 'Erreur lors de l’initiation du paiement' });
    }
  }

  public static verify(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }
      if (!req.user.roles.some(role => ['admin', 'super_admin'].includes(role))) {
        res.status(403).json({ success: false, error: 'Accès administrateur requis' });
        return;
      }

      const { payment_id, status } = req.body;
      if (typeof payment_id !== 'string' || typeof status !== 'string') {
        res.status(400).json({ success: false, error: 'Identifiant de paiement et statut requis' });
        return;
      }

      if (!isPaymentStatus(status)) {
        res.status(400).json({ success: false, error: 'Statut de paiement invalide' });
        return;
      }

      const result = PaymentService.verifyPayment(payment_id, status, { type: 'admin', id: req.user.id });

      if (!result.success) {
        res.status(400).json(result);
        return;
      }

      res.json({
        success: true,
        message: `Paiement mis à jour avec le statut: ${status}`,
        payment: result.payment
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur lors de la vérification' });
    }
  }

  public static submitProof(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const {
        payment_id,
        tx_reference,
        proof_image_urls,
        proof_images,
        proof_urls
      } = req.body;
      const proofUrls = proof_image_urls || proof_images || proof_urls || [];
      if (!payment_id) {
        res.status(400).json({ success: false, error: 'Identifiant de paiement requis' });
        return;
      }
      if (!String(tx_reference || '').trim() && (!Array.isArray(proofUrls) || proofUrls.length === 0)) {
        res.status(400).json({
          success: false,
          error: 'Veuillez saisir un code/ID de transaction ou joindre une capture d’écran du paiement.'
        });
        return;
      }

      const result = PaymentService.submitCustomerProof(payment_id, req.user.id, tx_reference, proofUrls);
      if (!result.success) {
        res.status(400).json(result);
        return;
      }

      res.json({
        success: true,
        message: 'Preuve de paiement transmise à l’administration pour validation rapide.',
        payment: result.payment
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur lors de l’envoi de la preuve' });
    }
  }

  public static async syncStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }
      const id = String(req.params.id || '');
      const data = db.getData();
      const payment = data.payments.find(p =>
        p.id === id || p.provider_reference === id || p.external_tx_id === id
      );
      const isAdmin = req.user.roles.some(role => ['admin', 'super_admin'].includes(role));
      if (!payment || (!isAdmin && payment.user_id !== req.user.id)) {
        res.status(404).json({ success: false, error: 'Paiement introuvable' });
        return;
      }
      const result = await PaymentService.syncExternalStatus(id);
      if (!result.success) {
        res.status(404).json(result);
        return;
      }
      res.json(result);
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur lors de la vérification du paiement' });
    }
  }

  public static async createCheckout(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }
      const { payment_id, return_url } = req.body;
      if (!payment_id) {
        res.status(400).json({ success: false, error: 'payment_id requis' });
        return;
      }
      const payment = db.getData().payments.find(p => p.id === String(payment_id) || p.provider_reference === String(payment_id));
      const isAdmin = req.user.roles.some(role => ['admin', 'super_admin'].includes(role));
      if (!payment || (!isAdmin && payment.user_id !== req.user.id)) {
        res.status(404).json({ success: false, error: 'Paiement introuvable' });
        return;
      }
      if (!['pending', 'processing'].includes(payment.status)) {
        res.status(409).json({ success: false, error: 'Ce paiement ne peut plus être réglé' });
        return;
      }
      const result = await PaymentService.createPawapayCheckoutSession({
        paymentId: String(payment_id),
        returnUrl: typeof return_url === 'string' ? return_url : undefined
      });
      if (!result.success) {
        res.status(400).json(result);
        return;
      }
      res.json(result);
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur PawaPay Checkout' });
    }
  }

  public static webhook(req: Request, res: Response): void {
    try {
      const configuredSecret = config.payments.webhookSecret;
      if (!configuredSecret) {
        res.status(503).json({ success: false, error: 'Webhook de paiement non configuré' });
        return;
      }
      const suppliedSecret = req.get('x-webhook-secret') || '';
      if (!matchesSecret(configuredSecret, suppliedSecret)) {
        res.status(401).json({ success: false, error: 'Authentification du webhook invalide' });
        return;
      }

      const {
        provider_reference,
        depositId,
        providerTransactionId,
        status
      } = req.body;

      const lookupId = depositId || provider_reference;
      if (!lookupId) {
        res.status(400).json({ success: false, error: 'Référence ou depositId requis' });
        return;
      }

      const normalizedStatus = String(status || '').toUpperCase();
      const newStatus =
        ['SUCCESS', 'CONFIRMED', 'COMPLETED'].includes(normalizedStatus)
          ? 'confirmed'
          : ['FAILED', 'REJECTED', 'CANCELLED'].includes(normalizedStatus)
          ? 'failed'
          : null;
      if (!newStatus) {
        res.status(400).json({ success: false, error: 'Statut de paiement non pris en charge' });
        return;
      }

      const result = PaymentService.verifyPayment(
        lookupId,
        newStatus,
        { type: 'provider', id: depositId ? 'pawapay_webhook' : 'system_webhook' }
      );
      if (!result.success) {
        res.status(400).json(result);
        return;
      }

      if (providerTransactionId && result.payment) {
        result.payment.external_tx_id = String(providerTransactionId);
        db.save();
      }

      res.json({
        success: true,
        message: 'Webhook traité avec succès',
        result
      });
    } catch (error) {
      console.error('Webhook error:', error);
      res.status(500).json({ success: false, error: 'Erreur de traitement du webhook' });
    }
  }

  /**
   * PawaPay Official Callback Endpoint (Deposits, Checkouts, Payouts, Refunds)
   * Verifies transaction status via PawaPay API when token is configured.
   */
  public static async pawapayCallback(req: Request, res: Response): Promise<void> {
    try {
      if (!config.payments.pawapay.apiToken) {
        res.status(503).json({ success: false, error: 'Vérification PawaPay non configurée' });
        return;
      }

      const { depositId, payoutId, refundId } = req.body || {};
      const lookupId = String(depositId || payoutId || refundId || '');
      if (!lookupId) {
        res.status(400).json({ success: false, error: 'depositId requis' });
        return;
      }

      const data = db.getData();
      const payment = data.payments.find(p => p.id === lookupId || p.provider_reference === lookupId);
      if (!payment) {
        res.status(404).json({ success: false, error: 'Transaction introuvable' });
        return;
      }

      const synced = await PaymentService.syncPawapayStatus(payment.id);
      if (!synced.success) {
        res.status(502).json({ success: false, error: synced.error || 'Impossible de vérifier le statut auprès de PawaPay' });
        return;
      }

      res.json({
        success: true,
        message: 'Callback PawaPay vérifié auprès du fournisseur',
        status: synced.pawapayStatus,
        payment: synced.payment
      });
    } catch (error) {
      console.error('PawaPay callback error:', error);
      res.status(500).json({ success: false, error: 'Erreur callback PawaPay' });
    }
  }

  /**
   * UniPayCongo webhook: POST /api/v1/payments/unipay/webhook
   * The signature is HMAC-SHA256 of the raw request body using the
   * UNIPAY_WEBHOOK_SECRET returned when the webhook is configured.
   */
  public static unipayWebhook(req: Request, res: Response): void {
    try {
      const configuredSecret = config.payments.unipay.webhookSecret;
      if (!configuredSecret) {
        res.status(503).json({ success: false, error: 'Webhook UniPayCongo non configuré' });
        return;
      }
      const rawBody = (req as any).rawBody as Buffer | undefined;
      const signature = req.get('x-unipay-signature');
      if (!rawBody || !UniPayService.verifyWebhookSignature(rawBody, signature, configuredSecret)) {
        res.status(401).json({ success: false, error: 'Signature du webhook UniPayCongo invalide' });
        return;
      }

      const event = req.body || {};
      if (event.event !== 'payment.status_update') {
        res.json({ success: true, ignored: true });
        return;
      }
      const data = event.data || {};
      const lookupId = data.reference || data.transaction_id;
      if (!lookupId) {
        res.status(400).json({ success: false, error: 'Référence de paiement manquante' });
        return;
      }

      const payment = db.getData().payments.find(p =>
        p.id === String(lookupId) ||
        p.provider_reference === String(lookupId) ||
        p.external_tx_id === String(lookupId)
      );
      if (!payment) {
        res.status(400).json({ success: false, error: 'Paiement introuvable' });
        return;
      }
      if (data.direction && String(data.direction).toLowerCase() !== 'collect') {
        res.status(400).json({ success: false, error: 'La transaction UniPayCongo ne correspond pas à un paiement entrant' });
        return;
      }
      if (
        data.amount !== undefined &&
        Math.round(Number(data.amount) * 100) !== Math.round(Number(payment.amount) * 100)
      ) {
        res.status(400).json({ success: false, error: 'Le montant UniPayCongo ne correspond pas au paiement' });
        return;
      }
      if (data.currency && String(data.currency).toUpperCase() !== payment.currency) {
        res.status(400).json({ success: false, error: 'La devise UniPayCongo ne correspond pas au paiement' });
        return;
      }
      if (data.reference && data.reference !== payment.provider_reference) {
        res.status(400).json({ success: false, error: 'La référence UniPayCongo ne correspond pas au paiement' });
        return;
      }
      if (
        data.transaction_id &&
        payment.external_tx_id &&
        String(data.transaction_id) !== payment.external_tx_id
      ) {
        res.status(400).json({ success: false, error: 'La transaction UniPayCongo ne correspond pas au paiement' });
        return;
      }

      const providerStatus = String(data.status || '').toLowerCase();
      const newStatus =
        providerStatus === 'success'
          ? 'confirmed'
          : providerStatus === 'failed' || providerStatus === 'cancelled'
            ? 'failed'
            : null;
      if (!newStatus) {
        res.json({ success: true, ignored: true });
        return;
      }

      const result = PaymentService.verifyPayment(
        String(lookupId),
        newStatus,
        { type: 'provider', id: 'unipay_webhook' }
      );
      if (!result.success) {
        res.status(400).json(result);
        return;
      }

      if (result.payment) {
        result.payment.metadata = {
          ...(result.payment.metadata || {}),
          unipay: {
            ...(result.payment.metadata?.unipay || {}),
            transaction_id: data.transaction_id || result.payment.metadata?.unipay?.transaction_id,
            status: providerStatus,
            last_webhook_at: new Date().toISOString()
          }
        };
        if (data.transaction_id) result.payment.external_tx_id = String(data.transaction_id);
        db.save();
      }

      res.json({
        success: true,
        message: 'Webhook UniPayCongo traité avec succès',
        result
      });
    } catch (error) {
      console.error('UniPayCongo webhook error:', error);
      res.status(500).json({ success: false, error: 'Erreur de traitement du webhook UniPayCongo' });
    }
  }

  public static getHistory(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const data = db.getData();
      const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r));
      const payments = isAdmin
        ? data.payments
        : data.payments.filter(p => p.user_id === req.user!.id);

      res.json({ success: true, payments });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur historique paiements' });
    }
  }

  public static getFinanceSummary(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }
      const data = db.getData();
      res.json({
        success: true,
        summary: getUserFinanceSummary(data, req.user.id),
        definition: 'Seuls les paiements confirmés liés à des visites validées ou terminées sont comptabilisés.'
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur résumé financier' });
    }
  }

  public static getGatewaysStatus(req: Request, res: Response): void {
    const unipayActive = config.payments.unipay.enabled && Boolean(config.payments.unipay.apiKey);
    const exchangeRate = getStoreExchangeRate(db.getData());
    res.json({
      success: true,
      gateways: {
        mpesa: { name: 'Vodacom M-Pesa RDC', status: config.payments.mpesa.status, currency: ['USD', 'CDF'] },
        airtel_money: {
          name: 'Airtel Money RDC',
          status: unipayActive ? 'active' : config.payments.airtelMoney.status,
          provider: unipayActive ? 'unipaycongo' : 'direct',
          currency: ['USD', 'CDF']
        },
        orange_money: {
          name: 'Orange Money RDC',
          status: unipayActive ? 'active' : config.payments.orangeMoney.status,
          provider: unipayActive ? 'unipaycongo' : 'direct',
          currency: ['USD', 'CDF']
        },
        unipay: {
          name: 'UniPayCongo (Airtel Money / Orange Money / Afrimoney)',
          status: unipayActive ? 'active' : 'not_configured',
          currency: ['USD', 'CDF']
        },
        bank_transfer: { name: 'Virement Bancaire (Rawbank, Equity BCDC, TMB)', status: 'active', currency: ['USD', 'CDF'] }
      },
      exchange_rate: {
        usd_to_cdf: exchangeRate,
        base: 'USD'
      }
    });
  }
}
