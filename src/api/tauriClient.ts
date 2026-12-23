/* eslint-disable no-restricted-imports -- Single Tauri IPC adapter re-exported via src/api/cadenceClient.ts */
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type {
  WorkdaySession,
  TimeOffEntry,
  UpdateCheckResult,
  DayOverview,
  WorkdayMap,
  GlobalShortcutItem,
  WellnessDailyLog,
  Account,
  CalendarSlot,
  ScheduleBlock,
  TimerSnapshot,
  DndState,
  WidgetBounds,
  HolidayItem,
  AiAgentSkill,
  LocalAiConfig,
  LocalAiHealth,
  RebalanceResult,
  DailyReport,
  MonthlyReport,
  ReportExportPayload,
  RsvpResult,
  TaskItem,
  TaskCorrelation,
  TaskTriageResult,
  DemandItem,
  DemandReplyDrafts,
  DeliveryResult,
  BackupImportResult,
  BootstrapState,
  CadenceEventMap,
  CadenceClient,
} from './types';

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
    revokeOvertime: (id) => invoke<WorkdaySession>('revoke_overtime', { id }),
    logWellness: (kind) => invoke<WellnessDailyLog>('log_wellness', { kind }),
    timerAction: (action, snoozeMin) =>
      invoke<TimerSnapshot>('timer_action', { action, snoozeMin }),
    createLocalEvent: (draft) => invoke<ScheduleBlock[]>('create_local_event', { draft }),
    moveScheduleBlock: (blockId, newStartTime) =>
      invoke<ScheduleBlock[]>('move_schedule_block', { blockId, newStartTime }),
    deleteScheduleBlock: (blockId) => invoke<ScheduleBlock[]>('delete_schedule_block', { blockId }),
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
    getDailyReport: (workdayDate) => invoke<DailyReport>('get_daily_report', { workdayDate }),
    getMonthlyReport: (yearMonth) => invoke<MonthlyReport>('get_monthly_report', { yearMonth }),
    exportReport: (scope, target, format) =>
      invoke<ReportExportPayload>('export_report', { scope, target, format }),
    exportBackup: (scope) => invoke<ReportExportPayload>('export_backup', { scope }),
    importBackup: (bundleJson, mode) =>
      invoke<BackupImportResult>('import_backup', { bundleJson, mode }),
    listHolidays: (year, countryCode) =>
      invoke<HolidayItem[]>('list_holidays', { year, countryCode }),
    syncHolidays: (year) => invoke<HolidayItem[]>('sync_holidays', { year }),
    addCustomHoliday: (input) => invoke<HolidayItem>('add_custom_holiday', { input }),
    deleteHoliday: (date, countryCode, scope) =>
      invoke<void>('delete_holiday', { date, countryCode, scope }),
    getLocalAiConfig: () => invoke<LocalAiConfig>('get_local_ai_config'),
    saveLocalAiConfig: (config) => invoke<LocalAiConfig>('save_local_ai_config', { config }),
    checkLocalAiHealth: () => invoke<LocalAiHealth>('check_local_ai_health'),
    listAiSkills: () => invoke<AiAgentSkill[]>('list_ai_skills'),
    saveAiSkill: (skill) => invoke<AiAgentSkill>('save_ai_skill', { skill }),
    deleteAiSkill: (id) => invoke<void>('delete_ai_skill', { id }),
    rebalanceDay: (workdayDate) => invoke<RebalanceResult>('rebalance_day', { workdayDate }),
    connectPatAccount: (input) => invoke<Account>('connect_pat_account', { input }),
    setAccountWriteEnabled: (accountId, enabled) =>
      invoke<Account>('set_account_write_enabled', { accountId, enabled }),
    createExternalEvent: (draft) => invoke<CalendarSlot>('create_external_event', { draft }),
    respondToCalendarEvent: (input) => invoke<RsvpResult>('respond_to_calendar_event', { input }),
    syncDemands: () => invoke<DemandItem[]>('sync_demands'),
    listDemandQueue: (includeDone = false) =>
      invoke<DemandItem[]>('list_demand_queue', { includeDone }),
    draftDemandReplies: (demandId) =>
      invoke<DemandReplyDrafts>('draft_demand_replies', { demandId }),
    sendDemandReply: (demandId, text) =>
      invoke<DeliveryResult>('send_demand_reply', { demandId, text }),
    updateDemandStatus: (demandId, status) =>
      invoke<DemandItem>('update_demand_status', { demandId, status }),
    syncTasks: () => invoke<TaskItem[]>('sync_tasks'),
    listTasks: () => invoke<TaskItem[]>('list_tasks'),
    autoCorrelateTasks: () => invoke<TaskCorrelation[]>('auto_correlate_tasks'),
    linkTaskCorrelation: (sourceTaskId, targetTaskId) =>
      invoke<TaskCorrelation>('link_task_correlation', { sourceTaskId, targetTaskId }),
    unlinkTaskCorrelation: (sourceTaskId, targetTaskId) =>
      invoke<void>('unlink_task_correlation', { sourceTaskId, targetTaskId }),
    bindTaskToBlock: (blockId, taskId) =>
      invoke<ScheduleBlock[]>('bind_task_to_block', { blockId, taskId }),
    triageTasksAi: () => invoke<TaskTriageResult>('triage_tasks_ai'),
    adjustTimecard: (input) => invoke<WorkdaySession>('adjust_timecard', { input }),
    listTimeOff: () => invoke<TimeOffEntry[]>('list_time_off'),
    saveTimeOff: (input) => invoke<TimeOffEntry>('save_time_off', { input }),
    deleteTimeOff: (id) => invoke<void>('delete_time_off', { id }),
    checkForUpdates: () => invoke<UpdateCheckResult>('check_for_updates'),
    getDayOverview: (workdayDate) => invoke<DayOverview>('get_day_overview', { workdayDate }),
    getWorkdayMap: (yearMonth) => invoke<WorkdayMap>('get_workday_map', { yearMonth }),
    setTrackingStartDate: (date) => invoke<WorkdayMap>('set_tracking_start_date', { date }),
    getGlobalShortcuts: () => invoke<GlobalShortcutItem[]>('get_global_shortcuts'),
    saveGlobalShortcuts: (shortcuts) =>
      invoke<GlobalShortcutItem[]>('save_global_shortcuts', { shortcuts }),
    onEvent: (eventName, handler) =>
      listen<CadenceEventMap[typeof eventName]>(eventName, (event) => {
        handler(event.payload);
      }),
  };
}
