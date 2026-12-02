# @misebako/sdk

Shared TypeScript contracts, BigInt money helpers, quote-form and rich-text validators, catalog helpers, Web Crypto HMAC verification, and typed fetch client for Misebako reseller stores ([`noren`](https://github.com/misebako/noren)).

## Requirements

- **Node.js 24+** or any standards-compliant runtime supporting `fetch` and the Web Crypto API (including Cloudflare Workers).
- ESM only (`"type": "module"`).

## Installation

```sh
pnpm add @misebako/sdk
```

## Quick Start

```ts
import { createResellerClient, ResellerClientError } from '@misebako/sdk/client'
import { verifyResellerRevalidate } from '@misebako/sdk/hmac'
import { exactMinor, formatPrice } from '@misebako/sdk/money'

const client = createResellerClient({
  upstreamOrigin: 'https://store.example.com',
  apiKey: process.env.MIS_API_KEY!,
})

const catalog = await client.fetchCatalog({ locale: 'en-US' })
if (catalog.status === 'ok') {
  console.log(catalog.data.store.name, catalog.etag)
}

// Verify an inbound /_noren/revalidate webhook
const isValid = await verifyResellerRevalidate(secret, timestamp, rawBody, signature)

// Exact integer minor-unit money handling
const minor = exactMinor('19.99', 'USD')
console.log(formatPrice(minor, 'USD', 'en-US')) // "$19.99"
```

## Buyer Orders

`listBuyerOrders(buyerToken)` returns item records in `orders`. When available, `orderGroups` identifies the parent orders, their totals and their ordered `itemIds`; join these to `orders[].id` to render expandable order rows. A parent order number is not an item ID. Pass `{ q: '#ABCDEF12' }`, a full order ID or a full item ID to find the whole matching order. The legacy `{ orderId: itemId }` still looks up a single item. On older hosts without `orderGroups`, render the available items without inventing order numbers.

`pendingCheckouts` contains resumable checkouts. `checkoutHistory`, when available, contains numbered checkouts without a payment action. Show `EXPIRED`, `CANCELLED` and `FALLBACK_WALLET` under **Closed**, with the reason in the expanded row. An `AWAITING_PAYMENT` record means the desk is no longer available but an existing payment can still settle; keep it under **Awaiting Payment** and refresh its status. An expired draft without an order number is not part of order history.

## Reviewed Original Refunds

For reviewed refunds to the original payment method, `getBuyerOriginalRefund(itemId, buyerToken)` returns the available store-currency amount and the payment currency, or `details: null` if no refund is available. `updateBuyerOriginalRefund` accepts `{ action: 'request', amountMinor }` or `{ action: 'withdraw', caseId }`. To request another refund after a case closes, send its `caseId` as `previousCase`. A request reserves funds for review; it does not submit a payout.

## Subpath Exports

Import directly from subpath entry points for minimal bundle size, or from `@misebako/sdk` for all exports:

| Entry Point | Purpose |
| --- | --- |
| `@misebako/sdk` | Root barrel re-exporting all modules below. |
| `@misebako/sdk/client` | `createResellerClient` and `ResellerClientError` for `/api/v1/reseller-edge/*` (catalog with conditional `ETag` `304` & `503` disabled handling, quotes, configured cart, promo preview, checkout, buyer OTP/handoff auth, phone verification, orders, and help articles). |
| `@misebako/sdk/schemas` | Zod 4 request/response schemas and TypeScript types for catalog, checkout, auth, phone verification, orders, help center, webhooks, and common primitives. |
| `@misebako/sdk/money` | Integer minor-unit `bigint` helpers (`exactMinor`, `formatPrice`, `formatMoney`, `formatConversion`, `roundedRatio`, `decimalAmount`, `fractionDigits`, `currencySymbol`). |
| `@misebako/sdk/hmac` | Web Crypto HMAC-SHA256 signing and constant-time, clock-skew-bounded verification (`signResellerRevalidate`, `verifyResellerRevalidate`). |
| `@misebako/sdk/quote-form` | Dynamic quote-form schemas and runtime-agnostic answer validation (`publicQuoteFieldSchema`, `validateQuoteFieldAnswers`, `compactQuoteFieldAnswers`, `isIntegerStepValid`, `stripCredentialAnswers`). A field marked `optional: true` may be left blank; `compactQuoteFieldAnswers` drops blank optional answers before they are sent. |
| `@misebako/sdk/catalog-helpers` | Catalog variant sorting, product card representative selection, offer staleness/availability checks, and quantity limits (`collapseProductRepresentatives`, `splitVariantOptionsAndModes`, `isOfferAvailable`, `isOfferStale`, `getOfferQuantityLimit`). |
| `@misebako/sdk/rich-text` | Safe TipTap/ProseMirror JSON validation schema (`richTextSchema`) and plain-text summary extractor (`richTextSummary`). |
| `@misebako/sdk/hero` | Localized storefront hero schemas, sanitization, and reseller-to-main fallback resolution (`resolveHeroConfig`, `pickHeroLocaleConfig`, `sanitizeHeroConfigByLocale`). |
| `@misebako/sdk/social-links` | Strict allowlisted social link schemas (`telegram`, `discord`, `x`, `github`, `youtube`), parser, and `mailtoHref`. |
| `@misebako/sdk/calling-codes` | International dialing code metadata (`INTERNATIONAL_CALLING_CODES`) and localized label formatter (`callingCodeLabel`). |

## Development

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
pnpm test
```

## Related Open-Source Projects

- [`noren`](https://github.com/misebako/noren) — Cloudflare Workers edge reseller storefront built on `@misebako/sdk` and `@misebako/ui`.
- [`@misebako/i18n`](https://github.com/misebako/packages/tree/main/packages/i18n) — Shared zero-React buyer translations, API error messages, and locale negotiation helpers.
- [`@misebako/ui`](https://github.com/misebako/packages/tree/main/packages/ui) — Shared router-agnostic React 19 + Mantine 9 commerce UI components and themes.

## License

Licensed under the [Apache License, Version 2.0](LICENSE).
