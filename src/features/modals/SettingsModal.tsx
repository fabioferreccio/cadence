import { useEffect, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Switch from '@radix-ui/react-switch';
import * as Tabs from '@radix-ui/react-tabs';
import { X } from 'lucide-react';
import type { Locale, ThemeMode, WorkdaySettings } from '../../api/cadenceClient';
import type { Translations } from '../../hooks/useI18n';

export type SettingsTab = 'workday' | 'wellness' | 'desktop';

export interface SettingsModalProps {
  open: boolean;
  initialTab: SettingsTab;
  settings: WorkdaySettings;
  isPending: boolean;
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

export function SettingsModal({
  open,
  initialTab,
  settings,
  isPending,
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

  useEffect(() => {
    if (open) {
      setDraft(settings);
      setNumDraft(toNumberDraft(settings));
      setActiveTab(initialTab);
    }
  }, [open, settings, initialTab]);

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

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-[100] backdrop-blur-sm"
          style={{ backgroundColor: 'var(--backdrop)' }}
        />
        <Dialog.Content className="cadence-solid fixed top-1/2 left-1/2 z-[110] flex max-h-[88vh] w-[540px] max-w-[95vw] -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl p-5">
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
              value={activeTab}
              onValueChange={(value) => setActiveTab(value as SettingsTab)}
              className="flex min-h-0 flex-1 flex-col gap-3"
            >
              <Tabs.List
                className="grid grid-cols-3 gap-1 rounded-xl border p-1"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
              >
                {(['workday', 'wellness', 'desktop'] as const).map((tabKey) => {
                  const isActive = activeTab === tabKey;
                  return (
                    <Tabs.Trigger
                      key={tabKey}
                      value={tabKey}
                      className="cursor-pointer rounded-lg px-2 py-1.5 text-xs font-semibold transition"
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
                      {t.settings.tabs[tabKey]}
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
                      <input
                        id="set-start"
                        type="time"
                        value={draft.start_time}
                        onChange={(e) => update('start_time', e.target.value)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                        style={inputStyle}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="set-end" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.settings.endTime}
                      </label>
                      <input
                        id="set-end"
                        type="time"
                        value={draft.end_time}
                        onChange={(e) => update('end_time', e.target.value)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                        style={inputStyle}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="set-workdays" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.settings.workdays}
                      </label>
                      <input
                        id="set-workdays"
                        type="text"
                        value={draft.workdays_csv}
                        onChange={(e) => update('workdays_csv', e.target.value)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                        style={inputStyle}
                      />
                    </div>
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
                      <input
                        id="set-lunch-time"
                        type="time"
                        value={draft.lunch_time}
                        onChange={(e) => update('lunch_time', e.target.value)}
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
                      <input
                        id="set-coffee-time"
                        type="time"
                        value={draft.coffee_time}
                        onChange={(e) => update('coffee_time', e.target.value)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                        style={inputStyle}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="set-snack-time" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.settings.snackTime}
                      </label>
                      <input
                        id="set-snack-time"
                        type="time"
                        value={draft.snack_time}
                        onChange={(e) => update('snack_time', e.target.value)}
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
                      <label htmlFor="set-country" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.settings.countryCode}
                      </label>
                      <input
                        id="set-country"
                        type="text"
                        maxLength={2}
                        value={draft.country_code}
                        onChange={(e) => update('country_code', e.target.value.toUpperCase())}
                        className="rounded-lg border px-2.5 py-1.5 text-xs uppercase"
                        style={inputStyle}
                      />
                    </div>
                  </div>
                  <p className="-mt-1 text-[10px]" style={{ color: 'var(--muted)' }}>
                    {t.settings.countryHint}
                  </p>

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
                  </div>
                </Tabs.Content>
              </div>
            </Tabs.Root>

            <div className="flex justify-end gap-2 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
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
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
