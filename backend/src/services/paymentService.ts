import { uuidv4 } from '../utils/uuid';
import { PaymentMethod, PaymentRecord, PaymentStatus, Currency } from '../types';
import { db } from '../db';
import { config } from '../config';
import { NotificationService } from './notificationService';
import { canTransitionPayment, isPaymentStatus } from '../utils/securityRules';
import { UniPayService, UniPayOperator } from './unipayService';
import { ensureBookingVisitCommission } from '../utils/bookingCommission';

export class PaymentService {
  /**
   * Initiate a payment transaction via DRC Mobile Money or Bank Wire
   */
  public static async initiatePayment(params: {
    userId: string;
    bookingId?: string;
    transactionId?: string;
    amount: number;
    currency: Currency;
    paymentMethod: PaymentMethod;
    customerPhone?: string;
  }): Promise<{ payment: PaymentRecord; instructions: string; providerStatus: string; receiverNumber?: string; ussdCode?: string }> {
    const data = db.getData();

    const providerPrefix = {
      mpesa: 'MPESA-CD-',
      airtel_money: 'AIRTEL-CD-',
      orange_money: 'ORANGE-CD-',
      bank_transfer: 'BANK-CD-',
      cash_agency: 'CASH-CD-'
    }[params.paymentMethod];

    const randomSuffix = Math.floor(10000000 + Math.random() * 90000000);
    const providerReference = `${providerPrefix}${randomSuffix}`;
    const externalTxId = `TX-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    let instructions = '';
    let gatewayStatus = 'active';
    let receiverNumber: string | undefined;
    let ussdCode: string | undefined;

    const airtelNumber = data.settings?.airtel_money_number || config.payments.airtelMoney.merchantNumber || '+243999228985';
    const mpesaNumber = data.settings?.mpesa_number || '+243810000001';
    const orangeNumber = data.settings?.orange_money_number || '+243890000001';

    if (params.paymentMethod === 'mpesa') {
      gatewayStatus = config.payments.mpesa.status;
      receiverNumber = mpesaNumber;
      ussdCode = '*1222#';
      instructions = `Veuillez valider le prompt M-Pesa sur votre téléphone ${params.customerPhone || 'enregistré'} ou envoyer vers ${mpesaNumber} (*1222#) avec la référence ${providerReference}.`;
    } else if (params.paymentMethod === 'airtel_money') {
      gatewayStatus = 'active';
      receiverNumber = airtelNumber;
      ussdCode = '*501#';
      instructions = `Composez *501# (Airtel Money) et envoyez ${params.amount} ${params.currency} au numéro ${airtelNumber} avec la référence ${providerReference}, puis saisissez votre ID de transaction SMS ci-dessous.`;
    } else if (params.paymentMethod === 'orange_money') {
      gatewayStatus = config.payments.orangeMoney.status;
      receiverNumber = orangeNumber;
      ussdCode = '*144#';
      instructions = `Veuillez composer *144# sur Orange Money vers ${orangeNumber} pour finaliser le transfert de ${params.amount} ${params.currency} avec la référence ${providerReference}.`;
    } else if (params.paymentMethod === 'bank_transfer') {
      const bank = config.payments.bankTransfer.banks[0];
      instructions = `Veuillez effectuer un virement bancaire sur le compte ${bank.name} : ${bank.account} (Code SWIFT: ${bank.swift}) avec la communication obligatoire : ${providerReference}.`;
    } else {
      instructions = `Présentez-vous à notre agence Cross Pixel (Goma, Av. Kanyamuhanga) muni de la référence ${providerReference}.`;
    }

    const newPayment: PaymentRecord = {
      id: uuidv4(),
      user_id: params.userId,
      booking_id: params.bookingId,
      transaction_id: params.transactionId,
      amount: params.amount,
      currency: params.currency,
      payment_method: params.paymentMethod,
      provider_reference: providerReference,
      external_tx_id: externalTxId,
      customer_phone: params.customerPhone,
      status: 'pending',
      created_at: new Date().toISOString()
    };

    // 0. UniPayCongo automatic Mobile Money collection (Airtel / Orange)
    const unipayOperatorMap: Partial<Record<PaymentMethod, UniPayOperator>> = {
      airtel_money: 'airtel',
      orange_money: 'orange'
    };
    const unipayOperator = unipayOperatorMap[params.paymentMethod];
    let unipayInitiated = false;
    if (
      unipayOperator &&
      UniPayService.isConfigured() &&
      params.customerPhone &&
      Number.isFinite(params.amount) &&
      params.amount >= 1
    ) {
      const normalizedPhone = UniPayService.normalizePhone(params.customerPhone);
      if (normalizedPhone) {
        try {
          const unipayResult = await UniPayService.initiateCollect({
            operator: unipayOperator,
            phone: normalizedPhone,
            amount: params.amount,
            currency: params.currency,
            reference: providerReference,
            metadata: {
              payment_id: newPayment.id,
              booking_id: params.bookingId,
              user_id: params.userId,
              platform: 'Les Commissionaires'
            }
          });

          if (unipayResult.ok && unipayResult.data) {
            const transaction = unipayResult.data;
            unipayInitiated = true;
            newPayment.external_tx_id = transaction.transaction_id;
            newPayment.metadata = {
              ...(newPayment.metadata || {}),
              unipay: {
                transaction_id: transaction.transaction_id,
                reference: providerReference,
                operator: unipayOperator,
                status: transaction.status || 'processing',
                amount: transaction.amount ?? params.amount,
                fee: transaction.fee,
                net_amount: transaction.net_amount,
                currency: transaction.currency || params.currency,
                sandbox: Boolean(transaction.sandbox)
              }
            };

            if (transaction.sandbox) {
              gatewayStatus = 'unipay_sandbox';
              receiverNumber = undefined;
              ussdCode = undefined;
              instructions = 'Le compte UniPayCongo est en mode sandbox : aucun débit réel n’a été effectué et le paiement reste en attente.';
            } else {
              gatewayStatus = 'unipay_pending';
              receiverNumber = undefined;
              ussdCode = undefined;
              instructions = `Une demande de paiement ${unipayOperator === 'airtel' ? 'Airtel Money' : 'Orange Money'} a été envoyée au ${normalizedPhone}. Confirmez le paiement avec votre code PIN sur votre téléphone. Le statut se mettra à jour automatiquement.`;
            }
          } else {
            console.warn('UniPayCongo initiation failed, using fallback:', unipayResult.error || 'unknown error');
          }
        } catch (err) {
          console.warn('UniPayCongo initiation error, using fallback:', err);
        }
      }
    }

    // 1. Direct Airtel Africa Collection API (if AIRTEL_CLIENT_ID & AIRTEL_CLIENT_SECRET are configured)
    let directAirtelSent = false;
    if (
      !unipayInitiated &&
      params.paymentMethod === 'airtel_money' &&
      config.payments.airtelMoney.enabled &&
      config.payments.airtelMoney.clientId &&
      config.payments.airtelMoney.clientSecret &&
      params.customerPhone
    ) {
      let msisdn = params.customerPhone.replace(/[^0-9]/g, '');
      if (msisdn.startsWith('243')) msisdn = msisdn.slice(3);
      if (msisdn.startsWith('0')) msisdn = msisdn.slice(1);

      if (msisdn.length >= 9) {
        try {
          const authRes = await fetch(`${config.payments.airtelMoney.baseUrl}/auth/oauth2/token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              client_id: config.payments.airtelMoney.clientId,
              client_secret: config.payments.airtelMoney.clientSecret,
              grant_type: 'client_credentials'
            })
          });
          const authJson: any = await authRes.json().catch(() => ({}));
          if (authRes.ok && authJson.access_token) {
            const payRes = await fetch(`${config.payments.airtelMoney.baseUrl}/merchant/v1/payments/`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${authJson.access_token}`,
                'X-Country': 'CD',
                'X-Currency': params.currency
              },
              body: JSON.stringify({
                reference: providerReference,
                subscriber: {
                  country: 'CD',
                  currency: params.currency,
                  msisdn
                },
                transaction: {
                  amount: Number(params.amount),
                  country: 'CD',
                  currency: params.currency,
                  id: newPayment.id
                }
              })
            });
            const payJson: any = await payRes.json().catch(() => ({}));
            if (payRes.ok && (payJson?.status?.success || payJson?.data?.transaction?.id)) {
              directAirtelSent = true;
              gatewayStatus = 'airtel_direct_push_sent';
              instructions = `Prompt Airtel Money envoyé directement sur votre numéro (0${msisdn}). Entrez votre code PIN Airtel Money pour confirmer automatiquement la réservation.`;
            } else {
              console.warn('Direct Airtel Money push fallback:', payJson);
            }
          }
        } catch (err) {
          console.warn('Direct Airtel Money error (using fallback):', err);
        }
      }
    }

    // 2. PawaPay Live/Sandbox Push Integration (Auto-detect DRC operator by phone prefix or method)
    const pawapayCorrespondentMap: Partial<Record<PaymentMethod, string>> = {
      airtel_money: 'AIRTEL_COD',
      mpesa: 'VODACOM_MPESA_COD',
      orange_money: 'ORANGE_COD'
    };
    const rawCorrespondent = pawapayCorrespondentMap[params.paymentMethod];
    if (!unipayInitiated && !directAirtelSent && config.payments.pawapay.apiToken && rawCorrespondent && params.customerPhone) {
      let digits = params.customerPhone.replace(/[^0-9]/g, '');
      if (digits.startsWith('0') && digits.length === 10) {
        digits = '243' + digits.slice(1);
      } else if (!digits.startsWith('243') && digits.length === 9) {
        digits = '243' + digits;
      }

      const prefix2 = digits.startsWith('243') ? digits.slice(3, 5) : '';
      const correspondent =
        ['97', '98', '99'].includes(prefix2) ? 'AIRTEL_COD' :
        ['81', '82', '83'].includes(prefix2) ? 'VODACOM_MPESA_COD' :
        ['84', '85', '89'].includes(prefix2) ? 'ORANGE_COD' :
        rawCorrespondent;

      if (digits.length >= 11) {
        try {
          const pawaRes = await fetch(`${config.payments.pawapay.baseUrl}/deposits`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${config.payments.pawapay.apiToken}`
            },
            body: JSON.stringify({
              depositId: newPayment.id,
              amount: Number(params.amount).toFixed(2),
              currency: params.currency,
              correspondent,
              payer: {
                type: 'MSISDN',
                address: { value: digits }
              },
              customerTimestamp: new Date().toISOString(),
              statementDescription: 'Les Commissionaires',
              country: 'COD',
              metadata: [
                { fieldName: 'reference', fieldValue: providerReference },
                { fieldName: 'airtelReceiver', fieldValue: airtelNumber }
              ]
            })
          });
          const pawaData: any = await pawaRes.json().catch(() => ({}));
          if (pawaRes.ok && (pawaData.status === 'ACCEPTED' || pawaData.depositId)) {
            gatewayStatus = 'pawapay_push_sent';
            instructions = `Notification PawaPay envoyée sur votre téléphone (${digits}). Veuillez entrer votre code PIN pour valider automatiquement la réservation.`;
          } else {
            console.warn('PawaPay deposit fallback:', pawaData);
          }
        } catch (err) {
          console.warn('PawaPay request error (using USSD fallback):', err);
        }
      }
    }

    newPayment.metadata = {
      ...(newPayment.metadata || {}),
      instructions,
      provider_status: gatewayStatus,
      receiver_number: receiverNumber,
      ussd_code: ussdCode
    };

    data.payments.unshift(newPayment);
    db.save(data);

    return {
      payment: newPayment,
      instructions,
      providerStatus: gatewayStatus,
      receiverNumber,
      ussdCode
    };
  }

  /**
   * Submit customer transaction proof (e.g., Airtel Money SMS Transaction ID sent to +243999228985)
   */
  public static submitCustomerProof(
    paymentId: string,
    userId: string,
    txReference: string,
    proofImageUrls: string[] = []
  ): { success: boolean; payment?: PaymentRecord; error?: string } {
    const data = db.getData();
    const payment = data.payments.find(p => p.id === paymentId || p.provider_reference === paymentId);
    if (!payment) {
      return { success: false, error: 'Paiement introuvable' };
    }
    if (payment.user_id !== userId) {
      return { success: false, error: 'Non autorisé pour ce paiement' };
    }
    if (payment.status === 'confirmed' || payment.status === 'refunded') {
      return { success: false, error: 'Ce paiement est déjà confirmé.' };
    }
    if (payment.status === 'failed' || payment.status === 'cancelled') {
      return { success: false, error: 'Ce paiement n’est plus actif. Veuillez initier un nouveau paiement.' };
    }

    const cleanRef = String(txReference || '').trim();
    const proofUrls = Array.isArray(proofImageUrls)
      ? proofImageUrls
          .filter((url): url is string => typeof url === 'string')
          .map(url => url.trim())
          .filter(url =>
            /^\/uploads\/[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp|gif|bmp|heic|heif)$/i.test(url) ||
            /^data:image\/(png|jpeg|jpg|webp|gif|bmp|heic|heif);base64,[A-Za-z0-9+/=\s]+$/i.test(url)
          )
          .slice(0, 3)
      : [];
    if ((!cleanRef || cleanRef.length < 4) && proofUrls.length === 0) {
      return {
        success: false,
        error: 'Veuillez saisir un code/ID de transaction ou joindre une capture d’écran du paiement.'
      };
    }

    if (cleanRef) {
      payment.external_tx_id = cleanRef;
      payment.proof_tx_reference = cleanRef;
    }
    if (proofUrls.length > 0) {
      payment.proof_urls = proofUrls;
    }
    payment.proof_submitted_at = new Date().toISOString();
    if (payment.status === 'pending') {
      payment.status = 'processing';
    }
    db.save(data);

    // Notify all admins to reconcile and unlock reservation
    const admins = data.users.filter(u => u.roles.some(r => ['admin', 'super_admin'].includes(r)));
    for (const adm of admins) {
      NotificationService.create(
        adm.id,
        'Preuve de paiement reçue',
        `Référence ${payment.provider_reference} (${payment.amount} ${payment.currency}) — ` +
        `${cleanRef ? `ID Transaction client : ${cleanRef}. ` : ''}` +
        `${proofUrls.length > 0 ? `${proofUrls.length} capture(s) d’écran jointe(s).` : ''}`,
        'payment',
        '/admin'
      );
    }

    return { success: true, payment };
  }

  /**
   * Poll PawaPay GET /deposits/:depositId and auto-confirm if COMPLETED
   */
  public static async syncPawapayStatus(
    paymentId: string
  ): Promise<{ success: boolean; payment?: PaymentRecord; pawapayStatus?: string; error?: string }> {
    const data = db.getData();
    const payment = data.payments.find(p => p.id === paymentId || p.provider_reference === paymentId);
    if (!payment) {
      return { success: false, error: 'Paiement introuvable' };
    }
    if (payment.status === 'confirmed') {
      return { success: true, payment, pawapayStatus: 'COMPLETED' };
    }
    if (!config.payments.pawapay.apiToken) {
      return { success: true, payment, pawapayStatus: 'PENDING_MANUAL' };
    }

    try {
      const res = await fetch(`${config.payments.pawapay.baseUrl}/deposits/${payment.id}`, {
        headers: {
          Authorization: `Bearer ${config.payments.pawapay.apiToken}`
        }
      });
      if (!res.ok) {
        return { success: false, payment, error: `PawaPay HTTP ${res.status}` };
      }
      const json: any = await res.json().catch(() => null);
      const record = Array.isArray(json) ? json[0] : json;
      if (!record) {
        return { success: false, payment, error: 'Réponse de statut PawaPay invalide' };
      }
      if (record.depositId && String(record.depositId) !== payment.id) {
        return { success: false, payment, error: 'La référence PawaPay ne correspond pas au paiement' };
      }
      if (
        record.amount !== undefined &&
        Math.round(Number(record.amount) * 100) !== Math.round(Number(payment.amount) * 100)
      ) {
        return { success: false, payment, error: 'Le montant PawaPay ne correspond pas au paiement' };
      }
      if (record.currency && String(record.currency).toUpperCase() !== payment.currency) {
        return { success: false, payment, error: 'La devise PawaPay ne correspond pas au paiement' };
      }
      const pStatus = String(record?.status || '').toUpperCase();

      if (pStatus === 'COMPLETED') {
        if (record?.providerTransactionId) {
          payment.external_tx_id = String(record.providerTransactionId);
          db.save(data);
        }
        const verified = PaymentService.verifyPayment(payment.id, 'confirmed', { type: 'provider', id: 'pawapay_sync' });
        return {
          success: verified.success,
          payment: verified.payment,
          pawapayStatus: 'COMPLETED',
          ...(verified.success ? {} : { error: verified.error })
        };
      }
      if (pStatus === 'FAILED' || pStatus === 'REJECTED' || pStatus === 'CANCELLED') {
        const failed = PaymentService.verifyPayment(payment.id, 'failed', { type: 'provider', id: 'pawapay_sync' });
        return {
          success: failed.success,
          payment: failed.payment,
          pawapayStatus: pStatus,
          ...(failed.success ? {} : { error: failed.error })
        };
      }

      return { success: true, payment, pawapayStatus: pStatus || 'SUBMITTED' };
    } catch (err: any) {
      return { success: false, payment, error: err?.message || 'Erreur PawaPay sync' };
    }
  }

  /**
   * Create a PawaPay Hosted Checkout Page session (POST /v1/widget/sessions)
   */
  public static async createPawapayCheckoutSession(params: {
    paymentId: string;
    returnUrl?: string;
  }): Promise<{ success: boolean; redirectUrl?: string; error?: string }> {
    const data = db.getData();
    const payment = data.payments.find(p => p.id === params.paymentId || p.provider_reference === params.paymentId);
    if (!payment) {
      return { success: false, error: 'Paiement introuvable' };
    }
    if (!config.payments.pawapay.apiToken) {
      return { success: false, error: 'Token PawaPay non configuré dans .env' };
    }

    const returnUrl =
      params.returnUrl ||
      `https://${config.domain}/#/dashboard?tab=bookings&depositId=${payment.id}`;

    try {
      const res = await fetch(`${config.payments.pawapay.baseUrl}/v1/widget/sessions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.payments.pawapay.apiToken}`
        },
        body: JSON.stringify({
          depositId: payment.id,
          returnUrl,
          statementDescription: 'Les Commissionaires',
          amount: Number(payment.amount).toFixed(2),
          country: 'COD'
        })
      });
      const json: any = await res.json().catch(() => ({}));
      if (res.ok && json.redirectUrl) {
        return { success: true, redirectUrl: json.redirectUrl };
      }
      return {
        success: false,
        error: json.errorMessage || json.message || 'Impossible de créer la session PawaPay Checkout'
      };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Erreur réseau PawaPay Checkout' };
    }
  }

  /**
   * Poll UniPayCongo GET /v1/payment/:id/status and confirm/fail accordingly.
   */
  public static async syncUnipayStatus(
    paymentId: string
  ): Promise<{ success: boolean; payment?: PaymentRecord; unipayStatus?: string; error?: string; sandbox?: boolean }> {
    const data = db.getData();
    const payment = data.payments.find(p =>
      p.id === paymentId || p.provider_reference === paymentId || p.external_tx_id === paymentId
    );
    if (!payment) {
      return { success: false, error: 'Paiement introuvable' };
    }
    if (payment.status === 'confirmed') {
      return { success: true, payment, unipayStatus: 'success' };
    }

    const unipayMeta = payment.metadata?.unipay;
    if (unipayMeta?.sandbox) {
      return { success: true, payment, unipayStatus: String(unipayMeta.status || 'success'), sandbox: true };
    }

    const transactionId = unipayMeta?.transaction_id || payment.external_tx_id;
    if (!transactionId) {
      return { success: false, payment, error: 'Transaction UniPayCongo introuvable pour ce paiement' };
    }
    if (!UniPayService.isConfigured()) {
      return { success: true, payment, unipayStatus: 'PENDING_MANUAL' };
    }

    const result = await UniPayService.getTransactionStatus(transactionId);
    if (!result.ok || !result.data) {
      return { success: false, payment, error: result.error || 'Erreur UniPayCongo' };
    }

    if (result.data.direction && result.data.direction.toLowerCase() !== 'collect') {
      return { success: false, payment, error: 'La transaction UniPayCongo ne correspond pas à un paiement entrant' };
    }
    if (
      result.data.amount !== undefined &&
      Math.round(Number(result.data.amount) * 100) !== Math.round(Number(payment.amount) * 100)
    ) {
      return { success: false, payment, error: 'Le montant UniPayCongo ne correspond pas au paiement' };
    }
    if (result.data.currency && result.data.currency.toUpperCase() !== payment.currency) {
      return { success: false, payment, error: 'La devise UniPayCongo ne correspond pas au paiement' };
    }
    if (result.data.reference && result.data.reference !== payment.provider_reference) {
      return { success: false, payment, error: 'La référence UniPayCongo ne correspond pas au paiement' };
    }

    const status = String(result.data.status || '').toLowerCase();
    payment.metadata = {
      ...(payment.metadata || {}),
      unipay: {
        ...(unipayMeta || {}),
        transaction_id: transactionId,
        status,
        operator: result.data.operator,
        amount: result.data.amount,
        fee: result.data.fee,
        net_amount: result.data.net_amount,
        currency: result.data.currency,
        reference: result.data.reference,
        updated_at: result.data.updated_at,
        last_sync_at: new Date().toISOString()
      }
    };

    if (status === 'success') {
      const verified = PaymentService.verifyPayment(payment.id, 'confirmed', {
        type: 'provider',
        id: 'unipay_sync'
      });
      return {
        success: verified.success,
        payment: verified.payment,
        unipayStatus: status,
        ...(verified.success ? {} : { error: verified.error })
      };
    }
    if (status === 'failed' || status === 'cancelled') {
      const failed = PaymentService.verifyPayment(payment.id, 'failed', {
        type: 'provider',
        id: 'unipay_sync'
      });
      return {
        success: failed.success,
        payment: failed.payment,
        unipayStatus: status,
        ...(failed.success ? {} : { error: failed.error })
      };
    }

    db.save(data);
    return { success: true, payment, unipayStatus: status || 'pending' };
  }

  /**
   * Route a status poll to the gateway actually used for the payment.
   */
  public static async syncExternalStatus(
    paymentId: string
  ): Promise<{
    success: boolean;
    payment?: PaymentRecord;
    pawapayStatus?: string;
    unipayStatus?: string;
    error?: string;
    sandbox?: boolean;
  }> {
    const data = db.getData();
    const payment = data.payments.find(p =>
      p.id === paymentId || p.provider_reference === paymentId || p.external_tx_id === paymentId
    );
    if (payment?.metadata?.unipay?.transaction_id) {
      return PaymentService.syncUnipayStatus(paymentId);
    }
    return PaymentService.syncPawapayStatus(paymentId);
  }

  /**
   * Confirm or verify payment by server webhook or administrative reconciliation
   */
  public static verifyPayment(
    paymentId: string,
    newStatus: PaymentStatus,
    actor: { type: 'admin' | 'provider'; id?: string }
  ): { success: boolean; payment?: PaymentRecord; error?: string } {
    if (!paymentId || typeof paymentId !== 'string' || !isPaymentStatus(newStatus)) {
      return { success: false, error: 'Statut ou identifiant de paiement invalide' };
    }
    if (!actor || (actor.type !== 'admin' && actor.type !== 'provider')) {
      return { success: false, error: 'Source de vérification non autorisée' };
    }

    const data = db.getData();
    const payment = data.payments.find(p =>
      p.id === paymentId || p.provider_reference === paymentId || p.external_tx_id === paymentId
    );

    if (!payment) {
      return { success: false, error: 'Paiement introuvable' };
    }

    if (payment.status === newStatus) {
      return { success: true, payment };
    }

    if (!isPaymentStatus(payment.status) || !canTransitionPayment(payment.status, newStatus, actor.type)) {
      return { success: false, error: 'Transition de paiement non autorisée' };
    }

    payment.status = newStatus;
    if (newStatus === 'confirmed') {
      payment.confirmed_at = new Date().toISOString();

      // A confirmed payment marks the visit as paid. The visit itself is then
      // validated by the administration or the assigned broker/commissionnaire.
      if (payment.booking_id) {
        const booking = data.bookings.find(b => b.id === payment.booking_id);
        if (booking) {
          const alreadyValidated = booking.booking_status === 'confirmed';
          booking.payment_status = 'confirmed';
          booking.updated_at = new Date().toISOString();

          // Legacy bookings confirmed before the validation workflow was
          // enabled can be finalized immediately once paid.
          if (alreadyValidated) {
            booking.location_disclosed = true;
            ensureBookingVisitCommission(data, booking);
          }

          NotificationService.create(
            booking.customer_id,
            alreadyValidated
              ? 'Paiement Confirmé — Visite Confirmée'
              : 'Paiement Confirmé — En attente de validation',
            alreadyValidated
              ? `Votre paiement pour "${booking.listing_title}" a été confirmé. La visite est confirmée et les coordonnées exactes sont débloquées.`
              : `Votre paiement pour "${booking.listing_title}" est confirmé. Le commissionnaire ou l’administration doit maintenant valider la demande de visite ; les coordonnées seront débloquées après cette validation.`,
            'payment',
            '/dashboard?tab=bookings'
          );

          if (booking.agent_id) {
            NotificationService.create(
              booking.agent_id,
              alreadyValidated
                ? 'Paiement Reçu — Visite Validée'
                : 'Paiement Reçu — Validez la demande de visite',
              alreadyValidated
                ? `Le paiement de la visite pour "${booking.listing_title}" a été validé. Votre part de commission a été créditée.`
                : `Le paiement de la visite pour "${booking.listing_title}" est confirmé. Validez la demande de visite pour débloquer les coordonnées.`,
              alreadyValidated ? 'commission' : 'booking',
              alreadyValidated ? '/dashboard?tab=commissions' : '/dashboard?tab=bookings'
            );
          }

          if (!alreadyValidated) {
            const admins = (data.users || []).filter((user: any) =>
              user.roles.some((role: string) => ['admin', 'super_admin'].includes(role)) &&
              !(actor.type === 'admin' && actor.id && user.id === actor.id)
            );
            for (const admin of admins) {
              NotificationService.create(
                admin.id,
                'Paiement confirmé — validation de visite requise',
                `Le paiement de "${booking.listing_title}" (${booking.customer_name || booking.customer_id}) est confirmé. Validez la demande de visite pour débloquer les coordonnées.`,
                'booking',
                '/admin'
              );
            }
          }
        }
      }
    }

    // Log in audit logs
    data.audit_logs.unshift({
      id: uuidv4(),
      user_id: actor.type === 'admin' ? actor.id : undefined,
      action: 'PAYMENT_STATUS_UPDATE',
      target_entity: 'payments',
      target_id: payment.id,
      details: { status: newStatus, reference: payment.provider_reference },
      created_at: new Date().toISOString()
    });

    db.save(data);
    return { success: true, payment };
  }
}
