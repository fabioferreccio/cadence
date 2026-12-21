# 06 — Git Workflow, SemVer 2.0.0 Versioning & 3-OS Tag Release Pipeline

## 1. Git Setup & Branching Model

- **Repository Root**: Initialized with `git init -b main` (`main` is always releasable and protected).
- **Working Branches**:
  - `feat/<slug>` — new capabilities or adapter implementations.
  - `fix/<slug>` — bug fixes and regressions.
  - `chore/<slug>` — tooling, dependencies, CI/CD, and version bumps.
  - `docs/<slug>` — specification or documentation updates.
- **Required `.gitignore` Entries**:
  - `node_modules/`, `dist/`, `src-tauri/target/`
  - Local runtime files: `*.db`, `*.db-wal`, `*.db-shm`, `*.sqlite`
  - Secrets / local envs: `.env`, `.env.*`, `*.pem`, `*.key`, `tauri.key`
  - Personal exports / backups: `cadence-*.json`, `cadence-report-*.csv`
- **Conventional Commits (Mandatory)**:
  - Format: `<type>(<scope>): <concise imperative summary>`
  - Types: `feat`, `fix`, `perf`, `refactor`, `docs`, `test`, `chore`, `ci`
  - Breaking changes: append `!` after type/scope (e.g., `feat(db)!: change backup schema to v2`) and include a `BREAKING CHANGE:` footer explaining migration steps.
- **Pre-Commit Quality Gates**:
  - Frontend typecheck + lint + unit tests (`pnpm run check && pnpm test`).
  - Rust checks (`cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test`).

---

## 2. Semantic Versioning (SemVer 2.0.0) & Compatibility Matrix

Every release follows `vMAJOR.MINOR.PATCH[-CHANNEL.N]`:

| Component | Bump Rule | Compatibility Impact | Examples |
|---|---|---|---|
| **MAJOR** (`X.0.0`) | `BREAKING CHANGE` / `!` | **Incompatible** — requires migration or breaks external contracts | Incompatible SQLite schema or backup JSON v2, breaking `CalendarProvider`/`TaskProvider` contract |
| **MINOR** (`0.Y.0`) | `feat:` | **Backward-compatible** new functionality | Slack FIFO reply assistant, GitHub/GitLab adapter, `pt-BR/en/es/it` i18n, Daily/Monthly reports |
| **PATCH** (`0.0.Z`) | `fix:`, `perf:` | **Backward-compatible** fixes & optimizations | Tray timer drift fix, holiday API timeout fallback, memory leak fix |

### Release Channels & Stability Lifecycle

| Channel | Tag Format | Purpose & Guarantees | GitHub/GitLab Release Type |
|---|---|---|---|
| **`alpha`** | `v0.x.y-alpha.N` | Early internal testing and rapid iteration. Breaking schema/UX changes allowed; backup recommended before updating. | **Pre-release** |
| **`beta`** | `v0.x.y-beta.N` / `v1.x.y-beta.N` | Feature-complete test builds for personal/community validation. Forward SQLite migrations preserved. | **Pre-release** |
| **`rc`** | `v1.x.y-rc.N` | Release Candidate frozen for final 3-OS smoke testing before official promotion. | **Pre-release** |
| **`official`** | `v1.x.y` | Production-ready stable release recommended for all users. Full compatibility & rollback notes required. | **Latest / Official** |

### Planned Linear Milestone Progression (No Erratic Jumps)

To avoid irregular version jumps, **Cadence** (`com.ferreccio.cadence`) advances strictly one minor step per milestone:

| Sequence | Channel Tag → Stable Tag | Scope |
|---|---|---|
| 1 | `v0.1.0-alpha.N` → `v0.1.0` | Core Daily Habit: Pomodoro, Wellness, Timecard/Ponto, Read-Only Calendars (Google/Outlook/ICS), local-only hide/events, Tray, Mini-Widget, Auto-DND |
| 2 | `v0.2.0-beta.N` → `v0.2.0` | Daily/Monthly Reports (CSV/MD), Sanitized Backup/Import JSON, Holidays (BrasilAPI/Nager.Date), i18n (`pt-BR/en/es/it`), Local AI & Skills |
| 3 | `v0.3.0-beta.N` → `v0.3.0` | External Calendar Writes (`createEvent`/`RSVP`), Slack FIFO + AI Reply, Multi-account GitLab & GitHub (CI health) + ClickUp auto-mapping |
| 4 | `v1.0.0-rc.N` → `v1.0.0` | **Official Stable**: Signed 3-OS installers, official OAuth verification, stable backup/schema v1.0 compatibility guarantee |
| Post-`1.0.0` | `v1.0.x` / `v1.x.0` / `v2.0.0` | Strictly `PATCH` for fixes, `MINOR` for backward-compatible features, `MAJOR` **only** for breaking changes |

### Single-Source Version Sync
Before creating a Git tag, **one script** (e.g., `pnpm run release:bump <version>`) updates and validates exact version parity across:
1. `package.json` (`"version"`)
2. `src-tauri/tauri.conf.json` (`"version"`)
3. `src-tauri/Cargo.toml` (`[package].version`)
4. `CHANGELOG.md` (auto-grouped sections: *Breaking Changes*, *Features*, *Fixes*, *Performance*)

---

## 3. Automated 3-OS Build & Release Pipeline (Tag-Triggered)

Pushing a tag matching `v*` (e.g., `git tag -a v0.1.0-alpha.1 -m "release: v0.1.0-alpha.1" && git push origin v0.1.0-alpha.1`) triggers automated builds across **Windows, macOS, and Linux**:

| OS Runner | Installers Generated | Notes |
|---|---|---|
| **Windows** (`windows-latest`) | `.msi` (WiX), `.exe` (NSIS) | Primary daily-driver target; optional Authenticode signing in v3 |
| **macOS** (`macos-latest`) | `.dmg` (Apple Silicon + Intel / universal) | Optional Apple Notarization + code signing in v3 |
| **Linux** (`ubuntu-22.04`) | `.AppImage`, `.deb` | Requires WebKit2GTK & Ayatana AppIndicator dev libs |

### GitHub Actions Blueprint (`.github/workflows/release.yml`)

```yaml
name: Release (3-OS Tauri v2)

on:
  push:
    tags:
      - 'v*'

permissions:
  contents: write

jobs:
  build-and-release:
    strategy:
      fail-fast: false
      matrix:
        include:
          - platform: windows-latest
            args: ''
          - platform: macos-latest
            args: '--target universal-apple-darwin'
          - platform: ubuntu-22.04
            args: ''

    runs-on: ${{ matrix.platform }}
    steps:
      - uses: actions/checkout@v4

      - name: Detect Release Channel
        id: channel
        shell: bash
        run: |
          TAG="${GITHUB_REF_NAME}"
          if [[ "$TAG" =~ -(alpha|beta|rc)(\.[0-9]+)?$ ]]; then
            echo "is_prerelease=true" >> "$GITHUB_OUTPUT"
            echo "channel=${BASH_REMATCH[1]}" >> "$GITHUB_OUTPUT"
          else
            echo "is_prerelease=false" >> "$GITHUB_OUTPUT"
            echo "channel=official" >> "$GITHUB_OUTPUT"
          fi

      - name: Install Linux System Dependencies
        if: matrix.platform == 'ubuntu-22.04'
        run: |
          sudo apt-get update
          sudo apt-get install -y libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf

      - uses: pnpm/action-setup@v4
        with:
          version: 9
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: 'pnpm'
      - uses: dtolnay/rust-toolchain@stable

      - run: pnpm install --frozen-lockfile
      - run: pnpm test

      - name: Build & Publish Tauri Installers
        uses: tauri-apps/tauri-action@v0
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
        with:
          tagName: ${{ github.ref_name }}
          releaseName: 'Cadence ${{ github.ref_name }} (${{ steps.channel.outputs.channel }})'
          releaseBody: 'Automated 3-OS build triggered by tag `${{ github.ref_name }}`. Check CHANGELOG.md for compatibility, features, and fixes.'
          releaseDraft: false
          prerelease: ${{ steps.channel.outputs.is_prerelease }}
          args: ${{ matrix.args }}
```

> **GitLab CI Mirror**: If hosting on GitLab, mirror the same rule (`only: - /^v.*$/`) with per-OS runners/containers publishing `.msi/.exe`, `.dmg`, and `.AppImage/.deb` + `SHA256SUMS.txt` into the GitLab Package Registry and Releases API.

---

## 4. In-App Version & Channel Visibility

- **Header / Settings Footer Badge**: Always displays exact version and stability channel (e.g., `v0.1.0-alpha.1 · ALPHA`, `v0.5.0-beta.2 · BETA`, `v1.0.0 · OFFICIAL`).
- **Backup Metadata**: Exported JSON bundles (`Backup & Data`) embed `"app_version"` and `"release_channel"` alongside `"schema_version"` so imports can warn clearly when restoring from a newer or incompatible major version.
- **Changelog & Integrity**: Releases attach `SHA256SUMS.txt` for verifying downloaded installers.
