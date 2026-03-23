# Webhooks

## Overview

YooKassa sends webhook notifications when payment statuses change. Webhooks are the **primary way** to track payment lifecycle — never rely solely on redirect URLs.

## Event Types

| Event | Description | Solutions |
|-------|-------------|-----------|
| `payment.waiting_for_capture` | Payment authorized, funds held | Payments, Split, Safe Deal |
| `payment.succeeded` | Payment captured successfully | All |
| `payment.canceled` | Payment canceled | All |
| `payment_method.active` | Payment method saved successfully | All |
| `refund.succeeded` | Refund completed | Payments, Split, Safe Deal |
| `payout.succeeded` | Payout completed | Payouts, Safe Deal |
| `payout.canceled` | Payout canceled | Payouts, Safe Deal |
| `deal.closed` | Deal closed | Safe Deal |

## Webhook Configuration

### Via Dashboard (HTTP Basic Auth — Standard)

1. Go to **Integration → HTTP-notifications settings**
2. Add your endpoint URL (must be HTTPS)
3. Select which events to receive
4. Save and test

### Via API (OAuth — Partners Only)

```typescript
const webhook = await checkout.createWebHook({
  event: 'payment.succeeded',
  url: 'https://myapp.com/webhooks/yookassa',
}, uuidv4());
```

Each OAuth token requires its own webhook configuration.

### Technical Requirements

- **Protocol:** HTTPS only
- **Port:** 443 or 8443
- **TLS/SSL:** Version 1.2 or higher
- **Certificate:** Any valid certificate or self-signed accepted

## Webhook Payload Structure

```json
{
  "type": "notification",
  "event": "payment.succeeded",
  "object": {
    "id": "2a7834a6-000f-5000-8000-1c5612dabf5e",
    "status": "succeeded",
    "paid": true,
    "amount": {
      "value": "500.00",
      "currency": "RUB"
    },
    "payment_method": {
      "type": "bank_card",
      "id": "2a7834a6-000f-5000-8000-1c5612dabf5e",
      "saved": false,
      "card": {
        "first6": "411111",
        "last4": "1111",
        "expiry_month": "12",
        "expiry_year": "2025",
        "card_type": "Visa"
      }
    },
    "created_at": "2024-01-15T10:30:00.000+00:00",
    "captured_at": "2024-01-15T10:31:00.000+00:00",
    "metadata": {
      "order_id": "order-123"
    }
  }
}
```

**Fields:**
- `type` — Always `"notification"`
- `event` — The event name (e.g., `"payment.succeeded"`)
- `object` — Complete resource object (payment, refund, payout, etc.) with all current data at the moment of the event

## Security

### Method 1: IP Whitelist

Verify that webhooks come from YooKassa's IP ranges. Reject requests from unknown IPs.

**YooKassa IP Ranges:**

```
185.71.76.0/27
185.71.77.0/27
77.75.153.0/25
77.75.156.11
77.75.156.35
77.75.154.128/25
2a02:5180::/32
```

#### Express.js IP Verification

```typescript
import { Request } from 'express';

const YOOKASSA_IPS = [
  '185.71.76.',
  '185.71.77.',
  '77.75.153.',
  '77.75.156.11',
  '77.75.156.35',
  '77.75.154.',
];

function isYookassaIP(req: Request): boolean {
  const ip = req.ip || req.socket.remoteAddress || '';
  const normalizedIp = ip.replace('::ffff:', '');
  return YOOKASSA_IPS.some(prefix => normalizedIp.startsWith(prefix));
}
```

**Note:** If behind a reverse proxy (nginx, CloudFlare), configure `trust proxy` and use `X-Forwarded-For` or `X-Real-IP` headers.

### Method 2: Status Verification via API

Validate the notification by fetching the object from the API and comparing statuses. This prevents replay attacks and spoofed webhooks.

```typescript
const verified = await checkout.getPayment(webhookPayment.id);
if (verified.status !== webhookPayment.status) {
  // Status mismatch — likely spoofed or stale
  return;
}
```

**Use both methods together for maximum security.**

## Response Requirements

- **Must return HTTP 200** — Any other status code causes YooKassa to retry
- **Response body:** Ignored by YooKassa
- **Response headers:** Ignored by YooKassa
- **Idempotent handling** — You may receive the same webhook multiple times

## Retry Behavior

If your endpoint doesn't return HTTP 200:

- YooKassa retries delivery for **24 hours** from the event occurrence
- Retry intervals increase over time
- After 24 hours, the notification is dropped
- You should reconcile missed webhooks via API polling

## Handling Webhooks Pattern

```typescript
import express from 'express';

const app = express();
app.use(express.json());

app.post('/webhooks/yookassa', async (req, res) => {
  // 1. Verify IP
  if (!isYookassaIP(req)) {
    return res.status(403).send('Forbidden');
  }

  // 2. Return 200 immediately
  res.status(200).send('OK');

  // 3. Process asynchronously
  const { event, object } = req.body;

  try {
    switch (event) {
      case 'payment.succeeded':
        await handlePaymentSucceeded(object);
        break;
      case 'payment.waiting_for_capture':
        await handleWaitingForCapture(object);
        break;
      case 'payment.canceled':
        await handlePaymentCanceled(object);
        break;
      case 'payment_method.active':
        await handlePaymentMethodSaved(object);
        break;
      case 'refund.succeeded':
        await handleRefundSucceeded(object);
        break;
      case 'payout.succeeded':
        await handlePayoutSucceeded(object);
        break;
      case 'payout.canceled':
        await handlePayoutCanceled(object);
        break;
      case 'deal.closed':
        await handleDealClosed(object);
        break;
    }
  } catch (error) {
    console.error('Webhook processing error:', error);
    // Don't throw — we already returned 200
  }
});
```

## Verifying Payment Status

After receiving a webhook, verify the payment status via API:

```typescript
async function handlePaymentSucceeded(webhookPayment: any) {
  const verified = await checkout.getPayment(webhookPayment.id);

  if (verified.status !== 'succeeded') {
    console.warn('Payment status mismatch', {
      webhookStatus: webhookPayment.status,
      apiStatus: verified.status,
    });
    return;
  }

  // Safe to fulfill
  const orderId = verified.metadata?.order_id;
  await fulfillOrder(orderId);
}
```

## Testing Webhooks Locally

Use tools like `ngrok` or `localtunnel` to expose your local server:

```bash
ngrok http 3000
# Use the HTTPS URL as your webhook endpoint in YooKassa dashboard
```

For automated testing, send mock webhook payloads:

```bash
curl -X POST http://localhost:3000/webhooks/yookassa \
  -H "Content-Type: application/json" \
  -d '{
    "type": "notification",
    "event": "payment.succeeded",
    "object": {
      "id": "test-payment-id",
      "status": "succeeded",
      "amount": { "value": "500.00", "currency": "RUB" },
      "metadata": { "order_id": "test-order" }
    }
  }'
```

**Important:** Use separate notification URLs for test and production environments.
