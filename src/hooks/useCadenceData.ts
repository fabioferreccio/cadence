import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  BootstrapState,
  ConnectIcsInput,
  ConnectOAuthInput,
  LocalEventDraft,
  MonitorRect,
  SleepGapResolution,
  TimecardPunch,
  TimerAction,
  WorkdaySettings,
} from '../api/cadenceClient';
import { useCadenceClient } from './CadenceClientContext';

export const CADENCE_BOOTSTRAP_KEY = ['cadence', 'bootstrap'] as const;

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
