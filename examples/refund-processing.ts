/**
 * Refund Processing: Full and partial refunds with YooKassa
 *
 * Refunds can only be issued for payments with status "succeeded".
 * Total refunded amount cannot exceed the original payment amount.
 */

import { YooCheckout } from '@a2seven/yoo-checkout';
import { v4 as uuidv4 } from 'uuid';

const checkout = new YooCheckout({
  shopId: process.env.YOOKASSA_SHOP_ID!,
  secretKey: process.env.YOOKASSA_SECRET_KEY!,
});

// Full refund
async function fullRefund(paymentId: string, email: string) {
  // Get original payment to know the amount
  const payment = await checkout.getPayment(paymentId);

  if (payment.status !== 'succeeded') {
    throw new Error(`Cannot refund payment in status: ${payment.status}`);
  }

  const refund = await checkout.createRefund(
    {
      payment_id: paymentId,
      amount: payment.amount, // Full amount
      receipt: {
        customer: { email },
        items: [
          {
            description: 'Full refund',
            quantity: '1.00',
            amount: payment.amount,
            vat_code: 1,
            payment_subject: 'service',
            payment_mode: 'full_payment',
          },
        ],
      },
    },
    uuidv4()
  );

  console.log(`Refund created: ${refund.id}, status: ${refund.status}`);
  return refund;
}

// Partial refund
async function partialRefund(
  paymentId: string,
  refundAmount: string,
  description: string,
  email: string
) {
  const refund = await checkout.createRefund(
    {
      payment_id: paymentId,
      amount: { value: refundAmount, currency: 'RUB' },
      description,
      receipt: {
        customer: { email },
        items: [
          {
            description,
            quantity: '1.00',
            amount: { value: refundAmount, currency: 'RUB' },
            vat_code: 1,
            payment_subject: 'service',
            payment_mode: 'full_payment',
          },
        ],
      },
    },
    uuidv4()
  );

  console.log(`Partial refund of ${refundAmount} RUB: ${refund.id}`);
  return refund;
}

// Check refund status
async function checkRefund(refundId: string) {
  const refund = await checkout.getRefund(refundId);
  console.log(`Refund ${refundId}: ${refund.status}`);
  // status: 'pending' | 'succeeded' | 'canceled'
  return refund;
}

// Refund with multiple line items (for partial order refunds)
async function refundItems(
  paymentId: string,
  items: Array<{ description: string; amount: string; quantity: string; vatCode: number }>,
  email: string
) {
  const totalAmount = items
    .reduce((sum, item) => sum + parseFloat(item.amount), 0)
    .toFixed(2);

  const refund = await checkout.createRefund(
    {
      payment_id: paymentId,
      amount: { value: totalAmount, currency: 'RUB' },
      receipt: {
        customer: { email },
        items: items.map((item) => ({
          description: item.description,
          quantity: item.quantity,
          amount: { value: item.amount, currency: 'RUB' },
          vat_code: item.vatCode,
          payment_subject: 'commodity' as const,
          payment_mode: 'full_payment' as const,
        })),
      },
    },
    uuidv4()
  );

  console.log(`Multi-item refund of ${totalAmount} RUB: ${refund.id}`);
  return refund;
}

// Example usage
async function example() {
  const paymentId = '2a7834a6-000f-5000-8000-1c5612dabf5e';
  const email = 'user@example.com';

  // Full refund
  // await fullRefund(paymentId, email);

  // Partial refund
  // await partialRefund(paymentId, '250.00', 'Partial refund - item returned', email);

  // Multi-item refund
  // await refundItems(paymentId, [
  //   { description: 'Widget A', amount: '500.00', quantity: '1.00', vatCode: 4 },
  //   { description: 'Widget B', amount: '300.00', quantity: '1.00', vatCode: 4 },
  // ], email);
}
