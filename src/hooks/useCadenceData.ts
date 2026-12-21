import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AiAgentSkill,
  BackupScope,
  BootstrapState,
  ConnectIcsInput,
  ConnectOAuthInput,
  CustomHolidayInput,
  HolidayScope,
  ImportMode,
  LocalAiConfig,
  LocalEventDraft,
  MonitorRect,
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

export function useBootstrapState() {
  const client = useCadenceClient();
  return useQuery({
    queryKey: CADENCE_BOOTSTRAP_KEY,
    queryFn: () => client.getBootstrapState(),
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
    onSuccess: (blocks) => {
      queryClient.setQueryData<BootstrapState>(CADENCE_BOOTSTRAP_KEY, (prev) =>
        prev ? { ...prev, blocks } : prev,
      );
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
        prev ? { ...prev, accounts: [...prev.accounts, account] } : prev,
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
        prev ? { ...prev, accounts: [...prev.accounts, account] } : prev,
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
