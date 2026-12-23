import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Eye, Pencil } from 'lucide-react';
import type { WorkdayCellStatus, WorkdayMapDay } from '../api/cadenceClient';
import { useSetTrackingStartDate, useWorkdayMap } from '../hooks/useCadenceData';
import { formatMinutesHm, formatSignedMinutes, type Translations } from '../hooks/useI18n';

export interface WorkdayMapGridProps {
  yearMonth: string;
  todayDate: string;
  t: Translations;
  onChangeYearMonth?: (yearMonth: string) => void;
  onSelectViewDay?: (date: string) => void;
  onSelectAdjustDay?: (date: string) => void;
}

function shiftYearMonth(yearMonth: string, delta: number): string {
  const [yStr, mStr] = yearMonth.split('-');
  const y = Number(yStr) || 2026;
  const m = Number(mStr) || 1;
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
  const nextY = dt.getUTCFullYear();
  const nextM = String(dt.getUTCMonth() + 1).padStart(2, '0');
  return `${nextY}-${nextM}`;
}

function getStatusStyle(status: WorkdayCellStatus): {
  bg: string;
  border: string;
  color: string;
  dot: string;
} {
  switch (status) {
    case 'on_target':
      return {
        bg: 'var(--emerald-soft)',
        border: 'var(--emerald-border)',
        color: 'var(--emerald-text)',
        dot: 'var(--emerald)',
      };
    case 'overtime':
      return {
        bg: 'var(--amber-soft)',
        border: 'var(--amber-border)',
        color: 'var(--amber-text)',
        dot: 'var(--amber)',
      };
    case 'deficit':
    case 'missing_punch':
      return {
        bg: 'var(--danger-soft)',
        border: 'var(--danger-border)',
        color: 'var(--danger-text)',
        dot: 'var(--danger)',
      };
    case 'in_progress':
      return {
        bg: 'var(--focus-soft)',
        border: 'var(--focus-border)',
        color: 'var(--focus-text)',
        dot: 'var(--focus)',
      };
    case 'holiday':
    case 'vacation':
    case 'day_off':
      return {
        bg: 'var(--emerald-soft)',
        border: 'var(--border)',
        color: 'var(--emerald-text)',
        dot: 'var(--emerald)',
      };
    case 'half_day_off':
      return {
        bg: 'var(--amber-soft)',
        border: 'var(--amber-border)',
        color: 'var(--amber-text)',
        dot: 'var(--amber)',
      };
    case 'pre_tracking':
    case 'weekend':
    case 'future':
    default:
      return {
        bg: 'var(--surface-2)',
        border: 'var(--border)',
        color: 'var(--muted)',
        dot: 'var(--muted)',
      };
  }
}

const LEGEND_STATUSES: WorkdayCellStatus[] = [
  'on_target',
  'overtime',
  'deficit',
  'in_progress',
  'missing_punch',
  'holiday',
  'vacation',
  'half_day_off',
  'pre_tracking',
];

export function WorkdayMapGrid({
  yearMonth,
  todayDate,
  t,
  onChangeYearMonth,
  onSelectViewDay,
  onSelectAdjustDay,
}: WorkdayMapGridProps) {
  const mapQuery = useWorkdayMap(yearMonth, true);
  const setTrackingStart = useSetTrackingStartDate();
  const [selectedDay, setSelectedDay] = useState<WorkdayMapDay | null>(null);

  const data = mapQuery.data;
  const days = data?.days ?? [];
  const leadingEmpty = Math.max(0, (days[0]?.weekday ?? 1) - 1);

  const activeSelectedDay =
    selectedDay && days.some((d) => d.workday_date === selectedDay.workday_date)
      ? (days.find((d) => d.workday_date === selectedDay.workday_date) ?? null)
      : null;

  return (
    <div data-testid="workday-map-grid" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {onChangeYearMonth ? (
            <>
              <button
                type="button"
                aria-label={t.workdayMap.prevMonth}
                onClick={() => onChangeYearMonth(shiftYearMonth(yearMonth, -1))}
                className="inline-flex cursor-pointer items-center justify-center rounded-lg border p-1.5"
                style={{
                  backgroundColor: 'var(--surface-2)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                <ChevronLeft size={14} aria-hidden="true" />
              </button>
              <span className="min-w-[84px] text-center text-xs font-bold tabular-nums">
                {yearMonth}
              </span>
              <button
                type="button"
                aria-label={t.workdayMap.nextMonth}
                onClick={() => onChangeYearMonth(shiftYearMonth(yearMonth, 1))}
                className="inline-flex cursor-pointer items-center justify-center rounded-lg border p-1.5"
                style={{
                  backgroundColor: 'var(--surface-2)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold tabular-nums">
              <CalendarDays size={13} aria-hidden="true" style={{ color: 'var(--focus-text)' }} />
              {t.workdayMap.title} · {yearMonth}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="workday-map-journey-start"
            className="text-[11px] font-semibold"
            style={{ color: 'var(--muted)' }}
          >
            {t.workdayMap.journeyStartDate}
          </label>
          <input
            id="workday-map-journey-start"
            data-testid="journey-start-date-input"
            type="date"
            value={data?.tracking_start_date ?? data?.effective_start_date ?? ''}
            onChange={(e) => {
              const nextVal = e.target.value.trim();
              setTrackingStart.mutate(nextVal || null);
            }}
            className="rounded-lg border px-2 py-1 text-xs tabular-nums"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text)',
            }}
          />
        </div>
      </div>

      {mapQuery.isLoading || !data ? (
        <div className="py-6 text-center text-xs" style={{ color: 'var(--muted)' }}>
          {t.common.loading}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div
              className="rounded-xl border px-3 py-2"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--muted)' }}>
                {t.workdayMap.workedDays}
              </div>
              <div className="mt-0.5 text-sm font-bold tabular-nums" data-testid="map-worked-days">
                {data.worked_days}
              </div>
            </div>
            <div
              className="rounded-xl border px-3 py-2"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--muted)' }}>
                {t.workdayMap.missingPunches}
              </div>
              <div
                className="mt-0.5 text-sm font-bold tabular-nums"
                data-testid="map-missing-days"
                style={{ color: data.missing_punch_days > 0 ? 'var(--danger-text)' : 'var(--text)' }}
              >
                {data.missing_punch_days}
              </div>
            </div>
            <div
              className="rounded-xl border px-3 py-2"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--muted)' }}>
                {t.workdayMap.timeOffDays}
              </div>
              <div className="mt-0.5 text-sm font-bold tabular-nums">{data.time_off_days}</div>
            </div>
            <div
              className="rounded-xl border px-3 py-2"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--muted)' }}>
                {t.workdayMap.monthBalance}
              </div>
              <div
                className="mt-0.5 text-sm font-bold tabular-nums"
                style={{
                  color:
                    data.month_balance_min > 0
                      ? 'var(--amber-text)'
                      : data.month_balance_min < 0
                        ? 'var(--danger-text)'
                        : 'var(--emerald-text)',
                }}
              >
                {formatSignedMinutes(data.month_balance_min)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase" style={{ color: 'var(--muted)' }}>
            {t.workdayMap.weekdays.map((dayName) => (
              <div key={dayName} className="py-1">
                {dayName}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5" role="grid" aria-label={t.workdayMap.title}>
            {Array.from({ length: leadingEmpty }).map((_, idx) => (
              <div key={`empty-${idx}`} aria-hidden="true" />
            ))}
            {days.map((day) => {
              const style = getStatusStyle(day.status);
              const isSelected = activeSelectedDay?.workday_date === day.workday_date;
              const isTodayCell = day.workday_date === todayDate;
              return (
                <button
                  key={day.workday_date}
                  type="button"
                  data-testid={`workday-cell-${day.workday_date}`}
                  data-status={day.status}
                  aria-label={`${day.workday_date} — ${t.workdayMap.statuses[day.status]}`}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedDay(day)}
                  className="flex cursor-pointer flex-col items-start justify-between rounded-xl border p-2 text-left transition hover:opacity-90"
                  style={{
                    backgroundColor: style.bg,
                    borderColor: isSelected
                      ? 'var(--focus)'
                      : isTodayCell
                        ? 'var(--focus-border)'
                        : style.border,
                    color: style.color,
                    boxShadow: isSelected ? '0 0 0 1px var(--focus)' : undefined,
                    minHeight: '58px',
                  }}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="text-xs font-bold tabular-nums">{day.day_of_month}</span>
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: style.dot }}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="w-full truncate text-[9px] font-semibold">
                    {day.worked_min > 0
                      ? formatMinutesHm(day.worked_min)
                      : (day.label ?? t.workdayMap.statuses[day.status])}
                  </div>
                </button>
              );
            })}
          </div>

          {activeSelectedDay ? (
            <div
              data-testid="workday-map-day-actions"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <strong className="tabular-nums">{activeSelectedDay.workday_date}</strong>
                <span
                  className="rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                  style={{
                    backgroundColor: getStatusStyle(activeSelectedDay.status).bg,
                    borderColor: getStatusStyle(activeSelectedDay.status).border,
                    color: getStatusStyle(activeSelectedDay.status).color,
                  }}
                >
                  {t.workdayMap.statuses[activeSelectedDay.status]}
                </span>
                {activeSelectedDay.worked_min > 0 ? (
                  <span className="text-[11px] tabular-nums" style={{ color: 'var(--muted)' }}>
                    {formatMinutesHm(activeSelectedDay.worked_min)} (
                    {formatSignedMinutes(activeSelectedDay.balance_min)})
                  </span>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {onSelectViewDay ? (
                  <button
                    type="button"
                    data-testid="workday-map-view-day-btn"
                    onClick={() => onSelectViewDay(activeSelectedDay.workday_date)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold"
                    style={{
                      backgroundColor: 'var(--focus-soft)',
                      borderColor: 'var(--focus-border)',
                      color: 'var(--focus-text)',
                    }}
                  >
                    <Eye size={11} aria-hidden="true" />
                    {t.workdayMap.viewDay}
                  </button>
                ) : null}
                {onSelectAdjustDay && activeSelectedDay.workday_date <= todayDate ? (
                  <button
                    type="button"
                    data-testid="workday-map-adjust-day-btn"
                    onClick={() => onSelectAdjustDay(activeSelectedDay.workday_date)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold"
                    style={{
                      backgroundColor: 'var(--surface-2)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text)',
                    }}
                  >
                    <Pencil size={11} aria-hidden="true" />
                    {t.workdayMap.adjustPunches}
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2 pt-1 text-[10px]" style={{ color: 'var(--muted)' }}>
            {LEGEND_STATUSES.map((status) => {
              const s = getStatusStyle(status);
              return (
                <span key={status} className="inline-flex items-center gap-1">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: s.dot }}
                    aria-hidden="true"
                  />
                  {t.workdayMap.statuses[status]}
                </span>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
