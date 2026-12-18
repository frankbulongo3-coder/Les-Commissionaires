import dotenv from 'dotenv';
import path from 'path';
import { randomBytes } from 'crypto';

// Load .env from backend/.env, root/.env, or current working directory (for cPanel)
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';
const configuredJwtSecret = process.env.JWT_SECRET;
const configuredPort = Number(process.env.PORT || 5000);
const adminSetupSecret = process.env.ADMIN_SETUP_SECRET || '';
const paymentWebhookSecret = process.env.PAYMENT_WEBHOOK_SECRET || '';
const unipayWebhookSecret = process.env.UNIPAY_WEBHOOK_SECRET || '';
if (!Number.isInteger(configuredPort) || configuredPort < 0 || configuredPort > 65535) {
  throw new Error('PORT must be a valid TCP port number');
}
if (isProduction && (!configuredJwtSecret || configuredJwtSecret.trim().length < 32)) {
  throw new Error('Production requires a JWT_SECRET of at least 32 characters');
}
if (isProduction && adminSetupSecret && adminSetupSecret.trim().length < 32) {
  throw new Error('Production ADMIN_SETUP_SECRET must be at least 32 characters when configured');
}
if (isProduction && paymentWebhookSecret && paymentWebhookSecret.trim().length < 32) {
  throw new Error('Production PAYMENT_WEBHOOK_SECRET must be at least 32 characters when configured');
}

export const config = {
  isProduction,
  port: configuredPort,
  domain: process.env.APP_DOMAIN || 'commissionaires243.store',
  appUrl: (process.env.APP_URL || '').replace(/\/+$/, ''),
  jwtSecret: configuredJwtSecret || randomBytes(32).toString('hex'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigin: process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map(s => s.trim())
    : [
        'https://commissionaires243.store',
        'https://www.commissionaires243.store',
        'http://commissionaires243.store',
        'http://www.commissionaires243.store',
        'http://localhost:5173',
        'http://localhost:5000'
      ],
  uploadDir: path.resolve(__dirname, '../../uploads'),
  databaseUrl: process.env.DATABASE_URL || '',
  adminSetupSecret,

  // Google OAuth (Sign in / Sign up with a Google/Gmail account)
  googleAuth: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    redirectUri: (process.env.GOOGLE_REDIRECT_URI || '').trim(),
    enabled: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)
  },

  // Customer-service AI agent (OpenAI-compatible chat completion API).
  // Leave AI_API_KEY empty to keep the built-in local knowledge engine.
  ai: {
    apiKey: process.env.AI_API_KEY || process.env.OPENAI_API_KEY || '',
    baseUrl: (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
    model: process.env.AI_MODEL || 'gpt-4o-mini',
    customInstructions: process.env.AI_CUSTOM_INSTRUCTIONS || '',
    enabled: Boolean(process.env.AI_API_KEY || process.env.OPENAI_API_KEY)
  },

  mysql: {
    host: process.env.MYSQL_HOST || '',
    port: parseInt(process.env.MYSQL_PORT || '3306', 10),
    user: process.env.MYSQL_USER || '',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || ''
  },
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseKey: process.env.SUPABASE_ANON_KEY || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  
  // DRC Payment Gateways Configuration
  payments: {
    mpesa: {
      enabled: process.env.MPESA_ENABLED === 'true',
      shortCode: process.env.MPESA_SHORTCODE || 'VODACOM_DRC_COMMISSIONAIRES',
      apiKey: process.env.MPESA_API_KEY || '',
      publicKey: process.env.MPESA_PUBLIC_KEY || '',
      status: process.env.MPESA_API_KEY ? 'active' : 'sandbox_ready'
    },
    airtelMoney: {
      enabled: process.env.AIRTEL_ENABLED === 'true',
      clientId: process.env.AIRTEL_CLIENT_ID || '',
      clientSecret: process.env.AIRTEL_CLIENT_SECRET || '',
      baseUrl: process.env.AIRTEL_BASE_URL || 'https://openapi.airtel.africa',
      merchantNumber: process.env.AIRTEL_MERCHANT || '+243999228985',
      status: process.env.AIRTEL_CLIENT_ID && process.env.AIRTEL_CLIENT_SECRET ? 'active' : 'merchant_direct'
    },
    pawapay: {
      enabled: Boolean(process.env.PAWAPAY_API_TOKEN),
      apiToken: process.env.PAWAPAY_API_TOKEN || '',
      baseUrl: process.env.PAWAPAY_BASE_URL || 'https://api.sandbox.pawapay.io',
      status: process.env.PAWAPAY_API_TOKEN ? 'active' : 'merchant_direct'
    },
    unipay: {
      enabled: process.env.UNIPAY_ENABLED !== 'false' && Boolean(process.env.UNIPAY_API_KEY),
      apiKey: process.env.UNIPAY_API_KEY || '',
      baseUrl: (process.env.UNIPAY_BASE_URL || 'https://api.unipaycongo.com').replace(/\/+$/, ''),
      webhookSecret: unipayWebhookSecret,
      status: process.env.UNIPAY_API_KEY ? 'active' : 'not_configured'
    },
    webhookSecret: paymentWebhookSecret,
    orangeMoney: {
      enabled: process.env.ORANGE_ENABLED === 'true',
      merchantKey: process.env.ORANGE_MERCHANT_KEY || '',
      authHeader: process.env.ORANGE_AUTH || '',
      status: process.env.ORANGE_MERCHANT_KEY ? 'active' : 'sandbox_ready'
    },
    bankTransfer: {
      enabled: true,
      banks: [
        { name: 'Rawbank DRC', account: '01000-24300-889911-USD', swift: 'RAWBCDKI' },
        { name: 'Equity BCDC', account: '44500-11200-998822-USD', swift: 'BCDICDKI' },
        { name: 'Trust Merchant Bank (TMB)', account: '12100-33400-556677-USD', swift: 'TMBCCDKI' }
      ]
    }
  },

  // Exchange rate USD to CDF (Democratic Republic of Congo)
  exchangeRateUsdToCdf: parseFloat(process.env.EXCHANGE_RATE_USD_TO_CDF || '2850.00'),

  // Agency Information
  agency: {
    name: 'Cross Pixel Agency',
    brand: 'Les Commissionaires',
    slogan: '« Votre confiance, notre commission. »',
    headquarters: 'Goma, Nord-Kivu, RD Congo',
    contactEmail: 'contact@lescommissionaires.cd',
    contactPhone: '+243990000001',
    whatsapp: '+243810000001'
  }
};
