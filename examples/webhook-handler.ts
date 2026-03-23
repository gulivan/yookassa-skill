/**
 * Webhook Handler: Express endpoint for YooKassa notifications
 *
 * Install: npm install express @a2seven/yoo-checkout
 */

import express, { Request, Response } from 'express';
import { YooCheckout } from '@a2seven/yoo-checkout';

const app = express();
app.use(express.json());

const checkout = new YooCheckout({
  shopId: process.env.YOOKASSA_SHOP_ID!,
  secretKey: process.env.YOOKASSA_SECRET_KEY!,
});

// YooKassa webhook IP ranges
const YOOKASSA_IP_PREFIXES = [
  '185.71.76.',
  '185.71.77.',
  '77.75.153.',
  '77.75.156.11',
  '77.75.156.35',
  '77.75.154.',
];

function isYookassaIP(req: Request): boolean {
  const ip = req.ip || req.socket.remoteAddress || '';
  const normalized = ip.replace('::ffff:', '');
  return YOOKASSA_IP_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

// Webhook endpoint
app.post('/webhooks/yookassa', async (req: Request, res: Response) => {
  // 1. Verify source IP
  if (!isYookassaIP(req)) {
    console.warn('Rejected webhook from unknown IP:', req.ip);
    res.status(403).send('Forbidden');
    return;
  }

  // 2. Return 200 immediately (Yookassa expects fast response)
  res.status(200).send('OK');

  // 3. Process asynchronously
  const { event, object: payment } = req.body;
  console.log(`Webhook received: ${event} for payment ${payment.id}`);

  try {
    switch (event) {
      case 'payment.succeeded':
        await handlePaymentSucceeded(payment);
        break;

      case 'payment.waiting_for_capture':
        await handleWaitingForCapture(payment);
        break;

      case 'payment.canceled':
        await handlePaymentCanceled(payment);
        break;

      case 'refund.succeeded':
        await handleRefundSucceeded(payment);
        break;

      default:
        console.log('Unknown event:', event);
    }
  } catch (error) {
    console.error(`Error processing ${event}:`, error);
    // Don't throw — we already returned 200
  }
});

// --- Event Handlers ---

async function handlePaymentSucceeded(webhookPayment: any) {
  // Always verify via API (don't trust webhook payload alone)
  const verified = await checkout.getPayment(webhookPayment.id);

  if (verified.status !== 'succeeded') {
    console.warn('Status mismatch — possible stale webhook', {
      webhook: webhookPayment.status,
      api: verified.status,
    });
    return;
  }

  const orderId = verified.metadata?.order_id;
  console.log(`Payment succeeded for order ${orderId}`);

  // TODO: Fulfill the order
  // await db.orders.update(orderId, { status: 'paid', paymentId: verified.id });
  // await sendConfirmationEmail(orderId);
}

async function handleWaitingForCapture(webhookPayment: any) {
  const verified = await checkout.getPayment(webhookPayment.id);

  if (verified.status !== 'waiting_for_capture') return;

  const orderId = verified.metadata?.order_id;
  console.log(`Payment ${verified.id} ready to capture for order ${orderId}`);

  // TODO: Decide whether to capture or cancel
  // For auto-capture scenarios:
  // await checkout.capturePayment(verified.id, {
  //   amount: verified.amount,
  // }, uuidv4());
}

async function handlePaymentCanceled(webhookPayment: any) {
  const orderId = webhookPayment.metadata?.order_id;
  console.log(`Payment canceled for order ${orderId}`);

  // TODO: Update order status
  // await db.orders.update(orderId, { status: 'payment_canceled' });
}

async function handleRefundSucceeded(refund: any) {
  console.log(`Refund ${refund.id} succeeded: ${refund.amount.value} ${refund.amount.currency}`);

  // TODO: Update order/refund records
}

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Webhook server listening on port ${PORT}`);
});
