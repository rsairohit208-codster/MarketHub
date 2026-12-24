import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const RAZORPAY_KEY_ID = (process.env.RAZORPAY_KEY_ID || '').trim();
const RAZORPAY_KEY_SECRET = (process.env.RAZORPAY_KEY_SECRET || '').trim();
const RAZORPAY_CONFIGURED = Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET);

const sandboxSecret = crypto.randomBytes(32);

const PIN_ZONES: Record<string, { region: string; primaryStates: string[]; etaDays: string; codAvailable: boolean }> = {
  '1': { region: 'Delhi NCR & North India', primaryStates: ['Delhi', 'Haryana', 'Punjab', 'Himachal Pradesh', 'Jammu & Kashmir'], etaDays: '3-5 business days', codAvailable: true },
  '2': { region: 'Uttar Pradesh & Uttarakhand', primaryStates: ['Uttar Pradesh', 'Uttarakhand'], etaDays: '4-6 business days', codAvailable: true },
  '3': { region: 'Rajasthan & Gujarat', primaryStates: ['Rajasthan', 'Gujarat'], etaDays: '3-5 business days', codAvailable: true },
  '4': { region: 'Maharashtra, Goa & MP', primaryStates: ['Maharashtra', 'Goa', 'Madhya Pradesh', 'Chhattisgarh'], etaDays: '2-4 business days', codAvailable: true },
  '5': { region: 'Karnataka, Telangana & AP', primaryStates: ['Karnataka', 'Telangana', 'Andhra Pradesh'], etaDays: '2-4 business days', codAvailable: true },
  '6': { region: 'Tamil Nadu & Kerala', primaryStates: ['Tamil Nadu', 'Kerala', 'Puducherry'], etaDays: '3-5 business days', codAvailable: true },
  '7': { region: 'East & North-East India', primaryStates: ['West Bengal', 'Odisha', 'Assam', 'Meghalaya', 'Sikkim'], etaDays: '5-7 business days', codAvailable: true },
  '8': { region: 'Bihar & Jharkhand', primaryStates: ['Bihar', 'Jharkhand'], etaDays: '5-7 business days', codAvailable: true },
  '9': { region: 'Army Postal Service (APS)', primaryStates: ['India (APS)'], etaDays: '6-10 business days', codAvailable: false },
};

const METRO_PREFIXES: Record<string, string> = {
  '110': 'New Delhi',
  '122': 'Gurugram',
  '201': 'Noida',
  '302': 'Jaipur',
  '380': 'Ahmedabad',
  '395': 'Surat',
  '400': 'Mumbai',
  '411': 'Pune',
  '500': 'Hyderabad',
  '560': 'Bengaluru',
  '600': 'Chennai',
  '682': 'Kochi',
  '700': 'Kolkata',
};

const quoteSchema = z.object({
  buyerState: z.string().trim().min(2).max(80),
  commissionRate: z.number().min(0).max(40).default(10),
  freeShippingThresholdInr: z.number().min(0).max(100000).default(999),
  flatShippingInr: z.number().min(0).max(2000).default(79),
  items: z.array(
    z.object({
      productId: z.string().trim().min(1).max(128),
      sellerId: z.string().trim().min(1).max(128),
      sellerState: z.string().trim().min(2).max(80),
      unitPriceInr: z.number().positive().max(10000000),
      quantity: z.number().int().min(1).max(50),
      gstRate: z.number().min(0).max(28),
    }),
  ).min(1).max(50),
});

const createRazorpayOrderSchema = z.object({
  amountInr: z.number().positive().max(60000000),
  receipt: z.string().trim().min(3).max(40).regex(/^[a-zA-Z0-9_-]+$/),
  paymentMethod: z.enum(['upi', 'card', 'netbanking']),
});

const verifyPaymentSchema = z.object({
  mode: z.enum(['live', 'sandbox']),
  razorpayOrderId: z.string().trim().min(4).max(120),
  razorpayPaymentId: z.string().trim().min(4).max(120),
  razorpaySignature: z.string().trim().min(8).max(200),
});

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function signPayload(secret: string | Buffer, data: string): string {
  return crypto.createHmac('sha256', secret).update(data).digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'markethub', razorpayConfigured: RAZORPAY_CONFIGURED });
  });

  app.get('/api/config/payments', (_req: Request, res: Response) => {
    res.json({
      razorpayConfigured: RAZORPAY_CONFIGURED,
      keyId: RAZORPAY_CONFIGURED ? RAZORPAY_KEY_ID : null,
      mode: RAZORPAY_CONFIGURED ? 'live' : 'sandbox',
      supportedMethods: ['upi', 'card', 'netbanking', 'cod'],
    });
  });

  app.get('/api/pincode/:pin', (req: Request, res: Response) => {
    const pin = String(req.params.pin || '').trim();
    if (!/^[1-9][0-9]{5}$/.test(pin)) {
      res.status(400).json({ error: 'Enter a valid 6-digit Indian PIN code.' });
      return;
    }
    const zone = PIN_ZONES[pin[0]];
    const metroHint = METRO_PREFIXES[pin.slice(0, 3)] || null;
    res.json({
      serviceable: Boolean(zone),
      pincode: pin,
      region: zone?.region || 'Standard India Zone',
      cityHint: metroHint,
      primaryStates: zone?.primaryStates || [],
      etaDays: metroHint ? '2-3 business days' : zone?.etaDays || '4-6 business days',
      codAvailable: zone ? zone.codAvailable : true,
    });
  });

  app.post('/api/checkout/quote', (req: Request, res: Response) => {
    const parsed = quoteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid checkout quote payload.', issues: parsed.error.issues });
      return;
    }

    const { buyerState, commissionRate, freeShippingThresholdInr, flatShippingInr, items } = parsed.data;
    const normalizedBuyerState = buyerState.toLowerCase();

    let subtotalInr = 0;
    let cgstInr = 0;
    let sgstInr = 0;
    let igstInr = 0;
    let platformCommissionInr = 0;
    let sellerPayoutTotalInr = 0;

    const lineQuotes = items.map((item) => {
      // Prices on MarketHub are GST-exclusive base taxable value for transparent B2C/B2B GST invoicing
      const lineSubtotal = round2(item.unitPriceInr * item.quantity);
      const lineGst = round2((lineSubtotal * item.gstRate) / 100);
      const intraState = item.sellerState.toLowerCase() === normalizedBuyerState;
      const lineCgst = intraState ? round2(lineGst / 2) : 0;
      const lineSgst = intraState ? round2(lineGst - lineCgst) : 0;
      const lineIgst = intraState ? 0 : lineGst;
      const lineCommission = round2((lineSubtotal * commissionRate) / 100);
      const lineSellerNet = round2(lineSubtotal - lineCommission);

      subtotalInr = round2(subtotalInr + lineSubtotal);
      cgstInr = round2(cgstInr + lineCgst);
      sgstInr = round2(sgstInr + lineSgst);
      igstInr = round2(igstInr + lineIgst);
      platformCommissionInr = round2(platformCommissionInr + lineCommission);
      sellerPayoutTotalInr = round2(sellerPayoutTotalInr + lineSellerNet);

      return {
        productId: item.productId,
        sellerId: item.sellerId,
        intraState,
        subtotalInr: lineSubtotal,
        gstRate: item.gstRate,
        gstInr: lineGst,
        cgstInr: lineCgst,
        sgstInr: lineSgst,
        igstInr: lineIgst,
        commissionRate,
        commissionInr: lineCommission,
        sellerNetInr: lineSellerNet,
      };
    });

    const gstTotalInr = round2(cgstInr + sgstInr + igstInr);
    const shippingInr = subtotalInr >= freeShippingThresholdInr ? 0 : flatShippingInr;
    const totalInr = round2(subtotalInr + gstTotalInr + shippingInr);

    res.json({
      subtotalInr,
      cgstInr,
      sgstInr,
      igstInr,
      gstTotalInr,
      shippingInr,
      totalInr,
      platformCommissionInr,
      sellerPayoutTotalInr,
      freeShippingApplied: shippingInr === 0,
      lineQuotes,
    });
  });

  app.post('/api/payments/razorpay/create-order', async (req: Request, res: Response) => {
    const parsed = createRazorpayOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid payment order request.' });
      return;
    }

    const amountPaise = Math.round(parsed.data.amountInr * 100);
    if (RAZORPAY_CONFIGURED) {
      try {
        const authHeader = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');
        const response = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: amountPaise,
            currency: 'INR',
            receipt: parsed.data.receipt,
            notes: {
              marketplace: 'MarketHub',
              methodHint: parsed.data.paymentMethod,
            },
          }),
        });
        if (!response.ok) {
          res.status(502).json({ error: 'Razorpay order creation failed. Verify server credentials.' });
          return;
        }
        const data = (await response.json()) as { id: string; amount: number; currency: string };
        res.json({
          mode: 'live',
          orderId: data.id,
          amountPaise: data.amount,
          currency: data.currency,
          keyId: RAZORPAY_KEY_ID,
        });
        return;
      } catch {
        res.status(502).json({ error: 'Unable to reach Razorpay API.' });
        return;
      }
    }

    // Explicit Razorpay Sandbox Mode (keys not configured in environment)
    const orderId = `order_sbx_${crypto.randomBytes(6).toString('hex')}`;
    const paymentId = `pay_sbx_${crypto.randomBytes(6).toString('hex')}`;
    const expectedSignature = signPayload(sandboxSecret, `${orderId}|${paymentId}`);
    res.json({
      mode: 'sandbox',
      orderId,
      sandboxPaymentId: paymentId,
      sandboxSignature: expectedSignature,
      amountPaise,
      currency: 'INR',
      keyId: null,
      notice: 'Sandbox preview payment. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server secrets for live Razorpay charges.',
    });
  });

  app.post('/api/payments/razorpay/verify', (req: Request, res: Response) => {
    const parsed = verifyPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid payment verification payload.' });
      return;
    }

    const { mode, razorpayOrderId, razorpayPaymentId, razorpaySignature } = parsed.data;
    const secretToUse = mode === 'live' && RAZORPAY_CONFIGURED ? RAZORPAY_KEY_SECRET : sandboxSecret;
    const expected = signPayload(secretToUse, `${razorpayOrderId}|${razorpayPaymentId}`);
    const valid = safeEqualHex(expected, razorpaySignature);

    if (!valid) {
      res.status(400).json({ verified: false, error: 'Payment signature verification failed.' });
      return;
    }

    res.json({
      verified: true,
      mode: mode === 'live' && RAZORPAY_CONFIGURED ? 'live' : 'sandbox',
      paymentRef: razorpayPaymentId,
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(503).send('Application build missing.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MarketHub server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MarketHub server:', err);
  process.exit(1);
});
