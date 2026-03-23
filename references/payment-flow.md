# Payment Flow & Lifecycle

## Payment Statuses

| Status | Description | Actions Available |
|--------|-------------|-------------------|
| `pending` | Payment created, waiting for user action | Wait for confirmation or auto-cancel |
| `waiting_for_capture` | User authorized, funds held (two-stage) | Capture, Cancel |
| `succeeded` | Payment completed | Refund |
| `canceled` | Payment canceled (final) | None |

## Status Transitions

```
                    ┌─── canceled
                    │
pending ────────────┤
                    │
                    ├─── succeeded (one-stage, capture: true)
                    │
                    └─── waiting_for_capture (two-stage, capture: false)
                              │
                              ├─── succeeded (after capture)
                              │
                              └─── canceled (after cancel or hold expiry)
```

**Both `succeeded` and `canceled` are final — no further transitions.**

### Special Cases for `pending` Status

Payment may remain `pending` even after user interaction:

1. **54-FZ "Payment after receipt" scenario** — stays `pending` until online sales register confirms receipt generated. If receipt fails within 5 minutes, payment is auto-canceled and refunded.
2. **Sber Loan with cooling period** — stays `pending` during cooling-off period. Duration available in `suspended_until` field. User can decline credit in SberBank app during this time.

## Auto-Cancellation Rules

| Scenario | Timing | Cancellation Reason |
|----------|--------|---------------------|
| User doesn't confirm payment | 1–72 hours (depends on payment method) | `expired_on_confirmation` |
| Two-stage payment not captured | Time in `expires_at` (2h–7 days by method) | `expired_on_capture` |
| Deal expired (Safe Deal) | Up to 180 days | `deal_expired` |
| 30-second API timeout | Immediate | YooKassa attempts auto-cancel |

## One-Stage Payment (Auto-Capture)

Funds captured immediately when the user completes payment. Best for digital goods and services.

### Create Payment

```typescript
const payment = await checkout.createPayment({
  amount: { value: '500.00', currency: 'RUB' },
  capture: true,  // <-- Auto-capture
  description: 'Premium subscription',
  confirmation: {
    type: 'redirect',
    return_url: 'https://myapp.com/payment/complete',
  },
  metadata: {
    order_id: 'order-123',
    user_id: 'user-456',
  },
}, uuidv4());
```

### Redirect User

```typescript
// Redirect user to YooKassa payment page
res.redirect(payment.confirmation.confirmation_url);
```

### After Payment

User returns to `return_url`. **Do not trust the redirect** — verify status via webhook or API call.

```typescript
const verified = await checkout.getPayment(paymentId);
if (verified.status === 'succeeded') {
  // Fulfill order
}
```

## Two-Stage Payment (Hold + Capture)

Funds are held first, then captured later. Required for physical goods (capture after shipping) or when final amount may change.

### Hold Duration by Payment Method

| Payment Method | Hold Duration | Partial Capture |
|----------------|---------------|-----------------|
| Bank Card | 7 days | Yes |
| YooMoney Wallet | 7 days | Yes |
| SberPay | 7 days | Yes |
| T-Pay | 7 days | Yes |
| Mir Pay | 7 days | Yes |
| Sber BNPL (`sber_bnpl`) | 7 days | Yes |
| Sber Loan (`sber_loan`) | 2 hours | Yes |
| Mobile Balance | 6 hours | Full capture only |
| Cash | 6 hours | Full capture only |
| SBP (`sbp`) | **Not supported** | N/A |
| B2B SberBank | **Not supported** | N/A |

Exact expiry time is in the `expires_at` field of the payment object.

### Create Hold

```typescript
const payment = await checkout.createPayment({
  amount: { value: '1000.00', currency: 'RUB' },
  capture: false,  // <-- Two-stage: hold only
  description: 'Order #789 - Physical goods',
  confirmation: {
    type: 'redirect',
    return_url: 'https://myapp.com/payment/complete',
  },
}, uuidv4());
```

### Capture Payment

After confirming the order (e.g., shipped), capture the held funds:

```typescript
const captured = await checkout.capturePayment(payment.id, {
  amount: { value: '1000.00', currency: 'RUB' },
}, uuidv4());
// captured.status === 'succeeded'
```

### Partial Capture

Capture less than the held amount (e.g., item out of stock):

```typescript
const captured = await checkout.capturePayment(payment.id, {
  amount: { value: '750.00', currency: 'RUB' },  // Less than 1000.00
}, uuidv4());
// Remaining 250.00 is automatically released to user
```

### Cancel Hold

Release held funds without capturing:

```typescript
const canceled = await checkout.cancelPayment(payment.id, uuidv4());
// canceled.status === 'canceled'
```

**No commission charged on cancellation.**

## Confirmation Types

### Redirect (Most Common)

User redirected to YooKassa or partner page. Works with **all payment methods**.

```typescript
confirmation: {
  type: 'redirect',
  return_url: 'https://myapp.com/success',
  locale: 'ru_RU',  // Optional: 'ru_RU' or 'en_US'
}
// Response: confirmation_url — redirect user here
```

### Embedded (Widget)

Payment widget embedded in your page via JavaScript SDK. Supports bank cards, Mir Pay, SberPay, T-Pay, SBP, YooMoney, Sber Loan.

```typescript
confirmation: {
  type: 'embedded',
}
// Response: confirmation_token for the widget
```

```html
<script src="https://yookassa.ru/checkout-widget/v1/checkout-widget.js"></script>
<script>
const checkout = new window.YooMoneyCheckoutWidget({
  confirmation_token: payment.confirmation.confirmation_token,
  return_url: 'https://myapp.com/success',
  error_callback: function(error) { /* handle */ },
});
checkout.render('payment-form');
</script>
```

### External

User confirms in external system (SMS, push notification). For SberPay (with phone) and mobile balance.

```typescript
payment_method_data: { type: 'sberbank', phone: '79000000000' },
confirmation: {
  type: 'external',
}
// No confirmation_url — user receives push/SMS
```

### QR Code

User scans QR to pay. For SberPay desktop flow.

```typescript
confirmation: {
  type: 'qr',
}
// Response: confirmation_data — URL/data to encode as QR
// Desktop: display QR from confirmation_data
// Mobile: redirect to URL in confirmation_data
```

### Mobile Application

Deep link to mobile banking app. For SberPay on mobile devices.

```typescript
confirmation: {
  type: 'mobile_application',
  return_url: 'https://myapp.com/success',  // Max 255 chars
}
// Response: confirmation_url with deep link (sberpay://...)
```

**iOS:** Multiple SberBank apps — try schemes sequentially:
- `sberpay` (SberBank Online)
- `onlineappmobile://sbolpay` (Assets Online)
- `onlineios-app://sbolpay` (Finances Online)
- `btripsexpenses://sbolpay` (Accounting Online)
- `budgetonline-ios://sbolpay` (Budget Online)
- `ios-app-smartonline://sbolpay` (Smart Online)

**Android:** Single scheme `sberpay`.

## Cancellation Details

When a payment is canceled, `cancellation_details` contains:

```json
{
  "cancellation_details": {
    "party": "payment_network",
    "reason": "insufficient_funds"
  }
}
```

### Party Values

| Value | Description |
|-------|-------------|
| `yoo_money` | Canceled by YooKassa |
| `payment_network` | Canceled by bank/payment network |
| `merchant` | Canceled by merchant via API |

### Cancellation Reason Codes

| Reason | Description |
|--------|-------------|
| `3d_secure_failed` | 3-D Secure authentication failed |
| `call_issuer` | Declined by issuer, contact bank |
| `canceled_by_merchant` | Merchant canceled via API |
| `card_expired` | Card expired |
| `country_forbidden` | Card country not allowed |
| `deal_expired` | Safe Deal validity expired |
| `expired_on_capture` | Two-stage payment not captured in time |
| `expired_on_confirmation` | User didn't confirm within payment term |
| `fraud_suspected` | Suspected fraud |
| `general_decline` | No specific reason |
| `identification_required` | Wallet limit exceeded, need identification |
| `insufficient_funds` | Not enough money |
| `internal_timeout` | YooKassa 30-second timeout |
| `invalid_card_number` | Invalid card number |
| `invalid_csc` | Invalid CVV/CVC |
| `issuer_unavailable` | Bank unavailable, retry later |
| `payment_method_limit_exceeded` | Daily payment limit reached |
| `payment_method_restricted` | Payment method blocked |
| `permission_revoked` | User revoked autopayment permission |
| `unsupported_mobile_operator` | Mobile carrier not supported |

## Recurring Payments (Saved Methods)

### Save During Payment

```typescript
const payment = await checkout.createPayment({
  amount: { value: '100.00', currency: 'RUB' },
  capture: true,
  save_payment_method: true,  // Unconditional save
  payment_method_data: { type: 'bank_card' },
  confirmation: { type: 'redirect', return_url: '...' },
}, uuidv4());

// After succeeded: check payment.payment_method.saved
// Store payment.payment_method.id for future use
```

### Zero-Amount Linkage (Save Without Payment)

```typescript
const linkage = await checkout.createPayment({
  amount: { value: '0.00', currency: 'RUB' },
  save_payment_method: true,
  payment_method_data: { type: 'bank_card' },
  confirmation: { type: 'redirect', return_url: '...' },
}, uuidv4());
// Verifies card validity without charging
```

### Charge Saved Method (Autopayment)

```typescript
const recurring = await checkout.createPayment({
  amount: { value: '399.00', currency: 'RUB' },
  capture: true,
  payment_method_id: 'saved-payment-method-id',
  description: 'Subscription renewal',
}, uuidv4());
// No user confirmation needed — processes automatically
```

### Disabling

YooKassa cannot delete saved methods. Stop using the `payment_method_id` on your side. If user revokes via their bank, subsequent payments fail with `permission_revoked`.

## Split Payments (Marketplace)

Distribute a single payment between multiple sellers:

```typescript
const payment = await checkout.createPayment({
  amount: { value: '1000.00', currency: 'RUB' },
  capture: true,
  transfers: [
    {
      account_id: 'seller_shop_id_1',
      amount: { value: '400.00', currency: 'RUB' },
      platform_fee_amount: { value: '20.00', currency: 'RUB' },
    },
    {
      account_id: 'seller_shop_id_2',
      amount: { value: '600.00', currency: 'RUB' },
      platform_fee_amount: { value: '30.00', currency: 'RUB' },
    },
  ],
  confirmation: { type: 'redirect', return_url: '...' },
}, uuidv4());
```

Requires marketplace status in YooKassa. Sellers must be connected to the platform.

## Safe Deal (Escrow)

For C2C marketplace escrow — hold funds up to 180 days, pay out to seller after fulfillment.

1. Create deal with `type: "safe_deal"` and `expires_at` (1–180 days)
2. Create payment linked to deal via `deal.id`
3. Funds held by YooKassa until deal closes
4. Payout to seller or refund to buyer

**Fee collection options:** `payment_succeeded` (when buyer pays) or `deal_closed` (when deal completes).

## Getting Payment Info

```typescript
// Get single payment
const payment = await checkout.getPayment('2a7834a6-000f-5000-8000-1c5612dabf5e');

// List payments with filters
const list = await checkout.getPaymentList({
  created_at: { value: '2024-01-01T00:00:00.000Z', mode: 'gte' },
  status: 'succeeded',
  limit: 50,
});
// list.items — array of Payment objects
// list.next_cursor — use for pagination
```

## Metadata

Store custom data with payments. Returned in webhooks and API responses.

```typescript
metadata: {
  order_id: 'order-123',
  user_id: 'user-456',
  plan: 'premium',
}
```

Use metadata to correlate payments with your business logic.

## Commission Notes

- **Payment commission:** Charged by YooKassa per contract
- **Refund:** No commission charged on refund itself, but original payment commission is NOT returned
- **Cancellation (before capture):** No commission charged
