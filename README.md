# @misebako/ui

Shared, router-agnostic React 19 + Mantine 9 UI components, accessibility stylesheet, and theme tokens for **Misebako** main stores and **Noren** reseller stores.

## Exports

- `@misebako/ui/styles.css`: Accessible dimmed/light-color contrast tokens, mobile `16px` input zoom guard, `tabular-nums`, font smoothing, and `.misebako-media` image outlines.
- `@misebako/ui/theme`: Accessible high-contrast `misebakoColors`, `createMisebakoTheme`, `misebakoTheme`, and `norenTheme`.
- `@misebako/ui/rich-text`: Safe ProseMirror/TipTap JSON renderer (`RichContent`, `isSafeHref`) usable in both Server and Client Components.
- `@misebako/ui/otp-input`: Accessible 6-digit `OtpCodeInput` with clipboard paste, SMS/email `one-time-code` autofill, and keyboard navigation (`'use client'`).
- `@misebako/ui/quote-fields`: Dynamic fulfillment parameter fields (`QuoteFormFields`) driven by `@misebako/sdk/schemas` (`'use client'`).
- `@misebako/ui/delivery-codes`: Delivered code / voucher viewer with one-click copy feedback (`DeliveryCodeList`, `'use client'`).

## Design Principles

- Zero framework router imports (`next/*`), keeping components portable across Next.js 16, Cloudflare Workers (`vinext`), and Vite SPAs.
- Zero runtime secrets or i18n lock-in: caller apps pass localized labels explicitly.

## Build & Test

```sh
pnpm build
pnpm test
```
