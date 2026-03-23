/**
 * Two-Stage Payment: Hold funds, then capture or cancel
 *
 * Use case: Physical goods (capture after shipping),
 * or when final amount may differ from initial hold.
 */

import { YooCheckout } from '@a2seven/yoo-checkout';
import { v4 as uuidv4 } from 'uuid';

const checkout = new YooCheckout({
  shopId: process.env.YOOKASSA_SHOP_ID!,
  secretKey: process.env.YOOKASSA_SECRET_KEY!,
});

// Step 1: Create a hold (authorize without capture)
async function createHold(orderId: string, amount: string, email: string) {
  const payment = await checkout.createPayment(
    {
      amount: { value: amount, currency: 'RUB' },
      capture: false, // Two-stage: hold only
      description: `Order #${orderId} - Hold`,
      confirmation: {
        type: 'redirect',
        return_url: `https://myapp.com/orders/${orderId}/complete`,
      },
      receipt: {
        customer: { email },
        items: [
          {
            description: `Order #${orderId}`,
            quantity: '1.00',
            amount: { value: amount, currency: 'RUB' },
            vat_code: 1,
            payment_subject: 'commodity',
            payment_mode: 'full_prepayment',
          },
        ],
      },
      metadata: { order_id: orderId },
    },
    uuidv4()
  );

  console.log('Hold created:', payment.id);
  console.log('Redirect user to:', payment.confirmation.confirmation_url);
  return payment;
}

// Step 2a: Capture the held funds (after shipping, etc.)
async function capturePayment(paymentId: string, amount: string) {
  const captured = await checkout.capturePayment(
    paymentId,
    {
      amount: { value: amount, currency: 'RUB' },
    },
    uuidv4()
  );

  console.log(`Payment ${paymentId} captured: ${captured.status}`);
  return captured;
}

// Step 2a (alt): Partial capture — charge less than the hold
async function partialCapture(paymentId: string, reducedAmount: string) {
  const captured = await checkout.capturePayment(
    paymentId,
    {
      amount: { value: reducedAmount, currency: 'RUB' },
      // Remaining difference is automatically released
    },
    uuidv4()
  );

  console.log(`Partial capture of ${reducedAmount} RUB: ${captured.status}`);
  return captured;
}

// Step 2b: Cancel the hold (release funds)
async function cancelHold(paymentId: string) {
  const canceled = await checkout.cancelPayment(paymentId, uuidv4());

  console.log(`Payment ${paymentId} canceled: ${canceled.status}`);
  return canceled;
}

// Example flow
async function example() {
  // 1. Create hold for 2000 RUB
  const hold = await createHold('order-789', '2000.00', 'user@example.com');

  // 2. After webhook confirms waiting_for_capture...

  // Option A: Capture full amount
  // await capturePayment(hold.id, '2000.00');

  // Option B: Partial capture (one item out of stock)
  // await partialCapture(hold.id, '1500.00');

  // Option C: Cancel entirely
  // await cancelHold(hold.id);
}
