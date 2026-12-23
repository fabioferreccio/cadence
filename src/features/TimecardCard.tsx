import { CalendarDays, Pencil, RotateCcw } from 'lucide-react';
import type { Locale, TimecardPunch, WorkdaySession } from '../api/cadenceClient';
import {
  formatMinutesHm,
  formatSignedMinutes,
  formatTimeFromIso,
  type Translations,
} from '../hooks/useI18n';

export interface TimecardCardProps {
  session: WorkdaySession;
  lunchAllowanceMin: number;
  locale: Locale;
  isPending: boolean;
  isToday?: boolean;
  todayDate?: string;
  cumulativeBalanceMin?: number;
  t: Translations;
  onPunch: (punch: TimecardPunch) => void;
  onOpenAdjust?: () => void;
  onOpenWorkdayMap?: () => void;
  onReturnToToday?: () => void;
}

export function TimecardCard({
  session,
  lunchAllowanceMin,
  locale,
  isPending,
  isToday = true,
  todayDate,
  cumulativeBalanceMin,
  t,
  onPunch,
  onOpenAdjust,
  onOpenWorkdayMap,
  onReturnToToday,
}: TimecardCardProps) {
  const statusStyles = {
    not_started: {
      color: 'var(--muted)',
      bg: 'var(--surface-2)',
      border: 'var(--border-strong)',
    },
    working: {
      color: 'var(--emerald-text)',
      bg: 'var(--emerald-soft)',
      border: 'var(--emerald-border)',
    },
    lunch: {
      color: 'var(--amber-text)',
      bg: 'var(--amber-soft)',
      border: 'var(--amber-border)',
    },
    ended: {
      color: 'var(--focus-text)',
      bg: 'var(--focus-soft)',
      border: 'var(--focus-border)',
    },
  }[session.status];

  const isFutureDay = Boolean(todayDate && session.workday_date > todayDate);

  const isInProgressRemaining =
    isToday &&
    (session.status === 'working' || session.status === 'lunch') &&
    session.actual_work_min < session.target_work_min;

  const remainingMin = Math.max(0, session.target_work_min - session.actual_work_min);
  const progressPct =
    session.target_work_min > 0
      ? Math.min(100, Math.max(0, Math.round((session.actual_work_min / session.target_work_min) * 100)))
      : 0;

  const balanceKind =
    session.balance_min < 0 && (session.status === 'ended' || !isToday)
      ? 'deficit'
      : session.balance_min > 0
        ? 'overtime'
        : 'on_target';

  const balanceStyle =
    balanceKind === 'deficit'
      ? {
          color: 'var(--danger-text)',
          bg: 'var(--danger-soft)',
          border: 'var(--danger-border)',
          label: t.timecard.balanceDeficit,
          className: 'bal-bad',
        }
      : balanceKind === 'overtime'
        ? {
            color: 'var(--amber-text)',
            bg: 'var(--amber-soft)',
            border: 'var(--amber-border)',
            label: t.timecard.balanceOvertime,
            className: 'bal-warn',
          }
        : {
            color: 'var(--emerald-text)',
            bg: 'var(--emerald-soft)',
            border: 'var(--emerald-border)',
            label: t.timecard.balanceOnTarget,
            className: 'bal-ok',
          };

  const lunchHasOverrun = session.lunch_delta_min > 0;

  return (
    <section aria-labelledby="timecard-heading" className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2
          id="timecard-heading"
          className="text-[11px] font-bold tracking-widest uppercase"
          style={{ color: 'var(--muted)' }}
        >
          {t.timecard.title}
        </h2>
        <div className="flex items-center gap-1.5">
          {session.adjustment_reason ? (
            <span
              data-testid="timecard-adjusted-badge"
              title={session.adjustment_reason}
              className="rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide"
              style={{
                color: 'var(--focus-text)',
                backgroundColor: 'var(--focus-soft)',
                border: '1px solid var(--focus-border)',
              }}
            >
              {t.adjustTimecard.adjustedBadge}
            </span>
          ) : null}
          <span
            data-testid="timecard-status-badge"
            className="rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase"
            style={{
              color: statusStyles.color,
              backgroundColor: statusStyles.bg,
              border: `1px solid ${statusStyles.border}`,
            }}
          >
            {t.timecard.statuses[session.status]}
          </span>
        </div>
      </div>

      <div className="cadence-surface flex flex-col gap-3 rounded-2xl p-3.5">
        {!isToday ? (
          <div
            data-testid="timecard-viewing-date-banner"
            className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px]"
            style={{
              backgroundColor: 'var(--focus-soft)',
              borderColor: 'var(--focus-border)',
              color: 'var(--focus-text)',
            }}
          >
            <span className="font-semibold tabular-nums">
              {t.timecard.viewingDateBanner.replace('{date}', session.workday_date)}
            </span>
            {onReturnToToday ? (
              <button
                type="button"
                data-testid="timecard-return-today-btn"
                onClick={onReturnToToday}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold"
                style={{
                  backgroundColor: 'var(--surface-solid)',
                  borderColor: 'var(--focus-border)',
                  color: 'var(--focus-text)',
                }}
              >
                <RotateCcw size={10} aria-hidden="true" />
                {t.timecard.returnToToday}
              </button>
            ) : null}
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg p-2" style={{ backgroundColor: 'var(--bg)', border: '1px solid var(--border)' }}>
            <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--muted)' }}>
              {t.timecard.worked} / {t.timecard.target}
            </div>
            <div className="mt-0.5 font-semibold tabular-nums">
              {formatMinutesHm(session.actual_work_min)} / {formatMinutesHm(session.target_work_min)}
            </div>
          </div>

          <div className="rounded-lg p-2" style={{ backgroundColor: 'var(--bg)', border: '1px solid var(--border)' }}>
            <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--muted)' }}>
              {t.timecard.expectedExit}
            </div>
            <div className="mt-0.5 font-semibold tabular-nums" data-testid="expected-exit-time">
              {formatTimeFromIso(session.expected_exit_at, locale)}
            </div>
          </div>
        </div>

        <div
          className="flex items-center justify-between rounded-lg px-2.5 py-2 text-xs"
          style={{ backgroundColor: 'var(--bg)', border: '1px solid var(--border)' }}
        >
          <span style={{ color: 'var(--muted)' }}>{t.timecard.lunchDuration}</span>
          <div className="flex items-center gap-1.5 tabular-nums">
            <span className="font-semibold">
              {session.lunch_actual_min}m / {lunchAllowanceMin}m
            </span>
            {lunchHasOverrun ? (
              <span
                data-testid="lunch-overrun-badge"
                className="rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                style={{
                  color: 'var(--amber-text)',
                  backgroundColor: 'var(--amber-soft)',
                  border: '1px solid var(--amber-border)',
                }}
              >
                {formatSignedMinutes(session.lunch_delta_min)} {t.timecard.lunchOverrun}
              </span>
            ) : null}
          </div>
        </div>

        {isFutureDay ? (
          <div
            data-testid="hour-balance-pill"
            className="bal-scheduled flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-semibold"
            style={{
              color: 'var(--muted)',
              backgroundColor: 'var(--surface-2)',
              border: '1px solid var(--border-strong)',
            }}
          >
            <span>
              {t.timecard.scheduledFuture.replace(
                '{target}',
                formatMinutesHm(session.target_work_min),
              )}
            </span>
          </div>
        ) : isInProgressRemaining ? (
          <div
            data-testid="hour-balance-pill"
            className="bal-progress flex flex-col gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold"
            style={{
              color: 'var(--focus-text)',
              backgroundColor: 'var(--focus-soft)',
              border: '1px solid var(--focus-border)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span>
                {t.timecard.inProgressRemaining.replace('{remaining}', formatMinutesHm(remainingMin))}
              </span>
              <span className="tabular-nums">{progressPct}%</span>
            </div>
            <div
              role="progressbar"
              aria-label={t.timecard.progressLabel}
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-1.5 w-full overflow-hidden rounded-full"
              style={{ backgroundColor: 'var(--surface-2)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%`, backgroundColor: 'var(--focus)' }}
              />
            </div>
          </div>
        ) : (
          <div
            data-testid="hour-balance-pill"
            className={`${balanceStyle.className} flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-semibold`}
            style={{
              color: balanceStyle.color,
              backgroundColor: balanceStyle.bg,
              border: `1px solid ${balanceStyle.border}`,
            }}
          >
            <span>
              {t.timecard.balance} · {balanceStyle.label}
            </span>
            <span className="tabular-nums">{formatSignedMinutes(session.balance_min)}</span>
          </div>
        )}

        {cumulativeBalanceMin !== undefined ? (
          <div
            data-testid="cumulative-bank-pill"
            className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs"
            style={{
              backgroundColor: 'var(--bg)',
              border: '1px solid var(--border)',
            }}
          >
            <span style={{ color: 'var(--muted)' }}>{t.timecard.cumulativeBank}</span>
            <span
              className="font-semibold tabular-nums"
              style={{
                color:
                  cumulativeBalanceMin < 0
                    ? 'var(--danger-text)'
                    : cumulativeBalanceMin > 0
                      ? 'var(--emerald-text)'
                      : 'var(--text)',
              }}
            >
              {formatSignedMinutes(cumulativeBalanceMin)}
            </span>
          </div>
        ) : null}

        {session.overtime_authorized_min > 0 ? (
          <div
            className="flex items-center justify-between rounded-lg px-2.5 py-1 text-[11px]"
            style={{
              color: session.overtime_exceeds_cap ? 'var(--danger-text)' : 'var(--amber-text)',
              backgroundColor: session.overtime_exceeds_cap
                ? 'var(--danger-soft)'
                : 'var(--amber-soft)',
              border: `1px solid ${
                session.overtime_exceeds_cap ? 'var(--danger-border)' : 'var(--amber-border)'
              }`,
            }}
          >
            <span>{t.timecard.overtimeAuthorized}</span>
            <span className="font-semibold tabular-nums">
              {session.overtime_authorized_min}m
              {session.overtime_exceeds_cap ? ` · ${t.timecard.overtimeCapExceeded}` : ''}
            </span>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-1.5">
          {session.status === 'not_started' ? (
            <button
              type="button"
              disabled={isPending || !isToday}
              onClick={() => onPunch('clock_in')}
              className="col-span-2 cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
              style={{
                backgroundColor: 'var(--emerald-soft)',
                borderColor: 'var(--emerald-border)',
                color: 'var(--emerald-text)',
              }}
            >
              {t.timecard.clockIn}
            </button>
          ) : null}

          {session.status === 'working' ? (
            <>
              <button
                type="button"
                disabled={isPending || !isToday}
                onClick={() => onPunch('lunch_out')}
                className="cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--amber-soft)',
                  borderColor: 'var(--amber-border)',
                  color: 'var(--amber-text)',
                }}
              >
                {t.timecard.lunchOut}
              </button>
              <button
                type="button"
                disabled={isPending || !isToday}
                onClick={() => onPunch('clock_out')}
                className="cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--surface-2)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text)',
                }}
              >
                {t.timecard.clockOut}
              </button>
            </>
          ) : null}

          {session.status === 'lunch' ? (
            <button
              type="button"
              disabled={isPending || !isToday}
              onClick={() => onPunch('lunch_in')}
              className="col-span-2 cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
              style={{
                backgroundColor: 'var(--emerald-soft)',
                borderColor: 'var(--emerald-border)',
                color: 'var(--emerald-text)',
              }}
            >
              {t.timecard.lunchIn}
            </button>
          ) : null}

          {session.status === 'ended' ? (
            <button
              type="button"
              disabled={isPending || !isToday}
              onClick={() => onPunch('reopen')}
              className="col-span-2 cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50"
              style={{
                backgroundColor: 'var(--focus-soft)',
                borderColor: 'var(--focus-border)',
                color: 'var(--focus-text)',
              }}
            >
              {t.timecard.reopen}
            </button>
          ) : null}
        </div>

        {onOpenAdjust || onOpenWorkdayMap ? (
          <div className="grid grid-cols-2 gap-1.5">
            {onOpenAdjust ? (
              <button
                type="button"
                data-testid="timecard-adjust-btn"
                onClick={onOpenAdjust}
                className={`${onOpenWorkdayMap ? '' : 'col-span-2 '}inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition hover:opacity-90`}
                style={{
                  backgroundColor: 'var(--surface-2)',
                  borderColor: 'var(--border)',
                  color: 'var(--muted)',
                }}
              >
                <Pencil size={11} aria-hidden="true" />
                {t.adjustTimecard.button}
              </button>
            ) : null}
            {onOpenWorkdayMap ? (
              <button
                type="button"
                data-testid="timecard-workday-map-btn"
                onClick={onOpenWorkdayMap}
                className={`${onOpenAdjust ? '' : 'col-span-2 '}inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition hover:opacity-90`}
                style={{
                  backgroundColor: 'var(--surface-2)',
                  borderColor: 'var(--border)',
                  color: 'var(--muted)',
                }}
              >
                <CalendarDays size={11} aria-hidden="true" />
                {t.timecard.workdayMapBtn}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
