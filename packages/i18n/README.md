# @misebako/i18n

Zero-React shared buyer translations (`en-US`, `zh-CN`, `zh-HK`), API error messages, and locale negotiation helpers for **Misebako** and **Noren**.

## Features

- **Per-Locale Subpaths & Tree-Shaking (`sideEffects: false`)**: Import `@misebako/i18n/en-US`, `@misebako/i18n/zh-CN`, or `@misebako/i18n/zh-HK` individually, or `@misebako/i18n/all` for the full dictionary map.
- **Preset + Override**: Customize any subset of labels with `overlayMessages(base, patch)` without forking the dictionary.
- **Single Source of Truth**: Follows [`copy-glossary.md`](../../copy-glossary.md) and stays strictly typed against `@misebako/sdk/schemas`.

## License

Licensed under the [Apache License, Version 2.0](LICENSE).
