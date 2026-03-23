# Error Handling

## HTTP Status Codes

| Code | Meaning | Action |
|------|---------|--------|
| `200` | Success | Process response |
| `400` | Bad request (validation error) | Fix request parameters, use NEW idempotency key |
| `401` | Authentication failed | Check shop_id and secret_key |
| `403` | Forbidden | Check permissions, contact YooKassa manager |
| `404` | Resource not found | Check payment/refund ID, verify correct store |
| `405` | Wrong HTTP method | Fix method (e.g., POST not GET) |
| `415` | Wrong content type | Set `Content-Type: application/json` |
| `429` | Too many requests | Back off and retry |
| `500` | Internal server error | **Does NOT indicate success/failure** — check status via GET |

## Error Response Format

```json
{
  "type": "error",
  "id": "ab1232da-45f6-7890-abcd-ef1234567890",
  "code": "invalid_request",
  "description": "Missing required parameter: amount",
  "parameter": "amount"
}
```

**Fields:**
- `type` — Always `"error"`
- `id` — Unique error identifier (UUID)
- `code` — Error code constant
- `description` — Human-readable message
- `parameter` — (Optional) Field that caused the error

## Error Codes

| Code | HTTP Status | Description | Resolution |
|------|-------------|-------------|------------|
| `invalid_request` | 400 | Incorrect request, violates API rules | Check required fields and formats |
| `not_supported` | 400 | Unsupported operation | Check if method supports this action |
| `invalid_credentials` | 401 | Invalid shop ID or secret key | Verify shopId/secretKey, test vs prod |
| `forbidden` | 403 | Valid credentials, insufficient permissions | Check dashboard permissions, contact manager |
| `not_found` | 404 | Resource doesn't exist | Verify payment/refund ID, correct store |
| `too_many_requests` | 429 | Rate limit exceeded | Implement exponential backoff |
| `internal_server_error` | 500 | YooKassa technical problem | Retry with same idempotence key |

## HTTP 500 — Critical Handling

**HTTP 500 does NOT indicate success or failure.** The payment may have succeeded even if 500 was returned.

**Official process:**
1. Retry with **same data and same idempotency key**, OR
2. GET the payment object to check actual status
3. If still 500, retry at increasing intervals (Fibonacci sequence recommended)
4. If >30 minutes of continuous 500, contact YooKassa technical support

**For payment creation specifically:** If HTTP 500 occurs, YooKassa attempts to auto-cancel the transaction.

**DO NOT:**
- Create a duplicate payment immediately
- Assume payment failed
- Process as successful

## Retry Strategy

### When to Retry

| HTTP Code | Retry? | Use Same Idempotency Key? |
|-----------|--------|---------------------------|
| `400` | No — fix the request | No — use new key |
| `401` | No — fix credentials | Either OK |
| `403` | No — get permissions first | No — use new key |
| `404` | No — fix resource ID | No — use new key |
| `405` | No — fix HTTP method | No — use new key |
| `415` | No — fix content type | No — use new key |
| `429` | Yes — with backoff | Yes — same key OK |
| `500` | Yes — **MUST** retry | Yes — **MUST** use same key |
| Network timeout | Yes — retry | Yes — **MUST** use same key |

### Exponential Backoff Pattern

```typescript
async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  baseDelay = 1000
): Promise<T> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      const status = error?.errorCode || error?.response?.status;

      // Don't retry client errors (except 429)
      if (status && status >= 400 && status < 500 && status !== 429) {
        throw error;
      }

      if (attempt === maxRetries) throw error;

      const delay = baseDelay * Math.pow(2, attempt) + Math.random() * 1000;
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  throw new Error('Unreachable');
}

// Usage
const payment = await withRetry(() =>
  checkout.createPayment(payload, idempotenceKey)
);
```

### Idempotency on Retry

**Always use the same idempotence key when retrying the same operation.**

**Idempotency key behavior:**
- Same data + same key (within 24h) → Returns cached original result
- Same data + different key → Processes as NEW request
- After 24 hours → All requests processed as new regardless of key
- Key too long (>64 chars) → Returns `invalid_request` error with `parameter: "Idempotence-Key"`

```typescript
// Store the key before the request
const idempotenceKey = uuidv4();
await db.orders.update(orderId, { idempotenceKey });

// Retry safely
const payment = await withRetry(() =>
  checkout.createPayment(payload, idempotenceKey)
);
```

## SDK Error Handling

The `@a2seven/yoo-checkout` SDK throws errors matching `ICreateError`:

```typescript
interface ICreateError {
  type: 'error';
  id: string;               // Unique error ID
  code: string;              // Error code (e.g., 'invalid_request')
  description: string;       // Human-readable message
  parameter: string;         // Field that caused the error
  errorCode: number;         // HTTP status code (400, 401, 403, 404, 429, 500)
}
```

```typescript
try {
  const payment = await checkout.createPayment(payload, uuidv4());
} catch (error: any) {
  console.error('Error code:', error.code);
  console.error('Description:', error.description);
  console.error('HTTP status:', error.errorCode);
  console.error('Parameter:', error.parameter);

  if (error.errorCode === 400) {
    // Validation error — fix request
  } else if (error.errorCode === 401) {
    // Auth error — check credentials
  } else if (error.errorCode === 429) {
    // Rate limited — back off and retry
  } else if (error.errorCode >= 500) {
    // Server error — retry with same idempotence key
  }
}
```

## Refund Error Handling

### Refund Prerequisites

Before refunding, verify:
1. **Payment status:** Must be `succeeded`
2. **Payment age:** Sberbank <1 year, others <3 years, cards <15 months recommended
3. **Payment method:** Check if method supports full/partial refunds
4. **Refund target:** Refunds ONLY go to original payment method — cannot redirect

### Partial Refund Rules

- **Minimum:** 1 RUB per partial refund
- **Remainder constraint:** After refund, remaining balance must be ≥1 RUB or exactly 0 RUB
- **Multiple refunds:** Allowed — sum cannot exceed original payment amount

**Example — NOT allowed:**
- Payment: 10 RUB, Refund: 9.50 RUB → Remaining 0.50 RUB < 1 RUB
- **Solution:** Refund 9 RUB + 1 RUB separately, OR full refund 10 RUB

### Refund Cancellation Details

When a refund fails, `cancellation_details` contains:

**Party values:** `yoo_money` (YooKassa) or `refund_network` (external participant)

| Reason | Description | Action |
|--------|-------------|--------|
| `general_decline` | No specific reason | Contact support |
| `insufficient_funds` | Not enough balance for refund | Check YooKassa balance |
| `rejected_by_payee` | Issuer/bank declined | User contacts bank; retry with new key if resolved |
| `rejected_by_timeout` | Technical issue on initiator side | Retry with new key; if >30 min contact support |
| `yoo_money_account_closed` | User closed YooMoney wallet | Cannot refund via YooKassa; refund directly |

**Electronic certificate refund errors:**
- `payment_article_number_not_found` — Missing article number
- `payment_basket_id_not_found` — NSPK didn't find authorized cart
- `payment_tru_code_not_found` — Missing TRU code
- `some_articles_already_refunded` — Items already returned
- `too_many_refunding_articles` — Return quantity exceeds original

## Test Cards

### Successful Payments

| Card Number | Type | 3-D Secure |
|-------------|------|------------|
| `5555555555554477` | Mastercard | Yes |
| `5555555555554444` | Mastercard | No |
| `6759649826438453` | Maestro | No |
| `4793128161644804` | Visa | Yes |
| `4111111111111111` | Visa | No |
| `4175001000000017` | Visa Electron | No |
| `2200000000000004` | Mir | Yes |
| `2202474301322987` | Mir | No |
| `370000000000002` | American Express | No |
| `3528000700000000` | JCB | No |
| `36700102000000` | Diners Club | No |

**For recurring (autopayment) testing:** Use cards **without 3-D Secure** (e.g., `5555555555554444`).
**Expiry:** Any future month/year. **CVC/3DS code:** Any numbers.

### Failed Payments — Canceled by Payment Network

| Card Number | Type | Cancellation Reason |
|-------------|------|---------------------|
| `5555555555554592` | Mastercard | `3d_secure_failed` |
| `4839665499603842` | Visa | `3d_secure_failed` |
| `2200000000000012` | Mir | `3d_secure_failed` |
| `5555555555554535` | Mastercard | `call_issuer` |
| `4926946416239025` | Visa | `call_issuer` |
| `2200000000000020` | Mir | `call_issuer` |
| `5555555555554543` | Mastercard | `card_expired` |
| `4141435412630840` | Visa | `card_expired` |
| `2200000000000038` | Mir | `card_expired` |
| `5555555555554568` | Mastercard | `fraud_suspected` |
| `4483274282299972` | Visa | `fraud_suspected` |
| `2200000000000046` | Mir | `fraud_suspected` |
| `5555555555554527` | Mastercard | `general_decline` |
| `4889971706588753` | Visa | `general_decline` |
| `2202202212312379` | Mir | `general_decline` |
| `5555555555554600` | Mastercard | `insufficient_funds` |
| `4562265587712390` | Visa | `insufficient_funds` |
| `2200000000000053` | Mir | `insufficient_funds` |
| `5555555555554618` | Mastercard | `invalid_card_number` |
| `4951017853630544` | Visa | `invalid_card_number` |
| `2201382000000013` | Mir | `invalid_card_number` |
| `5555555555554626` | Mastercard | `invalid_csc` |
| `4194180666146368` | Visa | `invalid_csc` |
| `2200770212727079` | Mir | `invalid_csc` |
| `5555555555554501` | Mastercard | `issuer_unavailable` |
| `4654130848359150` | Visa | `issuer_unavailable` |
| `2201382000000021` | Mir | `issuer_unavailable` |
| `5555555555554576` | Mastercard | `payment_method_limit_exceeded` |
| `4565231022577548` | Visa | `payment_method_limit_exceeded` |
| `2201382000000039` | Mir | `payment_method_limit_exceeded` |
| `5555555555554550` | Mastercard | `payment_method_restricted` |
| `4233961169071671` | Visa | `payment_method_restricted` |
| `2201382000000047` | Mir | `payment_method_restricted` |

### Failed Payments — Canceled by YooKassa

| Card Number | Type | Cancellation Reason |
|-------------|------|---------------------|
| `5555555555554584` | Mastercard | `country_forbidden` |
| `4969751510013864` | Visa | `country_forbidden` |
| `2201382000000054` | Mir | `country_forbidden` |
| `5555555555554634` | Mastercard | `fraud_suspected` |
| `4119098878796485` | Visa | `fraud_suspected` |
| `2201696981989955` | Mir | `fraud_suspected` |

### Recurring Payment Failure Cards

Save these cards first, then use the saved `payment_method_id` for a subsequent payment:

| Card Number | Type | Result |
|-------------|------|--------|
| `5555555555554642` | Mastercard | `insufficient_funds` |
| `4000000000000002` | Visa | `insufficient_funds` |
| `2200000000000079` | Mir | `insufficient_funds` |

### Test Wallet (YooMoney)

No test wallet required. In demo store, YooMoney wallet payments complete automatically — click "Pay" in the form, no login needed.

### Demo Store Setup

- Up to **20 demo stores** allowed per account
- Demo store created automatically during sign-up (select "testing payments")
- Or add via [Merchant Profile](https://yookassa.ru/my/)
- All payment objects have `"test": true` parameter
- All API features available in test mode (including features requiring manager approval)
- **No real money** transferred; receipts only simulated

## Webhook Error Handling

See `webhooks.md` for webhook-specific error patterns. Key points:

- Always return HTTP 200 from webhook endpoint
- Process webhook asynchronously after responding
- Verify payment status via API (don't trust webhook payload alone)
- Handle duplicate webhook deliveries idempotently

## Common Debugging Checklist

1. **Payment stuck in `pending`** — User hasn't completed payment yet; check `confirmation_url`
2. **Webhook not received** — Check dashboard config, HTTPS requirement, IP whitelist
3. **Amount mismatch in capture** — Capture amount must be ≤ held amount
4. **Receipt error** — Item amounts must sum to payment total; customer email/phone required
5. **"Invalid credentials"** — Check if using test vs. production keys
6. **Idempotency conflict** — Using same key for different operations; generate new UUID per operation
7. **HTTP 500 on payment** — DO NOT create duplicate; check status via GET, retry with same key
8. **Refund fails with `insufficient_funds`** — Check YooKassa balance (daily receipts < refund amount)
9. **Partial refund rejected** — Remainder must be ≥1 RUB or exactly 0

## Time Limits Summary

| Operation | Time Limit |
|-----------|------------|
| Idempotency key validity | 24 hours |
| Capture window | 2 hours – 7 days (check `expires_at`) |
| Refund window (Sberbank) | <1 year |
| Refund window (other methods) | <3 years |
| Refund window (cards, recommended) | <15 months |
| Webhook retry window | 24 hours |
| API request timeout | 30 seconds |
