# 05 — Product Design & UX Blueprint (Cadence)

> **Official Brand**: **Cadence** (`com.ferreccio.cadence`)  
> **Design Philosophy**: *Calm, Ambient, Zero-Friction Productivity.*  
> The app should feel like a quiet co-pilot — invisible during deep flow, crystal-clear at transitions, and strictly respectful of meetings and screen-sharing.

---

## 1. Visual Identity & App Icon System

### Core App Icon
- **Concept**: A minimalist **Progress Ring + Pulse Dot** (clean geometric vector, crisp at `16x16px` in Windows System Tray and `256x256px` in the Start Menu).
- **Theme**: Adaptive Dark/Light mode synced with OS preferences, using a calm high-contrast palette (WCAG AA ≥ `4.5:1` compliant):
  - **Focus (Pomodoro)**: Indigo — Dark `#6366F1` / Light text `#4338CA`
  - **Wellness Break (Water / Stretch / Meal)**: Emerald — Dark `#10B981` / Light text `#047857`
  - **Meeting / Busy**: Amber — Dark `#F59E0B` / Light text `#B45309`
  - **FIFO Triage (Slack)**: Violet — Dark `#8B5CF6` / Light text `#6D28D9`
  - **Danger / Failed CI / Deficit**: Red — Dark `#EF4444` / Light text `#B91C1C`
  - **Idle / Paused / DND**: Slate Gray (`#64748B`)

### Icon Production Kit (Required Before `v0.1.0` Packaging)
- **Master SVG Grid**: Designed on a crisp `16x16` pixel-aligned grid (exportable up to `1024x1024`) to generate Tauri bundle targets: `icon.ico` (Windows), `icon.icns` (macOS), and `icon.png` (Linux).
- **Tray Variants**: 5 distinct state icons (*Focus, Wellness, Meeting/DND, Triage, Idle*) plus a **monochrome template SVG** required for the macOS menu bar.

### Dynamic System Tray Icon States
Instead of a static logo, the tray icon communicates state at a glance:
- **Focus Active**: Indigo ring depleting clockwise as the Pomodoro progresses.
- **Break Active**: Emerald ring with a subtle droplet/leaf center dot.
- **In Meeting (Auto-DND)**: Amber muted dot (signals notifications are silenced).
- **Pending FIFO Demand (v2)**: Small subtle violet notification pip (only shown outside Focus/Meeting blocks).

---

## 2. Presentation & Loading Experience

- **No Heavy Splash Screen**: Tauri v2 cold-starts in `< 300ms`.
- **Daily Startup Behavior**: Launches silently into the **System Tray** + optional **Floating Mini-Widget** (never steals window focus on OS boot).
- **First-Run Onboarding (< 60s)**:
  1. Step 1: Set workday hours (e.g., `09:00–18:00`) + Lunch window.
  2. Step 2: Start immediately (Pomodoro + Wellness works out-of-the-box with zero integrations).
  3. Step 3 (Progressive): Connect Google/Outlook calendars, Local AI (Ollama), and (v2) GitLab/ClickUp/Slack whenever ready.
- **Loading States**: Calendar/task sync runs asynchronously in the background. While refreshing, the Dashboard timeline shows lightweight skeleton shimmer blocks — the Pomodoro timer is **never** blocked by network calls.

---

## 3. Component Layout Across 3 Surfaces

### Surface A — System Tray (Taskbar Actions)
- **Hover Tooltip**: `Focus: 18:42 left | Next: Water + Stretch at 10:25`
- **Left-Click**: Toggles the **Main Dashboard** window.
- **Right-Click Context Menu**:
  - `▶ Start / ⏸ Pause Pomodoro`
  - `⏱ Snooze Current Transition (+5m / +10m)`
  - `💧 Quick Log: Drank Water`
  - `👁 Show / Hide Floating Mini-Widget`
  - `🔕 Meeting-Safe / DND Mode (Hide Widget & Silence Alerts)`
  - `────────────────`
  - `🔄 Sync Calendars Now`
  - `⚙ Preferences` / `❌ Quit`

### Surface B — Floating Mini-Widget (Always-on-Top Pill)
- **Dimensions**: Compact `248 x 52px` borderless, rounded pill with subtle backdrop blur and snap-to-screen-edge positioning.
- **Anatomy**:
  ```
  [ ● 18:42 ]  Focus · GitLab #142 (Auth fix)   [ ⏸ ] [ ✓ ]
               Next: 💧 Water + Stretch (6m)
  ```
- **Smart Behavior**:
  - **Screen-Share / Meeting-Safe**: Automatically hides or collapses to tray when a `busy` calendar meeting starts (or via global shortcut `Ctrl+Alt+D`).
  - **Low-Visual-Noise Mode**: Optional opacity fade (`65%`) when not hovered so it never distracts while coding.

### Surface C — Main Dashboard Window (3-Column Calm Layout)
Opens on demand (`1100 x 720px` default, responsive down to `800px`):

```
┌──────────────────┬───────────────────────────────────┬──────────────────────────┐
│  LEFT RAIL       │  CENTER STAGE: DAILY TIMELINE     │  RIGHT PANEL (v2)        │
│  (220px)         │  (Flex)                           │  (300px, collapsible)    │
├──────────────────┼───────────────────────────────────┼──────────────────────────┤
│ [Today's Health] │ 09:00 ▓ Daily Standup (Outlook)   │ [Slack FIFO] [Tasks]     │
│  💧 Water  4/8   │ 09:30 █ Pomodoro #1 (GitLab #142) │                          │
│  🧘 Stretch 2/4  │ 09:55 ░ Water + Stretch (5m)      │ 1. @maria (18m ago)      │
│  🍽 Lunch  0/1   │ 10:00 █ Pomodoro #2 (ClickUp #88) │    "API staging 502..."  │
│                  │ 10:30 ▓ Client Sync (Google)      │    [Mark Done] [Snooze]  │
│ [Connections]    │ 11:30 █ Triage Block (Slack FIFO) │                          │
│  ● Google (2)    │ 12:00 ░ 🍽 Lunch Anchor (60m)     │ 2. @carlos (11m ago)     │
│  ● Outlook (1)   │ 13:00 █ Pomodoro #3               │    "Review MR !89?"      │
│  ● Ollama (OK)   │ ...                               │                          │
│  ○ Slack (v2)    │ [✨ AI Rebalance Day]             │ ── Active Tasks ──       │
│  ○ GitLab (v2)   │                                   │ [GL] !89 Fix OAuth       │
│  ○ ClickUp (v2)  │                                   │ [CU] Update Q2 Roadmap   │
└──────────────────┴───────────────────────────────────┴──────────────────────────┘
```

- **End-of-Day Wind-Down Card (17:45 / Workday End)**: A 30-second summary modal showing completed Pomodoros, wellness goals hit, and uncompleted GitLab/ClickUp tasks rolled over to tomorrow.
- **Reports Modal (`📊 Reports`)**: Two-tab local analytics overlay (**Daily** & **Monthly**) featuring 4 KPI cards, a segmented time-distribution bar (`Focus / Meetings / Triage / Wellness`), scrollable activity log and day-by-day timesheet table (marking public holidays), plus one-click **CSV** and **Markdown** export.
- **Language Switcher (`pt-BR` / `en` / `es` / `it`)**: Compact locale dropdown in the top header and inside `Settings → Desktop & Shortcuts`, updating all UI copy and AI reply language hints instantly without restarting.

---

## 4. Notification & Interruption Choreography (3 Tiers)

To prevent notification fatigue, alerts scale strictly by urgency and context:

| Tier | Trigger | Visual / Audio Behavior | User Actions |
|---|---|---|---|
| **Tier 1: Ambient** | 2 min before break/meeting; background sync complete | Tray icon color pulse + subtle mini-widget border glow. **No sound, no popup.** | None required |
| **Tier 2: Actionable Toast** | Pomodoro ends; Water/Coffee/Snack reminder; Triage block starts | Native Windows Toast notification with soft optional chime. | `[Done ✓]` `[Snooze +5m]` `[Skip]` |
| **Tier 3: Calm Break Card** | Lunch Anchor or Long Stretch Break (opt-in) | Translucent, non-blocking centered card with 1-click dismiss (`Esc`). **Strictly suppressed during `busy` meetings or Meeting-Safe DND.** | `[Start Break]` `[Delay 15m]` |

---

## 5. Global Keyboard Shortcuts
- `Ctrl + Alt + P`: Start / Pause active Pomodoro
- `Ctrl + Alt + W`: Show / Hide Floating Mini-Widget
- `Ctrl + Alt + D`: Toggle Meeting-Safe / DND Mode
- `Ctrl + Alt + L`: Quick-log 1 glass of water

---

## 6. Critical UX Edge States
- **Sleep / Wake & Screen-Lock Recovery**: On system resume, detect elapsed clock delta (`> 10 min`). Show a compact prompt asking whether to classify the gap as **Lunch / Break** or **Offline Work** instead of silently distorting Pomodoro or Timecard totals.
- **Multi-Monitor & DPI Bounds Safety**: Persist floating mini-widget `(x, y)` coordinates per monitor layout; if a secondary display is disconnected, safely clamp the widget back onto the primary monitor.
- **Empty & Degraded States**: Friendly Day-0 empty states for Reports (zero history yet), offline Ollama (subtle *Deterministic Mode* badge), and empty Slack FIFO queue.
- **Expired OAuth Token Recovery**: Show a non-blocking amber dot + 1-click **Reconnect** button on the affected account without pausing the active timer or losing local data.
- **Locale-Aware Formatting**: Use `Intl.DateTimeFormat(locale)` for weekday labels and dates, and pre-select the holiday API country code from the chosen locale (`pt-BR → BR`, `en → US`, `es → ES`, `it → IT`).
