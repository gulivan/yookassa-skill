# Yookassa Skill

A documentation-only Claude Code skill for integrating with the [YooKassa](https://yookassa.ru/) Russian payment gateway.

## What This Skill Provides

- Complete API reference for YooKassa REST API v3
- TypeScript examples using `@a2seven/yoo-checkout` SDK
- Payment flow patterns (one-stage, two-stage, refunds)
- Webhook handling and security
- Russian fiscalization (54-FZ) requirements
- Error handling and retry strategies

## Structure

```
yookassa/
├── SKILL.md                      # Main skill entry point
├── README.md                     # This file
├── references/
│   ├── api-authentication.md     # Auth, headers, idempotency
│   ├── payment-flow.md           # Payment lifecycle
│   ├── payment-methods.md        # Supported payment methods
│   ├── webhooks.md               # Webhook handling
│   ├── receipts-fiscalization.md # 54-FZ requirements
│   └── error-handling.md         # Errors and retries
└── examples/
    ├── quick-start.ts            # Basic payment
    ├── two-stage-payment.ts      # Hold → capture
    ├── webhook-handler.ts        # Express webhook endpoint
    └── refund-processing.ts      # Refund examples
```

## Prerequisites

```bash
npm install @a2seven/yoo-checkout uuid
```

## Environment Variables

```
YOOKASSA_SHOP_ID=your_shop_id
YOOKASSA_SECRET_KEY=your_secret_key
```
