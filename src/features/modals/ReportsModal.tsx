import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Tabs from '@radix-ui/react-tabs';
import { CalendarOff, Copy, Download, Pencil, X } from 'lucide-react';
import { triggerBlobDownload } from '../../components/downloadHelper';
import { WorkdayMapGrid } from '../WorkdayMapGrid';
import { AdjustTimecardModal } from './AdjustTimecardModal';
import {
  useDailyReport,
  useExportReport,
  useMonthlyReport,
} from '../../hooks/useCadenceData';
import {
  formatMinutesHm,
  formatSignedMinutes,
  type Translations,
} from '../../hooks/useI18n';

export type ReportsTab = 'daily' | 'monthly';

export interface ReportsModalProps {
  open: boolean;
  initialTab?: ReportsTab;
  workdayDate: string;
  t: Translations;
  onClose: () => void;
}

const inputStyle = {
  backgroundColor: 'var(--bg)',
  borderColor: 'var(--border-strong)',
  color: 'var(--text)',
};

function balanceColorVar(balanceMin: number): string {
  if (balanceMin === 0) return 'var(--emerald-text)';
  if (balanceMin > 0) return 'var(--amber-text)';
  return 'var(--danger-text)';
}

function balanceLabel(balanceMin: number, t: Translations): string {
  if (balanceMin === 0) return t.reports.onTarget;
  if (balanceMin > 0) return t.reports.overtime;
  return t.reports.deficit;
}

export function ReportsModal({
  open,
  initialTab = 'daily',
  workdayDate,
  t,
  onClose,
}: ReportsModalProps) {
  const [activeTab, setActiveTab] = useState<ReportsTab>(initialTab);
  const [selectedDate, setSelectedDate] = useState(workdayDate);
  const [selectedMonth, setSelectedMonth] = useState(workdayDate.slice(0, 7));
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; message: string } | null>(null);
  const [adjustOpen, setAdjustOpen] = useState(false);

  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setActiveTab(initialTab);
      setSelectedDate(workdayDate);
      setSelectedMonth(workdayDate.slice(0, 7));
      setFeedback(null);
    }
    wasOpenRef.current = open;
  }, [open, initialTab, workdayDate]);

  const dailyQuery = useDailyReport(selectedDate, open && activeTab === 'daily');
  const monthlyQuery = useMonthlyReport(selectedMonth, open && activeTab === 'monthly');
  const exportMutation = useExportReport();

  const handleExportCsv = async () => {
    setFeedback(null);
    try {
      const target = activeTab === 'daily' ? selectedDate : selectedMonth;
      const payload = await exportMutation.mutateAsync({
        scope: activeTab,
        target,
        format: 'csv',
      });
      triggerBlobDownload(payload.filename, payload.mime_type, payload.content);
      setFeedback({
        kind: 'ok',
        message: `${t.reports.csvExported} ${payload.filename}`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        message: err instanceof Error ? err.message : t.reports.exportError,
      });
    }
  };

  const handleCopyMarkdown = async () => {
    setFeedback(null);
    try {
      const target = activeTab === 'daily' ? selectedDate : selectedMonth;
      const payload = await exportMutation.mutateAsync({
        scope: activeTab,
        target,
        format: 'markdown',
      });
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(payload.content);
          setFeedback({ kind: 'ok', message: t.reports.mdCopied });
        } catch {
          setFeedback({ kind: 'ok', message: t.reports.mdFallback });
        }
      } else {
        setFeedback({ kind: 'ok', message: t.reports.mdFallback });
      }
    } catch (err) {
      setFeedback({
        kind: 'error',
        message: err instanceof Error ? err.message : t.reports.exportError,
      });
    }
  };

  const daily = dailyQuery.data;
  const monthly = monthlyQuery.data;

  const dailySplitTotal = daily
    ? Math.max(
        1,
        daily.split.focus_min +
          daily.split.meeting_min +
          daily.split.triage_min +
          daily.split.wellness_min,
      )
    : 1;

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-[100] backdrop-blur-sm"
          style={{ backgroundColor: 'var(--backdrop)' }}
        />
        <Dialog.Content className="cadence-solid fixed top-1/2 left-1/2 z-[110] flex max-h-[88vh] w-[760px] max-w-[95vw] -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Dialog.Title className="text-base font-semibold">{t.reports.title}</Dialog.Title>
                <span
                  className="rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                  style={{
                    backgroundColor: 'var(--surface-2)',
                    borderColor: 'var(--border)',
                    color: 'var(--muted)',
                  }}
                >
                  {t.reports.badge}
                </span>
              </div>
              <Dialog.Description className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                {t.reports.description}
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

          <Tabs.Root
            value={activeTab}
            onValueChange={(value) => {
              setActiveTab(value as ReportsTab);
              setFeedback(null);
            }}
            className="mt-4 flex min-h-0 flex-1 flex-col gap-3"
          >
            <Tabs.List
              className="grid grid-cols-2 gap-1 rounded-xl border p-1"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              {(['daily', 'monthly'] as const).map((tabKey) => {
                const isActive = activeTab === tabKey;
                return (
                  <Tabs.Trigger
                    key={tabKey}
                    value={tabKey}
                    className="cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition"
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
                    {t.reports.tabs[tabKey]}
                  </Tabs.Trigger>
                );
              })}
            </Tabs.List>

            <div className="min-h-0 flex-1 overflow-y-auto pr-1">
              <Tabs.Content value="daily" className="flex flex-col gap-3">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="rep-daily-date"
                        className="text-[11px] font-semibold"
                        style={{ color: 'var(--muted)' }}
                      >
                        {t.reports.selectDate}
                      </label>
                      <input
                        id="rep-daily-date"
                        type="date"
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                        style={inputStyle}
                      />
                    </div>
                    <button
                      type="button"
                      data-testid="reports-adjust-btn"
                      onClick={() => setAdjustOpen(true)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium"
                      style={{
                        backgroundColor: 'var(--surface-2)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text)',
                      }}
                    >
                      <Pencil size={12} aria-hidden="true" />
                      {t.adjustTimecard.button}
                    </button>
                  </div>
                  {daily ? (
                    <div className="text-right text-xs tabular-nums" style={{ color: 'var(--muted)' }}>
                      {t.reports.clockRange}:{' '}
                      <strong style={{ color: 'var(--text)' }}>{daily.clock_range}</strong>
                    </div>
                  ) : null}
                </div>

                {dailyQuery.isLoading ? (
                  <div className="py-8 text-center text-xs" style={{ color: 'var(--muted)' }}>
                    {t.common.loading}
                  </div>
                ) : !daily || (!daily.has_data && daily.activities.length === 0) ? (
                  <div
                    data-testid="reports-empty-state"
                    className="flex flex-col items-center gap-2 rounded-xl border p-8 text-center"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    {daily?.is_holiday ? (
                      <div
                        className="mb-1 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold"
                        style={{
                          backgroundColor: 'var(--emerald-soft)',
                          borderColor: 'var(--emerald-border)',
                          color: 'var(--emerald-text)',
                        }}
                      >
                        <CalendarOff size={13} aria-hidden="true" />
                        {t.reports.holidayRowPrefix} — {daily.holiday_name ?? ''} ({t.reports.holidayZeroTarget})
                      </div>
                    ) : null}
                    <strong className="text-sm font-semibold">{t.reports.emptyTitle}</strong>
                    <p className="max-w-md text-xs" style={{ color: 'var(--muted)' }}>
                      {t.reports.emptyBody}
                    </p>
                  </div>
                ) : (
                  <>
                    {daily.is_holiday ? (
                      <div
                        className="flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium"
                        style={{
                          backgroundColor: 'var(--emerald-soft)',
                          borderColor: 'var(--emerald-border)',
                          color: 'var(--emerald-text)',
                        }}
                      >
                        <CalendarOff size={14} aria-hidden="true" />
                        <span>
                          {t.reports.holidayRowPrefix} — {daily.holiday_name ?? ''} ({t.reports.holidayZeroTarget})
                        </span>
                      </div>
                    ) : null}

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <div
                        className="flex flex-col gap-0.5 rounded-xl border p-3"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <span className="text-[10px] font-semibold tracking-wider uppercase" style={{ color: 'var(--muted)' }}>
                          {t.reports.workedTarget}
                        </span>
                        <span className="text-sm font-bold tabular-nums">
                          {formatMinutesHm(daily.worked_min)}
                        </span>
                        <span className="text-[10px] tabular-nums" style={{ color: 'var(--muted)' }}>
                          / {formatMinutesHm(daily.target_work_min)}
                        </span>
                      </div>

                      <div
                        className="flex flex-col gap-0.5 rounded-xl border p-3"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <span className="text-[10px] font-semibold tracking-wider uppercase" style={{ color: 'var(--muted)' }}>
                          {t.reports.balance}
                        </span>
                        <span
                          className="text-sm font-bold tabular-nums"
                          style={{ color: balanceColorVar(daily.balance_min) }}
                        >
                          {formatSignedMinutes(daily.balance_min)}
                        </span>
                        <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
                          {balanceLabel(daily.balance_min, t)}
                        </span>
                      </div>

                      <div
                        className="flex flex-col gap-0.5 rounded-xl border p-3"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <span className="text-[10px] font-semibold tracking-wider uppercase" style={{ color: 'var(--muted)' }}>
                          {t.reports.lunchDuration}
                        </span>
                        <span className="text-sm font-bold tabular-nums">
                          {daily.lunch_actual_min > 0 ? `${daily.lunch_actual_min}m` : '—'}
                        </span>
                        <span
                          className="text-[10px] tabular-nums"
                          style={{
                            color:
                              daily.lunch_delta_min > 0 ? 'var(--amber-text)' : 'var(--muted)',
                          }}
                        >
                          {daily.lunch_delta_min > 0
                            ? `+${daily.lunch_delta_min}m ${t.reports.lunchOverrun}`
                            : `${t.reports.lunchAllowance}: ${daily.lunch_allowance_min}m`}
                        </span>
                      </div>

                      <div
                        className="flex flex-col gap-0.5 rounded-xl border p-3"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <span className="text-[10px] font-semibold tracking-wider uppercase" style={{ color: 'var(--muted)' }}>
                          {t.reports.wellnessAdherence}
                        </span>
                        <span
                          className="text-sm font-bold tabular-nums"
                          style={{ color: 'var(--emerald-text)' }}
                        >
                          {daily.wellness_pct}%
                        </span>
                        <span className="text-[10px] tabular-nums" style={{ color: 'var(--muted)' }}>
                          {daily.pomodoros_done} {t.reports.pomodoros}
                        </span>
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                        {t.reports.timeDistribution}
                      </div>
                      <div
                        role="img"
                        aria-label={`${t.reports.timeDistribution}: ${t.reports.categories.focus} ${formatMinutesHm(daily.split.focus_min)}, ${t.reports.categories.meeting} ${formatMinutesHm(daily.split.meeting_min)}, ${t.reports.categories.triage} ${formatMinutesHm(daily.split.triage_min)}, ${t.reports.categories.wellness} ${formatMinutesHm(daily.split.wellness_min)}`}
                        className="flex h-2.5 overflow-hidden rounded-full"
                        style={{ backgroundColor: 'var(--surface-2)' }}
                      >
                        <div
                          style={{
                            width: `${(daily.split.focus_min / dailySplitTotal) * 100}%`,
                            backgroundColor: 'var(--focus)',
                          }}
                        />
                        <div
                          style={{
                            width: `${(daily.split.meeting_min / dailySplitTotal) * 100}%`,
                            backgroundColor: 'var(--amber)',
                          }}
                        />
                        <div
                          style={{
                            width: `${(daily.split.triage_min / dailySplitTotal) * 100}%`,
                            backgroundColor: 'var(--triage)',
                          }}
                        />
                        <div
                          style={{
                            width: `${(daily.split.wellness_min / dailySplitTotal) * 100}%`,
                            backgroundColor: 'var(--emerald)',
                          }}
                        />
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-3 text-[11px]" style={{ color: 'var(--muted)' }}>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--focus)' }} aria-hidden="true" />
                          {t.reports.categories.focus}: {formatMinutesHm(daily.split.focus_min)}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--amber)' }} aria-hidden="true" />
                          {t.reports.categories.meeting}: {formatMinutesHm(daily.split.meeting_min)}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--triage)' }} aria-hidden="true" />
                          {t.reports.categories.triage}: {formatMinutesHm(daily.split.triage_min)}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--emerald)' }} aria-hidden="true" />
                          {t.reports.categories.wellness}: {formatMinutesHm(daily.split.wellness_min)}
                        </span>
                      </div>
                    </div>

                    <div
                      className="rounded-xl border p-3"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      <WorkdayMapGrid
                        yearMonth={selectedMonth}
                        todayDate={workdayDate}
                        t={t}
                        onSelectViewDay={(date) => {
                          setSelectedDate(date);
                          setActiveTab('daily');
                        }}
                        onSelectAdjustDay={(date) => {
                          setSelectedDate(date);
                          setAdjustOpen(true);
                        }}
                      />
                    </div>

                    <div
                      className="max-h-56 overflow-y-auto rounded-xl border"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr
                            className="sticky top-0 text-left text-[10px] tracking-wider uppercase"
                            style={{
                              backgroundColor: 'var(--surface-solid)',
                              color: 'var(--muted)',
                              borderBottom: '1px solid var(--border)',
                            }}
                          >
                            <th className="px-3 py-2">{t.reports.activityCols.time}</th>
                            <th className="px-3 py-2">{t.reports.activityCols.activity}</th>
                            <th className="px-3 py-2">{t.reports.activityCols.category}</th>
                            <th className="px-3 py-2">{t.reports.activityCols.status}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {daily.activities.map((row, idx) => (
                            <tr
                              key={`${row.time}-${row.title}-${idx}`}
                              style={{ borderBottom: '1px solid var(--border)' }}
                            >
                              <td className="px-3 py-2 tabular-nums">{row.time}</td>
                              <td className="px-3 py-2 font-medium">{row.title}</td>
                              <td className="px-3 py-2">
                                <span
                                  className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase"
                                  style={{
                                    backgroundColor: 'var(--surface-2)',
                                    color: 'var(--muted)',
                                  }}
                                >
                                  {t.reports.categories[row.category]}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-[11px]" style={{ color: 'var(--muted)' }}>
                                {t.timeline.blockStatuses[row.status]}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </Tabs.Content>

              <Tabs.Content value="monthly" className="flex flex-col gap-3">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="rep-monthly-input"
                      className="text-[11px] font-semibold"
                      style={{ color: 'var(--muted)' }}
                    >
                      {t.reports.selectMonth}
                    </label>
                    <input
                      id="rep-monthly-input"
                      type="month"
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(e.target.value)}
                      className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                      style={inputStyle}
                    />
                  </div>
                  {monthly ? (
                    <div className="text-xs tabular-nums" style={{ color: 'var(--muted)' }}>
                      {monthly.workdays_tracked} d {t.reports.trackedSummary} ·{' '}
                      {monthly.holidays_count} {t.reports.holidaysLabel}
                    </div>
                  ) : null}
                </div>

                {monthlyQuery.isLoading || !monthly ? (
                  <div className="py-8 text-center text-xs" style={{ color: 'var(--muted)' }}>
                    {t.common.loading}
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <div
                        className="flex flex-col gap-0.5 rounded-xl border p-3"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <span className="text-[10px] font-semibold tracking-wider uppercase" style={{ color: 'var(--muted)' }}>
                          {t.reports.totalWorked}
                        </span>
                        <span className="text-sm font-bold tabular-nums">
                          {formatMinutesHm(monthly.total_worked_min)}
                        </span>
                        <span className="text-[10px] tabular-nums" style={{ color: 'var(--muted)' }}>
                          / {formatMinutesHm(monthly.total_target_min)}
                        </span>
                      </div>

                      <div
                        className="flex flex-col gap-0.5 rounded-xl border p-3"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <span className="text-[10px] font-semibold tracking-wider uppercase" style={{ color: 'var(--muted)' }}>
                          {t.reports.hourBank}
                        </span>
                        <span
                          className="text-sm font-bold tabular-nums"
                          style={{ color: balanceColorVar(monthly.hour_bank_min) }}
                        >
                          {formatSignedMinutes(monthly.hour_bank_min)}
                        </span>
                        <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
                          {balanceLabel(monthly.hour_bank_min, t)}
                        </span>
                      </div>

                      <div
                        className="flex flex-col gap-0.5 rounded-xl border p-3"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <span className="text-[10px] font-semibold tracking-wider uppercase" style={{ color: 'var(--muted)' }}>
                          {t.reports.pomodoros}
                        </span>
                        <span className="text-sm font-bold tabular-nums">
                          {monthly.total_pomodoros}
                        </span>
                        <span className="text-[10px] tabular-nums" style={{ color: 'var(--muted)' }}>
                          {(
                            monthly.total_pomodoros / Math.max(1, monthly.workdays_tracked)
                          ).toFixed(1)}{' '}
                          {t.reports.perDay}
                        </span>
                      </div>

                      <div
                        className="flex flex-col gap-0.5 rounded-xl border p-3"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                      >
                        <span className="text-[10px] font-semibold tracking-wider uppercase" style={{ color: 'var(--muted)' }}>
                          {t.reports.avgWellness}
                        </span>
                        <span
                          className="text-sm font-bold tabular-nums"
                          style={{ color: 'var(--emerald-text)' }}
                        >
                          {monthly.avg_wellness_pct}%
                        </span>
                        <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
                          {t.health.water} + {t.health.stretch}
                        </span>
                      </div>
                    </div>

                    <div
                      className="rounded-xl border p-3"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      <WorkdayMapGrid
                        yearMonth={selectedMonth}
                        todayDate={workdayDate}
                        t={t}
                        onSelectViewDay={(date) => {
                          setSelectedDate(date);
                          setActiveTab('daily');
                        }}
                        onSelectAdjustDay={(date) => {
                          setSelectedDate(date);
                          setAdjustOpen(true);
                        }}
                      />
                    </div>

                    <div
                      className="max-h-56 overflow-y-auto rounded-xl border"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                    >
                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr
                            className="sticky top-0 text-left text-[10px] tracking-wider uppercase"
                            style={{
                              backgroundColor: 'var(--surface-solid)',
                              color: 'var(--muted)',
                              borderBottom: '1px solid var(--border)',
                            }}
                          >
                            <th className="px-3 py-2">{t.reports.timesheetCols.date}</th>
                            <th className="px-3 py-2">{t.reports.timesheetCols.clockRange}</th>
                            <th className="px-3 py-2">{t.reports.timesheetCols.lunch}</th>
                            <th className="px-3 py-2">{t.reports.timesheetCols.worked}</th>
                            <th className="px-3 py-2">{t.reports.timesheetCols.balance}</th>
                            <th className="px-3 py-2">{t.reports.timesheetCols.pomos}</th>
                            <th className="px-3 py-2">{t.reports.timesheetCols.wellness}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {monthly.rows.map((row) =>
                            row.is_holiday ? (
                              <tr
                                key={row.workday_date}
                                data-holiday="true"
                                style={{
                                  backgroundColor: 'var(--emerald-soft)',
                                  color: 'var(--emerald-text)',
                                  borderBottom: '1px solid var(--border)',
                                }}
                              >
                                <td className="px-3 py-2 font-semibold tabular-nums">
                                  {row.workday_date}
                                </td>
                                <td colSpan={6} className="px-3 py-2 font-medium">
                                  {t.reports.holidayRowPrefix} — {row.holiday_name ?? ''} (
                                  {t.reports.holidayZeroTarget})
                                </td>
                              </tr>
                            ) : (
                              <tr
                                key={row.workday_date}
                                style={{ borderBottom: '1px solid var(--border)' }}
                              >
                                <td className="px-3 py-2 font-semibold tabular-nums">
                                  {row.workday_date}
                                  {row.workday_date === workdayDate ? (
                                    <span
                                      className="ml-1.5 rounded px-1 py-0.5 text-[9px] font-bold"
                                      style={{
                                        backgroundColor: 'var(--focus-soft)',
                                        color: 'var(--focus-text)',
                                      }}
                                    >
                                      {t.reports.liveTag}
                                    </span>
                                  ) : null}
                                </td>
                                <td className="px-3 py-2 tabular-nums">{row.clock_range}</td>
                                <td className="px-3 py-2 tabular-nums">
                                  {row.lunch_actual_min > 0 ? `${row.lunch_actual_min}m` : '—'}
                                  {row.lunch_delta_min > 0 ? (
                                    <span
                                      className="ml-1 text-[10px]"
                                      style={{ color: 'var(--amber-text)' }}
                                    >
                                      (+{row.lunch_delta_min}m)
                                    </span>
                                  ) : null}
                                </td>
                                <td className="px-3 py-2 tabular-nums">
                                  {formatMinutesHm(row.worked_min)}
                                </td>
                                <td
                                  className="px-3 py-2 font-semibold tabular-nums"
                                  style={{ color: balanceColorVar(row.balance_min) }}
                                >
                                  {formatSignedMinutes(row.balance_min)}
                                </td>
                                <td className="px-3 py-2 tabular-nums">{row.pomodoros_done}</td>
                                <td className="px-3 py-2 tabular-nums">{row.wellness_pct}%</td>
                              </tr>
                            ),
                          )}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </Tabs.Content>
            </div>
          </Tabs.Root>

          {feedback ? (
            <div
              role={feedback.kind === 'error' ? 'alert' : 'status'}
              data-testid="reports-feedback"
              className="mt-3 rounded-lg border px-3 py-2 text-xs"
              style={
                feedback.kind === 'error'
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
              {feedback.message}
            </div>
          ) : null}

          <div
            className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={exportMutation.isPending}
                onClick={() => void handleExportCsv()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--emerald-soft)',
                  borderColor: 'var(--emerald-border)',
                  color: 'var(--emerald-text)',
                }}
              >
                <Download size={13} aria-hidden="true" />
                {t.reports.exportCsv}
              </button>
              <button
                type="button"
                disabled={exportMutation.isPending}
                onClick={() => void handleCopyMarkdown()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--surface-2)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text)',
                }}
              >
                <Copy size={13} aria-hidden="true" />
                {t.reports.copyMarkdown}
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg border px-4 py-1.5 text-xs font-semibold text-white"
              style={{
                backgroundColor: 'var(--focus)',
                borderColor: 'var(--focus-border)',
              }}
            >
              {t.reports.close}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
      <AdjustTimecardModal
        open={adjustOpen}
        initialDate={selectedDate}
        maxDate={workdayDate}
        t={t}
        onClose={() => setAdjustOpen(false)}
      />
    </Dialog.Root>
  );
}
