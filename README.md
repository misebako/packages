# Misebako Packages

Monorepo housing the shared open-source packages for **Misebako** and **Noren**:

| Package | Path | Description |
| --- | --- | --- |
| [`@misebako/sdk`](packages/sdk) | `packages/sdk` | Shared Zod contracts, money helpers, cart/catalog helpers, HMAC verification, and typed reseller edge client. |
| [`@misebako/i18n`](packages/i18n) | `packages/i18n` | Zero-React buyer-facing shared translations (`en-US`, `zh-CN`, `zh-HK`), API error messages, and locale negotiation helpers. |
| [`@misebako/ui`](packages/ui) | `packages/ui` | Router-agnostic React 19 + Mantine 9 commerce UI components, high-contrast theme tokens, and optional message provider. |

## Copy Glossary

Shared terminology and capitalization rules live in [`copy-glossary.md`](copy-glossary.md).

## Development

```sh
pnpm install --frozen-lockfile
pnpm check
```

## Releases

Packages are published independently to npm via OIDC Trusted Publishing using scoped tags:
- `@misebako/sdk@<version>`
- `@misebako/i18n@<version>`
- `@misebako/ui@<version>`

## License

Licensed under the [Apache License, Version 2.0](LICENSE).
