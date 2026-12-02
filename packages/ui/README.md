# @misebako/ui

Shared, router-agnostic React 19 + Mantine 9 commerce UI components, accessibility stylesheet, and high-contrast theme tokens for **Misebako** main stores and [**Noren**](https://github.com/misebako/noren) reseller stores.

## Requirements & Peer Dependencies

- **Node.js 24+** and ESM (`"type": "module"`)
- `react` `^19.0.0`, `react-dom` `^19.0.0`
- `@mantine/core` `^9.0.0`, `@mantine/hooks` `^9.0.0`
- `lucide-react` `>=0.400.0 || ^1.0.0`

## Installation

```sh
pnpm add @misebako/ui @mantine/core @mantine/hooks lucide-react react react-dom
```

## Quick Start

```tsx
import '@mantine/core/styles.css'
import '@misebako/ui/styles.css'

import { AppearanceProvider } from '@misebako/ui/appearance-provider'
import { misebakoTheme } from '@misebako/ui/theme'

export function App({ children }: { children: React.ReactNode }) {
  return <AppearanceProvider theme={misebakoTheme}>{children}</AppearanceProvider>
}
```

For SSR, spread `mantineHtmlProps` on `<html>` and put Mantine's `<ColorSchemeScript defaultColorScheme="auto" />` in `<head>`. It reads the same browser preference before paint. When upgrading from 0.1.x, remove `cookieName` from `AppearanceMenu` and pass the old name to `AppearanceProvider` as `legacyCookieName` to expire that cookie without reading it.

## Subpath Exports

Import individual subpaths to avoid pulling unused client modules, or import from `@misebako/ui` for all component and theme exports:

| Entry Point | Exports & Purpose |
| --- | --- |
| `@misebako/ui` | Root barrel re-exporting all components, hooks, and theme presets. |
| `@misebako/ui/styles.css` | Accessible light/dark contrast tokens, mobile `16px` input zoom guard, `tabular-nums`, font smoothing, hero layout styles, shared dialog chrome (`.misebako-modal-*`), loading-button spinners, and `.misebako-media` image outlines. |
| `@misebako/ui/theme` | High-contrast palettes, shared dialog/tooltip defaults (`misebakoComponents`), and the Mantine theme preset used by both Misebako and Noren (`createMisebakoTheme`, `misebakoTheme`; `norenTheme` is an alias kept for existing imports). |
| `@misebako/ui/rich-text` | Safe ProseMirror/TipTap JSON renderer (`RichContent`, `isSafeHref`) usable in both Server and Client Components. |
| `@misebako/ui/otp-input` | Accessible 6-digit `OtpCodeInput` with clipboard paste, `one-time-code` autofill, and keyboard navigation (`'use client'`). |
| `@misebako/ui/email-code-sign-in` | Compact email-code sign-in (`EmailCodeSignIn`) for dialogs and cards: email, 6-digit code, optional passkey or account creation. Stronger credentials (password, authenticator) are handed to the full sign-in page through `onRedirect` (`'use client'`). |
| `@misebako/ui/payment-unlock` | `PaymentMethodChoice` (a native radio) and `LockedPaymentMethodCard` (opens sign-in or verification) share a layout for the method name and buyer fee. `UnlockMethodDialog` hosts verification and offers available alternatives (`'use client'`). |
| `@misebako/ui/unlock-intent` | Remembers the payment method a buyer was unlocking across a sign-in round trip (`rememberUnlockMethod`, `readUnlockMethod`, `consumeUnlockMethod`, `clearUnlockMethod`), in session storage, expiring after 30 minutes. |
| `@misebako/ui/phone-verify-modal` | In-site phone binding and two-step rebinding modal (`PhoneVerifyModal`) with international calling codes and Bot Check integration (`'use client'`). |
| `@misebako/ui/bot-check` | Multi-provider human verification hook and widgets (`useBotCheck`, `TurnstileWidget`, `HCaptchaWidget`, `RecaptchaWidget`, `BotCheckError`) (`'use client'`). |
| `@misebako/ui/appearance-menu` | Color-scheme switcher (`AppearanceMenu`: `auto` / `light` / `dark`). Changes the provider preference without writing a cookie (`'use client'`). |
| `@misebako/ui/appearance-provider` | `AppearanceProvider` persists the preference in browser local storage and synchronizes it across tabs. System appearance changes never overwrite the selected preference (`'use client'`). |
| `@misebako/ui/navigation-progress` | Theme-aware top bar for slow navigations. Mount `NavigationProgress` once with a localized accessible `label` and committed `routeKey` (pathname plus serialized query, without hash). Re-export `startNavigationProgress` as `onRouterTransitionStart` from the host's `instrumentation-client.ts`. Same-origin document navigations are also observed where the browser supports the Navigation API; there, the router's history write on commit also clears the bar, so a navigation that ends on the current URL (such as a redirect back) does not leave it running. |
| `@misebako/ui/region-menu` | Searchable language and display-currency picker (`RegionMenu`, `RegionMark`) (`'use client'`). |
| `@misebako/ui/store-chrome` | Storefront chrome: `StoreHeader` (store name, nav and tools, nav wraps on phones), `StoreFooter`, `StoreNotice`, `SkipLink`, and `navCurrent` for `aria-current`. Server-renderable; pass the framework link as `LinkComponent`. |
| `@misebako/ui/product-gallery` | Product cover and multi-image gallery with broken-image placeholder fallback (`ProductCover`, `ProductGallery`) (`'use client'`). |
| `@misebako/ui/delivery-note` | `DeliveryNote`: one line with an icon telling the buyer how an item is delivered (`instant`, `manual`, `supplier`, `backorder`). |
| `@misebako/ui/catalog` | Catalog building blocks: `ProductCard`, `ProductCardGrid`, `ProductCardPrice` (reserves the reference line so prices align), `StockBadge`, `CatalogLayout`, `CategorySidebar`, `CatalogHeader`, `CatalogSearchInput`, `FeaturedSection`, `HelpArticleCards`, and `EmptyStatePanel`. Server-renderable. |
| `@misebako/ui/home-hero` | Responsive storefront hero with highlights, category shortcuts, and search form (`HomeHero`) (`'use client'`). |
| `@misebako/ui/quote-fields` | Dynamic fulfillment parameter inputs (`QuoteFormFields`) driven by `@misebako/sdk/schemas` (`'use client'`). |
| `@misebako/ui/checkout-amounts` | Order/cart pricing breakdown with promo savings and display FX conversion (`CheckoutAmounts`, `QuoteSummaryCard`) (`'use client'`). |
| `@misebako/ui/cart` | Cart page layout and controls: `CartLayout`, `CartItemList`, `CartLine`, `CartRemoveButton` (asks before removing configured items), `CartUndoNotice`, `CartSummary`, and `PromoCodeInput`. The app keeps cart state and pricing. Server-renderable. |
| `@misebako/ui/delivery-codes` | Delivered redeem-code / voucher viewer with one-click copy feedback (`DeliveryCodeList`) (`'use client'`). |
| `@misebako/ui/order-table` | Server-renderable `OrderTable`. Pass `rows` for a flat list or `groups` for expandable orders with their reference, date and total. Groups with headings start collapsed unless `defaultExpanded` is set. Item amounts and statuses fold under the title on phones. |
| `@misebako/ui/order-status` | Order status badge color mapping, paused-order credential submission, and action confirmation modals (`orderStateColor`, `isAwaitingInput`, `NeedsInputForm`, `OrderActionConfirm`) (`'use client'`). |
| `@misebako/ui/status-page` | Not-found and error page message (`StatusPage`) with the title as the page `h1`. Server-renderable. |

## Design Principles

- **Router-Agnostic:** Zero framework router imports (`next/*`); navigation components accept a pluggable `LinkComponent`, keeping them portable across Next.js 16, Cloudflare Workers (`vinext`), and Vite SPAs.
- **No i18n or Secret Lock-In:** Components contain no runtime secrets or hardcoded locale bundles; host applications pass localized labels explicitly.
- **Accessible by Default:** High-contrast light/dark palettes, `respectReducedMotion: true`, keyboard navigation, and mobile `16px` input zoom guards.

## Development

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
pnpm test
```

## Related Open-Source Projects

- [`@misebako/sdk`](https://github.com/misebako/packages/tree/main/packages/sdk) — Shared TypeScript contracts, money helpers, HMAC verification, and typed reseller edge client.
- [`@misebako/i18n`](https://github.com/misebako/packages/tree/main/packages/i18n) — Shared zero-React buyer translations, API error messages, and locale negotiation helpers.
- [`noren`](https://github.com/misebako/noren) — Cloudflare Workers edge reseller storefront built on `@misebako/sdk` and `@misebako/ui`.

## License

Licensed under the [Apache License, Version 2.0](LICENSE).
