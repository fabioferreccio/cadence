import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';

export type Locale = 'pt-BR' | 'en' | 'es' | 'it';
export type ThemeMode = 'system' | 'dark' | 'light';
export type AccountProvider =
  | 'google_calendar'
  | 'outlook'
  | 'ics'
  | 'slack'
  | 'gitlab'
  | 'github'
  | 'clickup';
export type AccountAuthStatus = 'connected' | 'expired' | 'error' | 'disabled';
export type CalendarSlotStatus = 'busy' | 'tentative' | 'free';
export type RsvpStatus = 'accepted' | 'declined' | 'tentative' | 'none';
export type WorkdayStatus = 'not_started' | 'working' | 'lunch' | 'ended';
export type BlockType =
  | 'pomodoro'
  | 'short_break'
  | 'long_break'
  | 'water'
  | 'lunch'
  | 'coffee'
  | 'snack'
  | 'stretch'
  | 'triage'
  | 'meeting';
export type BlockStatus = 'planned' | 'active' | 'completed' | 'skipped' | 'snoozed';
export type BlockSource = 'deterministic' | 'local_ai' | 'manual';
export type TimerRunState = 'idle' | 'running' | 'paused';
export type TimerAction = 'start' | 'pause' | 'resume' | 'complete' | 'skip' | 'snooze';
export type TimecardPunch = 'clock_in' | 'lunch_out' | 'lunch_in' | 'clock_out' | 'reopen';
export type SleepGapResolution = 'lunch_or_break' | 'offline_work';
export type AlertTier = 'tier1_ambient' | 'tier2_toast' | 'tier3_overlay';

export interface WorkdaySettings {
  start_time: string;
  end_time: string;
  workdays_csv: string;
  max_overtime_min: number;
  country_code: string;
  pomodoro_min: number;
  short_break_min: number;
  long_break_min: number;
  cycles_before_long: number;
  water_goal_cups: number;
  water_cup_ml: number;
  stretch_goal_count: number;
  stretch_interval_min: number;
  bundle_micro_breaks: boolean;
  coffee_time: string;
  coffee_enabled: boolean;
  lunch_time: string;
  lunch_duration_min: number;
  lunch_tolerance_min: number;
  snack_time: string;
  snack_enabled: boolean;
  auto_dnd_meetings: boolean;
  tier3_break_overlay: boolean;
  widget_fade_idle: boolean;
  theme: ThemeMode;
  locale: Locale;
}

export interface WorkdaySession {
  workday_date: string;
  status: WorkdayStatus;
  clock_in_at: string | null;
  lunch_out_at: string | null;
  lunch_in_at: string | null;
  clock_out_at: string | null;
  target_work_min: number;
  actual_work_min: number;
  lunch_delta_min: number;
  sleep_gap_min: number;
  balance_min: number;
  expected_exit_at: string | null;
  lunch_actual_min: number;
  overtime_authorized_min: number;
  overtime_exceeds_cap: boolean;
}

export interface WellnessDailyLog {
  workday_date: string;
  water_cups: number;
  water_goal: number;
  stretch_count: number;
  stretch_goal: number;
  pomodoros_done: number;
}

export interface OvertimeLog {
  id: string;
  workday_date: string;
  started_at: string;
  ended_at: string | null;
  minutes_logged: number;
  reason: string | null;
}

export interface Account {
  id: string;
  provider: AccountProvider;
  label: string;
  base_url: string | null;
  auth_status: AccountAuthStatus;
  is_enabled: boolean;
  last_synced_at: string | null;
}

export interface CalendarSlot {
  id: string;
  account_id: string;
  external_id: string;
  title: string;
  start_at: string;
  end_at: string;
  status: CalendarSlotStatus;
  rsvp_status: RsvpStatus;
  hidden_locally: boolean;
}

export interface ScheduleBlock {
  id: string;
  workday_date: string;
  title: string;
  block_type: BlockType;
  task_id: string | null;
  calendar_slot_id: string | null;
  start_at: string;
  end_at: string;
  status: BlockStatus;
  source: BlockSource;
}

export interface TimerSnapshot {
  state: TimerRunState;
  active_block_id: string | null;
  active_block_title: string | null;
  active_block_type: BlockType | null;
  remaining_sec: number;
  total_sec: number;
  next_hint: string | null;
}

export interface DndState {
  manual_enabled: boolean;
  in_busy_meeting: boolean;
  active: boolean;
  suppress_tier2_tier3: boolean;
  hide_mini_widget: boolean;
}

export interface RuntimeMetrics {
  startup_ms: number;
  idle_ram_mb: number | null;
  app_version: string;
  release_channel: 'alpha' | 'beta' | 'rc' | 'official';
}

export interface MonitorRect {
  x: number;
  y: number;
  width: number;
  height: number;
  is_primary: boolean;
}

export interface WidgetBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LocalEventDraft {
  workday_date: string;
  title: string;
  start_time: string;
  duration_min: number;
  block_type: 'meeting' | 'pomodoro' | 'lunch' | 'coffee' | 'snack' | 'stretch';
}

export interface ConnectIcsInput {
  label: string;
  url: string;
}

export interface ConnectOAuthInput {
  provider: 'google_calendar' | 'outlook';
  label: string;
  client_id: string;
}

export interface BootstrapState {
  workday_date: string;
  onboarding_completed: boolean;
  settings: WorkdaySettings;
  session: WorkdaySession;
  wellness: WellnessDailyLog;
  overtime_logs: OvertimeLog[];
  accounts: Account[];
  calendar_slots: CalendarSlot[];
  blocks: ScheduleBlock[];
  timer: TimerSnapshot;
  dnd: DndState;
  pending_sleep_gap: SleepGapDetectedEvent | null;
  metrics: RuntimeMetrics;
}

export interface TimerTickEvent {
  state: TimerRunState;
  remaining_sec: number;
  active_block_id: string | null;
  active_block_title: string | null;
  active_block_type: BlockType | null;
  total_sec: number;
  next_hint: string | null;
}

export interface ScheduleUpdatedEvent {
  workday_date: string;
}

export interface TimecardUpdatedEvent {
  workday_date: string;
  balance_min: number;
  lunch_delta_min: number;
}

export interface SyncStatusEvent {
  account_id: string;
  status: 'syncing' | 'ok' | 'expired' | 'error';
  message: string | null;
}

export interface SleepGapDetectedEvent {
  gap_min: number;
  slept_at_utc: string;
  woke_at_utc: string;
}

export interface CadenceEventMap {
  'cadence://timer-tick': TimerTickEvent;
  'cadence://schedule-updated': ScheduleUpdatedEvent;
  'cadence://timecard-updated': TimecardUpdatedEvent;
  'cadence://sync-status': SyncStatusEvent;
  'cadence://sleep-gap-detected': SleepGapDetectedEvent;
}

export type CadenceEventName = keyof CadenceEventMap;

export interface AppError {
  code: string;
  message: string;
}

export interface CadenceClient {
  getBootstrapState(): Promise<BootstrapState>;
  saveSettings(settings: WorkdaySettings): Promise<BootstrapState>;
  completeOnboarding(startTime: string, endTime: string, lunchTime: string): Promise<BootstrapState>;
  punchTimecard(punch: TimecardPunch): Promise<WorkdaySession>;
  authorizeOvertime(minutes: number, reason: string | null): Promise<WorkdaySession>;
  logWellness(kind: 'water' | 'stretch'): Promise<WellnessDailyLog>;
  timerAction(action: TimerAction, snoozeMin?: number): Promise<TimerSnapshot>;
  createLocalEvent(draft: LocalEventDraft): Promise<ScheduleBlock[]>;
  hideCalendarSlot(slotId: string, hidden: boolean): Promise<BootstrapState>;
  setManualDnd(enabled: boolean): Promise<DndState>;
  syncCalendars(): Promise<Account[]>;
  connectIcsAccount(input: ConnectIcsInput): Promise<Account>;
  connectOAuthAccount(input: ConnectOAuthInput): Promise<Account>;
  disconnectAccount(accountId: string): Promise<void>;
  resolveSleepGap(resolution: SleepGapResolution, gapMin: number): Promise<WorkdaySession>;
  setMiniWidgetVisibility(visible: boolean): Promise<void>;
  clampWidgetBounds(
    savedX: number,
    savedY: number,
    width: number,
    height: number,
    monitors: MonitorRect[],
  ): Promise<WidgetBounds>;
  onEvent<K extends CadenceEventName>(
    eventName: K,
    handler: (payload: CadenceEventMap[K]) => void,
  ): Promise<UnlistenFn>;
}

export function createTauriCadenceClient(): CadenceClient {
  return {
    getBootstrapState: () => invoke<BootstrapState>('get_bootstrap_state'),
    saveSettings: (settings) => invoke<BootstrapState>('save_settings', { settings }),
    completeOnboarding: (startTime, endTime, lunchTime) =>
      invoke<BootstrapState>('complete_onboarding', {
        startTime,
        endTime,
        lunchTime,
      }),
    punchTimecard: (punch) => invoke<WorkdaySession>('punch_timecard', { punch }),
    authorizeOvertime: (minutes, reason) =>
      invoke<WorkdaySession>('authorize_overtime', { minutes, reason }),
    logWellness: (kind) => invoke<WellnessDailyLog>('log_wellness', { kind }),
    timerAction: (action, snoozeMin) =>
      invoke<TimerSnapshot>('timer_action', { action, snoozeMin }),
    createLocalEvent: (draft) => invoke<ScheduleBlock[]>('create_local_event', { draft }),
    hideCalendarSlot: (slotId, hidden) =>
      invoke<BootstrapState>('hide_calendar_slot', { slotId, hidden }),
    setManualDnd: (enabled) => invoke<DndState>('set_manual_dnd', { enabled }),
    syncCalendars: () => invoke<Account[]>('sync_calendars'),
    connectIcsAccount: (input) => invoke<Account>('connect_ics_account', { input }),
    connectOAuthAccount: (input) => invoke<Account>('connect_oauth_account', { input }),
    disconnectAccount: (accountId) => invoke<void>('disconnect_account', { accountId }),
    resolveSleepGap: (resolution, gapMin) =>
      invoke<WorkdaySession>('resolve_sleep_gap', { resolution, gapMin }),
    setMiniWidgetVisibility: (visible) =>
      invoke<void>('set_mini_widget_visibility', { visible }),
    clampWidgetBounds: (savedX, savedY, width, height, monitors) =>
      invoke<WidgetBounds>('clamp_widget_bounds', {
        savedX,
        savedY,
        width,
        height,
        monitors,
      }),
    onEvent: (eventName, handler) =>
      listen<CadenceEventMap[typeof eventName]>(eventName, (event) => {
        handler(event.payload);
      }),
  };
}

export interface InMemoryCadenceController extends CadenceClient {
  emit<K extends CadenceEventName>(eventName: K, payload: CadenceEventMap[K]): void;
  setInBusyMeeting(inMeeting: boolean): void;
  getState(): BootstrapState;
}

function parseHhMm(value: string): number {
  const parts = value.split(':');
  const h = Number(parts[0] ?? 0);
  const m = Number(parts[1] ?? 0);
  return h * 60 + m;
}

function fmtHhMm(totalMin: number): string {
  const clamped = ((totalMin % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function utcIsoForTime(dateStr: string, minutesFromMidnight: number): string {
  return `${dateStr}T${fmtHhMm(minutesFromMidnight)}:00Z`;
}

function todayDateIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function computeTargetWorkMin(s: WorkdaySettings): number {
  const span = Math.max(0, parseHhMm(s.end_time) - parseHhMm(s.start_time));
  return Math.max(0, span - s.lunch_duration_min);
}

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

function buildDeterministicBlocks(
  workdayDate: string,
  settings: WorkdaySettings,
  slots: CalendarSlot[],
  manualBlocks: ScheduleBlock[],
): ScheduleBlock[] {
  const dayStart = parseHhMm(settings.start_time);
  const dayEnd = parseHhMm(settings.end_time);
  const occupied: Array<{ start: number; end: number }> = [];
  const result: ScheduleBlock[] = [];

  for (const slot of slots) {
    if (slot.hidden_locally || slot.status !== 'busy') continue;
    const sMin = parseHhMm(slot.start_at.slice(11, 16));
    const eMin = parseHhMm(slot.end_at.slice(11, 16));
    if (eMin <= sMin) continue;
    occupied.push({ start: sMin, end: eMin });
    result.push({
      id: `mtg-${slot.id}`,
      workday_date: workdayDate,
      title: slot.title,
      block_type: 'meeting',
      task_id: null,
      calendar_slot_id: slot.id,
      start_at: slot.start_at,
      end_at: slot.end_at,
      status: 'planned',
      source: 'deterministic',
    });
  }

  for (const mb of manualBlocks) {
    const sMin = parseHhMm(mb.start_at.slice(11, 16));
    const eMin = parseHhMm(mb.end_at.slice(11, 16));
    if (eMin > sMin) occupied.push({ start: sMin, end: eMin });
    result.push(mb);
  }

  const findFreeAnchor = (pref: number, dur: number, tol: number): number | null => {
    const candidates: number[] = [];
    for (let delta = 0; delta <= tol; delta += 5) {
      if (delta === 0) {
        candidates.push(pref);
      } else {
        candidates.push(pref + delta, pref - delta);
      }
    }
    for (const start of candidates) {
      const end = start + dur;
      if (start < dayStart || end > dayEnd) continue;
      if (!occupied.some((o) => overlaps(start, end, o.start, o.end))) {
        return start;
      }
    }
    return null;
  };

  const placeAnchor = (
    id: string,
    title: string,
    blockType: BlockType,
    prefTime: string,
    dur: number,
    tol: number,
  ) => {
    if (dur <= 0) return;
    const start = findFreeAnchor(parseHhMm(prefTime), dur, tol);
    if (start === null) return;
    occupied.push({ start, end: start + dur });
    result.push({
      id,
      workday_date: workdayDate,
      title,
      block_type: blockType,
      task_id: null,
      calendar_slot_id: null,
      start_at: utcIsoForTime(workdayDate, start),
      end_at: utcIsoForTime(workdayDate, start + dur),
      status: 'planned',
      source: 'deterministic',
    });
  };

  placeAnchor('anchor-lunch', 'Lunch Anchor', 'lunch', settings.lunch_time, settings.lunch_duration_min, settings.lunch_tolerance_min);
  if (settings.coffee_enabled) {
    placeAnchor('anchor-coffee', 'Morning Coffee', 'coffee', settings.coffee_time, 15, 30);
  }
  if (settings.snack_enabled) {
    placeAnchor('anchor-snack', 'Afternoon Snack', 'snack', settings.snack_time, 15, 30);
  }

  occupied.sort((a, b) => a.start - b.start);
  let cursor = dayStart;
  const gaps: Array<{ start: number; end: number }> = [];
  for (const occ of occupied) {
    if (occ.start > cursor) {
      gaps.push({ start: cursor, end: occ.start });
    }
    cursor = Math.max(cursor, occ.end);
  }
  if (cursor < dayEnd) gaps.push({ start: cursor, end: dayEnd });

  let pomoIdx = 1;
  let cycle = 0;
  for (const gap of gaps) {
    let t = gap.start;
    while (gap.end - t >= settings.pomodoro_min) {
      const pEnd = t + settings.pomodoro_min;
      result.push({
        id: `pomo-${pomoIdx}`,
        workday_date: workdayDate,
        title: `Pomodoro #${pomoIdx}`,
        block_type: 'pomodoro',
        task_id: null,
        calendar_slot_id: null,
        start_at: utcIsoForTime(workdayDate, t),
        end_at: utcIsoForTime(workdayDate, pEnd),
        status: 'planned',
        source: 'deterministic',
      });
      pomoIdx += 1;
      cycle += 1;
      t = pEnd;

      const isLong = cycle % settings.cycles_before_long === 0;
      const bDur = isLong ? settings.long_break_min : settings.short_break_min;
      if (gap.end - t >= bDur) {
        const bundledLabel = settings.bundle_micro_breaks
          ? cycle % 2 === 0
            ? 'Break · Water + Stretch'
            : 'Break · Water'
          : isLong
            ? 'Long Break'
            : 'Short Break';
        result.push({
          id: `brk-${cycle}`,
          workday_date: workdayDate,
          title: bundledLabel,
          block_type: isLong ? 'long_break' : 'short_break',
          task_id: null,
          calendar_slot_id: null,
          start_at: utcIsoForTime(workdayDate, t),
          end_at: utcIsoForTime(workdayDate, t + bDur),
          status: 'planned',
          source: 'deterministic',
        });
        t += bDur;
      }
    }
    const rem = gap.end - t;
    if (rem >= 10) {
      result.push({
        id: `triage-${t}`,
        workday_date: workdayDate,
        title: 'Quick Admin / Triage',
        block_type: 'triage',
        task_id: null,
        calendar_slot_id: null,
        start_at: utcIsoForTime(workdayDate, t),
        end_at: utcIsoForTime(workdayDate, gap.end),
        status: 'planned',
        source: 'deterministic',
      });
    }
  }

  result.sort((a, b) => a.start_at.localeCompare(b.start_at));
  return result;
}

export function defaultSettings(): WorkdaySettings {
  return {
    start_time: '09:00',
    end_time: '18:00',
    workdays_csv: '1,2,3,4,5',
    max_overtime_min: 120,
    country_code: 'BR',
    pomodoro_min: 25,
    short_break_min: 5,
    long_break_min: 15,
    cycles_before_long: 4,
    water_goal_cups: 8,
    water_cup_ml: 250,
    stretch_goal_count: 4,
    stretch_interval_min: 90,
    bundle_micro_breaks: true,
    coffee_time: '10:15',
    coffee_enabled: true,
    lunch_time: '12:00',
    lunch_duration_min: 60,
    lunch_tolerance_min: 45,
    snack_time: '16:00',
    snack_enabled: true,
    auto_dnd_meetings: true,
    tier3_break_overlay: true,
    widget_fade_idle: true,
    theme: 'dark',
    locale: 'en',
  };
}

export function createInMemoryCadenceClient(
  overrides: Partial<BootstrapState> = {},
): InMemoryCadenceController {
  const workdayDate = overrides.workday_date ?? todayDateIso();
  const settings: WorkdaySettings = {
    ...defaultSettings(),
    ...(overrides.settings ?? {}),
  };
  const targetWorkMin = computeTargetWorkMin(settings);

  const defaultAccounts: Account[] = overrides.accounts ?? [
    {
      id: 'acc-ics-demo',
      provider: 'ics',
      label: 'Demo Work Calendar (ICS)',
      base_url: null,
      auth_status: 'connected',
      is_enabled: true,
      last_synced_at: `${workdayDate}T08:55:00Z`,
    },
  ];

  const defaultSlots: CalendarSlot[] = overrides.calendar_slots ?? [
    {
      id: 'slot-standup',
      account_id: 'acc-ics-demo',
      external_id: 'uid-standup',
      title: 'Daily Standup',
      start_at: `${workdayDate}T09:00:00Z`,
      end_at: `${workdayDate}T09:30:00Z`,
      status: 'busy',
      rsvp_status: 'accepted',
      hidden_locally: false,
    },
    {
      id: 'slot-sync',
      account_id: 'acc-ics-demo',
      external_id: 'uid-sync',
      title: 'Architecture Sync',
      start_at: `${workdayDate}T11:30:00Z`,
      end_at: `${workdayDate}T12:15:00Z`,
      status: 'busy',
      rsvp_status: 'accepted',
      hidden_locally: false,
    },
  ];

  const listeners = new Map<CadenceEventName, Set<(payload: never) => void>>();

  const emit = <K extends CadenceEventName>(eventName: K, payload: CadenceEventMap[K]) => {
    const set = listeners.get(eventName);
    if (!set) return;
    for (const fn of set) {
      (fn as (p: CadenceEventMap[K]) => void)(payload);
    }
  };

  const state: BootstrapState = {
    workday_date: workdayDate,
    onboarding_completed: overrides.onboarding_completed ?? false,
    settings,
    session: overrides.session ?? {
      workday_date: workdayDate,
      status: 'working',
      clock_in_at: `${workdayDate}T09:00:00Z`,
      lunch_out_at: null,
      lunch_in_at: null,
      clock_out_at: null,
      target_work_min: targetWorkMin,
      actual_work_min: 120,
      lunch_delta_min: 0,
      sleep_gap_min: 0,
      balance_min: 120 - targetWorkMin,
      expected_exit_at: utcIsoForTime(workdayDate, parseHhMm(settings.end_time)),
      lunch_actual_min: 0,
      overtime_authorized_min: 0,
      overtime_exceeds_cap: false,
    },
    wellness: overrides.wellness ?? {
      workday_date: workdayDate,
      water_cups: 2,
      water_goal: settings.water_goal_cups,
      stretch_count: 1,
      stretch_goal: settings.stretch_goal_count,
      pomodoros_done: 1,
    },
    overtime_logs: overrides.overtime_logs ?? [],
    accounts: [...defaultAccounts],
    calendar_slots: [...defaultSlots],
    blocks:
      overrides.blocks ?? buildDeterministicBlocks(workdayDate, settings, defaultSlots, []),
    timer: overrides.timer ?? {
      state: 'running',
      active_block_id: 'pomo-1',
      active_block_title: 'Pomodoro #1',
      active_block_type: 'pomodoro',
      remaining_sec: settings.pomodoro_min * 60,
      total_sec: settings.pomodoro_min * 60,
      next_hint: 'Break · Water',
    },
    dnd: overrides.dnd ?? {
      manual_enabled: false,
      in_busy_meeting: false,
      active: false,
      suppress_tier2_tier3: false,
      hide_mini_widget: false,
    },
    pending_sleep_gap: overrides.pending_sleep_gap ?? null,
    metrics: overrides.metrics ?? {
      startup_ms: 42,
      idle_ram_mb: null,
      app_version: '0.1.0-alpha.1',
      release_channel: 'alpha',
    },
  };

  const recomputeDnd = () => {
    const active = state.dnd.manual_enabled || (state.settings.auto_dnd_meetings && state.dnd.in_busy_meeting);
    state.dnd = {
      ...state.dnd,
      active,
      suppress_tier2_tier3: active,
      hide_mini_widget: active,
    };
  };

  const recomputeBlocks = () => {
    const manual = state.blocks.filter((b) => b.source === 'manual');
    state.blocks = buildDeterministicBlocks(
      state.workday_date,
      state.settings,
      state.calendar_slots,
      manual,
    );
  };

  const cloneState = (): BootstrapState => structuredClone(state);

  return {
    emit,
    getState: cloneState,
    setInBusyMeeting(inMeeting: boolean) {
      state.dnd.in_busy_meeting = inMeeting;
      recomputeDnd();
      emit('cadence://schedule-updated', { workday_date: state.workday_date });
    },
    async getBootstrapState() {
      return cloneState();
    },
    async saveSettings(next) {
      state.settings = { ...next };
      state.session.target_work_min = computeTargetWorkMin(state.settings);
      state.session.balance_min = state.session.actual_work_min - state.session.target_work_min;
      state.wellness.water_goal = state.settings.water_goal_cups;
      state.wellness.stretch_goal = state.settings.stretch_goal_count;
      recomputeDnd();
      recomputeBlocks();
      emit('cadence://schedule-updated', { workday_date: state.workday_date });
      return cloneState();
    },
    async completeOnboarding(startTime, endTime, lunchTime) {
      state.onboarding_completed = true;
      state.settings.start_time = startTime;
      state.settings.end_time = endTime;
      state.settings.lunch_time = lunchTime;
      state.session.target_work_min = computeTargetWorkMin(state.settings);
      state.session.balance_min = state.session.actual_work_min - state.session.target_work_min;
      state.session.expected_exit_at = utcIsoForTime(
        state.workday_date,
        parseHhMm(endTime) + state.session.lunch_delta_min,
      );
      recomputeBlocks();
      emit('cadence://schedule-updated', { workday_date: state.workday_date });
      return cloneState();
    },
    async punchTimecard(punch) {
      const s = state.session;
      const d = state.workday_date;
      if (punch === 'clock_in') {
        s.status = 'working';
        s.clock_in_at = s.clock_in_at ?? `${d}T${state.settings.start_time}:00Z`;
        s.clock_out_at = null;
      } else if (punch === 'lunch_out') {
        s.status = 'lunch';
        s.lunch_out_at = `${d}T${state.settings.lunch_time}:00Z`;
      } else if (punch === 'lunch_in') {
        s.status = 'working';
        const outMin = s.lunch_out_at ? parseHhMm(s.lunch_out_at.slice(11, 16)) : parseHhMm(state.settings.lunch_time);
        const actualLunch = state.settings.lunch_duration_min + 15;
        s.lunch_in_at = utcIsoForTime(d, outMin + actualLunch);
        s.lunch_actual_min = actualLunch;
        s.lunch_delta_min = actualLunch - state.settings.lunch_duration_min;
        s.expected_exit_at = utcIsoForTime(d, parseHhMm(state.settings.end_time) + s.lunch_delta_min);
      } else if (punch === 'clock_out') {
        s.status = 'ended';
        s.clock_out_at = `${d}T${state.settings.end_time}:00Z`;
        s.balance_min = s.actual_work_min - s.target_work_min;
      } else if (punch === 'reopen') {
        s.status = 'working';
        s.clock_out_at = null;
      }
      emit('cadence://timecard-updated', {
        workday_date: d,
        balance_min: s.balance_min,
        lunch_delta_min: s.lunch_delta_min,
      });
      return structuredClone(s);
    },
    async authorizeOvertime(minutes, reason) {
      const nextTotal = state.session.overtime_authorized_min + minutes;
      state.session.overtime_authorized_min = nextTotal;
      state.session.overtime_exceeds_cap = nextTotal > state.settings.max_overtime_min;
      state.overtime_logs.push({
        id: `ot-${Date.now()}`,
        workday_date: state.workday_date,
        started_at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
        ended_at: null,
        minutes_logged: minutes,
        reason,
      });
      emit('cadence://timecard-updated', {
        workday_date: state.workday_date,
        balance_min: state.session.balance_min,
        lunch_delta_min: state.session.lunch_delta_min,
      });
      return structuredClone(state.session);
    },
    async logWellness(kind) {
      if (kind === 'water') state.wellness.water_cups += 1;
      if (kind === 'stretch') state.wellness.stretch_count += 1;
      return structuredClone(state.wellness);
    },
    async timerAction(action, snoozeMin = 5) {
      if (action === 'start' || action === 'resume') {
        state.timer.state = 'running';
      } else if (action === 'pause') {
        state.timer.state = 'paused';
      } else if (action === 'snooze') {
        state.timer.remaining_sec += snoozeMin * 60;
        state.timer.total_sec = Math.max(state.timer.total_sec, state.timer.remaining_sec);
      } else if (action === 'complete' || action === 'skip') {
        if (action === 'complete' && state.timer.active_block_type === 'pomodoro') {
          state.wellness.pomodoros_done += 1;
        }
        const currentIdx = state.blocks.findIndex((b) => b.id === state.timer.active_block_id);
        if (currentIdx >= 0) {
          const blk = state.blocks[currentIdx];
          if (blk) blk.status = action === 'complete' ? 'completed' : 'skipped';
        }
        const nextBlk = state.blocks.find((b) => b.status === 'planned' && b.block_type !== 'meeting');
        if (nextBlk) {
          const durSec = Math.max(
            60,
            (parseHhMm(nextBlk.end_at.slice(11, 16)) - parseHhMm(nextBlk.start_at.slice(11, 16))) * 60,
          );
          state.timer = {
            state: 'idle',
            active_block_id: nextBlk.id,
            active_block_title: nextBlk.title,
            active_block_type: nextBlk.block_type,
            remaining_sec: durSec,
            total_sec: durSec,
            next_hint: null,
          };
        } else {
          state.timer = {
            state: 'idle',
            active_block_id: null,
            active_block_title: null,
            active_block_type: null,
            remaining_sec: 0,
            total_sec: 0,
            next_hint: null,
          };
        }
      }
      emit('cadence://timer-tick', { ...state.timer });
      return structuredClone(state.timer);
    },
    async createLocalEvent(draft) {
      const startMin = parseHhMm(draft.start_time);
      const endMin = startMin + Math.max(5, draft.duration_min);
      state.blocks.push({
        id: `local-${Date.now()}`,
        workday_date: draft.workday_date,
        title: draft.title,
        block_type: draft.block_type,
        task_id: null,
        calendar_slot_id: null,
        start_at: utcIsoForTime(draft.workday_date, startMin),
        end_at: utcIsoForTime(draft.workday_date, endMin),
        status: 'planned',
        source: 'manual',
      });
      state.blocks.sort((a, b) => a.start_at.localeCompare(b.start_at));
      emit('cadence://schedule-updated', { workday_date: state.workday_date });
      return structuredClone(state.blocks);
    },
    async hideCalendarSlot(slotId, hidden) {
      const slot = state.calendar_slots.find((s) => s.id === slotId);
      if (slot) slot.hidden_locally = hidden;
      recomputeBlocks();
      emit('cadence://schedule-updated', { workday_date: state.workday_date });
      return cloneState();
    },
    async setManualDnd(enabled) {
      state.dnd.manual_enabled = enabled;
      recomputeDnd();
      emit('cadence://schedule-updated', { workday_date: state.workday_date });
      return structuredClone(state.dnd);
    },
    async syncCalendars() {
      const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
      for (const acc of state.accounts) {
        emit('cadence://sync-status', { account_id: acc.id, status: 'syncing', message: null });
        acc.last_synced_at = now;
        acc.auth_status = 'connected';
        emit('cadence://sync-status', { account_id: acc.id, status: 'ok', message: null });
      }
      return structuredClone(state.accounts);
    },
    async connectIcsAccount(input) {
      const acc: Account = {
        id: `acc-ics-${Date.now()}`,
        provider: 'ics',
        label: input.label,
        base_url: input.url,
        auth_status: 'connected',
        is_enabled: true,
        last_synced_at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
      };
      state.accounts.push(acc);
      emit('cadence://sync-status', { account_id: acc.id, status: 'ok', message: null });
      return structuredClone(acc);
    },
    async connectOAuthAccount(input) {
      const acc: Account = {
        id: `acc-oauth-${Date.now()}`,
        provider: input.provider,
        label: input.label,
        base_url: null,
        auth_status: 'connected',
        is_enabled: true,
        last_synced_at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
      };
      state.accounts.push(acc);
      emit('cadence://sync-status', { account_id: acc.id, status: 'ok', message: null });
      return structuredClone(acc);
    },
    async disconnectAccount(accountId) {
      state.accounts = state.accounts.filter((a) => a.id !== accountId);
      state.calendar_slots = state.calendar_slots.filter((s) => s.account_id !== accountId);
      recomputeBlocks();
      emit('cadence://schedule-updated', { workday_date: state.workday_date });
    },
    async resolveSleepGap(resolution, gapMin) {
      state.pending_sleep_gap = null;
      state.session.sleep_gap_min += gapMin;
      if (resolution === 'lunch_or_break') {
        const extraLunch = Math.max(0, gapMin);
        state.session.lunch_actual_min += extraLunch;
        state.session.lunch_delta_min =
          state.session.lunch_actual_min - state.settings.lunch_duration_min;
        state.session.expected_exit_at = utcIsoForTime(
          state.workday_date,
          parseHhMm(state.settings.end_time) + Math.max(0, state.session.lunch_delta_min),
        );
      } else {
        state.session.actual_work_min += gapMin;
        state.session.balance_min = state.session.actual_work_min - state.session.target_work_min;
      }
      emit('cadence://timecard-updated', {
        workday_date: state.workday_date,
        balance_min: state.session.balance_min,
        lunch_delta_min: state.session.lunch_delta_min,
      });
      return structuredClone(state.session);
    },
    async setMiniWidgetVisibility() {
      // No-op in browser/in-memory preview.
    },
    async clampWidgetBounds(savedX, savedY, width, height, monitors) {
      const target = monitors.find((m) => m.is_primary) ?? monitors[0];
      if (!target) {
        return { x: Math.max(0, savedX), y: Math.max(0, savedY), width, height };
      }
      const fitsAny = monitors.some(
        (m) =>
          savedX >= m.x &&
          savedY >= m.y &&
          savedX + width <= m.x + m.width &&
          savedY + height <= m.y + m.height,
      );
      if (fitsAny) return { x: savedX, y: savedY, width, height };
      return {
        x: Math.min(Math.max(savedX, target.x), target.x + Math.max(0, target.width - width)),
        y: Math.min(Math.max(savedY, target.y), target.y + Math.max(0, target.height - height)),
        width,
        height,
      };
    },
    async onEvent(eventName, handler) {
      let set = listeners.get(eventName);
      if (!set) {
        set = new Set();
        listeners.set(eventName, set);
      }
      set.add(handler as (payload: never) => void);
      return () => {
        set?.delete(handler as (payload: never) => void);
      };
    },
  };
}

export function createDefaultCadenceClient(): CadenceClient {
  if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
    return createTauriCadenceClient();
  }
  return createInMemoryCadenceClient();
}
