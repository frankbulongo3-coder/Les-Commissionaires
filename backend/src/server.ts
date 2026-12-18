import express, { Request, Response } from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { config } from './config';
import apiRoutes from './routes';
import { db } from './db';
import { isAllowedCorsOrigin } from './utils/securityRules';
import { PaymentService } from './services/paymentService';

const app = express();
app.set('trust proxy', 1);

const fallbackUploadDir = path.join(os.tmpdir(), 'les-commissionaires-uploads');

// Ensure upload directories exist (ignore EACCES on restricted cPanel folders)
try {
  if (!fs.existsSync(config.uploadDir)) {
    fs.mkdirSync(config.uploadDir, { recursive: true, mode: 0o775 });
  }
} catch {
  // Handled by fallbackUploadDir
}
try {
  if (!fs.existsSync(fallbackUploadDir)) {
    fs.mkdirSync(fallbackUploadDir, { recursive: true });
  }
} catch {
  // Ignore
}

// Apply configured origins per request while allowing same-origin and non-browser requests.
app.use((req, res, next) => {
  const origin = req.get('origin');
  const sameOrigin = Boolean(origin && origin === `${req.protocol}://${req.get('host')}`);
  cors({
    origin: (_origin, callback) => {
      return callback(null, isAllowedCorsOrigin(_origin, sameOrigin, config.corsOrigin));
    },
    credentials: true
  })(req, res, next);
});
app.use(express.json({
  limit: '15mb',
  verify: (req: any, _res, buffer) => {
    // Keep the raw body for UniPayCongo HMAC webhook verification.
    req.rawBody = buffer;
  }
}));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Static file serving for uploads (primary + tmpdir fallback)
app.use('/uploads', (req: Request, res: Response, next: any) => {
  if (!/\.(jpg|jpeg|png|webp|gif|bmp|heic|heif)$/i.test(req.path)) {
    res.status(404).json({ success: false, error: 'Fichier non disponible' });
    return;
  }
  next();
});
app.use('/uploads', express.static(config.uploadDir, {
  setHeaders: res => res.setHeader('X-Content-Type-Options', 'nosniff')
}));
app.use('/uploads', express.static(fallbackUploadDir, {
  setHeaders: res => res.setHeader('X-Content-Type-Options', 'nosniff')
}));

// Health check endpoint
app.get('/api/health', (req: Request, res: Response) => {
  const { mode, connected, detail } = db.getStatus();
  res.status(connected ? 200 : 503).json({
    status: connected ? 'healthy' : 'unhealthy',
    service: 'Les Commissionaires Production API',
    domain: config.domain,
    company: config.agency.name,
    slogan: config.agency.slogan,
    database: { mode, connected, detail },
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

app.get('/admin-setup', (_req: Request, res: Response) => {
  res.redirect(302, '/#/admin-setup');
});

// API Routes
app.use('/api/v1', apiRoutes);

// Static frontend serving (supports frontend/dist or root index.html on cPanel)
const primaryDist = path.resolve(__dirname, '../../frontend/dist');
const fallbackDist = path.resolve(__dirname, '../..');
const frontendDist = fs.existsSync(path.join(primaryDist, 'index.html'))
  ? primaryDist
  : fs.existsSync(path.join(fallbackDist, 'index.html'))
  ? fallbackDist
  : '';

if (frontendDist) {
  app.use(express.static(frontendDist, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      }
    }
  }));
  app.use((req: Request, res: Response, next: any) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
      return next();
    }
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

// Global Error Handler
app.use((err: any, req: Request, res: Response, next: any) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({
    success: false,
    error: 'Une erreur interne est survenue sur le serveur'
  });
});

// Start listening immediately (required for Namecheap cPanel / Phusion Passenger)
export const httpServer = app.listen(config.port, () => {
  console.log(`=======================================================`);
  console.log(`   LES COMMISSIONAIRES — PRODUCTION APPLICATION`);
  console.log(`   Domaine: ${config.domain}`);
  console.log(`   Exploité par Cross Pixel Agency (Goma, RD Congo)`);
  console.log(`   Slogan: "${config.agency.slogan}"`);
  console.log(`   Application en écoute sur le port ${config.port}`);
  console.log(`=======================================================`);
});

// Initialize MySQL / PostgreSQL database connection
db.init()
  .then(() => {
    console.log(`   Base de données active: ${db.getStatus().detail}`);
    startUniPayStatusPoller();
  })
  .catch(err => {
    console.error('Database initialization failed:', err?.message || 'Database unavailable');
  });

export default app;

/**
 * Fallback confirmation loop for live UniPayCongo collections. The webhook is
 * preferred when configured; polling keeps payments confirmable when the
 * customer closes the browser before entering their PIN or when no webhook
 * has been configured yet.
 */
function startUniPayStatusPoller(): void {
  if (!config.payments.unipay.enabled || !config.payments.unipay.apiKey) return;
  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      const cutoff = Date.now() - 30 * 60 * 1000;
      const pending = db.getData().payments.filter(payment =>
        ['pending', 'processing'].includes(payment.status) &&
        Boolean(payment.metadata?.unipay?.transaction_id) &&
        !payment.metadata?.unipay?.sandbox &&
        new Date(payment.created_at).getTime() >= cutoff
      );
      for (const payment of pending) {
        await PaymentService.syncUnipayStatus(payment.id);
      }
    } catch (error) {
      console.error('UniPayCongo status poll error:', error);
    } finally {
      running = false;
    }
  }, 60000);
  timer.unref?.();
}
