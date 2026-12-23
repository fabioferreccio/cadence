import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  Account,
  BlockCompletedEvent,
  CadenceClient,
  Locale,
  SleepGapDetectedEvent,
} from './api/cadenceClient';
import { ActionableToast } from './components/ActionableToast';
import { CalmBreakCard } from './components/CalmBreakCard';
import { HeaderBar } from './components/HeaderBar';
import { playCompletionChime } from './components/soundChime';
import { ConnectionsCard } from './features/ConnectionsCard';
import { DailyTimeline, type RebalanceNotice } from './features/DailyTimeline';
import { DemandHubPanel } from './features/DemandHubPanel';
import { FloatingMiniWidget } from './features/FloatingMiniWidget';
import { HealthCard } from './features/HealthCard';
import { AdjustTimecardModal } from './features/modals/AdjustTimecardModal';
import { IntegrationsModal, type IntegrationsTab } from './features/modals/IntegrationsModal';
import { NewLocalEventModal } from './features/modals/NewLocalEventModal';
import { OnboardingModal } from './features/modals/OnboardingModal';
import { ReportsModal } from './features/modals/ReportsModal';
import { SettingsModal, type SettingsTab } from './features/modals/SettingsModal';
import { SleepGapModal } from './features/modals/SleepGapModal';
import { WhatsNewModal } from './features/modals/WhatsNewModal';
import { WindDownModal } from './features/modals/WindDownModal';
import { WorkdayMapModal } from './features/modals/WorkdayMapModal';
import { TimecardCard } from './features/TimecardCard';
import { CadenceProvider } from './hooks/CadenceClientContext';
import {
  useAuthorizeOvertime,
  useBootstrapState,
  useCheckForUpdates,
  useCompleteOnboarding,
  useConnectIcsAccount,
  useConnectOAuthAccount,
  useConnectPatAccount,
  useCreateExternalEvent,
  useCreateLocalEvent,
  useDayOverview,
  useDeleteScheduleBlock,
  useDisconnectAccount,
  useHideCalendarSlot,
  useLogWellness,
  useMoveScheduleBlock,
  usePunchTimecard,
  useRebalanceDay,
  useResolveSleepGap,
  useRespondToCalendarEvent,
  useRevokeOvertime,
  useSaveSettings,
  useSetAccountWriteEnabled,
  useSetManualDnd,
  useSetMiniWidgetVisibility,
  useSyncCalendars,
  useTimerAction,
} from './hooks/useCadenceData';
import { useCadenceEvents } from './hooks/useCadenceEvents';
import { detectOsLocale, suggestedCountryForLocale, useI18n } from './hooks/useI18n';
import { useTheme } from './hooks/useTheme';

function isMiniWidgetSurface(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('surface') === 'mini-widget';
}

function CadenceShell() {
  const miniWidgetOnly = useMemo(() => isMiniWidgetSurface(), []);
  const { data: state, isLoading, isError, error, refetch } = useBootstrapState();

  const [sleepGapOverride, setSleepGapOverride] = useState<SleepGapDetectedEvent | null>(null);
  const handleSleepGapDetected = useCallback((payload: SleepGapDetectedEvent) => {
    setSleepGapOverride(payload);
  }, []);

  const handleBlockCompleted = useCallback(
    (payload: BlockCompletedEvent) => {
      if (miniWidgetOnly) return;
      if (state?.dnd.suppress_tier2_tier3) return;
      playCompletionChime(payload.block_type);
      const isFocus = payload.block_type === 'pomodoro' || payload.block_type === 'triage';
      if (isFocus && state?.settings.tier3_break_overlay) {
        setCalmBreakOpen(true);
      } else {
        setToastOpen(true);
      }
    },
    [miniWidgetOnly, state?.dnd.suppress_tier2_tier3, state?.settings.tier3_break_overlay],
  );

  const eventState = useCadenceEvents(handleSleepGapDetected, handleBlockCompleted);

  const saveSettings = useSaveSettings();
  const completeOnboarding = useCompleteOnboarding();
  const punchTimecard = usePunchTimecard();
  const authorizeOvertime = useAuthorizeOvertime();
  const revokeOvertime = useRevokeOvertime();
  const logWellness = useLogWellness();
  const timerAction = useTimerAction();
  const createLocalEvent = useCreateLocalEvent();
  const createExternalEvent = useCreateExternalEvent();
  const moveScheduleBlock = useMoveScheduleBlock();
  const deleteScheduleBlock = useDeleteScheduleBlock();
  const hideCalendarSlot = useHideCalendarSlot();
  const respondToCalendarEvent = useRespondToCalendarEvent();
  const setManualDnd = useSetManualDnd();
  const syncCalendars = useSyncCalendars();
  const connectIcs = useConnectIcsAccount();
  const connectOAuth = useConnectOAuthAccount();
  const connectPat = useConnectPatAccount();
  const setAccountWriteEnabled = useSetAccountWriteEnabled();
  const disconnectAccount = useDisconnectAccount();
  const resolveSleepGap = useResolveSleepGap();
  const setMiniWidgetVisibility = useSetMiniWidgetVisibility();
  const rebalanceDay = useRebalanceDay();
  const updateCheck = useCheckForUpdates(!miniWidgetOnly);

  const firstRunLocaleAppliedRef = useRef(false);

  const locale: Locale = state?.settings.locale ?? 'en';
  const t = useI18n(locale);
  const resolvedTheme = useTheme(state?.settings.theme ?? 'dark');

  const [reportsOpen, setReportsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('workday');
  const [newEventOpen, setNewEventOpen] = useState(false);
  const [integrationsOpen, setIntegrationsOpen] = useState(false);
  const [integrationsTab, setIntegrationsTab] = useState<IntegrationsTab>('calendars');
  const [reconnectAccount, setReconnectAccount] = useState<Account | null>(null);
  const [windDownOpen, setWindDownOpen] = useState(false);
  const [adjustTimecardOpen, setAdjustTimecardOpen] = useState(false);
  const [adjustTimecardDate, setAdjustTimecardDate] = useState<string | null>(null);
  const [workdayMapOpen, setWorkdayMapOpen] = useState(false);
  const [whatsNewMode, setWhatsNewMode] = useState<'current' | 'update' | null>(null);
  const [selectedDateOverride, setSelectedDateOverride] = useState<string | null>(null);
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const [showMiniWidgetPreview, setShowMiniWidgetPreview] = useState(false);
  const [showDemandHub, setShowDemandHub] = useState(true);
  const [toastOpen, setToastOpen] = useState(false);
  const [calmBreakOpen, setCalmBreakOpen] = useState(false);
  const [rebalanceNotice, setRebalanceNotice] = useState<RebalanceNotice | null>(null);

  const todayDate = state?.workday_date ?? '';
  const selectedDate = selectedDateOverride ?? todayDate;
  const isToday = !selectedDate || selectedDate === todayDate;
  const dayOverviewQuery = useDayOverview(
    selectedDate,
    !miniWidgetOnly && Boolean(state) && !isToday,
  );
  const isTauriRuntime =
    typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    if (!state || state.onboarding_completed || firstRunLocaleAppliedRef.current) return;
    firstRunLocaleAppliedRef.current = true;
    const detected = detectOsLocale();
    if (detected !== state.settings.locale) {
      saveSettings.mutate({
        ...state.settings,
        locale: detected,
        country_code: suggestedCountryForLocale(detected),
      });
    }
  }, [state, saveSettings]);

  useEffect(() => {
    if (miniWidgetOnly) {
      document.body.classList.add('mini-widget-surface');
      return () => document.body.classList.remove('mini-widget-surface');
    }
    return undefined;
  }, [miniWidgetOnly]);

  useEffect(() => {
    if (state?.dnd.suppress_tier2_tier3) {
      setToastOpen(false);
      setCalmBreakOpen(false);
    }
  }, [state?.dnd.suppress_tier2_tier3]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-sm" style={{ color: 'var(--muted)' }}>
        {t.common.loading}
      </div>
    );
  }

  if (isError || !state) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
        <h1 className="text-base font-semibold" style={{ color: 'var(--danger-text)' }}>
          {t.common.errorTitle}
        </h1>
        <p className="max-w-md text-xs" style={{ color: 'var(--muted)' }}>
          {error instanceof Error ? error.message : String(error ?? 'Unknown error')}
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="cursor-pointer rounded-lg border px-4 py-2 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--surface-2)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text)',
          }}
        >
          {t.common.retry}
        </button>
      </div>
    );
  }

  const upNextBlocks = state.blocks
    .filter((block) => block.status === 'planned' && block.id !== state.timer.active_block_id)
    .slice(0, 4);

  if (miniWidgetOnly) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-transparent p-2">
        <FloatingMiniWidget
          timer={state.timer}
          dnd={state.dnd}
          fadeIdle={state.settings.widget_fade_idle}
          upNextBlocks={upNextBlocks}
          locale={locale}
          standalone
          t={t}
          onTimerAction={(action, snoozeMin) => timerAction.mutate({ action, snoozeMin })}
        />
      </main>
    );
  }

  const activeSleepGap = sleepGapOverride ?? state.pending_sleep_gap;
  const isSyncing = eventState.isSyncing || syncCalendars.isPending;

  const activeDayOverview = !isToday ? dayOverviewQuery.data : undefined;
  const activeSession = activeDayOverview?.session ?? state.session;
  const activeBlocks = activeDayOverview?.blocks ?? state.blocks;
  const activeCalendarSlots = activeDayOverview?.calendar_slots ?? state.calendar_slots;
  const activeIsHoliday = activeDayOverview?.is_holiday ?? state.is_holiday_today;
  const activeHolidayName = activeDayOverview?.holiday_name ?? state.today_holiday_name;

  const handleOpenAdjustForDate = (date: string) => {
    setAdjustTimecardDate(date);
    setAdjustTimecardOpen(true);
  };

  const handleSelectDate = (date: string) => {
    setSelectedDateOverride(date === state.workday_date ? null : date);
  };

  const handleOpenSettings = (tab: SettingsTab = 'workday') => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  const handleOpenIntegrations = (tab: IntegrationsTab = 'calendars', account: Account | null = null) => {
    setReconnectAccount(account);
    setIntegrationsTab(tab);
    setIntegrationsOpen(true);
  };

  const handleLocaleChange = (nextLocale: Locale) => {
    // Locale and country_code remain strictly decoupled after initial first-run defaults.
    saveSettings.mutate({
      ...state.settings,
      locale: nextLocale,
    });
  };

  const handleToggleTheme = () => {
    saveSettings.mutate({
      ...state.settings,
      theme: resolvedTheme === 'dark' ? 'light' : 'dark',
    });
  };

  const handleToggleDnd = () => {
    setManualDnd.mutate(!state.dnd.manual_enabled);
  };

  const handleToggleMiniWidgetPreview = () => {
    const next = !showMiniWidgetPreview;
    setShowMiniWidgetPreview(next);
    setMiniWidgetVisibility.mutate(next);
  };

  const handlePreviewToast = () => {
    if (state.dnd.suppress_tier2_tier3) return;
    setToastOpen(true);
  };

  const handlePreviewCalmBreak = () => {
    if (state.dnd.suppress_tier2_tier3 || !state.settings.tier3_break_overlay) return;
    setCalmBreakOpen(true);
  };

  const handleRebalance = () => {
    rebalanceDay.mutate(selectedDate ?? state.workday_date, {
      onSuccess: (result) => {
        setRebalanceNotice({
          source: result.source,
          rationale: result.rationale,
        });
      },
    });
  };

  return (
    <div className="flex min-h-screen flex-col">
      <HeaderBar
        metrics={state.metrics}
        locale={locale}
        resolvedTheme={resolvedTheme}
        dnd={state.dnd}
        showMiniWidgetPreview={showMiniWidgetPreview}
        showDemandHub={showDemandHub}
        updateInfo={updateCheck.data ?? null}
        updateDismissed={updateDismissed}
        t={t}
        onLocaleChange={handleLocaleChange}
        onToggleDnd={handleToggleDnd}
        onToggleTheme={handleToggleTheme}
        onToggleDemandHub={() => setShowDemandHub((prev) => !prev)}
        onOpenReports={() => setReportsOpen(true)}
        onOpenSettings={() => handleOpenSettings('workday')}
        onOpenIntegrations={() => handleOpenIntegrations('calendars', null)}
        onOpenWindDown={() => setWindDownOpen(true)}
        onOpenWorkdayMap={() => setWorkdayMapOpen(true)}
        onOpenWhatsNew={() => setWhatsNewMode('current')}
        onOpenUpdateNotes={() => setWhatsNewMode('update')}
        onToggleMiniWidgetPreview={handleToggleMiniWidgetPreview}
        onDismissUpdate={() => setUpdateDismissed(true)}
      />

      <div
        className={`mx-auto grid w-full flex-1 grid-cols-1 gap-5 p-4 lg:p-6 ${
          showDemandHub
            ? 'max-w-[1600px] lg:grid-cols-[270px_minmax(0,1fr)] xl:grid-cols-[270px_minmax(0,1fr)_340px]'
            : 'max-w-[1360px] lg:grid-cols-[296px_minmax(0,1fr)]'
        }`}
      >
        <aside className="flex flex-col gap-5" aria-label="Workday summary rail">
          <TimecardCard
            session={activeSession}
            lunchAllowanceMin={state.settings.lunch_duration_min}
            locale={locale}
            isPending={punchTimecard.isPending}
            isToday={isToday}
            todayDate={state.workday_date}
            cumulativeBalanceMin={state.cumulative_balance_min ?? 0}
            t={t}
            onPunch={(punch) => punchTimecard.mutate(punch)}
            onOpenAdjust={
              selectedDate <= state.workday_date
                ? () => handleOpenAdjustForDate(selectedDate)
                : undefined
            }
            onOpenWorkdayMap={() => setWorkdayMapOpen(true)}
            onReturnToToday={() => setSelectedDateOverride(null)}
          />

          <HealthCard
            wellness={state.wellness}
            isPending={logWellness.isPending}
            t={t}
            onLogWater={() => logWellness.mutate('water')}
            onLogStretch={() => logWellness.mutate('stretch')}
            onEditGoals={() => handleOpenSettings('wellness')}
          />

          <ConnectionsCard
            accounts={state.accounts}
            syncingAccountIds={eventState.syncingAccountIds}
            syncErrors={eventState.syncErrors}
            localAiHealth={state.local_ai_health}
            localAiModel={state.local_ai_config.model}
            t={t}
            onManage={() => handleOpenIntegrations('calendars', null)}
            onOpenLocalAi={() => handleOpenIntegrations('ai', null)}
            onOpenDevMessaging={() => handleOpenIntegrations('dev', null)}
            onReconnect={(account) => handleOpenIntegrations('calendars', account)}
          />
        </aside>

        <main className="min-w-0">
          <DailyTimeline
            workdayDate={selectedDate}
            todayDate={state.workday_date}
            settings={state.settings}
            blocks={activeBlocks}
            calendarSlots={activeCalendarSlots}
            accounts={state.accounts}
            timer={state.timer}
            isSyncing={isSyncing}
            isTimerPending={timerAction.isPending}
            isHolidayToday={activeIsHoliday}
            todayHolidayName={activeHolidayName}
            localAiHealth={state.local_ai_health}
            isRebalancing={rebalanceDay.isPending}
            rebalanceNotice={rebalanceNotice}
            locale={locale}
            t={t}
            onSync={() => syncCalendars.mutate()}
            onOpenNewEvent={() => setNewEventOpen(true)}
            onRebalance={handleRebalance}
            onHideSlot={(slotId, hidden) => hideCalendarSlot.mutate({ slotId, hidden })}
            onRsvpSlot={(input) => respondToCalendarEvent.mutate(input)}
            onTimerAction={(action, snoozeMin) => timerAction.mutate({ action, snoozeMin })}
            onMoveBlock={(blockId, newStartTime) =>
              moveScheduleBlock.mutate({ blockId, newStartTime })
            }
            onDeleteBlock={(blockId) => deleteScheduleBlock.mutate(blockId)}
            onSelectDate={handleSelectDate}
            onOpenWorkdayMap={() => setWorkdayMapOpen(true)}
          />
        </main>

        {showDemandHub ? (
          <DemandHubPanel
            blocks={state.blocks}
            timer={state.timer}
            t={t}
            onCollapse={() => setShowDemandHub(false)}
          />
        ) : null}
      </div>

      {showMiniWidgetPreview && !isTauriRuntime ? (
        <FloatingMiniWidget
          timer={state.timer}
          dnd={state.dnd}
          fadeIdle={state.settings.widget_fade_idle}
          upNextBlocks={upNextBlocks}
          locale={locale}
          t={t}
          onTimerAction={(action, snoozeMin) => timerAction.mutate({ action, snoozeMin })}
        />
      ) : null}

      <ActionableToast
        open={toastOpen}
        suppressedByDnd={state.dnd.suppress_tier2_tier3}
        t={t}
        onDone={() => {
          logWellness.mutate('water');
          setToastOpen(false);
        }}
        onSnooze5={() => {
          timerAction.mutate({ action: 'snooze', snoozeMin: 5 });
          setToastOpen(false);
        }}
        onSkip={() => {
          timerAction.mutate({ action: 'skip' });
          setToastOpen(false);
        }}
        onDismiss={() => setToastOpen(false)}
      />

      <CalmBreakCard
        open={calmBreakOpen}
        suppressedByDnd={state.dnd.suppress_tier2_tier3}
        t={t}
        onStartBreak={() => {
          logWellness.mutate('stretch');
          setCalmBreakOpen(false);
        }}
        onDelay15={() => {
          timerAction.mutate({ action: 'snooze', snoozeMin: 15 });
          setCalmBreakOpen(false);
        }}
        onClose={() => setCalmBreakOpen(false)}
      />

      <OnboardingModal
        open={!state.onboarding_completed}
        initialStartTime={state.settings.start_time}
        initialEndTime={state.settings.end_time}
        initialLunchTime={state.settings.lunch_time}
        isPending={completeOnboarding.isPending}
        t={t}
        onComplete={(startTime, endTime, lunchTime) =>
          completeOnboarding.mutate({ startTime, endTime, lunchTime })
        }
      />

      <ReportsModal
        open={reportsOpen}
        workdayDate={state.workday_date}
        t={t}
        onClose={() => setReportsOpen(false)}
      />

      <SettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        workdayDate={state.workday_date}
        settings={state.settings}
        isPending={saveSettings.isPending}
        dndSuppressed={state.dnd.suppress_tier2_tier3}
        t={t}
        onSave={(next) => {
          saveSettings.mutate(next, {
            onSuccess: () => setSettingsOpen(false),
          });
        }}
        onClose={() => setSettingsOpen(false)}
        onPreviewToast={handlePreviewToast}
        onPreviewCalmBreak={handlePreviewCalmBreak}
      />

      <NewLocalEventModal
        open={newEventOpen}
        workdayDate={selectedDate}
        defaultStartTime={state.settings.coffee_time}
        accounts={state.accounts}
        isPending={createLocalEvent.isPending || createExternalEvent.isPending}
        t={t}
        onCreate={(draft) => {
          createLocalEvent.mutate(draft, {
            onSuccess: () => setNewEventOpen(false),
          });
        }}
        onCreateExternal={(draft) => {
          createExternalEvent.mutate(draft, {
            onSuccess: () => setNewEventOpen(false),
          });
        }}
        onClose={() => setNewEventOpen(false)}
      />

      <IntegrationsModal
        open={integrationsOpen}
        initialTab={integrationsTab}
        accounts={state.accounts}
        reconnectAccount={reconnectAccount}
        localAiHealth={state.local_ai_health}
        isPending={
          connectIcs.isPending ||
          connectOAuth.isPending ||
          connectPat.isPending ||
          setAccountWriteEnabled.isPending ||
          disconnectAccount.isPending
        }
        isSyncing={isSyncing}
        t={t}
        onConnectIcs={(input) => connectIcs.mutate(input)}
        onConnectOAuth={(input) => connectOAuth.mutate(input)}
        onConnectPat={(input) => connectPat.mutate(input)}
        onSetWriteEnabled={(accountId, enabled) =>
          setAccountWriteEnabled.mutate({ accountId, enabled })
        }
        onDisconnect={(accountId) => disconnectAccount.mutate(accountId)}
        onSyncAll={() => syncCalendars.mutate()}
        onClose={() => {
          setIntegrationsOpen(false);
          setReconnectAccount(null);
        }}
      />

      <WindDownModal
        open={windDownOpen}
        session={state.session}
        wellness={state.wellness}
        overtimeLogs={state.overtime_logs}
        isPending={authorizeOvertime.isPending || revokeOvertime.isPending}
        t={t}
        onAuthorizeOvertime={(minutes, reason) => authorizeOvertime.mutate({ minutes, reason })}
        onRevokeOvertime={(id) => revokeOvertime.mutate(id)}
        onClose={() => setWindDownOpen(false)}
      />

      <AdjustTimecardModal
        open={adjustTimecardOpen}
        initialDate={adjustTimecardDate ?? selectedDate}
        maxDate={state.workday_date}
        initialSession={
          (adjustTimecardDate ?? selectedDate) === activeSession.workday_date
            ? activeSession
            : undefined
        }
        t={t}
        onClose={() => {
          setAdjustTimecardOpen(false);
          setAdjustTimecardDate(null);
        }}
      />

      <WorkdayMapModal
        open={workdayMapOpen}
        initialYearMonth={selectedDate.slice(0, 7)}
        todayDate={state.workday_date}
        t={t}
        onClose={() => setWorkdayMapOpen(false)}
        onViewDay={(date) => handleSelectDate(date)}
        onAdjustDay={(date) => handleOpenAdjustForDate(date)}
      />

      <WhatsNewModal
        open={whatsNewMode !== null}
        version={
          whatsNewMode === 'update' && updateCheck.data?.latest_version
            ? updateCheck.data.latest_version
            : state.metrics.app_version
        }
        customNotes={whatsNewMode === 'update' ? updateCheck.data?.release_notes : null}
        releaseUrl={whatsNewMode === 'update' ? updateCheck.data?.release_url : null}
        isUpdatePreview={whatsNewMode === 'update'}
        t={t}
        onClose={() => setWhatsNewMode(null)}
      />

      <SleepGapModal
        gap={activeSleepGap}
        isPending={resolveSleepGap.isPending}
        t={t}
        onResolve={(resolution, gapMin) => {
          resolveSleepGap.mutate(
            { resolution, gapMin },
            {
              onSuccess: () => setSleepGapOverride(null),
            },
          );
        }}
      />
    </div>
  );
}

export interface AppProps {
  client?: CadenceClient;
}

export function App({ client }: AppProps) {
  return (
    <CadenceProvider client={client}>
      <CadenceShell />
    </CadenceProvider>
  );
}

export default App;
