# API Authentication & Headers

## Base URL

```
https://api.yookassa.ru/v3
```

All requests use HTTPS. HTTP is not supported.
Same base URL for both test and production — mode is determined by credentials used.

## Basic Authentication

Primary authentication method for direct integrations.

```
Authorization: Basic <base64(shopId:secretKey)>
```

### Getting Credentials

1. Register at [yookassa.ru](https://yookassa.ru/)
2. Go to **Settings → API Keys** in the merchant dashboard
3. Shop ID: numeric identifier (e.g., `123456`)
4. Secret Key: generated in dashboard (e.g., `test_Fh8hUAVVBGUGbjmlzba6TB...`)

### SDK Configuration

```typescript
import { YooCheckout } from '@a2seven/yoo-checkout';

const checkout = new YooCheckout({
  shopId: process.env.YOOKASSA_SHOP_ID!,
  secretKey: process.env.YOOKASSA_SECRET_KEY!,
});
```

#### Full Constructor Options (`IYooCheckoutOptions`)

```typescript
interface IYooCheckoutOptions {
  shopId: string;        // Required: YooKassa shop ID
  secretKey: string;     // Required: Secret key for Basic Auth
  token?: string;        // Optional: OAuth token (required for webhook API and getShop)
  debug?: boolean;       // Optional: Enable debug logging
}
```

**Note:** The `token` option is needed only for programmatic webhook management (`createWebHook`, `getWebHookList`, `deleteWebHook`) and `getShop()`. These require the YooKassa affiliate/partner program. Most integrations don't need it.

### Raw HTTP Example

```typescript
const credentials = Buffer.from(`${shopId}:${secretKey}`).toString('base64');

const response = await fetch('https://api.yookassa.ru/v3/payments', {
  method: 'POST',
  headers: {
    'Authorization': `Basic ${credentials}`,
    'Content-Type': 'application/json',
    'Idempotence-Key': uuidv4(),
  },
  body: JSON.stringify(payload),
});
```

## OAuth2 Authentication (Partners Only)

For marketplace/platform integrations where you process payments on behalf of other merchants.

```
Authorization: Bearer <oauth_token>
```

OAuth tokens are obtained through the YooKassa partner program. Most integrations use Basic Auth.

In the SDK, pass the OAuth token via the `token` constructor option.

## Required Headers

### Idempotence-Key (Required for POST requests)

Every POST request (create payment, capture, cancel, refund) **must** include an `Idempotence-Key` header.

```
Idempotence-Key: <unique-uuid-v4>
```

**Rules:**
- Must be unique per logical operation
- UUID v4 recommended
- Same key + same data → returns cached original result (no duplicate charge)
- Same key + different data → returns error
- Keys expire after **24 hours**
- Maximum length: 64 characters
- If API can't respond within 30 seconds, it returns HTTP 500 — retry with same key at 1-minute intervals

**Pattern:**
```typescript
import { v4 as uuidv4 } from 'uuid';

// Each new operation gets a new key
const createKey = uuidv4();
const payment = await checkout.createPayment(payload, createKey);

// Retrying the SAME operation uses the SAME key
const retryResult = await checkout.createPayment(payload, createKey); // Returns cached result

// A different operation gets a different key
const captureKey = uuidv4();
await checkout.capturePayment(paymentId, capturePayload, captureKey);
```

**Best Practice:** Store the idempotence key alongside the order in your database so you can safely retry on failure.

### Content-Type

```
Content-Type: application/json
```

All request and response bodies use JSON.

## Test Environment

YooKassa provides test credentials for development:

- Test shop IDs and secret keys are available in the dashboard
- Test mode is determined by the credentials used, not by a separate endpoint
- Same base URL (`https://api.yookassa.ru/v3`) for both test and production

### Test Card Numbers

| Card Number | Scenario |
|-------------|----------|
| `1111 1111 1111 1026` | Successful payment |
| `1111 1111 1111 1042` | Payment declined |
| `1111 1111 1111 1059` | 3D Secure required |

(Check YooKassa dashboard for the full list of test scenarios.)

## Rate Limits

- Exceeding rate limits returns HTTP `429 Too Many Requests`
- Use idempotency keys to safely retry without duplication
- Implement exponential backoff for retries
