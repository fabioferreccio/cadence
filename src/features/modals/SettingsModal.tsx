import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Switch from '@radix-ui/react-switch';
import * as Tabs from '@radix-ui/react-tabs';
import {
  CalendarDays,
  CalendarPlus,
  Clock,
  Download,
  ExternalLink,
  HardDrive,
  Heart,
  Keyboard,
  Palmtree,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { z } from 'zod';
import type {
  BackupScope,
  GlobalShortcutItem,
  HolidayScope,
  ImportMode,
  Locale,
  ThemeMode,
  TimeOffKind,
  WorkdaySettings,
} from '../../api/cadenceClient';
import { Time24Input } from '../../components/Time24Input';
import { triggerBlobDownload } from '../../components/downloadHelper';
import {
  useAddCustomHoliday,
  useCheckForUpdates,
  useDeleteHoliday,
  useDeleteTimeOff,
  useExportBackup,
  useGlobalShortcuts,
  useHolidays,
  useImportBackup,
  useSaveGlobalShortcuts,
  useSaveSettings,
  useSaveTimeOff,
  useSyncHolidays,
  useTimeOffList,
} from '../../hooks/useCadenceData';
import { formatMinutesHm, type Translations } from '../../hooks/useI18n';

export type SettingsTab = 'workday' | 'wellness' | 'holidays' | 'desktop' | 'backup';

export interface SettingsModalProps {
  open: boolean;
  initialTab: SettingsTab;
  workdayDate: string;
  settings: WorkdaySettings;
  isPending: boolean;
  dndSuppressed?: boolean;
  t: Translations;
  onSave: (next: WorkdaySettings) => void;
  onClose: () => void;
  onPreviewToast: () => void;
  onPreviewCalmBreak: () => void;
}

type NumberDraftKey =
  | 'max_overtime_min'
  | 'pomodoro_min'
  | 'short_break_min'
  | 'long_break_min'
  | 'cycles_before_long'
  | 'water_goal_cups'
  | 'water_cup_ml'
  | 'stretch_goal_count'
  | 'stretch_interval_min'
  | 'lunch_duration_min'
  | 'lunch_tolerance_min';

const NUMBER_BOUNDS: Record<NumberDraftKey, { min: number; max: number; fallback: number }> = {
  max_overtime_min: { min: 0, max: 480, fallback: 120 },
  pomodoro_min: { min: 5, max: 120, fallback: 25 },
  short_break_min: { min: 1, max: 30, fallback: 5 },
  long_break_min: { min: 5, max: 60, fallback: 15 },
  cycles_before_long: { min: 2, max: 8, fallback: 4 },
  water_goal_cups: { min: 1, max: 24, fallback: 8 },
  water_cup_ml: { min: 50, max: 1000, fallback: 250 },
  stretch_goal_count: { min: 1, max: 20, fallback: 4 },
  stretch_interval_min: { min: 15, max: 240, fallback: 90 },
  lunch_duration_min: { min: 15, max: 180, fallback: 60 },
  lunch_tolerance_min: { min: 0, max: 120, fallback: 45 },
};

const FORBIDDEN_SECRET_KEYS = new Set([
  'tokens',
  'secrets',
  'refresh_token',
  'access_token',
  'client_secret',
  'api_key',
  'password',
  'pat',
]);

const RECOGNIZED_BACKUP_SECTIONS = [
  'workday_settings',
  'holidays',
  'ai_agent_skills',
  'workday_sessions',
  'wellness_daily_logs',
  'overtime_logs',
] as const;

const backupBundleSchema = z
  .object({
    schema_version: z.literal('1.0'),
    app: z.literal('cadence'),
    workday_settings: z.record(z.string(), z.unknown()).optional(),
    holidays: z.array(z.unknown()).optional(),
    ai_agent_skills: z.array(z.unknown()).optional(),
    workday_sessions: z.array(z.unknown()).optional(),
    wellness_daily_logs: z.array(z.unknown()).optional(),
    overtime_logs: z.array(z.unknown()).optional(),
  })
  .passthrough();

function findForbiddenSecretKey(value: unknown): string | null {
  if (!value || typeof value !== 'object') return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const hit = findForbiddenSecretKey(item);
      if (hit) return hit;
    }
    return null;
  }
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_SECRET_KEYS.has(key.toLowerCase())) {
      return key;
    }
    const hit = findForbiddenSecretKey(nested);
    if (hit) return hit;
  }
  return null;
}

function toNumberDraft(settings: WorkdaySettings): Record<NumberDraftKey, string> {
  return {
    max_overtime_min: String(settings.max_overtime_min),
    pomodoro_min: String(settings.pomodoro_min),
    short_break_min: String(settings.short_break_min),
    long_break_min: String(settings.long_break_min),
    cycles_before_long: String(settings.cycles_before_long),
    water_goal_cups: String(settings.water_goal_cups),
    water_cup_ml: String(settings.water_cup_ml),
    stretch_goal_count: String(settings.stretch_goal_count),
    stretch_interval_min: String(settings.stretch_interval_min),
    lunch_duration_min: String(settings.lunch_duration_min),
    lunch_tolerance_min: String(settings.lunch_tolerance_min),
  };
}

function clampNumber(raw: string, key: NumberDraftKey): number {
  const { min, max, fallback } = NUMBER_BOUNDS[key];
  const parsed = Number(raw);
  if (raw.trim() === '' || Number.isNaN(parsed)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

function SwitchRow({
  id,
  label,
  checked,
  onCheckedChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div
      className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs"
      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
    >
      <label htmlFor={id} className="cursor-pointer font-medium">
        {label}
      </label>
      <Switch.Root
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        className="relative h-5 w-9 shrink-0 cursor-pointer rounded-full border transition"
        style={{
          backgroundColor: checked ? 'var(--focus)' : 'var(--surface-2)',
          borderColor: checked ? 'var(--focus-border)' : 'var(--border-strong)',
        }}
      >
        <Switch.Thumb
          className="block h-3.5 w-3.5 rounded-full bg-white transition-transform"
          style={{
            transform: checked ? 'translateX(17px)' : 'translateX(2px)',
          }}
        />
      </Switch.Root>
    </div>
  );
}

const inputStyle = {
  backgroundColor: 'var(--bg)',
  borderColor: 'var(--border-strong)',
  color: 'var(--text)',
};

const SETTINGS_TABS: SettingsTab[] = ['workday', 'wellness', 'holidays', 'desktop', 'backup'];

const HOLIDAY_COUNTRIES = [
  { code: 'BR', label: 'BR — Brasil' },
  { code: 'US', label: 'US — United States' },
  { code: 'PT', label: 'PT — Portugal' },
  { code: 'ES', label: 'ES — España' },
  { code: 'IT', label: 'IT — Italia' },
  { code: 'AR', label: 'AR — Argentina' },
  { code: 'MX', label: 'MX — México' },
  { code: 'DE', label: 'DE — Deutschland' },
  { code: 'GB', label: 'GB — United Kingdom' },
  { code: 'CA', label: 'CA — Canada' },
] as const;

function parseHhMmToMinutes(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function parseWorkdaysCsv(csv: string): number[] {
  const nums = csv
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 7);
  return Array.from(new Set(nums)).sort((a, b) => a - b);
}

function renderTabIcon(tabKey: SettingsTab) {
  switch (tabKey) {
    case 'workday':
      return <Clock size={14} aria-hidden="true" className="shrink-0" />;
    case 'wellness':
      return <Heart size={14} aria-hidden="true" className="shrink-0" />;
    case 'holidays':
      return <CalendarDays size={14} aria-hidden="true" className="shrink-0" />;
    case 'desktop':
      return <Keyboard size={14} aria-hidden="true" className="shrink-0" />;
    case 'backup':
      return <HardDrive size={14} aria-hidden="true" className="shrink-0" />;
  }
}

export function SettingsModal({
  open,
  initialTab,
  workdayDate,
  settings,
  isPending,
  dndSuppressed = false,
  t,
  onSave,
  onClose,
  onPreviewToast,
  onPreviewCalmBreak,
}: SettingsModalProps) {
  const [draft, setDraft] = useState<WorkdaySettings>(settings);
  const [numDraft, setNumDraft] = useState<Record<NumberDraftKey, string>>(() =>
    toNumberDraft(settings),
  );
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);

  // Holidays state
  const currentYear = Number(workdayDate.slice(0, 4)) || new Date().getUTCFullYear();
  const [holidayDate, setHolidayDate] = useState(workdayDate);
  const [holidayName, setHolidayName] = useState('');
  const [holidayScope, setHolidayScope] = useState<HolidayScope>('municipal');
  const [holidayFeedback, setHolidayFeedback] = useState<{
    kind: 'ok' | 'error';
    message: string;
  } | null>(null);

  // Time Off state
  const [timeOffKind, setTimeOffKind] = useState<TimeOffKind>('vacation');
  const [timeOffStart, setTimeOffStart] = useState(workdayDate);
  const [timeOffEnd, setTimeOffEnd] = useState(workdayDate);
  const [timeOffLabel, setTimeOffLabel] = useState('');
  const [timeOffFeedback, setTimeOffFeedback] = useState<{
    kind: 'ok' | 'error';
    message: string;
  } | null>(null);

  // Backup state
  const [importMode, setImportMode] = useState<ImportMode>('merge');
  const [backupFeedback, setBackupFeedback] = useState<{
    kind: 'ok' | 'warning' | 'error';
    message: string;
  } | null>(null);

  // Global shortcuts state
  const [shortcutsDraft, setShortcutsDraft] = useState<GlobalShortcutItem[]>([]);
  const [shortcutsFeedback, setShortcutsFeedback] = useState<{
    kind: 'ok' | 'error';
    message: string;
  } | null>(null);

  const holidaysQuery = useHolidays(
    currentYear,
    draft.country_code || settings.country_code,
    open && activeTab === 'holidays',
  );
  const timeOffQuery = useTimeOffList(open && activeTab === 'holidays');
  const globalShortcutsQuery = useGlobalShortcuts(open && activeTab === 'desktop');
  const updateCheckQuery = useCheckForUpdates(false);
  const syncHolidaysMutation = useSyncHolidays();
  const addHolidayMutation = useAddCustomHoliday();
  const deleteHolidayMutation = useDeleteHoliday();
  const saveTimeOffMutation = useSaveTimeOff();
  const deleteTimeOffMutation = useDeleteTimeOff();
  const exportBackupMutation = useExportBackup();
  const importBackupMutation = useImportBackup();
  const saveGlobalShortcutsMutation = useSaveGlobalShortcuts();
  const quickSaveSettingsMutation = useSaveSettings();

  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setDraft(settings);
      setNumDraft(toNumberDraft(settings));
      setActiveTab(initialTab);
      setHolidayDate(workdayDate);
      setHolidayFeedback(null);
      setTimeOffStart(workdayDate);
      setTimeOffEnd(workdayDate);
      setTimeOffLabel('');
      setTimeOffFeedback(null);
      setBackupFeedback(null);
      setShortcutsFeedback(null);
    }
    wasOpenRef.current = open;
  }, [open, settings, initialTab, workdayDate]);

  useEffect(() => {
    if (globalShortcutsQuery.data) {
      setShortcutsDraft(globalShortcutsQuery.data);
    }
  }, [globalShortcutsQuery.data]);

  const selectedWorkdays = useMemo(
    () => parseWorkdaysCsv(draft.workdays_csv),
    [draft.workdays_csv],
  );

  const netTargetInfo = useMemo(() => {
    const startMin = parseHhMmToMinutes(draft.start_time);
    const endMin = parseHhMmToMinutes(draft.end_time);
    const lunchMin = clampNumber(numDraft.lunch_duration_min, 'lunch_duration_min');
    if (startMin === null || endMin === null || endMin <= startMin) {
      return null;
    }
    const dailyMin = Math.max(0, endMin - startMin - lunchMin);
    const weeklyMin = dailyMin * selectedWorkdays.length;
    return {
      daily: formatMinutesHm(dailyMin),
      weekly: formatMinutesHm(weeklyMin),
    };
  }, [draft.start_time, draft.end_time, numDraft.lunch_duration_min, selectedWorkdays.length]);

  const hasUnsavedChanges = useMemo(() => {
    const baseNums = toNumberDraft(settings);
    const numChanged = (Object.keys(baseNums) as NumberDraftKey[]).some(
      (k) => numDraft[k] !== baseNums[k],
    );
    if (numChanged) return true;
    return (
      draft.start_time !== settings.start_time ||
      draft.end_time !== settings.end_time ||
      draft.workdays_csv !== settings.workdays_csv ||
      draft.lunch_time !== settings.lunch_time ||
      draft.coffee_time !== settings.coffee_time ||
      draft.snack_time !== settings.snack_time ||
      draft.bundle_micro_breaks !== settings.bundle_micro_breaks ||
      draft.coffee_enabled !== settings.coffee_enabled ||
      draft.snack_enabled !== settings.snack_enabled ||
      draft.locale !== settings.locale ||
      draft.country_code !== settings.country_code ||
      draft.theme !== settings.theme ||
      draft.auto_dnd_meetings !== settings.auto_dnd_meetings ||
      (draft.auto_orchestrate_workday ?? true) !== (settings.auto_orchestrate_workday ?? true) ||
      draft.tier3_break_overlay !== settings.tier3_break_overlay ||
      draft.widget_fade_idle !== settings.widget_fade_idle
    );
  }, [draft, numDraft, settings]);

  const handleToggleWorkday = (dayNum: number) => {
    const exists = selectedWorkdays.includes(dayNum);
    const nextDays = exists
      ? selectedWorkdays.filter((d) => d !== dayNum)
      : [...selectedWorkdays, dayNum].sort((a, b) => a - b);
    update('workdays_csv', nextDays.join(','));
  };

  const applyPomodoroPreset = (pomo: number, shortBrk: number, longBrk: number, cycles: number) => {
    setNumDraft((prev) => ({
      ...prev,
      pomodoro_min: String(pomo),
      short_break_min: String(shortBrk),
      long_break_min: String(longBrk),
      cycles_before_long: String(cycles),
    }));
  };

  const handleCountryQuickChange = (nextCountry: string) => {
    update('country_code', nextCountry);
    quickSaveSettingsMutation.mutate({ ...settings, country_code: nextCountry });
  };

  const handleSaveShortcuts = async () => {
    setShortcutsFeedback(null);
    try {
      await saveGlobalShortcutsMutation.mutateAsync(shortcutsDraft);
      setShortcutsFeedback({ kind: 'ok', message: t.settings.shortcuts.savedMsg });
    } catch (err) {
      setShortcutsFeedback({
        kind: 'error',
        message: err instanceof Error ? err.message : t.settings.shortcuts.errorMsg,
      });
    }
  };

  const update = <K extends keyof WorkdaySettings>(key: K, value: WorkdaySettings[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const updateNum = (key: NumberDraftKey, raw: string) => {
    setNumDraft((prev) => ({ ...prev, [key]: raw }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSave({
      ...draft,
      max_overtime_min: clampNumber(numDraft.max_overtime_min, 'max_overtime_min'),
      pomodoro_min: clampNumber(numDraft.pomodoro_min, 'pomodoro_min'),
      short_break_min: clampNumber(numDraft.short_break_min, 'short_break_min'),
      long_break_min: clampNumber(numDraft.long_break_min, 'long_break_min'),
      cycles_before_long: clampNumber(numDraft.cycles_before_long, 'cycles_before_long'),
      water_goal_cups: clampNumber(numDraft.water_goal_cups, 'water_goal_cups'),
      water_cup_ml: clampNumber(numDraft.water_cup_ml, 'water_cup_ml'),
      stretch_goal_count: clampNumber(numDraft.stretch_goal_count, 'stretch_goal_count'),
      stretch_interval_min: clampNumber(numDraft.stretch_interval_min, 'stretch_interval_min'),
      lunch_duration_min: clampNumber(numDraft.lunch_duration_min, 'lunch_duration_min'),
      lunch_tolerance_min: clampNumber(numDraft.lunch_tolerance_min, 'lunch_tolerance_min'),
    });
  };

  const handleSyncHolidays = async () => {
    setHolidayFeedback(null);
    try {
      await syncHolidaysMutation.mutateAsync(currentYear);
      setHolidayFeedback({ kind: 'ok', message: t.settings.holidays.syncedMsg });
    } catch (err) {
      setHolidayFeedback({
        kind: 'error',
        message: err instanceof Error ? err.message : t.settings.holidays.errorMsg,
      });
    }
  };

  const handleAddHoliday = async () => {
    const trimmedName = holidayName.trim();
    if (!trimmedName || !holidayDate) {
      setHolidayFeedback({ kind: 'error', message: t.settings.holidays.nameRequired });
      return;
    }
    setHolidayFeedback(null);
    try {
      await addHolidayMutation.mutateAsync({
        date: holidayDate,
        country_code: settings.country_code,
        scope: holidayScope,
        name: trimmedName,
      });
      setHolidayName('');
      setHolidayFeedback({ kind: 'ok', message: t.settings.holidays.addedMsg });
    } catch (err) {
      setHolidayFeedback({
        kind: 'error',
        message: err instanceof Error ? err.message : t.settings.holidays.errorMsg,
      });
    }
  };

  const handleDeleteHoliday = async (date: string, countryCode: string, scope: HolidayScope) => {
    setHolidayFeedback(null);
    try {
      await deleteHolidayMutation.mutateAsync({ date, countryCode, scope });
      setHolidayFeedback({ kind: 'ok', message: t.settings.holidays.deletedMsg });
    } catch (err) {
      setHolidayFeedback({
        kind: 'error',
        message: err instanceof Error ? err.message : t.settings.holidays.errorMsg,
      });
    }
  };

  const handleTimeOffKindChange = (nextKind: TimeOffKind) => {
    setTimeOffKind(nextKind);
    if (nextKind === 'day_off' || nextKind === 'half_day_off') {
      setTimeOffEnd(timeOffStart);
    }
  };

  const handleTimeOffStartChange = (nextStart: string) => {
    setTimeOffStart(nextStart);
    if (timeOffKind === 'day_off' || timeOffKind === 'half_day_off' || timeOffEnd < nextStart) {
      setTimeOffEnd(nextStart);
    }
  };

  const handleAddTimeOff = async () => {
    setTimeOffFeedback(null);
    const isSingleDay = timeOffKind === 'day_off' || timeOffKind === 'half_day_off';
    const effectiveEnd = isSingleDay ? timeOffStart : timeOffEnd;
    const defaultLabel =
      timeOffKind === 'vacation'
        ? t.timeOff.vacation
        : timeOffKind === 'half_day_off'
          ? t.timeOff.halfDayOff
          : t.timeOff.dayOff;
    try {
      await saveTimeOffMutation.mutateAsync({
        kind: timeOffKind,
        start_date: timeOffStart,
        end_date: effectiveEnd,
        label: timeOffLabel.trim() || defaultLabel,
      });
      setTimeOffLabel('');
      setTimeOffFeedback({ kind: 'ok', message: t.timeOff.addedMsg });
    } catch (err) {
      setTimeOffFeedback({
        kind: 'error',
        message: err instanceof Error ? err.message : t.timeOff.errorMsg,
      });
    }
  };

  const handleDeleteTimeOff = async (id: string) => {
    setTimeOffFeedback(null);
    try {
      await deleteTimeOffMutation.mutateAsync(id);
      setTimeOffFeedback({ kind: 'ok', message: t.timeOff.deletedMsg });
    } catch (err) {
      setTimeOffFeedback({
        kind: 'error',
        message: err instanceof Error ? err.message : t.timeOff.errorMsg,
      });
    }
  };

  const handleExportBackup = async (scope: BackupScope) => {
    setBackupFeedback(null);
    try {
      const payload = await exportBackupMutation.mutateAsync(scope);
      triggerBlobDownload(payload.filename, payload.mime_type, payload.content);
      setBackupFeedback({
        kind: 'ok',
        message: `${t.settings.backup.exportSuccess} ${payload.filename}`,
      });
    } catch (err) {
      setBackupFeedback({
        kind: 'error',
        message: err instanceof Error ? err.message : t.settings.backup.exportError,
      });
    }
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBackupFeedback(null);

    let rawJson = '';
    try {
      rawJson = await file.text();
    } catch {
      setBackupFeedback({ kind: 'error', message: t.settings.backup.invalidJson });
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      setBackupFeedback({ kind: 'error', message: t.settings.backup.invalidJson });
      return;
    }

    const secretKey = findForbiddenSecretKey(parsed);
    if (secretKey) {
      setBackupFeedback({
        kind: 'error',
        message: `${t.settings.backup.forbiddenSecret} (${secretKey})`,
      });
      return;
    }

    const validated = backupBundleSchema.safeParse(parsed);
    if (!validated.success) {
      setBackupFeedback({
        kind: 'error',
        message: t.settings.backup.incompatibleSchema,
      });
      return;
    }

    const hasRecognizedSection = RECOGNIZED_BACKUP_SECTIONS.some(
      (section) => section in validated.data && validated.data[section] !== undefined,
    );
    if (!hasRecognizedSection) {
      setBackupFeedback({
        kind: 'error',
        message: t.settings.backup.noSections,
      });
      return;
    }

    try {
      const result = await importBackupMutation.mutateAsync({
        bundleJson: rawJson,
        mode: importMode,
      });
      setDraft(result.state.settings);
      setNumDraft(toNumberDraft(result.state.settings));
      const sectionsText = `${t.settings.backup.sectionsLabel} ${result.restored_sections.join(', ')}`;
      if (result.warnings.length > 0) {
        setBackupFeedback({
          kind: 'warning',
          message: `${t.settings.backup.importSuccess} ${sectionsText} · ${t.settings.backup.importWarnings} ${result.warnings.join('; ')}`,
        });
      } else {
        setBackupFeedback({
          kind: 'ok',
          message: `${t.settings.backup.importSuccess} ${sectionsText}`,
        });
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : t.settings.backup.invalidJson;
      setBackupFeedback({
        kind: 'error',
        message: `${t.settings.backup.importError} ${detail}`,
      });
    }
  };

  const holidaysList = holidaysQuery.data ?? [];
  const timeOffList = timeOffQuery.data ?? [];

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-[100] backdrop-blur-sm"
          style={{ backgroundColor: 'var(--backdrop)' }}
        />
        <Dialog.Content className="cadence-solid fixed top-1/2 left-1/2 z-[110] flex max-h-[88vh] w-[740px] max-w-[96vw] -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <Dialog.Title className="text-base font-semibold">{t.settings.title}</Dialog.Title>
              <Dialog.Description className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                {t.settings.description}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={t.common.close}
                className="cursor-pointer rounded-lg p-1"
                style={{ color: 'var(--muted)' }}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          <form onSubmit={handleSubmit} className="mt-4 flex min-h-0 flex-1 flex-col gap-4">
            <Tabs.Root
              orientation="vertical"
              value={activeTab}
              onValueChange={(value) => setActiveTab(value as SettingsTab)}
              className="flex min-h-0 flex-1 flex-col gap-4 sm:flex-row"
            >
              <Tabs.List
                className="flex w-full shrink-0 flex-row gap-1 overflow-x-auto rounded-xl border p-1.5 sm:w-48 sm:flex-col sm:overflow-x-visible"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                {SETTINGS_TABS.map((tabKey) => {
                  const isActive = activeTab === tabKey;
                  return (
                    <Tabs.Trigger
                      key={tabKey}
                      value={tabKey}
                      className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold whitespace-nowrap transition"
                      style={
                        isActive
                          ? {
                              backgroundColor: 'var(--surface-solid)',
                              color: 'var(--text)',
                              boxShadow: 'var(--shadow-sm)',
                            }
                          : {
                              color: 'var(--muted)',
                              backgroundColor: 'transparent',
                            }
                      }
                    >
                      {renderTabIcon(tabKey)}
                      <span className="truncate">{t.settings.tabs[tabKey]}</span>
                    </Tabs.Trigger>
                  );
                })}
              </Tabs.List>

              <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                <Tabs.Content value="workday" className="flex flex-col gap-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <label htmlFor="set-start" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.settings.startTime}
                      </label>
                      <Time24Input
                        id="set-start"
                        value={draft.start_time}
                        onChange={(val) => update('start_time', val)}
                        placeholder="08:00"
                        className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                        style={inputStyle}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="set-end" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.settings.endTime}
                      </label>
                      <Time24Input
                        id="set-end"
                        value={draft.end_time}
                        onChange={(val) => update('end_time', val)}
                        placeholder="17:24"
                        className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                        style={inputStyle}
                      />
                    </div>
                  </div>

                  {netTargetInfo ? (
                    <div
                      data-testid="net-target-summary-pill"
                      className="inline-flex items-center self-start rounded-full border px-3 py-1 text-[11px] font-semibold tabular-nums"
                      style={{
                        backgroundColor: 'var(--focus-soft)',
                        borderColor: 'var(--focus-border)',
                        color: 'var(--focus-text)',
                      }}
                    >
                      {t.settings.netTargetSummary
                        .replace('{daily}', netTargetInfo.daily)
                        .replace('{weekly}', netTargetInfo.weekly)}
                    </div>
                  ) : null}

                  <div className="flex flex-col gap-1.5">
                    <span className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                      {t.settings.workdays}
                    </span>
                    <div
                      role="group"
                      aria-label={t.settings.workdays}
                      className="flex flex-wrap gap-1.5"
                    >
                      {t.settings.weekdaysShort.map((dayLabel, idx) => {
                        const dayNum = idx + 1;
                        const active = selectedWorkdays.includes(dayNum);
                        return (
                          <button
                            key={dayNum}
                            type="button"
                            data-testid={`workday-pill-${dayNum}`}
                            aria-pressed={active}
                            onClick={() => handleToggleWorkday(dayNum)}
                            className="cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold transition"
                            style={
                              active
                                ? {
                                    backgroundColor: 'var(--focus-soft)',
                                    borderColor: 'var(--focus-border)',
                                    color: 'var(--focus-text)',
                                  }
                                : {
                                    backgroundColor: 'var(--bg)',
                                    borderColor: 'var(--border)',
                                    color: 'var(--muted)',
                                  }
                            }
                          >
                            {dayLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                      {t.settings.pomodoroPresetsLabel}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        data-testid="preset-pomo-classic"
                        onClick={() => applyPomodoroPreset(25, 5, 15, 4)}
                        className="cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-medium transition hover:opacity-90"
                        style={{
                          backgroundColor: 'var(--surface-2)',
                          borderColor: 'var(--border-strong)',
                          color: 'var(--text)',
                        }}
                      >
                        {t.settings.pomodoroPresets.classic}
                      </button>
                      <button
                        type="button"
                        data-testid="preset-pomo-deep"
                        onClick={() => applyPomodoroPreset(50, 10, 20, 3)}
                        className="cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-medium transition hover:opacity-90"
                        style={{
                          backgroundColor: 'var(--surface-2)',
                          borderColor: 'var(--border-strong)',
                          color: 'var(--text)',
                        }}
                      >
                        {t.settings.pomodoroPresets.deepWork}
                      </button>
                      <button
                        type="button"
                        data-testid="preset-pomo-sprint"
                        onClick={() => applyPomodoroPreset(45, 10, 15, 4)}
                        className="cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-medium transition hover:opacity-90"
                        style={{
                          backgroundColor: 'var(--surface-2)',
                          borderColor: 'var(--border-strong)',
                          color: 'var(--text)',
                        }}
                      >
                        {t.settings.pomodoroPresets.sprint}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <label htmlFor="set-max-ot" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.settings.maxOvertime}
                      </label>
                      <input
                        id="set-max-ot"
                        type="number"
                        min={0}
                        max={480}
                        value={numDraft.max_overtime_min}
                        onChange={(e) => updateNum('max_overtime_min', e.target.value)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                        style={inputStyle}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="set-pomo" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.settings.pomodoroMin}
                      </label>
                      <input
                        id="set-pomo"
                        type="number"
                        min={5}
                        max={120}
                        value={numDraft.pomodoro_min}
                        onChange={(e) => updateNum('pomodoro_min', e.target.value)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                        style={inputStyle}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="set-short-brk" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.settings.shortBreakMin}
                      </label>
                      <input
                        id="set-short-brk"
                        type="number"
                        min={1}
                        max={30}
                        value={numDraft.short_break_min}
                        onChange={(e) => updateNum('short_break_min', e.target.value)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                        style={inputStyle}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="set-long-brk" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.settings.longBreakMin}
                      </label>
                      <input
                        id="set-long-brk"
                        type="number"
                        min={5}
                        max={60}
                        value={numDraft.long_break_min}
                        onChange={(e) => updateNum('long_break_min', e.target.value)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                        style={inputStyle}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="set-cycles" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.settings.cyclesBeforeLong}
                      </label>
                      <input
                        id="set-cycles"
                        type="number"
                        min={2}
                        max={8}
                        value={numDraft.cycles_before_long}
                        onChange={(e) => updateNum('cycles_before_long', e.target.value)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                        style={inputStyle}
                      />
                    </div>
                  </div>
                  <SwitchRow
                    id="set-auto-orchestrate"
                    label={t.settings.autoOrchestrateWorkday}
                    checked={draft.auto_orchestrate_workday ?? true}
                    onCheckedChange={(checked) => update('auto_orchestrate_workday', checked)}
                  />
                </Tabs.Content>

                <Tabs.Content value="wellness" className="flex flex-col gap-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <label htmlFor="set-water-goal" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.settings.waterGoal}
                      </label>
                      <input
                        id="set-water-goal"
                        type="number"
                        min={1}
                        max={24}
                        value={numDraft.water_goal_cups}
                        onChange={(e) => updateNum('water_goal_cups', e.target.value)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                        style={inputStyle}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="set-water-ml" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.settings.waterCupMl}
                      </label>
                      <input
                        id="set-water-ml"
                        type="number"
                        min={50}
                        max={1000}
                        value={numDraft.water_cup_ml}
                        onChange={(e) => updateNum('water_cup_ml', e.target.value)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                        style={inputStyle}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="set-stretch-goal" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.settings.stretchGoal}
                      </label>
                      <input
                        id="set-stretch-goal"
                        type="number"
                        min={1}
                        max={20}
                        value={numDraft.stretch_goal_count}
                        onChange={(e) => updateNum('stretch_goal_count', e.target.value)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                        style={inputStyle}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="set-stretch-int" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.settings.stretchInterval}
                      </label>
                      <input
                        id="set-stretch-int"
                        type="number"
                        min={15}
                        max={240}
                        value={numDraft.stretch_interval_min}
                        onChange={(e) => updateNum('stretch_interval_min', e.target.value)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                        style={inputStyle}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="set-lunch-time" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.settings.lunchTime}
                      </label>
                      <Time24Input
                        id="set-lunch-time"
                        value={draft.lunch_time}
                        onChange={(val) => update('lunch_time', val)}
                        placeholder="12:00"
                        className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                        style={inputStyle}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="set-lunch-dur" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.settings.lunchDuration}
                      </label>
                      <input
                        id="set-lunch-dur"
                        type="number"
                        min={15}
                        max={180}
                        value={numDraft.lunch_duration_min}
                        onChange={(e) => updateNum('lunch_duration_min', e.target.value)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                        style={inputStyle}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="set-lunch-tol" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.settings.lunchTolerance}
                      </label>
                      <input
                        id="set-lunch-tol"
                        type="number"
                        min={0}
                        max={120}
                        value={numDraft.lunch_tolerance_min}
                        onChange={(e) => updateNum('lunch_tolerance_min', e.target.value)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                        style={inputStyle}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="set-coffee-time" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.settings.coffeeTime}
                      </label>
                      <Time24Input
                        id="set-coffee-time"
                        value={draft.coffee_time}
                        onChange={(val) => update('coffee_time', val)}
                        placeholder="10:00"
                        className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                        style={inputStyle}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="set-snack-time" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.settings.snackTime}
                      </label>
                      <Time24Input
                        id="set-snack-time"
                        value={draft.snack_time}
                        onChange={(val) => update('snack_time', val)}
                        placeholder="15:30"
                        className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                        style={inputStyle}
                      />
                    </div>
                  </div>
                  <SwitchRow
                    id="set-bundle"
                    label={t.settings.bundleMicroBreaks}
                    checked={draft.bundle_micro_breaks}
                    onCheckedChange={(checked) => update('bundle_micro_breaks', checked)}
                  />
                  <SwitchRow
                    id="set-coffee-enabled"
                    label={t.settings.coffeeEnabled}
                    checked={draft.coffee_enabled}
                    onCheckedChange={(checked) => update('coffee_enabled', checked)}
                  />
                  <SwitchRow
                    id="set-snack-enabled"
                    label={t.settings.snackEnabled}
                    checked={draft.snack_enabled}
                    onCheckedChange={(checked) => update('snack_enabled', checked)}
                  />
                </Tabs.Content>

                <Tabs.Content value="holidays" className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-col gap-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase"
                          style={{
                            backgroundColor: 'var(--focus-soft)',
                            borderColor: 'var(--focus-border)',
                            color: 'var(--focus-text)',
                          }}
                        >
                          {t.settings.holidays.countryBadgeLabel}: {settings.country_code}
                        </span>
                        <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
                          {t.settings.holidays.independentNote}
                        </span>
                      </div>
                      <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                        {t.settings.holidays.subtitle}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label htmlFor="holidays-country-select" className="sr-only">
                        {t.settings.countryCode}
                      </label>
                      <select
                        id="holidays-country-select"
                        data-testid="holidays-country-select"
                        aria-label={t.settings.countryCode}
                        value={draft.country_code}
                        onChange={(e) => handleCountryQuickChange(e.target.value)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
                        style={inputStyle}
                      >
                        {HOLIDAY_COUNTRIES.map((country) => (
                          <option key={country.code} value={country.code}>
                            {country.label}
                          </option>
                        ))}
                        {!HOLIDAY_COUNTRIES.some((c) => c.code === draft.country_code) ? (
                          <option value={draft.country_code}>{draft.country_code}</option>
                        ) : null}
                      </select>
                      <button
                        type="button"
                        disabled={syncHolidaysMutation.isPending}
                        onClick={() => void handleSyncHolidays()}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
                        style={{
                          backgroundColor: 'var(--emerald-soft)',
                          borderColor: 'var(--emerald-border)',
                          color: 'var(--emerald-text)',
                        }}
                      >
                        <RefreshCw
                          size={12}
                          aria-hidden="true"
                          className={syncHolidaysMutation.isPending ? 'animate-spin' : undefined}
                        />
                        {syncHolidaysMutation.isPending
                          ? t.settings.holidays.syncing
                          : t.settings.holidays.syncBtn}
                      </button>
                    </div>
                  </div>

                  {holidayFeedback ? (
                    <div
                      role={holidayFeedback.kind === 'error' ? 'alert' : 'status'}
                      data-testid="holidays-feedback"
                      className="rounded-lg border px-3 py-2 text-xs"
                      style={
                        holidayFeedback.kind === 'error'
                          ? {
                              backgroundColor: 'var(--danger-soft)',
                              borderColor: 'var(--danger-border)',
                              color: 'var(--danger-text)',
                            }
                          : {
                              backgroundColor: 'var(--emerald-soft)',
                              borderColor: 'var(--emerald-border)',
                              color: 'var(--emerald-text)',
                            }
                      }
                    >
                      {holidayFeedback.message}
                    </div>
                  ) : null}

                  <div
                    className="max-h-44 overflow-y-auto rounded-xl border p-2"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    {holidaysList.length === 0 ? (
                      <p className="py-4 text-center text-xs" style={{ color: 'var(--muted)' }}>
                        {t.settings.holidays.empty}
                      </p>
                    ) : (
                      <ul className="flex flex-col gap-1.5" data-testid="holidays-list">
                        {holidaysList.map((h) => (
                          <li
                            key={`${h.date}-${h.country_code}-${h.scope}`}
                            className="flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-xs"
                            style={{
                              backgroundColor: 'var(--surface-solid)',
                              borderColor: 'var(--border)',
                            }}
                          >
                            <div className="min-w-0">
                              <span className="font-semibold tabular-nums">{h.date}</span>
                              <span className="mx-1.5" style={{ color: 'var(--muted)' }}>
                                ·
                              </span>
                              <span className="truncate font-medium">{h.name}</span>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <span
                                className="rounded-full px-2 py-0.5 text-[10px] font-medium"
                                style={{
                                  backgroundColor: 'var(--surface-2)',
                                  color: 'var(--muted)',
                                }}
                              >
                                {t.settings.holidays.scopes[h.scope]} ·{' '}
                                {t.settings.holidays.sources[h.source]}
                              </span>
                              <button
                                type="button"
                                aria-label={`${t.settings.holidays.deleteBtn} ${h.name}`}
                                disabled={deleteHolidayMutation.isPending}
                                onClick={() =>
                                  void handleDeleteHoliday(h.date, h.country_code, h.scope)
                                }
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-medium disabled:opacity-50"
                                style={{
                                  backgroundColor: 'var(--danger-soft)',
                                  borderColor: 'var(--danger-border)',
                                  color: 'var(--danger-text)',
                                }}
                              >
                                <Trash2 size={11} aria-hidden="true" />
                                {t.settings.holidays.deleteBtn}
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div
                    role="group"
                    aria-label={t.settings.holidays.addTitle}
                    className="flex flex-col gap-2.5 rounded-xl border p-3"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <span className="text-[11px] font-semibold">{t.settings.holidays.addTitle}</span>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor="hol-date"
                          className="text-[10px] font-semibold"
                          style={{ color: 'var(--muted)' }}
                        >
                          {t.settings.holidays.dateLabel}
                        </label>
                        <input
                          id="hol-date"
                          type="date"
                          value={holidayDate}
                          onChange={(e) => setHolidayDate(e.target.value)}
                          className="rounded-lg border px-2 py-1.5 text-xs tabular-nums"
                          style={inputStyle}
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor="hol-scope"
                          className="text-[10px] font-semibold"
                          style={{ color: 'var(--muted)' }}
                        >
                          {t.settings.holidays.scopeLabel}
                        </label>
                        <select
                          id="hol-scope"
                          value={holidayScope}
                          onChange={(e) => setHolidayScope(e.target.value as HolidayScope)}
                          className="rounded-lg border px-2 py-1.5 text-xs"
                          style={inputStyle}
                        >
                          <option value="municipal">{t.settings.holidays.scopes.municipal}</option>
                          <option value="state">{t.settings.holidays.scopes.state}</option>
                          <option value="custom">{t.settings.holidays.scopes.custom}</option>
                        </select>
                      </div>
                      <div className="flex flex-col gap-1 sm:col-span-2">
                        <label
                          htmlFor="hol-name"
                          className="text-[10px] font-semibold"
                          style={{ color: 'var(--muted)' }}
                        >
                          {t.settings.holidays.nameLabel}
                        </label>
                        <input
                          id="hol-name"
                          type="text"
                          placeholder={t.settings.holidays.namePlaceholder}
                          value={holidayName}
                          onChange={(e) => setHolidayName(e.target.value)}
                          className="rounded-lg border px-2.5 py-1.5 text-xs"
                          style={inputStyle}
                        />
                      </div>
                      <div className="flex justify-end sm:col-span-2">
                        <button
                          type="button"
                          disabled={addHolidayMutation.isPending}
                          onClick={() => void handleAddHoliday()}
                          className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
                          style={{
                            backgroundColor: 'var(--emerald-soft)',
                            borderColor: 'var(--emerald-border)',
                            color: 'var(--emerald-text)',
                          }}
                        >
                          <CalendarPlus size={13} aria-hidden="true" />
                          {t.settings.holidays.addBtn}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div
                    role="group"
                    aria-label={t.timeOff.sectionTitle}
                    className="mt-2 flex flex-col gap-2.5 rounded-xl border p-3"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex flex-col gap-0.5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                        <Palmtree size={13} aria-hidden="true" style={{ color: 'var(--emerald-text)' }} />
                        {t.timeOff.sectionTitle}
                      </span>
                      <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                        {t.timeOff.subtitle}
                      </p>
                    </div>

                    {timeOffFeedback ? (
                      <div
                        role={timeOffFeedback.kind === 'error' ? 'alert' : 'status'}
                        data-testid="time-off-feedback"
                        className="rounded-lg border px-3 py-2 text-xs"
                        style={
                          timeOffFeedback.kind === 'error'
                            ? {
                                backgroundColor: 'var(--danger-soft)',
                                borderColor: 'var(--danger-border)',
                                color: 'var(--danger-text)',
                              }
                            : {
                                backgroundColor: 'var(--emerald-soft)',
                                borderColor: 'var(--emerald-border)',
                                color: 'var(--emerald-text)',
                              }
                        }
                      >
                        {timeOffFeedback.message}
                      </div>
                    ) : null}

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor="timeoff-kind"
                          className="text-[10px] font-semibold"
                          style={{ color: 'var(--muted)' }}
                        >
                          {t.timeOff.kindLabel}
                        </label>
                        <select
                          id="timeoff-kind"
                          value={timeOffKind}
                          onChange={(e) => handleTimeOffKindChange(e.target.value as TimeOffKind)}
                          className="rounded-lg border px-2 py-1.5 text-xs"
                          style={inputStyle}
                        >
                          <option value="vacation">{t.timeOff.vacation}</option>
                          <option value="day_off">{t.timeOff.dayOff}</option>
                          <option value="half_day_off">{t.timeOff.halfDayOff}</option>
                        </select>
                      </div>

                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor="timeoff-label"
                          className="text-[10px] font-semibold"
                          style={{ color: 'var(--muted)' }}
                        >
                          {t.timeOff.labelLabel}
                        </label>
                        <input
                          id="timeoff-label"
                          type="text"
                          placeholder={t.timeOff.labelPlaceholder}
                          value={timeOffLabel}
                          onChange={(e) => setTimeOffLabel(e.target.value)}
                          className="rounded-lg border px-2.5 py-1.5 text-xs"
                          style={inputStyle}
                        />
                      </div>

                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor="timeoff-start"
                          className="text-[10px] font-semibold"
                          style={{ color: 'var(--muted)' }}
                        >
                          {t.timeOff.startDate}
                        </label>
                        <input
                          id="timeoff-start"
                          type="date"
                          value={timeOffStart}
                          onChange={(e) => handleTimeOffStartChange(e.target.value)}
                          className="rounded-lg border px-2 py-1.5 text-xs tabular-nums"
                          style={inputStyle}
                        />
                      </div>

                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor="timeoff-end"
                          className="text-[10px] font-semibold"
                          style={{ color: 'var(--muted)' }}
                        >
                          {t.timeOff.endDate}
                        </label>
                        <input
                          id="timeoff-end"
                          type="date"
                          min={timeOffStart}
                          disabled={timeOffKind === 'day_off' || timeOffKind === 'half_day_off'}
                          value={
                            timeOffKind === 'day_off' || timeOffKind === 'half_day_off'
                              ? timeOffStart
                              : timeOffEnd
                          }
                          onChange={(e) => setTimeOffEnd(e.target.value)}
                          className="rounded-lg border px-2 py-1.5 text-xs tabular-nums disabled:opacity-60"
                          style={inputStyle}
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        data-testid="add-time-off-btn"
                        disabled={saveTimeOffMutation.isPending}
                        onClick={() => void handleAddTimeOff()}
                        className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
                        style={{
                          backgroundColor: 'var(--emerald-soft)',
                          borderColor: 'var(--emerald-border)',
                          color: 'var(--emerald-text)',
                        }}
                      >
                        <CalendarPlus size={13} aria-hidden="true" />
                        {t.timeOff.addBtn}
                      </button>
                    </div>

                    {timeOffList.length === 0 ? (
                      <p className="py-2 text-center text-xs" style={{ color: 'var(--muted)' }}>
                        {t.timeOff.empty}
                      </p>
                    ) : (
                      <ul className="flex flex-col gap-1.5" data-testid="time-off-list">
                        {timeOffList.map((entry) => (
                          <li
                            key={entry.id}
                            className="flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-xs"
                            style={{
                              backgroundColor: 'var(--surface-solid)',
                              borderColor: 'var(--border)',
                            }}
                          >
                            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                              <span
                                className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                                style={{
                                  backgroundColor:
                                    entry.kind === 'vacation'
                                      ? 'var(--emerald-soft)'
                                      : entry.kind === 'half_day_off'
                                        ? 'var(--amber-soft)'
                                        : 'var(--focus-soft)',
                                  color:
                                    entry.kind === 'vacation'
                                      ? 'var(--emerald-text)'
                                      : entry.kind === 'half_day_off'
                                        ? 'var(--amber-text)'
                                        : 'var(--focus-text)',
                                }}
                              >
                                {entry.kind === 'vacation'
                                  ? t.timeOff.vacation
                                  : entry.kind === 'half_day_off'
                                    ? t.timeOff.halfDayOff
                                    : t.timeOff.dayOff}
                              </span>
                              <span className="font-semibold tabular-nums">
                                {entry.start_date === entry.end_date
                                  ? entry.start_date
                                  : `${entry.start_date} → ${entry.end_date}`}
                              </span>
                              <span className="truncate font-medium">{entry.label}</span>
                            </div>
                            <button
                              type="button"
                              aria-label={`${t.timeOff.deleteBtn} ${entry.label}`}
                              disabled={deleteTimeOffMutation.isPending}
                              onClick={() => void handleDeleteTimeOff(entry.id)}
                              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-medium disabled:opacity-50"
                              style={{
                                backgroundColor: 'var(--danger-soft)',
                                borderColor: 'var(--danger-border)',
                                color: 'var(--danger-text)',
                              }}
                            >
                              <Trash2 size={11} aria-hidden="true" />
                              {t.timeOff.deleteBtn}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </Tabs.Content>

                <Tabs.Content value="desktop" className="flex flex-col gap-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <label htmlFor="set-locale" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.settings.locale}
                      </label>
                      <select
                        id="set-locale"
                        value={draft.locale}
                        onChange={(e) => update('locale', e.target.value as Locale)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs"
                        style={inputStyle}
                      >
                        <option value="pt-BR">Português (pt-BR)</option>
                        <option value="en">English (en)</option>
                        <option value="es">Español (es)</option>
                        <option value="it">Italiano (it)</option>
                      </select>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label htmlFor="set-theme" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.settings.theme}
                      </label>
                      <select
                        id="set-theme"
                        value={draft.theme}
                        onChange={(e) => update('theme', e.target.value as ThemeMode)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs"
                        style={inputStyle}
                      >
                        <option value="system">{t.settings.themeOptions.system}</option>
                        <option value="dark">{t.settings.themeOptions.dark}</option>
                        <option value="light">{t.settings.themeOptions.light}</option>
                      </select>
                    </div>
                  </div>

                  <SwitchRow
                    id="set-auto-dnd"
                    label={t.settings.autoDndMeetings}
                    checked={draft.auto_dnd_meetings}
                    onCheckedChange={(checked) => update('auto_dnd_meetings', checked)}
                  />
                  <SwitchRow
                    id="set-tier3"
                    label={t.settings.tier3Overlay}
                    checked={draft.tier3_break_overlay}
                    onCheckedChange={(checked) => update('tier3_break_overlay', checked)}
                  />
                  <SwitchRow
                    id="set-widget-fade"
                    label={t.settings.widgetFadeIdle}
                    checked={draft.widget_fade_idle}
                    onCheckedChange={(checked) => update('widget_fade_idle', checked)}
                  />

                  <div
                    className="mt-1 flex flex-col gap-2 rounded-lg border p-3"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <span className="text-[10px] font-bold tracking-wider uppercase" style={{ color: 'var(--muted)' }}>
                      {t.settings.alertPreviewSection}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={onPreviewToast}
                        className="cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium"
                        style={{
                          backgroundColor: 'var(--surface-2)',
                          borderColor: 'var(--border-strong)',
                          color: 'var(--text)',
                        }}
                      >
                        {t.header.previewToast}
                      </button>
                      <button
                        type="button"
                        onClick={onPreviewCalmBreak}
                        className="cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium"
                        style={{
                          backgroundColor: 'var(--surface-2)',
                          borderColor: 'var(--border-strong)',
                          color: 'var(--text)',
                        }}
                      >
                        {t.header.previewCalmBreak}
                      </button>
                    </div>
                    {dndSuppressed ? (
                      <p className="text-[11px]" style={{ color: 'var(--amber-text)' }}>
                        {t.header.alertsSuppressedNote}
                      </p>
                    ) : null}
                  </div>

                  <div
                    className="mt-1 flex flex-col gap-2 rounded-lg border p-3"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <span className="text-[10px] font-bold tracking-wider uppercase" style={{ color: 'var(--muted)' }}>
                      {t.updates.sectionTitle}
                    </span>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        data-testid="check-updates-btn"
                        disabled={updateCheckQuery.isFetching}
                        onClick={() => void updateCheckQuery.refetch()}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium disabled:opacity-60"
                        style={{
                          backgroundColor: 'var(--surface-2)',
                          borderColor: 'var(--border-strong)',
                          color: 'var(--text)',
                        }}
                      >
                        <RefreshCw
                          size={12}
                          aria-hidden="true"
                          className={updateCheckQuery.isFetching ? 'animate-spin' : undefined}
                        />
                        {updateCheckQuery.isFetching ? t.updates.checking : t.updates.checkForUpdates}
                      </button>

                      {updateCheckQuery.data ? (
                        <div
                          data-testid="update-check-status"
                          className="flex flex-wrap items-center gap-2 text-xs"
                        >
                          {updateCheckQuery.data.status === 'update_available' ? (
                            <>
                              <span style={{ color: 'var(--emerald-text)' }} className="font-semibold">
                                {t.updates.available}: v{updateCheckQuery.data.latest_version}
                              </span>
                              {updateCheckQuery.data.release_url ? (
                                <a
                                  href={updateCheckQuery.data.release_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 underline"
                                  style={{ color: 'var(--focus-text)' }}
                                >
                                  {t.updates.downloadRelease}
                                  <ExternalLink size={11} aria-hidden="true" />
                                </a>
                              ) : null}
                            </>
                          ) : updateCheckQuery.data.status === 'up_to_date' ? (
                            <span style={{ color: 'var(--muted)' }}>
                              {t.updates.upToDate} (v{updateCheckQuery.data.current_version})
                            </span>
                          ) : (
                            <span style={{ color: 'var(--muted)' }}>{t.updates.unavailable}</span>
                          )}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div
                    data-testid="global-shortcuts-section"
                    className="mt-1 flex flex-col gap-2.5 rounded-lg border p-3"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-bold tracking-wider uppercase" style={{ color: 'var(--muted)' }}>
                        {t.settings.shortcuts.sectionTitle}
                      </span>
                      <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                        {t.settings.shortcuts.subtitle}
                      </p>
                      <p className="text-[10px]" style={{ color: 'var(--focus-text)' }}>
                        {t.settings.shortcuts.altGrHint}
                      </p>
                    </div>

                    {shortcutsDraft.length > 0 ? (
                      <div className="flex flex-col gap-2" data-testid="global-shortcuts-list">
                        {shortcutsDraft.map((item) => (
                          <div
                            key={item.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs"
                            style={{
                              backgroundColor: 'var(--surface-solid)',
                              borderColor: 'var(--border)',
                            }}
                          >
                            <label
                              htmlFor={`shortcut-input-${item.id}`}
                              className="min-w-[140px] flex-1 font-medium"
                            >
                              {item.label}
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                id={`shortcut-input-${item.id}`}
                                data-testid={`shortcut-input-${item.id}`}
                                type="text"
                                placeholder={t.settings.shortcuts.placeholder}
                                value={item.accelerator ?? ''}
                                onChange={(e) => {
                                  const nextVal = e.target.value;
                                  setShortcutsDraft((prev) =>
                                    prev.map((s) =>
                                      s.id === item.id
                                        ? { ...s, accelerator: nextVal || null }
                                        : s,
                                    ),
                                  );
                                }}
                                className="w-52 rounded-lg border px-2 py-1 font-mono text-[11px]"
                                style={inputStyle}
                              />
                              <Switch.Root
                                id={`shortcut-switch-${item.id}`}
                                aria-label={item.label}
                                checked={item.enabled}
                                onCheckedChange={(checked) => {
                                  setShortcutsDraft((prev) =>
                                    prev.map((s) =>
                                      s.id === item.id ? { ...s, enabled: checked } : s,
                                    ),
                                  );
                                }}
                                className="relative h-5 w-9 shrink-0 cursor-pointer rounded-full border transition"
                                style={{
                                  backgroundColor: item.enabled
                                    ? 'var(--focus)'
                                    : 'var(--surface-2)',
                                  borderColor: item.enabled
                                    ? 'var(--focus-border)'
                                    : 'var(--border-strong)',
                                }}
                              >
                                <Switch.Thumb
                                  className="block h-3.5 w-3.5 rounded-full bg-white transition-transform"
                                  style={{
                                    transform: item.enabled
                                      ? 'translateX(17px)'
                                      : 'translateX(2px)',
                                  }}
                                />
                              </Switch.Root>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {shortcutsFeedback ? (
                      <div
                        role={shortcutsFeedback.kind === 'error' ? 'alert' : 'status'}
                        data-testid="shortcuts-feedback"
                        className="rounded-lg border px-3 py-1.5 text-xs"
                        style={
                          shortcutsFeedback.kind === 'error'
                            ? {
                                backgroundColor: 'var(--danger-soft)',
                                borderColor: 'var(--danger-border)',
                                color: 'var(--danger-text)',
                              }
                            : {
                                backgroundColor: 'var(--emerald-soft)',
                                borderColor: 'var(--emerald-border)',
                                color: 'var(--emerald-text)',
                              }
                        }
                      >
                        {shortcutsFeedback.message}
                      </div>
                    ) : null}

                    <div className="flex justify-end">
                      <button
                        type="button"
                        data-testid="save-shortcuts-btn"
                        disabled={saveGlobalShortcutsMutation.isPending}
                        onClick={() => void handleSaveShortcuts()}
                        className="cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
                        style={{
                          backgroundColor: 'var(--emerald-soft)',
                          borderColor: 'var(--emerald-border)',
                          color: 'var(--emerald-text)',
                        }}
                      >
                        {t.settings.shortcuts.saveBtn}
                      </button>
                    </div>
                  </div>
                </Tabs.Content>

                <Tabs.Content value="backup" className="flex flex-col gap-3">
                  <div
                    className="flex items-start gap-2 rounded-xl border p-3 text-xs leading-relaxed"
                    style={{
                      backgroundColor: 'var(--emerald-soft)',
                      borderColor: 'var(--emerald-border)',
                      color: 'var(--emerald-text)',
                    }}
                  >
                    <ShieldCheck size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{t.settings.backup.securityBanner}</span>
                  </div>

                  <div
                    className="flex flex-col gap-2 rounded-xl border p-3"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <span className="text-xs font-semibold">{t.settings.backup.exportTitle}</span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={exportBackupMutation.isPending}
                        onClick={() => void handleExportBackup('full')}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                        style={{
                          backgroundColor: 'var(--focus)',
                          borderColor: 'var(--focus-border)',
                        }}
                      >
                        <Download size={13} aria-hidden="true" />
                        {t.settings.backup.exportFull}
                      </button>
                      <button
                        type="button"
                        disabled={exportBackupMutation.isPending}
                        onClick={() => void handleExportBackup('settings')}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
                        style={{
                          backgroundColor: 'var(--emerald-soft)',
                          borderColor: 'var(--emerald-border)',
                          color: 'var(--emerald-text)',
                        }}
                      >
                        <Download size={13} aria-hidden="true" />
                        {t.settings.backup.exportSettings}
                      </button>
                      <button
                        type="button"
                        disabled={exportBackupMutation.isPending}
                        onClick={() => void handleExportBackup('timecard')}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-60"
                        style={{
                          backgroundColor: 'var(--surface-2)',
                          borderColor: 'var(--border-strong)',
                          color: 'var(--text)',
                        }}
                      >
                        <Download size={13} aria-hidden="true" />
                        {t.settings.backup.exportTimecard}
                      </button>
                    </div>
                    <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
                      {t.settings.backup.exportHint}
                    </p>
                  </div>

                  <div
                    className="flex flex-col gap-2 rounded-xl border p-3"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <span className="text-xs font-semibold">{t.settings.backup.importTitle}</span>
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="flex min-w-[180px] flex-col gap-1">
                        <label
                          htmlFor="backup-import-mode"
                          className="text-[10px] font-semibold"
                          style={{ color: 'var(--muted)' }}
                        >
                          {t.settings.backup.importModeLabel}
                        </label>
                        <select
                          id="backup-import-mode"
                          value={importMode}
                          onChange={(e) => setImportMode(e.target.value as ImportMode)}
                          className="rounded-lg border px-2.5 py-1.5 text-xs"
                          style={inputStyle}
                        >
                          <option value="merge">{t.settings.backup.importMerge}</option>
                          <option value="replace">{t.settings.backup.importReplace}</option>
                        </select>
                      </div>

                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor="backup-file-input"
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold"
                          style={{
                            backgroundColor: 'var(--emerald-soft)',
                            borderColor: 'var(--emerald-border)',
                            color: 'var(--emerald-text)',
                          }}
                        >
                          <Upload size={13} aria-hidden="true" />
                          {t.settings.backup.chooseFile}
                        </label>
                        <input
                          id="backup-file-input"
                          data-testid="backup-file-input"
                          type="file"
                          accept=".json,application/json"
                          aria-label={t.settings.backup.chooseFile}
                          onChange={(e) => void handleImportFile(e)}
                          className="sr-only"
                        />
                      </div>
                    </div>
                  </div>

                  {backupFeedback ? (
                    <div
                      role={backupFeedback.kind === 'error' ? 'alert' : 'status'}
                      data-testid="backup-feedback"
                      className="rounded-lg border px-3 py-2 text-xs"
                      style={
                        backupFeedback.kind === 'error'
                          ? {
                              backgroundColor: 'var(--danger-soft)',
                              borderColor: 'var(--danger-border)',
                              color: 'var(--danger-text)',
                            }
                          : backupFeedback.kind === 'warning'
                            ? {
                                backgroundColor: 'var(--amber-soft)',
                                borderColor: 'var(--amber-border)',
                                color: 'var(--amber-text)',
                              }
                            : {
                                backgroundColor: 'var(--emerald-soft)',
                                borderColor: 'var(--emerald-border)',
                                color: 'var(--emerald-text)',
                              }
                      }
                    >
                      {backupFeedback.message}
                    </div>
                  ) : null}
                </Tabs.Content>
              </div>
            </Tabs.Root>

            <div className="flex items-center justify-between gap-2 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
              <div>
                {hasUnsavedChanges ? (
                  <span
                    data-testid="settings-unsaved-badge"
                    className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{
                      backgroundColor: 'var(--amber-soft)',
                      borderColor: 'var(--amber-border)',
                      color: 'var(--amber-text)',
                    }}
                  >
                    {t.settings.unsavedChanges}
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--surface-2)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  {t.settings.cancel}
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="cursor-pointer rounded-lg border px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--focus)',
                    borderColor: 'var(--focus-border)',
                  }}
                >
                  {t.settings.save}
                </button>
              </div>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
