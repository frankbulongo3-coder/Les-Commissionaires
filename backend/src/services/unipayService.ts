import { createHmac, timingSafeEqual } from 'crypto';
import { config } from '../config';

export type UniPayOperator = 'airtel' | 'orange' | 'afrimoney';
export type UniPayCurrency = 'CDF' | 'USD';

export interface UniPayInitiateInput {
  operator: UniPayOperator;
  phone: string;
  amount: number;
  currency: UniPayCurrency;
  reference: string;
  metadata?: Record<string, unknown>;
}

export interface UniPayInitiateResponse {
  transaction_id: string;
  status: string;
  amount?: number;
  fee?: number;
  net_amount?: number;
  currency?: string;
  sandbox?: boolean;
  idempotent?: boolean;
}

export interface UniPayTransactionStatus {
  transaction_id: string;
  status: string;
  operator?: string;
  direction?: string;
  amount?: number;
  fee?: number;
  net_amount?: number;
  currency?: string;
  phone?: string;
  reference?: string;
  created_at?: string;
  updated_at?: string;
}

interface UniPayApiResult<T> {
  ok: boolean;
  httpStatus: number;
  data?: T;
  error?: string;
}

const REQUEST_TIMEOUT_MS = 20000;

async function fetchJson<T>(url: string, init: RequestInit): Promise<UniPayApiResult<T>> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const body: any = await response.json().catch(() => null);
    if (!response.ok) {
      const message = body?.error || body?.message || `UniPayCongo HTTP ${response.status}`;
      return {
        ok: false,
        httpStatus: response.status,
        error: typeof message === 'string' ? message : JSON.stringify(message)
      };
    }
    return { ok: true, httpStatus: response.status, data: body as T };
  } catch (error: any) {
    return {
      ok: false,
      httpStatus: 0,
      error: error?.name === 'AbortError'
        ? 'UniPayCongo: délai de réponse dépassé'
        : (error?.message || 'UniPayCongo indisponible')
    };
  } finally {
    clearTimeout(timeout);
  }
}

export class UniPayService {
  public static isConfigured(): boolean {
    return config.payments.unipay.enabled && Boolean(config.payments.unipay.apiKey);
  }

  /**
   * Converts +243XXXXXXXXX, 0XXXXXXXXX and XXXXXXXXX into the E.164 format
   * expected by UniPayCongo. Only DRC mobile ranges 8x/9x are accepted.
   */
  public static normalizePhone(phone: unknown): string | null {
    if (typeof phone !== 'string') return null;
    let digits = phone.replace(/\D/g, '');
    if (digits.startsWith('243')) digits = digits.slice(3);
    else if (digits.startsWith('0')) digits = digits.slice(1);
    if (!/^[89]\d{8}$/.test(digits)) return null;
    return `+243${digits}`;
  }

  public static async initiateCollect(
    input: UniPayInitiateInput
  ): Promise<UniPayApiResult<UniPayInitiateResponse>> {
    if (!UniPayService.isConfigured()) {
      return { ok: false, httpStatus: 0, error: 'UniPayCongo non configuré' };
    }
    const result = await fetchJson<UniPayInitiateResponse>(
      `${config.payments.unipay.baseUrl}/v1/payment/initiate`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-API-Key': config.payments.unipay.apiKey
        },
        body: JSON.stringify({
          operator: input.operator,
          direction: 'collect',
          phone: input.phone,
          amount: Number(input.amount.toFixed(2)),
          currency: input.currency,
          reference: input.reference,
          ...(input.metadata ? { metadata: input.metadata } : {})
        })
      }
    );
    if (!result.ok || !result.data?.transaction_id) {
      return {
        ok: false,
        httpStatus: result.httpStatus,
        error: result.error || 'Réponse UniPayCongo invalide'
      };
    }
    return result;
  }

  public static async getTransactionStatus(
    transactionId: string
  ): Promise<UniPayApiResult<UniPayTransactionStatus>> {
    if (!UniPayService.isConfigured()) {
      return { ok: false, httpStatus: 0, error: 'UniPayCongo non configuré' };
    }
    if (!transactionId) {
      return { ok: false, httpStatus: 0, error: 'Transaction UniPayCongo manquante' };
    }
    return fetchJson<UniPayTransactionStatus>(
      `${config.payments.unipay.baseUrl}/v1/payment/${encodeURIComponent(transactionId)}/status`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'X-API-Key': config.payments.unipay.apiKey
        }
      }
    );
  }

  public static verifyWebhookSignature(
    rawBody: Buffer | string,
    signatureHeader: string | undefined,
    secret: string = config.payments.unipay.webhookSecret
  ): boolean {
    if (!secret || !signatureHeader) return false;
    const expected = `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`;
    const received = signatureHeader.trim();
    const expectedBuffer = Buffer.from(expected);
    const receivedBuffer = Buffer.from(received);
    return expectedBuffer.length === receivedBuffer.length &&
      timingSafeEqual(expectedBuffer, receivedBuffer);
  }
}
