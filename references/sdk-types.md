# SDK TypeScript Types Reference

Package: `@a2seven/yoo-checkout` v1.1.4 (unofficial SDK for YooKassa API v3)

## Installation

```bash
npm install @a2seven/yoo-checkout
```

## All SDK Methods

### Payment Methods

```typescript
createPayment(payload: ICreatePayment, idempotenceKey?: string): Promise<Payment>
getPayment(paymentId: string): Promise<Payment>
capturePayment(paymentId: string, payload: ICapturePayment, idempotenceKey?: string): Promise<Payment>
cancelPayment(paymentId: string, idempotenceKey?: string): Promise<Payment>
getPaymentList(filters?: IGetPaymentList): Promise<IPaymentList>
```

### Refund Methods

```typescript
createRefund(payload: ICreateRefund, idempotenceKey?: string): Promise<Refund>
getRefund(refundId: string): Promise<Refund>
getRefundList(filters?: IGetRefundList): Promise<IRefundList>
```

### Receipt Methods

```typescript
createReceipt(payload: ICreateReceipt, idempotenceKey?: string): Promise<Receipt>
getReceipt(receiptId: string): Promise<Receipt>
getReceiptList(filters?: IGetReceiptList): Promise<IReceiptList>
```

### Webhook Methods (Requires OAuth `token`)

```typescript
createWebHook(payload: ICreateWebHook, idempotenceKey?: string): Promise<WebHook>
getWebHookList(): Promise<IWebHookList>
deleteWebHook(id: string): Promise<{}>
```

### Shop Info (Requires OAuth `token`)

```typescript
getShop(): Promise<Me>
```

---

## Request Types

### ICreatePayment

```typescript
interface ICreatePayment {
  amount: IAmount;                                  // Required
  description?: string;
  receipt?: IReceipt;
  recipient?: IRecipientWithoutId;
  payment_token?: string;
  payment_method_id?: string;                       // For recurring/saved payments
  payment_method_data?: IPaymentMethodData;
  confirmation?: IConfirmationWithoutData;
  save_payment_method?: boolean;
  capture?: boolean;                                // true = auto-capture, false = hold
  client_ip?: string;
  metadata?: any;                                   // Up to 16 key-value pairs
  airline?: IAirlineWithoutId;
  transfers?: ITransferWithoutStatus[];             // For marketplace splits
  merchant_customer_id?: string;
}
```

### ICapturePayment

```typescript
interface ICapturePayment {
  amount?: IAmount;                                 // Can be less than hold for partial capture
  airline?: IAirlineWithoutId;
  transfers?: ITransferWithoutStatus[];
  receipt?: IReceipt;
}
```

### ICreateRefund

```typescript
interface ICreateRefund {
  payment_id: string;                               // Required
  amount: IAmount;                                  // Required
  description?: string;
  receipt?: IReceipt;
  sources?: ISource[];                              // For marketplace refund splits
}
```

### ICreateReceipt

```typescript
interface ICreateReceipt {
  type: IReceiptType;                               // 'payment' | 'refund'
  customer: ICheckoutCustomer;                      // Required
  send: boolean;                                    // Required
  settlements: ISettlement[];                       // Required
  payment_id?: string;
  refund_id?: string;
  items: IItem[];                                   // Required
  tax_system_code?: number;
  on_behalf_of?: string;
}
```

### ICreateWebHook

```typescript
interface ICreateWebHook {
  event: IWebHookEvent;                             // Required
  url: string;                                      // Required, HTTPS
}
```

---

## Filter Types

### IGetPaymentList

```typescript
interface IGetPaymentList {
  created_at?: IDateFilter;
  captured_at?: IDateFilter;
  payment_method?: IPaymentMethodType;
  status?: IPaymentStatus;
  limit?: number;                                   // Default: 10, max: 100
  cursor?: string;                                  // Pagination cursor from next_cursor
}
```

### IGetRefundList

```typescript
interface IGetRefundList {
  created_at?: IDateFilter;
  payment_id?: string;
  status?: IRefundStatus;
  limit?: number;
  cursor?: string;
}
```

### IGetReceiptList

```typescript
interface IGetReceiptList {
  created_at?: IDateFilter;
  status?: IReceiptStatus;
  payment_id?: string;
  refund_id?: string;
  limit?: number;
  cursor?: string;
}
```

### IDateFilter

```typescript
interface IDateFilter {
  value: string;                                    // ISO 8601 datetime
  mode: 'gte' | 'gt' | 'lte' | 'lt';
}
```

---

## Response Model Types

### Payment

```typescript
class Payment {
  id: string;
  status: IPaymentStatus;
  paid: boolean;
  amount: IAmount;
  income_amount: IAmount;
  refunded_amount: IAmount;
  created_at: string;
  description: string;
  expires_at: string;
  captured_at: string;
  metadata: any;
  payment_token: string;
  payment_method_id: string;
  payment_method_data: IPaymentMethodData;
  payment_method: {
    type: IPaymentMethodType;
    id: string;
    saved: boolean;
    card?: {
      first6: string;
      last4: string;
      expiry_month: string;
      expiry_year: string;
      card_type: string;
      issuer_country?: string;
      issuer_name?: string;
      source?: string;                              // "mir_pay" if Mir Pay used
    };
    title?: string;
    login?: string;
    payer_bank_details?: {
      full_name: string;
      short_name: string;
      address: string;
      inn: string;
      kpp: string;
      bank_name: string;
      bank_branch: string;
      bank_bik: string;
      account: string;
    };
    payment_purpose?: string;
    vat_data?: IVatData;
    phone?: string;
    account_number?: string;
  };
  recipient: IRecipient;
  confirmation: IConfirmation;
  save_payment_method: boolean;
  capture: boolean;
  client_ip: string;
  airline: IAirline;
  refundable: boolean;
  test: boolean;
  receipt_registration: IReceiptStatus;
  cancellation_details: {
    party: string;                                  // "yoo_kassa" | "payment_network" | "merchant"
    reason: string;
  };
  authorization_details: {
    auth_code: string;
    rrn: string;
  };
  transfers: ITransfer[];
  receipt: IReceipt;
  merchant_customer_id?: string;
}
```

### Refund

```typescript
class Refund {
  id: string;
  payment_id: string;
  status: IRefundStatus;
  created_at: string;
  amount: IAmount;
  description: string;
  sources: ISource[];
  receipt?: IReceipt;
}
```

### Receipt

```typescript
class Receipt {
  id: string;
  type: IReceiptType;
  payment_id: string;
  refund_id: string;
  customer: ICheckoutCustomer;
  status: IReceiptStatus;
  fiscal_document_number: string;
  fiscal_storage_number: string;
  fiscal_attribute: string;
  registered_at: string;
  fiscal_provider_id: string;
  tax_system_code: number;
  items: IItem[];
  settlements: ISettlement[];
  on_behalf_of: string;
  send: boolean;
}
```

### WebHook

```typescript
class WebHook {
  id: string;
  event: IWebHookEvent;
  url: string;
}
```

### Me (Shop Info)

```typescript
class Me {
  account_id: string;
  test: boolean;
  fiscalization_enabled: boolean;
  payment_methods: string[];
  status: string;
}
```

---

## Supporting Types

### IAmount

```typescript
interface IAmount {
  value: string;                                    // ALWAYS a string: "100.00", never a number
  currency: string;                                 // "RUB", "USD", "EUR"
}
```

### IReceipt

```typescript
interface IReceipt {
  customer?: ICheckoutCustomer;
  items: IItemWithoutData[];
  tax_system_code?: number;                         // 1-6
  phone?: string;
  email?: string;
}
```

### IItem

```typescript
interface IItem {
  description: string;                              // Max 128 chars
  quantity: string;                                  // String: "1.00"
  amount: IAmount;                                  // Price per unit × quantity
  vat_code: number;                                 // 1-6
  payment_subject?: IPaymentSubject;
  payment_mode?: IPaymentMode;
  product_code?: string;
  country_of_origin_code?: string;
  customs_declaration_number?: string;
  excise?: string;
  supplier?: { name?: string; phone?: string; inn?: string };
  agent_type?: IAgentType;
}
```

### IPaymentMethodData

```typescript
interface IPaymentMethodData {
  type: IPaymentMethodType;
  login?: string;
  phone?: string;
  payment_purpose?: string;                         // For b2b_sberbank
  vat_data?: IVatData;                              // For b2b_sberbank
  card?: {
    number: string;
    expiry_month: string;
    expiry_year: string;
    cardholder: string;
    csc: string;
  };
  payment_data?: string;
  payment_method_token?: string;
}
```

### IConfirmation

```typescript
interface IConfirmation {
  type: IConfirmationType;
  locale?: string;                                  // "ru_RU" | "en_US"
  confirmation_token?: string;                      // For embedded widget
  confirmation_data?: string;                       // For QR code
  confirmation_url?: string;                        // For redirect
  enforce?: boolean;                                // Force 3DS for cards
  return_url?: string;
}

// When creating payments, use without response-only fields:
type IConfirmationWithoutData = Omit<IConfirmation,
  'confirmation_token' | 'confirmation_data' | 'confirmation_url'>;
```

### ICheckoutCustomer

```typescript
interface ICheckoutCustomer {
  full_name?: string;
  inn?: string;
  email?: string;                                   // At least email or phone required
  phone?: string;
}
```

### ISettlement

```typescript
interface ISettlement {
  type: ISettlementType;
  amount: IAmount;
}
```

### ISource

```typescript
interface ISource {
  account_id: string;
  amount: IAmount;
  platform_fee_amount: IAmount;
}
```

### ITransfer (Marketplace)

```typescript
interface ITransfer {
  account_id: string;
  amount: IAmount;
  status?: IPaymentStatus;
  platform_fee_amount: IAmount;
}
```

### IVatData (B2B)

```typescript
interface IVatData {
  type: IVatDataType;                               // 'untaxed' | 'calculated' | 'mixed'
  amount?: IAmount;
  rate?: string;                                    // "20", "10", etc.
}
```

---

## Enum/Union Types

### IPaymentMethodType

```typescript
type IPaymentMethodType =
  | 'bank_card'
  | 'apple_pay'
  | 'google_pay'
  | 'yoo_money'
  | 'qiwi'
  | 'webmoney'
  | 'sberbank'
  | 'alfabank'
  | 'tinkoff_bank'
  | 'b2b_sberbank'
  | 'sbp'
  | 'mobile_balance'
  | 'cash'
  | 'installments';
```

### IPaymentStatus

```typescript
type IPaymentStatus =
  | 'pending'
  | 'waiting_for_capture'
  | 'succeeded'
  | 'canceled';
```

### IRefundStatus

```typescript
type IRefundStatus = 'canceled' | 'succeeded';
```

### IReceiptStatus

```typescript
type IReceiptStatus = 'pending' | 'succeeded' | 'canceled';
```

### IConfirmationType

```typescript
type IConfirmationType = 'embedded' | 'external' | 'qr' | 'redirect';
```

### IWebHookEvent

```typescript
type IWebHookEvent =
  | 'payment.waiting_for_capture'
  | 'payment.succeeded'
  | 'payment.canceled'
  | 'refund.succeeded';
```

### IPaymentSubject

```typescript
type IPaymentSubject =
  | 'commodity'          // Physical goods
  | 'excise'             // Excisable goods
  | 'job'                // Work/labor
  | 'service'            // Service
  | 'gambling_bet'
  | 'gambling_prize'
  | 'lottery'
  | 'lottery_prize'
  | 'intellectual_activity'
  | 'payment'            // Payment/advance
  | 'agent_commission'
  | 'property_right'
  | 'non_operating_gain'
  | 'insurance_premium'
  | 'sales_tax'
  | 'resort_fee'
  | 'composite'
  | 'another';
```

### IPaymentMode

```typescript
type IPaymentMode =
  | 'full_prepayment'
  | 'partial_prepayment'
  | 'advance'
  | 'full_payment'
  | 'partial_payment'
  | 'credit'
  | 'credit_payment';
```

### ISettlementType

```typescript
type ISettlementType = 'cashless' | 'prepayment' | 'postpayment' | 'consideration';
```

### IAgentType

```typescript
type IAgentType =
  | 'banking_payment_agent'
  | 'banking_payment_subagent'
  | 'payment_agent'
  | 'payment_subagent'
  | 'attorney'
  | 'commissioner'
  | 'agent';
```

---

## List Response Types

```typescript
interface IBaseList {
  type: 'list';
  next_cursor: string;                              // Use for pagination
}

interface IPaymentList extends IBaseList { items: Payment[] }
interface IRefundList extends IBaseList { items: Refund[] }
interface IReceiptList extends IBaseList { items: Receipt[] }
interface IWebHookList extends IBaseList { items: WebHook[] }
```

---

## Error Type

```typescript
interface ICreateError {
  type: 'error';
  id: string;                                       // Unique error ID
  code: string;                                     // Error code (see error-handling.md)
  description: string;                              // Human-readable message
  parameter: string;                                // Field that caused error
  errorCode: number;                                // HTTP status code
}
```

---

## SDK Limitations

1. **Webhook methods require OAuth token** — `createWebHook`, `getWebHookList`, `deleteWebHook`, and `getShop` only work with the `token` option
2. **Idempotency keys expire after 24 hours**
3. **30-second timeout** — If API can't respond in 30s, returns HTTP 500; retry with same idempotence key at 1-minute intervals
4. **Dependencies**: `axios` (^0.21.1), `uuid` (^8.3.2) — note: axios version has known vulnerabilities
5. **Amount format**: All amounts must be strings (`"2.00"`, not `2.00`)
