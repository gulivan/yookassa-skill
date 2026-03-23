# Payment Methods

## Overview

YooKassa supports 12+ payment methods across categories: bank cards, banking apps, e-wallets, loans/BNPL, B2B, and alternative methods. Each has different capabilities for refunds, holds, recurring, and confirmation types.

## Letting User Choose (Recommended)

If you don't specify `payment_method_data`, YooKassa shows its own payment selection page:

```typescript
const payment = await checkout.createPayment({
  amount: { value: '500.00', currency: 'RUB' },
  capture: true,
  confirmation: {
    type: 'redirect',
    return_url: 'https://myapp.com/success',
  },
  // No payment_method_data — user chooses on YooKassa page
}, uuidv4());
```

This is the **recommended approach** for most integrations.

---

## Bank Cards (`bank_card`)

Visa, Mastercard, Mir, and Mir Pay.

```typescript
payment_method_data: { type: 'bank_card' }
```

| Feature | Details |
|---------|---------|
| Confirmation | `redirect`, `embedded` (PCI-DSS required) |
| Refunds | Full and partial (0–3 days) |
| Hold | 7 days, full and partial capture |
| Recurring | Yes (`save_payment_method: true`) |
| 3D Secure | Automatic, can enforce with `confirmation.enforce: true` |
| Limits | 1–350,000 RUB |
| Report code | AC |
| Payment term | 1 hour |

### Mir Pay

Detected via `payment_method.card.source === "mir_pay"`. Same type `bank_card`. Only available on Android mobile devices.

### Response Fields

```typescript
payment_method: {
  type: 'bank_card',
  id: string,
  saved: boolean,
  card: {
    first6: string,
    last4: string,
    expiry_month: string,
    expiry_year: string,
    card_type: string,          // "Mir", "Visa", "MasterCard"
    card_product?: { code: string, name: string },
    issuer_country?: string,
    issuer_name?: string,
    source?: string,            // "mir_pay" if paid via Mir Pay
  },
  authorization_details: {
    rrn: string,
    auth_code: string,
    three_d_secure: { applied: boolean },
  },
}
```

---

## SberPay (`sberbank`)

Payment via Sberbank app. Supports multiple confirmation flows.

```typescript
payment_method_data: { type: 'sberbank' }
```

| Feature | Details |
|---------|---------|
| Confirmation | `redirect`, `external`, `mobile_application`, `qr` |
| Refunds | Full and partial (instant) |
| Hold | 7 days, full and partial capture |
| Recurring | Yes |
| Limits | 1–700,000 RUB (can be raised) |
| Report code | SB |

### Confirmation Flows

**Redirect** — User scans QR or enters phone on YooKassa page:
```typescript
confirmation: { type: 'redirect', return_url: '...' }
```

**External** — Push/SMS to user's phone (requires phone number):
```typescript
payment_method_data: { type: 'sberbank', phone: '79000000000' },
confirmation: { type: 'external' }
```

**Mobile Application** — Deep link to SberBank app:
```typescript
confirmation: { type: 'mobile_application', return_url: '...' }
// Response: confirmation_url with scheme sberpay://
```

**QR** — Generate QR from `confirmation_data`:
```typescript
confirmation: { type: 'qr' }
// Desktop: display QR from confirmation_data
// Mobile: redirect to URL in confirmation_data
```

### Deep Link Schemes (iOS)

Multiple Sber apps exist on iOS — try sequentially:
- `sberpay` (SberBank Online)
- `onlineappmobile://sbolpay` (Assets Online)
- `onlineios-app://sbolpay` (Finances Online)
- `btripsexpenses://sbolpay` (Accounting Online)
- `budgetonline-ios://sbolpay` (Budget Online)
- `ios-app-smartonline://sbolpay` (Smart Online)

Android: single scheme `sberpay`.

---

## T-Pay (`tinkoff_bank`)

Payment via T-Bank (Tinkoff) app.

```typescript
payment_method_data: { type: 'tinkoff_bank' }
```

| Feature | Details |
|---------|---------|
| Confirmation | `redirect` |
| Refunds | Full and partial |
| Hold | 7 days, full and partial capture |
| Recurring | Yes |
| Limits | 1–700,000 RUB (can be raised) |
| Report code | TB |

---

## SBP — Faster Payments System (`sbp`)

Russia's instant payment system. User scans QR or selects bank in app.

```typescript
payment_method_data: { type: 'sbp' }
confirmation: { type: 'redirect' }  // Not 'qr' — use redirect
```

| Feature | Details |
|---------|---------|
| Confirmation | `redirect` |
| Refunds | Full and partial (next day) |
| Hold | **Not available** |
| Recurring | Yes, but limited bank support |
| Limits | 1–700,000 RUB (can be raised) |
| Report code | CP |

### QR Flow
- Desktop: display QR code from `confirmation_url`
- Mobile: redirect to `confirmation_url` to select bank

### Recurring Limitations
Only banks supporting account linking work with `save_payment_method: true`. Check supported banks at https://sbp.nspk.ru/participants/ (filter: "Привязка счета").

### Response Fields
```typescript
payment_method: {
  type: 'sbp',
  sbp_operation_id: string,
  payer_bank_details: {
    bic: string,
    bank_id: string,
  },
}
```

---

## YooMoney (`yoo_money`)

E-wallet payment (formerly Yandex.Money).

```typescript
payment_method_data: { type: 'yoo_money' }
```

| Feature | Details |
|---------|---------|
| Confirmation | `redirect` |
| Refunds | Full and partial (instant) |
| Hold | 7 days, full and partial capture (except recurring) |
| Recurring | Yes |
| Limits | 1–250,000 RUB (depends on wallet status) |
| Report code | PC |

**Note:** Recurring payments with saved YooMoney wallet support only **full capture** (no partial).

---

## Sber Loan (`sber_loan`)

Consumer credit / installment loan via Sberbank.

```typescript
payment_method_data: { type: 'sber_loan' }
```

| Feature | Details |
|---------|---------|
| Confirmation | `redirect` |
| Refunds | Full and partial (1–3 business days) |
| Hold | 2 hours, full and partial capture |
| Recurring | No |
| Limits | 3,000–1,500,000 RUB |
| Report code | SL |

### Payment Term (varies by amount)
- Up to 50,000 RUB: 8 hours
- 50,000–200,000 RUB: 28 hours
- Over 200,000 RUB: 72 hours

### Loan Options
Returned in `payment_method.loan_option`:

- **`loan`** — Consumer loan: user pays cost + interest, merchant receives full amount minus commission
- **`installments_X`** (X = months, e.g. `installments_12`) — Installment plan: user pays without interest, merchant provides discount

### Important
- Payment `amount.value` is automatically reduced by discount for installment plans
- For partial capture/cancel/refund with installments, include discount in calculations
- YooKassa auto-recalculates receipt item prices for installments (54-FZ)

---

## Sber BNPL (`sber_bnpl`)

"Pay in installments" (Buy Now Pay Later) via Sber.

```typescript
payment_method_data: { type: 'sber_bnpl' }
// Optional: payment_method_data: { type: 'sber_bnpl', phone: '79000000000' }
```

| Feature | Details |
|---------|---------|
| Confirmation | `redirect` |
| Refunds | Full and partial (1–10 business days) |
| Hold | 7 days, full and partial capture |
| Recurring | No |
| Limits | 1,000–150,000 RUB |

### Payment Terms
User selects: 2, 4, or 6 months.
- 2 months: payments every 2 weeks
- 4–6 months: monthly payments

**Note:** Processed by CNFS LLC partner, not YooKassa directly. Merchant receives full amount next business day after first installment.

---

## B2B Sberbank (`b2b_sberbank`)

Business-to-business payments via Sberbank Business Online.

```typescript
payment_method_data: {
  type: 'b2b_sberbank',
  payment_purpose: 'Payment for order No. 37',
  vat_data: {
    type: 'calculated',  // 'untaxed' | 'calculated' | 'mixed'
    rate: '20',
    amount: { value: '11.00', currency: 'RUB' },
  },
}
```

| Feature | Details |
|---------|---------|
| Confirmation | `redirect` |
| Refunds | **No** |
| Hold | **No** (only `capture: true`) |
| Recurring | No |
| Payment term | 8 hours |
| Report code | 2S |

### Response Fields
```typescript
payment_method: {
  payer_bank_details: {
    account: string,
    bank_bik: string,
    bank_name: string,
    inn: string,
    kpp: string,
    full_name: string,
  },
  payment_purpose: string,
  vat_data: { type: string, rate: string, amount: IAmount },
}
```

---

## Mobile Balance (`mobile_balance`)

Payment charged to mobile phone balance. Carriers: Megafon, Beeline, MTS, t2.

```typescript
payment_method_data: { type: 'mobile_balance', phone: '79000000000' },
confirmation: { type: 'external' }
```

| Feature | Details |
|---------|---------|
| Confirmation | `external` (SMS/USSD) |
| Refunds | Full and partial (instant) |
| Hold | 6 hours, **full capture only** (no partial) |
| Recurring | No |
| Limits | 10–15,000 RUB (varies by carrier) |
| Report code | MC |

---

## Cash (`cash`)

User pays at retail terminals / kiosks.

```typescript
payment_method_data: { type: 'cash' }
// Optional: payment_method_data: { type: 'cash', phone: '79000000000' }
confirmation: { type: 'redirect', return_url: '...' }
```

| Feature | Details |
|---------|---------|
| Confirmation | `redirect` |
| Refunds | **No** |
| Hold | 6 hours, **full capture only** |
| Recurring | No |
| Limits | 1–100,000 RUB |
| Report code | GP |
| Payment term | No limit |

---

## Electronic Certificate (`electronic_certificate`)

State electronic certificates (social benefits).

```typescript
payment_method_data: {
  type: 'electronic_certificate',
  articles: [{
    tru_code: '329921120.06001010200080001643',
    article_code: 'product_001',
    article_name: 'Product Name',
  }],
}
```

| Feature | Details |
|---------|---------|
| Confirmation | `redirect` |
| Refunds | Full and partial (special rules) |
| Hold | **No** |
| Recurring | No |
| Limits | 1–350,000 RUB (monthly max 700,000) |
| Report code | EC |

### Refund Rules
- Certificate amount only refunded to same certificate
- Mixed payment (cert + card): certificate refunded first, then card
- Cannot refund more to card than was paid by card

### Requirements
- Register with NSPK FES (Front Office of Electronic Certificates)
- Obtain sales register ID, MAC KEY, API KEY
- Products must be in official TRU list

---

## Saved Payment Methods (Recurring)

### Methods That Support Saving

| Method | Recurring |
|--------|-----------|
| `bank_card` | Yes |
| `sberbank` | Yes |
| `tinkoff_bank` | Yes |
| `sbp` | Yes (limited banks) |
| `yoo_money` | Yes |
| All others | No |

### Save Flow

**Unconditional** (user cannot opt out):
```typescript
{ save_payment_method: true }
```

**Conditional** (user chooses on payment form):
Omit `save_payment_method` parameter.

### Check If Saved
```typescript
if (payment.payment_method.saved) {
  // Store payment.payment_method.id for future use
}
```

### Use Saved Method (Autopayment)
```typescript
const recurring = await checkout.createPayment({
  amount: { value: '399.00', currency: 'RUB' },
  payment_method_id: 'saved-payment-method-id',
  capture: true,
}, uuidv4());
// No user confirmation needed
```

**Note:** YooKassa cannot delete saved methods. Stop using the `payment_method_id` on your side.

---

## Embedded Widget (Checkout Widget)

JavaScript SDK for embedding payment form on your page.

```html
<script src="https://yookassa.ru/checkout-widget/v1/checkout-widget.js"></script>
<script>
const checkout = new window.YooMoneyCheckoutWidget({
  confirmation_token: payment.confirmation.confirmation_token,
  return_url: 'https://example.com/return',
  error_callback: function(error) { /* handle */ },
});
checkout.render('payment-form');
</script>
```

Create payment with `confirmation.type: 'embedded'` to get the `confirmation_token`.

Supports all methods: cards, Mir Pay, SberPay, T-Pay, SBP, YooMoney, Sber Loan.

---

## Complete Feature Comparison

| Method | Type | Refund | Hold | Recurring | Min | Max | Confirmation |
|--------|------|--------|------|-----------|-----|-----|-------------|
| Bank Card | `bank_card` | Full+Partial | 7d | Yes | 1 | 350K | redirect, embedded |
| SberPay | `sberbank` | Full+Partial | 7d | Yes | 1 | 700K | redirect, external, mobile_app, qr |
| T-Pay | `tinkoff_bank` | Full+Partial | 7d | Yes | 1 | 700K | redirect |
| SBP | `sbp` | Full+Partial | No | Limited | 1 | 700K | redirect |
| YooMoney | `yoo_money` | Full+Partial | 7d | Yes | 1 | 250K | redirect |
| Sber Loan | `sber_loan` | Full+Partial | 2h | No | 3K | 1.5M | redirect |
| Sber BNPL | `sber_bnpl` | Full+Partial | 7d | No | 1K | 150K | redirect |
| B2B Sber | `b2b_sberbank` | No | No | No | - | - | redirect |
| Mobile | `mobile_balance` | Full+Partial | 6h* | No | 10 | 15K | external |
| Cash | `cash` | No | 6h* | No | 1 | 100K | redirect |
| E-Cert | `electronic_certificate` | Special | No | No | 1 | 350K | redirect |

*Hold: full capture only (no partial)
Amounts in RUB.
