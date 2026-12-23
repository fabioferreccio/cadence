import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AdjustTimecardInput,
  AiAgentSkill,
  BackupScope,
  BootstrapState,
  ConnectIcsInput,
  ConnectOAuthInput,
  ConnectPatInput,
  CustomHolidayInput,
  DemandStatus,
  ExternalCalendarEventDraft,
  GlobalShortcutItem,
  HolidayScope,
  ImportMode,
  LocalAiConfig,
  LocalEventDraft,
  MonitorRect,
  RsvpCalendarInput,
  SaveTimeOffInput,
  SleepGapResolution,
  TimecardPunch,
  TimerAction,
  WorkdaySettings,
} from '../api/cadenceClient';
import { useCadenceClient } from './CadenceClientContext';

export const CADENCE_BOOTSTRAP_KEY = ['cadence', 'bootstrap'] as const;
export const CADENCE_DAILY_REPORT_KEY = ['cadence', 'reports', 'daily'] as const;
export const CADENCE_MONTHLY_REPORT_KEY = ['cadence', 'reports', 'monthly'] as const;
export const CADENCE_HOLIDAYS_KEY = ['cadence', 'holidays'] as const;
export const CADENCE_LOCAL_AI_CONFIG_KEY = ['cadence', 'local-ai', 'config'] as const;
export const CADENCE_AI_SKILLS_KEY = ['cadence', 'local-ai', 'skills'] as const;
export const CADENCE_DEMANDS_KEY = ['cadence', 'demands'] as const;
export const CADENCE_TASKS_KEY = ['cadence', 'tasks'] as const;
export const CADENCE_TIME_OFF_KEY = ['cadence', 'time-off'] as const;
export const CADENCE_UPDATE_CHECK_KEY = ['cadence', 'update-check'] as const;
export const CADENCE_DAY_OVERVIEW_KEY = ['cadence', 'day-overview'] as const;
export const CADENCE_WORKDAY_MAP_KEY = ['cadence', 'workday-map'] as const;
export const CADENCE_GLOBAL_SHORTCUTS_KEY = ['cadence', 'global-shortcuts'] as const;

export function useBootstrapState() {
  const client = useCadenceClient();
  return useQuery({
    queryKey: CADENCE_BOOTSTRAP_KEY,
    queryFn: () => client.getBootstrapState(),
    retry: 3,
    retryDelay: 250,
  });
}

export function useSaveSettings() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (settings: WorkdaySettings) => client.saveSettings(settings),
    onSuccess: (next) => {
      queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, next);
      void queryClient.invalidateQueries({ queryKey: CADENCE_HOLIDAYS_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAILY_REPORT_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_MONTHLY_REPORT_KEY });
    },
  });
}

export function useCompleteOnboarding() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { startTime: string; endTime: string; lunchTime: string }) =>
      client.completeOnboarding(input.startTime, input.endTime, input.lunchTime),
    onSuccess: (next) => {
      queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, next);
    },
  });
}

export function usePunchTimecard() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (punch: TimecardPunch) => client.punchTimecard(punch),
    onSuccess: (session) => {
      queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, (prev) =>
        prev ? { ...prev, session } : prev,
      );
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAILY_REPORT_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_MONTHLY_REPORT_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAY_OVERVIEW_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_WORKDAY_MAP_KEY });
    },
  });
}

export function useAuthorizeOvertime() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { minutes: number; reason: string | null }) =>
      client.authorizeOvertime(input.minutes, input.reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
    },
  });
}

export function useRevokeOvertime() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => client.revokeOvertime(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAILY_REPORT_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_MONTHLY_REPORT_KEY });
    },
  });
}

export function useLogWellness() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (kind: 'water' | 'stretch') => client.logWellness(kind),
    onSuccess: (wellness) => {
      queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, (prev) =>
        prev ? { ...prev, wellness } : prev,
      );
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAILY_REPORT_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_MONTHLY_REPORT_KEY });
    },
  });
}

export function useTimerAction() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { action: TimerAction; snoozeMin?: number }) =>
      client.timerAction(input.action, input.snoozeMin),
    onSuccess: (timer) => {
      queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, (prev) =>
        prev ? { ...prev, timer } : prev,
      );
      void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAILY_REPORT_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_MONTHLY_REPORT_KEY });
    },
  });
}

export function useCreateLocalEvent() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (draft: LocalEventDraft) => client.createLocalEvent(draft),
    onSuccess: (blocks, draft) => {
      queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, (prev) =>
        prev && prev.workday_date === draft.workday_date ? { ...prev, blocks } : prev,
      );
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAY_OVERVIEW_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_WORKDAY_MAP_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAILY_REPORT_KEY });
    },
  });
}

export function useHideCalendarSlot() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { slotId: string; hidden: boolean }) =>
      client.hideCalendarSlot(input.slotId, input.hidden),
    onSuccess: (next) => {
      queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, next);
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAY_OVERVIEW_KEY });
    },
  });
}

export function useSetManualDnd() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (enabled: boolean) => client.setManualDnd(enabled),
    onSuccess: (dnd) => {
      queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, (prev) =>
        prev ? { ...prev, dnd } : prev,
      );
    },
  });
}

export function useSyncCalendars() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => client.syncCalendars(),
    onSuccess: (accounts) => {
      queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, (prev) =>
        prev ? { ...prev, accounts } : prev,
      );
      void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
    },
  });
}

export function useConnectIcsAccount() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ConnectIcsInput) => client.connectIcsAccount(input),
    onSuccess: (account) => {
      queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, (prev) =>
        prev
          ? {
              ...prev,
              accounts: [
                ...prev.accounts.filter((existing) => existing.id !== account.id),
                account,
              ],
            }
          : prev,
      );
    },
  });
}

export function useConnectOAuthAccount() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ConnectOAuthInput) => client.connectOAuthAccount(input),
    onSuccess: (account) => {
      queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, (prev) =>
        prev
          ? {
              ...prev,
              accounts: [
                ...prev.accounts.filter((existing) => existing.id !== account.id),
                account,
              ],
            }
          : prev,
      );
    },
  });
}

export function useDisconnectAccount() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (accountId: string) => client.disconnectAccount(accountId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
    },
  });
}

export function useResolveSleepGap() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { resolution: SleepGapResolution; gapMin: number }) =>
      client.resolveSleepGap(input.resolution, input.gapMin),
    onSuccess: (session) => {
      queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, (prev) =>
        prev ? { ...prev, session, pending_sleep_gap: null } : prev,
      );
    },
  });
}

export function useSetMiniWidgetVisibility() {
  const client = useCadenceClient();
  return useMutation({
    mutationFn: (visible: boolean) => client.setMiniWidgetVisibility(visible),
  });
}

export function useClampWidgetBounds() {
  const client = useCadenceClient();
  return useMutation({
    mutationFn: (input: {
      savedX: number;
      savedY: number;
      width: number;
      height: number;
      monitors: MonitorRect[];
    }) =>
      client.clampWidgetBounds(
        input.savedX,
        input.savedY,
        input.width,
        input.height,
        input.monitors,
      ),
  });
}

export function useDailyReport(workdayDate: string, enabled = true) {
  const client = useCadenceClient();
  return useQuery({
    queryKey: [...CADENCE_DAILY_REPORT_KEY, workdayDate],
    queryFn: () => client.getDailyReport(workdayDate),
    enabled: enabled && Boolean(workdayDate),
  });
}

export function useMonthlyReport(yearMonth: string, enabled = true) {
  const client = useCadenceClient();
  return useQuery({
    queryKey: [...CADENCE_MONTHLY_REPORT_KEY, yearMonth],
    queryFn: () => client.getMonthlyReport(yearMonth),
    enabled: enabled && Boolean(yearMonth),
  });
}

export function useExportReport() {
  const client = useCadenceClient();
  return useMutation({
    mutationFn: (input: {
      scope: 'daily' | 'monthly';
      target: string;
      format: 'csv' | 'markdown';
    }) => client.exportReport(input.scope, input.target, input.format),
  });
}

export function useExportBackup() {
  const client = useCadenceClient();
  return useMutation({
    mutationFn: (scope: BackupScope) => client.exportBackup(scope),
  });
}

export function useImportBackup() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { bundleJson: string; mode: ImportMode }) =>
      client.importBackup(input.bundleJson, input.mode),
    onSuccess: (result) => {
      queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, result.state);
      void queryClient.invalidateQueries({ queryKey: CADENCE_HOLIDAYS_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_AI_SKILLS_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAILY_REPORT_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_MONTHLY_REPORT_KEY });
    },
  });
}

export function useHolidays(year: number, countryCode?: string, enabled = true) {
  const client = useCadenceClient();
  return useQuery({
    queryKey: [...CADENCE_HOLIDAYS_KEY, year, countryCode ?? 'default'],
    queryFn: () => client.listHolidays(year, countryCode),
    enabled,
  });
}

export function useSyncHolidays() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (year: number) => client.syncHolidays(year),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CADENCE_HOLIDAYS_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAILY_REPORT_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_MONTHLY_REPORT_KEY });
    },
  });
}

export function useAddCustomHoliday() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CustomHolidayInput) => client.addCustomHoliday(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CADENCE_HOLIDAYS_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAILY_REPORT_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_MONTHLY_REPORT_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAY_OVERVIEW_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_WORKDAY_MAP_KEY });
    },
  });
}

export function useDeleteHoliday() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { date: string; countryCode: string; scope: HolidayScope }) =>
      client.deleteHoliday(input.date, input.countryCode, input.scope),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CADENCE_HOLIDAYS_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAILY_REPORT_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_MONTHLY_REPORT_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAY_OVERVIEW_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_WORKDAY_MAP_KEY });
    },
  });
}

export function useLocalAiConfig(enabled = true) {
  const client = useCadenceClient();
  return useQuery({
    queryKey: CADENCE_LOCAL_AI_CONFIG_KEY,
    queryFn: () => client.getLocalAiConfig(),
    enabled,
  });
}

export function useSaveLocalAiConfig() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (config: LocalAiConfig) => client.saveLocalAiConfig(config),
    onSuccess: (next) => {
      queryClient.setQueryData<LocalAiConfig>(CADENCE_LOCAL_AI_CONFIG_KEY, next);
      queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, (prev) =>
        prev ? { ...prev, local_ai_config: next } : prev,
      );
      void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
    },
  });
}

export function useCheckLocalAiHealth() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => client.checkLocalAiHealth(),
    onSuccess: (health) => {
      queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, (prev) =>
        prev ? { ...prev, local_ai_health: health } : prev,
      );
    },
  });
}

export function useAiSkills(enabled = true) {
  const client = useCadenceClient();
  return useQuery({
    queryKey: CADENCE_AI_SKILLS_KEY,
    queryFn: () => client.listAiSkills(),
    enabled,
  });
}

export function useSaveAiSkill() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (skill: AiAgentSkill) => client.saveAiSkill(skill),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CADENCE_AI_SKILLS_KEY });
    },
  });
}

export function useDeleteAiSkill() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => client.deleteAiSkill(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CADENCE_AI_SKILLS_KEY });
    },
  });
}

export function useRebalanceDay() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (workdayDate: string) => client.rebalanceDay(workdayDate),
    onSuccess: (result) => {
      queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, (prev) =>
        prev ? { ...prev, blocks: result.blocks } : prev,
      );
      void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAILY_REPORT_KEY });
    },
  });
}

export function useDemandQueue(includeDone = false, enabled = true) {
  const client = useCadenceClient();
  return useQuery({
    queryKey: [...CADENCE_DEMANDS_KEY, includeDone ? 'all' : 'active'],
    queryFn: () => client.listDemandQueue(includeDone),
    enabled,
  });
}

export function useSyncDemands() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => client.syncDemands(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CADENCE_DEMANDS_KEY });
    },
  });
}

export function useDraftDemandReplies() {
  const client = useCadenceClient();
  return useMutation({
    mutationFn: (demandId: string) => client.draftDemandReplies(demandId),
  });
}

export function useSendDemandReply() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { demandId: string; text: string }) =>
      client.sendDemandReply(input.demandId, input.text),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CADENCE_DEMANDS_KEY });
    },
  });
}

export function useUpdateDemandStatus() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { demandId: string; status: DemandStatus }) =>
      client.updateDemandStatus(input.demandId, input.status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CADENCE_DEMANDS_KEY });
    },
  });
}

export function useTasks(enabled = true) {
  const client = useCadenceClient();
  return useQuery({
    queryKey: CADENCE_TASKS_KEY,
    queryFn: () => client.listTasks(),
    enabled,
  });
}

export function useSyncTasks() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => client.syncTasks(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CADENCE_TASKS_KEY });
    },
  });
}

export function useAutoCorrelateTasks() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => client.autoCorrelateTasks(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CADENCE_TASKS_KEY });
    },
  });
}

export function useLinkTaskCorrelation() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { sourceTaskId: string; targetTaskId: string }) =>
      client.linkTaskCorrelation(input.sourceTaskId, input.targetTaskId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CADENCE_TASKS_KEY });
    },
  });
}

export function useUnlinkTaskCorrelation() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { sourceTaskId: string; targetTaskId: string }) =>
      client.unlinkTaskCorrelation(input.sourceTaskId, input.targetTaskId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CADENCE_TASKS_KEY });
    },
  });
}

export function useBindTaskToBlock() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { blockId: string; taskId: string | null }) =>
      client.bindTaskToBlock(input.blockId, input.taskId),
    onSuccess: (blocks) => {
      queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, (prev) =>
        prev ? { ...prev, blocks } : prev,
      );
      void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAILY_REPORT_KEY });
    },
  });
}

export function useTriageTasksAi() {
  const client = useCadenceClient();
  return useMutation({
    mutationFn: () => client.triageTasksAi(),
  });
}

export function useConnectPatAccount() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ConnectPatInput) => client.connectPatAccount(input),
    onSuccess: (account) => {
      queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, (prev) =>
        prev ? { ...prev, accounts: [...prev.accounts, account] } : prev,
      );
      void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
    },
  });
}

export function useSetAccountWriteEnabled() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { accountId: string; enabled: boolean }) =>
      client.setAccountWriteEnabled(input.accountId, input.enabled),
    onSuccess: (updated) => {
      queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, (prev) =>
        prev
          ? {
              ...prev,
              accounts: prev.accounts.map((acc) => (acc.id === updated.id ? updated : acc)),
            }
          : prev,
      );
      void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
    },
  });
}

export function useCreateExternalEvent() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (draft: ExternalCalendarEventDraft) => client.createExternalEvent(draft),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAY_OVERVIEW_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_WORKDAY_MAP_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAILY_REPORT_KEY });
    },
  });
}

export function useRespondToCalendarEvent() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: RsvpCalendarInput) => client.respondToCalendarEvent(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAY_OVERVIEW_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAILY_REPORT_KEY });
    },
  });
}

export function useAdjustTimecard() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AdjustTimecardInput) => client.adjustTimecard(input),
    onSuccess: (session) => {
      queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, (prev) =>
        prev && prev.workday_date === session.workday_date ? { ...prev, session } : prev,
      );
      void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAILY_REPORT_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_MONTHLY_REPORT_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAY_OVERVIEW_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_WORKDAY_MAP_KEY });
    },
  });
}

export function useTimeOffList(enabled = true) {
  const client = useCadenceClient();
  return useQuery({
    queryKey: CADENCE_TIME_OFF_KEY,
    queryFn: () => client.listTimeOff(),
    enabled,
  });
}

export function useSaveTimeOff() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveTimeOffInput) => client.saveTimeOff(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CADENCE_TIME_OFF_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAILY_REPORT_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_MONTHLY_REPORT_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAY_OVERVIEW_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_WORKDAY_MAP_KEY });
    },
  });
}

export function useDeleteTimeOff() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => client.deleteTimeOff(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CADENCE_TIME_OFF_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAILY_REPORT_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_MONTHLY_REPORT_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAY_OVERVIEW_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_WORKDAY_MAP_KEY });
    },
  });
}

export function useCheckForUpdates(enabled = true) {
  const client = useCadenceClient();
  return useQuery({
    queryKey: CADENCE_UPDATE_CHECK_KEY,
    queryFn: () => client.checkForUpdates(),
    enabled,
    retry: false,
    staleTime: 1000 * 60 * 60,
  });
}

export function useDayOverview(workdayDate: string, enabled = true) {
  const client = useCadenceClient();
  return useQuery({
    queryKey: [...CADENCE_DAY_OVERVIEW_KEY, workdayDate],
    queryFn: () => client.getDayOverview(workdayDate),
    enabled: enabled && Boolean(workdayDate),
  });
}

export function useWorkdayMap(yearMonth: string, enabled = true) {
  const client = useCadenceClient();
  return useQuery({
    queryKey: [...CADENCE_WORKDAY_MAP_KEY, yearMonth],
    queryFn: () => client.getWorkdayMap(yearMonth),
    enabled: enabled && Boolean(yearMonth),
  });
}

export function useSetTrackingStartDate() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (date: string | null) => client.setTrackingStartDate(date),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CADENCE_WORKDAY_MAP_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_MONTHLY_REPORT_KEY });
    },
  });
}

export function useGlobalShortcuts(enabled = true) {
  const client = useCadenceClient();
  return useQuery({
    queryKey: CADENCE_GLOBAL_SHORTCUTS_KEY,
    queryFn: () => client.getGlobalShortcuts(),
    enabled,
  });
}

export function useSaveGlobalShortcuts() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (shortcuts: GlobalShortcutItem[]) => client.saveGlobalShortcuts(shortcuts),
    onSuccess: (next) => {
      queryClient.setQueryData<GlobalShortcutItem[]>(CADENCE_GLOBAL_SHORTCUTS_KEY, next);
    },
  });
}

export function useMoveScheduleBlock() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { blockId: string; newStartTime: string }) =>
      client.moveScheduleBlock(input.blockId, input.newStartTime),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAY_OVERVIEW_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAILY_REPORT_KEY });
    },
  });
}

export function useDeleteScheduleBlock() {
  const client = useCadenceClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (blockId: string) => client.deleteScheduleBlock(blockId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CADENCE_BOOTSTRAP_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAY_OVERVIEW_KEY });
      void queryClient.invalidateQueries({ queryKey: CADENCE_DAILY_REPORT_KEY });
    },
  });
}
