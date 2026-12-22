# Quick Start

Get **Cadence** running locally in under 5 minutes.

## Prerequisites
- **Node.js** `22+` and **pnpm** `10+`
- **Rust** `1.78+` (`rustfmt`, `clippy`) and Tauri v2 OS prerequisites

## Run in Development
```bash
pnpm install
pnpm tauri dev
```

## Verify Everything Locally
```bash
pnpm run check                     # TypeScript + ESLint
pnpm test                          # Vitest + RTL (Triple AAA)
node scripts/verify-architecture.mjs
node scripts/verify-docs.mjs
```

Next step: read [01 · Architecture Overview](learn/01-architecture.md).
