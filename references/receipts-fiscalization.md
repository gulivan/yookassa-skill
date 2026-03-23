# Receipts & Fiscalization (54-FZ)

## Overview

Russian Federal Law 54-FZ requires online merchants to send electronic receipts (fiscal documents) to the tax authorities (FNS) for every transaction. YooKassa can handle this automatically if configured.

## When Receipts Are Required

- Processing payments for goods/services
- Processing refunds/returns
- Collecting advance payments or prepayments
- Completing transactions (closing prepayments when goods are delivered)

## Setup

1. Enable **"Send receipts"** in YooKassa merchant dashboard
2. Connect a fiscal data operator (OFD) — e.g., OrangeData, ATOL, etc.
3. Configure your tax system (OSN, USN, etc.)
4. Select receipt scenario mode in **Settings → Online sales register**

## Receipt Scenarios

YooKassa supports **three scenarios** for sending receipts:

### Scenario 1: Payment and Receipt Simultaneously (Default)

Receipt data sent with payment request in the `receipt` object. Suitable for most stores.

- YooKassa waits for online sales register response for **1 day**
- Receipt failure does **not affect** payment completion
- **Activation:** Select "Accept payment" mode in merchant settings

### Scenario 2: Payment After Receipt (Receipt-First)

Receipt data sent with payment request in the `receipt` object. Ensures each payment has a corresponding receipt.

- YooKassa waits for receipt registration for **5 minutes** after creating payment
- If receipt fails within 5 minutes, YooKassa **cancels payment and refunds money**
- Suitable for digital goods stores
- **Activation:** Select "Cancel payment" mode in merchant settings

### Scenario 3: Receipt After Payment (Separate)

Receipt sent as **separate request** after payment completes. Payment/refund requests must **NOT** include `receipt` object.

- Can create up to **30 receipts** per payment or refund
- Receipt failure does **not affect** payment
- **Mandatory** for Split Payments and Safe Deal solutions
- Suitable for agent schemes
- **Activation:** Select "Don't link payment and receipt" mode

## Receipt in Payment Request (Scenarios 1 & 2)

```typescript
const payment = await checkout.createPayment({
  amount: { value: '1500.00', currency: 'RUB' },
  capture: true,
  confirmation: {
    type: 'redirect',
    return_url: 'https://myapp.com/success',
  },
  receipt: {
    customer: {
      email: 'user@example.com',       // At least email or phone required
      // phone: '79001234567',
      // full_name: 'Ivanov Ivan',      // Optional
      // inn: '6321000014',             // Optional, customer tax ID
    },
    items: [
      {
        description: 'Premium Subscription (1 month)',
        quantity: '1.00',
        amount: {
          value: '1500.00',
          currency: 'RUB',
        },
        vat_code: 1,
        payment_subject: 'service',
        payment_mode: 'full_payment',
      },
    ],
    tax_system_code: 1,                 // Optional, 1-6
  },
}, uuidv4());
```

## Separate Receipt Creation (Scenario 3)

```typescript
const receipt = await checkout.createReceipt({
  type: 'payment',                       // or 'refund'
  payment_id: '24b94598-000f-5000-9000-1b68e7b15f3f',
  // refund_id: '...',                   // Use for refund receipts
  send: true,                            // Send to customer
  customer: {
    email: 'user@example.com',
    phone: '79001234567',
  },
  items: [
    {
      description: 'Product Name',
      quantity: '2.00',
      amount: { value: '500.00', currency: 'RUB' },
      vat_code: 4,
      payment_subject: 'commodity',
      payment_mode: 'full_payment',
    },
  ],
  settlements: [
    {
      type: 'cashless',
      amount: { value: '1000.00', currency: 'RUB' },
    },
  ],
  tax_system_code: 1,
}, uuidv4());
```

## Item Fields

| Field | Required | Description |
|-------|----------|-------------|
| `description` | Yes | Item name (subject to sales register limits) |
| `quantity` | Yes | Quantity as string (e.g., `"1.00"`, `"2.50"`) |
| `amount` | Yes | Total price (unit price × quantity) |
| `vat_code` | Yes | VAT rate code (1–12) |
| `payment_subject` | Yes | Type of item (see below) |
| `payment_mode` | Yes | Payment method attribute (see below) |
| `measure` | FFD 1.2+ | Unit of measurement (see below) |
| `product_code` | No | Product identification code (marked goods) |
| `country_of_origin_code` | No | Country code (ISO 3166-1 alpha-2) |
| `customs_declaration_number` | No | Customs declaration number |
| `excise` | No | Excise amount string (excisable goods only) |
| `mark_code_info` | No | Marking code info (marked goods) |
| `mark_quantity` | No | Quantity of marked goods |
| `agent_type` | No | Agent type for agent schemes (FFD 1.1+) |
| `supplier` | No | Supplier info: `{ name?, phone?, inn? }` |

**Validation:**
- Maximum **100 items** per receipt
- All amounts must be positive strings with 2 decimal places
- Total receipt amount must equal payment amount
- Items with different `tax_system_code` must be in **separate receipts**
- Items with `credit` payment mode must be in **separate receipt** from other modes

## VAT Codes

| Code | VAT Rate | Notes |
|------|----------|-------|
| `1` | No VAT | Not subject to VAT |
| `2` | 0% | Zero rate |
| `3` | 10% | Reduced rate |
| `4` | 20% | Standard rate (until 2026) |
| `5` | 10/110 estimated | Calculated estimate |
| `6` | 20/120 estimated | Calculated estimate (until 2026) |
| `7` | 5% | Special rate |
| `8` | 7% | Special rate |
| `9` | 5/105 estimated | Calculated estimate |
| `10` | 7/107 estimated | Calculated estimate |
| `11` | 22% | New standard rate (from Jan 1, 2026) |
| `12` | 22/122 estimated | New calculated estimate (from Jan 1, 2026) |

**Note:** Starting January 1, 2026, the basic VAT rate increases from 20% to 22%. Use codes 11/12 instead of 4/6.

## Payment Subject Types

### FFD 1.05 (Standard)

| Value | Description |
|-------|-------------|
| `commodity` | Physical goods/product |
| `excise` | Excisable goods |
| `job` | Work/labor performed |
| `service` | Service |
| `gambling_bet` | Gambling bet |
| `gambling_prize` | Gambling winnings |
| `lottery` | Lottery ticket |
| `lottery_prize` | Lottery winnings |
| `intellectual_activity` | Intellectual property |
| `payment` | Payment/advance |
| `agent_commission` | Agent's commission |
| `property_right` | Property rights |
| `non_operating_gain` | Non-operating income |
| `insurance_premium` | Insurance tax |
| `sales_tax` | Sales tax |
| `resort_fee` | Resort fee |
| `composite` | Multiple subjects |
| `another` | Other |
| `casino` | Casino payment |

### FFD 1.2 (Additional)

| Value | Description |
|-------|-------------|
| `marked` | Marked product (has marking code), non-excisable |
| `non_marked` | Product needing marking (no code yet), non-excisable |
| `marked_excise` | Marked excisable product (e.g., tobacco) |
| `non_marked_excise` | Excisable product needing marking (no code yet) |
| `fine` | Payout/fine |
| `tax` | Insurance payments |
| `lien` | Loan |
| `cost` | Expenses |
| `agent_withdrawals` | Cash withdrawal |
| `pension_insurance_without_payouts` | Mandatory pension insurance (sole proprietors) |
| `pension_insurance_with_payouts` | Mandatory pension insurance payments |
| `health_insurance_without_payouts` | Mandatory health insurance (sole proprietors) |
| `health_insurance_with_payouts` | Mandatory health insurance payments |
| `health_insurance` | Mandatory social insurance payments |

## Payment Mode Types

| Value | Description |
|-------|-------------|
| `full_prepayment` | Full prepayment (100% advance) |
| `partial_prepayment` | Partial prepayment |
| `advance` | Advance payment |
| `full_payment` | Full payment at time of delivery |
| `partial_payment` | Partial payment and loan |
| `credit` | Credit (no initial payment) |
| `credit_payment` | Loan/credit repayment |

**Important:** Products with `credit` payment mode must be in a **separate receipt** from products with other modes.

## Tax System Codes

| Code | Tax System |
|------|------------|
| `1` | OSN — General taxation system |
| `2` | USN Income — Simplified (income only) |
| `3` | USN Income-Expenses — Simplified (income minus expenses) |
| `4` | ENVD — Unified tax on imputed income |
| `5` | ESN — Unified agricultural tax |
| `6` | Patent — Patent-based taxation |

Items with different `tax_system_code` values must be in **separate receipts**.

## Settlement Types

Used in separate receipt creation (Scenario 3):

| Value | Description |
|-------|-------------|
| `cashless` | Cashless payment (card, electronic money) |
| `prepayment` | Prepayment (advance payment) |
| `postpayment` | Postpayment (loan/credit) |
| `consideration` | Counter-provision/consideration |

## Customer Fields

| Field | Required | Description |
|-------|----------|-------------|
| `email` | One of email/phone | Customer email |
| `phone` | One of email/phone | Phone (format: `79000000000`) |
| `full_name` | No | Customer full name |
| `inn` | No | Customer tax identification number |

## Unit of Measurement (`measure`) — FFD 1.2+

**Required for FFD 1.2 and later.** Common values:

| Value | Description |
|-------|-------------|
| `piece` | Piece/unit |
| `gram` | Gram |
| `kilogram` | Kilogram |
| `ton` | Ton |
| `centimeter` | Centimeter |
| `meter` | Meter |
| `square_meter` | Square meter |
| `milliliter` | Milliliter |
| `liter` | Liter |
| `cubic_meter` | Cubic meter |
| `kilowatt_hour` | Kilowatt-hour |
| `hour` | Hour |
| `minute` | Minute |
| `day` | Day (24 hours) |
| `gigabyte` | Gigabyte |
| `terabyte` | Terabyte |
| `another` | Another unit |

## Agent Types (FFD 1.1+)

Required for agent schemes in `items[].agent_type`:

| Value | Description |
|-------|-------------|
| `banking_payment_agent` | Banking payment agent |
| `banking_payment_subagent` | Banking payment subagent |
| `payment_agent` | Payment agent |
| `payment_subagent` | Payment subagent |
| `attorney` | Attorney/representative |
| `commissioner` | Broker/commissioner |
| `agent` | Agent (general) |

## Multiple Items Example

```typescript
receipt: {
  customer: {
    email: 'user@example.com',
  },
  items: [
    {
      description: 'Widget A',
      quantity: '2.00',
      amount: { value: '1000.00', currency: 'RUB' },  // 500 × 2
      vat_code: 4,  // 20% VAT
      payment_subject: 'commodity',
      payment_mode: 'full_payment',
    },
    {
      description: 'Delivery',
      quantity: '1.00',
      amount: { value: '300.00', currency: 'RUB' },
      vat_code: 4,
      payment_subject: 'service',
      payment_mode: 'full_payment',
    },
  ],
}
```

**Important:** The sum of all item amounts must equal the payment `amount.value` (1000 + 300 = 1300.00).

## Receipt for Refunds

### Full Refund

No need to send receipt data manually — YooKassa automatically sends refund receipt data using original payment receipt info.

### Partial Refund

Must include `receipt` object in refund creation request with only the returned items:

```typescript
const refund = await checkout.createRefund({
  payment_id: 'original-payment-id',
  amount: { value: '500.00', currency: 'RUB' },
  receipt: {
    customer: {
      email: 'user@example.com',
    },
    items: [
      {
        description: 'Widget A (refund)',
        quantity: '1.00',
        amount: { value: '500.00', currency: 'RUB' },
        vat_code: 4,
        payment_subject: 'commodity',
        payment_mode: 'full_payment',
      },
    ],
  },
}, uuidv4());
```

### Separate Refund Receipt (Scenario 3)

Create via API with `type: "refund"`:

```typescript
const receipt = await checkout.createReceipt({
  type: 'refund',
  refund_id: '216749f7-0016-50be-b000-078d43a63ae4',
  send: true,
  customer: { email: 'user@example.com' },
  items: [/* returned items */],
  settlements: [
    { type: 'cashless', amount: { value: '500.00', currency: 'RUB' } },
  ],
}, uuidv4());
```

### Partial Capture Receipts

When partially capturing a two-stage payment, YooKassa automatically creates two receipts:
1. Refund receipt for the original full amount
2. New payment receipt with the corrected (captured) amount

## Receipt Response Object

```json
{
  "id": "rt_1da5c87d-0984-50e8-a7f3-8de646dd9ec9",
  "type": "payment",
  "payment_id": "24b94598-000f-5000-9000-1b68e7b15f3f",
  "status": "pending",
  "items": [],
  "settlements": []
}
```

**Receipt Status Values:**
- `pending` — Registration in progress
- `succeeded` — Successfully registered with tax service
- `canceled` — Registration failed

## FFD Versions

YooKassa supports:
- **FFD 1.05** — Base version
- **FFD 1.1** — Adds `agent_type` requirement for agent schemes
- **FFD 1.2** — Adds `measure` (required), expanded payment subjects for marked goods, `planned_status`, `timezone`

Ensure your online sales register supports the FFD version you're using.

## Common Pitfalls

1. **Amount mismatch** — Receipt item amounts must sum to payment total exactly
2. **Missing customer** — Either `email` or `phone` is required
3. **Wrong VAT code** — Use code appropriate for your tax registration; codes 11-12 for 22% rate from 2026
4. **Description too long** — Subject to online sales register limits
5. **Quantity format** — Must be a string: `"1.00"` not `1`
6. **Mixed tax systems** — Items with different `tax_system_code` need separate receipts
7. **Credit items** — Items with `credit` payment mode must be in their own receipt
8. **Scenario 3 with receipt** — Including `receipt` in payment request returns an error in "Don't link" mode
