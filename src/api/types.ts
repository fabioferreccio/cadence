export type UnlistenFn = () => void;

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
  auto_orchestrate_workday?: boolean;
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
  adjustment_reason?: string | null;
}

export type TimeOffKind = 'vacation' | 'day_off' | 'half_day_off';

export interface TimeOffEntry {
  id: string;
  kind: TimeOffKind;
  start_date: string;
  end_date: string;
  label: string;
  created_at: string;
}

export interface SaveTimeOffInput {
  id?: string | null;
  kind: TimeOffKind;
  start_date: string;
  end_date: string;
  label: string;
}

export interface AdjustTimecardInput {
  workday_date: string;
  clock_in: string | null;
  lunch_out: string | null;
  lunch_in: string | null;
  clock_out: string | null;
  reason?: string | null;
}

export interface UpdateCheckResult {
  status: 'update_available' | 'up_to_date' | 'unavailable';
  current_version: string;
  latest_version: string | null;
  update_available: boolean;
  release_url: string | null;
  release_notes: string | null;
}

export interface DayOverview {
  workday_date: string;
  is_today: boolean;
  is_workday: boolean;
  is_holiday: boolean;
  holiday_name: string | null;
  time_off_kind: TimeOffKind | null;
  session: WorkdaySession;
  calendar_slots: CalendarSlot[];
  blocks: ScheduleBlock[];
}

export type WorkdayCellStatus =
  | 'pre_tracking'
  | 'future'
  | 'holiday'
  | 'vacation'
  | 'day_off'
  | 'half_day_off'
  | 'weekend'
  | 'missing_punch'
  | 'on_target'
  | 'overtime'
  | 'deficit'
  | 'in_progress';

export interface WorkdayMapDay {
  workday_date: string;
  day_of_month: number;
  weekday: number; // 1=Mon .. 7=Sun
  status: WorkdayCellStatus;
  label: string | null;
  worked_min: number;
  target_work_min: number;
  balance_min: number;
  adjusted: boolean;
  meeting_count: number;
}

export interface WorkdayMap {
  year_month: string;
  effective_start_date: string;
  tracking_start_date: string | null;
  worked_days: number;
  missing_punch_days: number;
  time_off_days: number;
  month_balance_min: number;
  days: WorkdayMapDay[];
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
  write_enabled?: boolean;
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

export type HolidayScope = 'national' | 'state' | 'municipal' | 'custom';
export type HolidaySource = 'brasilapi' | 'nager_date' | 'manual';
export type LocalAiProviderKind = 'ollama' | 'openai_compatible';
export type BackupScope = 'full' | 'settings' | 'timecard';
export type ImportMode = 'merge' | 'replace';

export interface HolidayItem {
  date: string;
  country_code: string;
  scope: HolidayScope;
  name: string;
  source: HolidaySource;
}

export interface CustomHolidayInput {
  date: string;
  country_code: string;
  scope: HolidayScope;
  name: string;
}

export interface AiAgentSkill {
  id: string;
  name: string;
  file_name: string;
  model_override: string | null;
  temperature: number;
  system_prompt: string;
  is_enabled: boolean;
  updated_at: string;
}

export interface LocalAiConfig {
  enabled: boolean;
  provider: LocalAiProviderKind;
  base_url: string;
  model: string;
  updated_at: string;
}

export interface LocalAiHealth {
  online: boolean;
  mode: 'local_ai' | 'deterministic';
  latency_ms: number | null;
  message: string;
}

export interface RebalanceResult {
  source: 'local_ai' | 'deterministic_fallback';
  rationale: string;
  blocks: ScheduleBlock[];
}

export interface TimeSplit {
  focus_min: number;
  meeting_min: number;
  triage_min: number;
  wellness_min: number;
}

export interface DailyActivityRow {
  time: string;
  title: string;
  category: 'focus' | 'meeting' | 'triage' | 'wellness';
  status: BlockStatus;
}

export interface DailyReport {
  workday_date: string;
  has_data: boolean;
  clock_range: string;
  worked_min: number;
  target_work_min: number;
  balance_min: number;
  lunch_actual_min: number;
  lunch_delta_min: number;
  lunch_allowance_min: number;
  pomodoros_done: number;
  wellness_pct: number;
  is_holiday: boolean;
  holiday_name: string | null;
  split: TimeSplit;
  activities: DailyActivityRow[];
}

export interface MonthlyReportRow {
  workday_date: string;
  clock_range: string;
  lunch_actual_min: number;
  lunch_delta_min: number;
  worked_min: number;
  target_work_min: number;
  balance_min: number;
  pomodoros_done: number;
  wellness_pct: number;
  is_holiday: boolean;
  holiday_name: string | null;
}

export interface MonthlyReport {
  year_month: string;
  workdays_tracked: number;
  holidays_count: number;
  total_worked_min: number;
  total_target_min: number;
  hour_bank_min: number;
  total_pomodoros: number;
  avg_wellness_pct: number;
  rows: MonthlyReportRow[];
}

export interface ReportExportPayload {
  filename: string;
  mime_type: string;
  content: string;
}

export type TaskProviderKind = 'gitlab' | 'github' | 'clickup';
export type TaskType = 'issue' | 'merge_request' | 'pull_request' | 'task';
export type PipelineStatus = 'passing' | 'failed' | 'running' | 'pending';
export type TaskStatus = 'open' | 'in_progress' | 'done';
export type DemandUrgency = 'normal' | 'urgent_suggested';
export type DemandStatus = 'queued' | 'in_progress' | 'done' | 'deferred';
export type PatProviderKind = 'slack' | 'gitlab' | 'github' | 'clickup';

export interface ConnectPatInput {
  provider: PatProviderKind;
  label: string;
  base_url: string | null;
  token: string;
}

export interface ExternalCalendarEventDraft {
  account_id: string;
  workday_date: string;
  title: string;
  start_time: string;
  duration_min: number;
}

export interface RsvpCalendarInput {
  slot_id: string;
  rsvp: 'accepted' | 'declined' | 'tentative';
  notify_organizer: boolean;
}

export interface RsvpResult {
  slot_id: string;
  rsvp_status: RsvpStatus;
  notified_organizer: boolean;
  external_synced: boolean;
}

export interface TaskItem {
  id: string;
  account_id: string;
  provider: TaskProviderKind;
  external_id: string;
  task_type: TaskType;
  title: string;
  url: string;
  pipeline_status: PipelineStatus | null;
  priority: string | null;
  due_at: string | null;
  status: TaskStatus;
  synced_at: string;
  correlated_task_ids: string[];
}

export interface TaskCorrelation {
  source_task_id: string;
  target_task_id: string;
  correlation_source: 'auto' | 'manual';
  confidence: number | null;
  created_at: string;
}

export interface TaskTriageItem {
  task_id: string;
  rank: number;
  reason: string;
}

export interface TaskTriageResult {
  source: 'local_ai' | 'deterministic_fallback';
  ranked: TaskTriageItem[];
}

export interface DemandItem {
  id: string;
  account_id: string;
  external_id: string;
  channel_id: string | null;
  thread_ts: string | null;
  requester: string;
  channel_label: string | null;
  raw_preview: string;
  ai_summary: string | null;
  urgency_flag: DemandUrgency;
  received_at: string;
  status: DemandStatus;
  resolved_at: string | null;
}

export interface DemandReplyOption {
  tone: string;
  text: string;
}

export interface DemandReplyDrafts {
  demand_id: string;
  source: 'local_ai' | 'deterministic_fallback';
  options: DemandReplyOption[];
}

export interface DeliveryResult {
  demand_id: string;
  delivered: boolean;
  message_ts: string | null;
}

export interface BackupImportResult {
  mode: ImportMode;
  restored_sections: string[];
  warnings: string[];
  state: BootstrapState;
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
  is_holiday_today: boolean;
  today_holiday_name: string | null;
  cumulative_balance_min?: number;
  local_ai_config: LocalAiConfig;
  local_ai_health: LocalAiHealth;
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

export interface BlockCompletedEvent {
  block_id: string | null;
  block_type: BlockType | null;
  completed_title: string;
  next_title: string | null;
}

export interface CadenceEventMap {
  'cadence://timer-tick': TimerTickEvent;
  'cadence://schedule-updated': ScheduleUpdatedEvent;
  'cadence://timecard-updated': TimecardUpdatedEvent;
  'cadence://sync-status': SyncStatusEvent;
  'cadence://sleep-gap-detected': SleepGapDetectedEvent;
  'cadence://block-completed': BlockCompletedEvent;
}

export type CadenceEventName = keyof CadenceEventMap;

export interface AppError {
  code: string;
  message: string;
}

export interface GlobalShortcutItem {
  id: string;
  label: string;
  accelerator: string | null;
  enabled: boolean;
}

export interface CadenceClient {
  getBootstrapState(): Promise<BootstrapState>;
  saveSettings(settings: WorkdaySettings): Promise<BootstrapState>;
  completeOnboarding(startTime: string, endTime: string, lunchTime: string): Promise<BootstrapState>;
  punchTimecard(punch: TimecardPunch): Promise<WorkdaySession>;
  authorizeOvertime(minutes: number, reason: string | null): Promise<WorkdaySession>;
  revokeOvertime(id: string): Promise<WorkdaySession>;
  logWellness(kind: 'water' | 'stretch'): Promise<WellnessDailyLog>;
  timerAction(action: TimerAction, snoozeMin?: number): Promise<TimerSnapshot>;
  createLocalEvent(draft: LocalEventDraft): Promise<ScheduleBlock[]>;
  moveScheduleBlock(blockId: string, newStartTime: string): Promise<ScheduleBlock[]>;
  deleteScheduleBlock(blockId: string): Promise<ScheduleBlock[]>;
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
  getDailyReport(workdayDate: string): Promise<DailyReport>;
  getMonthlyReport(yearMonth: string): Promise<MonthlyReport>;
  exportReport(
    scope: 'daily' | 'monthly',
    target: string,
    format: 'csv' | 'markdown',
  ): Promise<ReportExportPayload>;
  exportBackup(scope: BackupScope): Promise<ReportExportPayload>;
  importBackup(bundleJson: string, mode: ImportMode): Promise<BackupImportResult>;
  listHolidays(year: number, countryCode?: string): Promise<HolidayItem[]>;
  syncHolidays(year: number): Promise<HolidayItem[]>;
  addCustomHoliday(input: CustomHolidayInput): Promise<HolidayItem>;
  deleteHoliday(date: string, countryCode: string, scope: HolidayScope): Promise<void>;
  getLocalAiConfig(): Promise<LocalAiConfig>;
  saveLocalAiConfig(config: LocalAiConfig): Promise<LocalAiConfig>;
  checkLocalAiHealth(): Promise<LocalAiHealth>;
  listAiSkills(): Promise<AiAgentSkill[]>;
  saveAiSkill(skill: AiAgentSkill): Promise<AiAgentSkill>;
  deleteAiSkill(id: string): Promise<void>;
  rebalanceDay(workdayDate: string): Promise<RebalanceResult>;
  connectPatAccount(input: ConnectPatInput): Promise<Account>;
  setAccountWriteEnabled(accountId: string, enabled: boolean): Promise<Account>;
  createExternalEvent(draft: ExternalCalendarEventDraft): Promise<CalendarSlot>;
  respondToCalendarEvent(input: RsvpCalendarInput): Promise<RsvpResult>;
  syncDemands(): Promise<DemandItem[]>;
  listDemandQueue(includeDone?: boolean): Promise<DemandItem[]>;
  draftDemandReplies(demandId: string): Promise<DemandReplyDrafts>;
  sendDemandReply(demandId: string, text: string): Promise<DeliveryResult>;
  updateDemandStatus(demandId: string, status: DemandStatus): Promise<DemandItem>;
  syncTasks(): Promise<TaskItem[]>;
  listTasks(): Promise<TaskItem[]>;
  autoCorrelateTasks(): Promise<TaskCorrelation[]>;
  linkTaskCorrelation(sourceTaskId: string, targetTaskId: string): Promise<TaskCorrelation>;
  unlinkTaskCorrelation(sourceTaskId: string, targetTaskId: string): Promise<void>;
  bindTaskToBlock(blockId: string, taskId: string | null): Promise<ScheduleBlock[]>;
  triageTasksAi(): Promise<TaskTriageResult>;
  adjustTimecard(input: AdjustTimecardInput): Promise<WorkdaySession>;
  listTimeOff(): Promise<TimeOffEntry[]>;
  saveTimeOff(input: SaveTimeOffInput): Promise<TimeOffEntry>;
  deleteTimeOff(id: string): Promise<void>;
  checkForUpdates(): Promise<UpdateCheckResult>;
  getDayOverview(workdayDate: string): Promise<DayOverview>;
  getWorkdayMap(yearMonth: string): Promise<WorkdayMap>;
  setTrackingStartDate(date: string | null): Promise<WorkdayMap>;
  getGlobalShortcuts(): Promise<GlobalShortcutItem[]>;
  saveGlobalShortcuts(shortcuts: GlobalShortcutItem[]): Promise<GlobalShortcutItem[]>;
  onEvent<K extends CadenceEventName>(
    eventName: K,
    handler: (payload: CadenceEventMap[K]) => void,
  ): Promise<UnlistenFn>;
}

export interface InMemoryCadenceController extends CadenceClient {
  emit<K extends CadenceEventName>(eventName: K, payload: CadenceEventMap[K]): void;
  setInBusyMeeting(inMeeting: boolean): void;
  getState(): BootstrapState;
}
