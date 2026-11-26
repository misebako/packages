# @misebako/sdk

Shared TypeScript contracts, money helpers, rich-text validators, Web Crypto HMAC verification, and typed fetch client for Misebako reseller store integrations ([`noren`](https://github.com/misebako/noren)).

## Modules

- `@misebako/sdk/money`: Integer minor-unit formatting, parsing, and FX conversion helpers.
- `@misebako/sdk/rich-text`: TipTap JSON document validation schema.
- `@misebako/sdk/schemas`: Zod 4 request/response contracts for `/api/v1/reseller-edge/*`.
- `@misebako/sdk/hmac`: Web Crypto HMAC-SHA256 signing and constant-time verification for `/_noren/revalidate`.
- `@misebako/sdk/client`: Typed edge client with conditional ETag (`304`) and feature-disabled (`503`) handling.

## Build & Test

```sh
pnpm build
pnpm test
```
