# Release & Versioning Process

Cadence follows **Semantic Versioning 2.0.0** and **Conventional Commits**.

1. Bump version atomically across `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, and `CHANGELOG.md`:
   ```bash
   node scripts/bump-version.mjs X.Y.Z
   node scripts/bump-version.mjs --check
   ```
2. Write release notes in `docs/releases/vX.Y.Z.md`.
3. Push `main` (runs `.github/workflows/ci.yml` and warms default-branch caches), then push tag `vX.Y.Z` (runs `.github/workflows/release.yml` for Windows + Linux, attaches `SHA256SUMS.txt`, and applies `docs/releases/vX.Y.Z.md`).
4. Trigger **macOS (`aarch64-apple-darwin`)** builds on-demand via `Actions -> Release (Tauri v2) -> Run workflow -> platform: macos`.
