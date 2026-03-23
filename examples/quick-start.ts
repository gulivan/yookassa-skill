/**
 * Quick Start: Basic one-stage payment with YooKassa
 *
 * Install: npm install @a2seven/yoo-checkout uuid
 * Env: YOOKASSA_SHOP_ID, YOOKASSA_SECRET_KEY
 */

import { YooCheckout } from '@a2seven/yoo-checkout';
import { v4 as uuidv4 } from 'uuid';

const checkout = new YooCheckout({
  shopId: process.env.YOOKASSA_SHOP_ID!,
  secretKey: process.env.YOOKASSA_SECRET_KEY!,
});

// Create a one-stage payment (auto-capture)
async function createPayment(orderId: string, amount: string, email: string) {
  const idempotenceKey = uuidv4();

  const payment = await checkout.createPayment(
    {
      amount: { value: amount, currency: 'RUB' },
      capture: true,
      description: `Order #${orderId}`,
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
            payment_subject: 'service',
            payment_mode: 'full_payment',
          },
        ],
      },
      metadata: { order_id: orderId },
    },
    idempotenceKey
  );

  // Redirect user to this URL to complete payment
  const redirectUrl = payment.confirmation.confirmation_url;
  console.log('Redirect user to:', redirectUrl);
  console.log('Payment ID:', payment.id);

  return payment;
}

// Check payment status
async function checkPayment(paymentId: string) {
  const payment = await checkout.getPayment(paymentId);
  console.log(`Payment ${paymentId}: ${payment.status}`);
  return payment;
}

// Example usage
createPayment('12345', '500.00', 'user@example.com');
