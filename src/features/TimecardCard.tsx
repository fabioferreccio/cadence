import { Pencil } from 'lucide-react';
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
  t: Translations;
  onPunch: (punch: TimecardPunch) => void;
  onOpenAdjust?: () => void;
}

export function TimecardCard({
  session,
  lunchAllowanceMin,
  locale,
  isPending,
  t,
  onPunch,
  onOpenAdjust,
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

  const balanceKind =
    session.balance_min < 0 ? 'deficit' : session.balance_min > 0 ? 'overtime' : 'on_target';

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
              disabled={isPending}
              onClick={() => onPunch('clock_in')}
              className="col-span-2 cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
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
                disabled={isPending}
                onClick={() => onPunch('lunch_out')}
                className="cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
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
                disabled={isPending}
                onClick={() => onPunch('clock_out')}
                className="cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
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
              disabled={isPending}
              onClick={() => onPunch('lunch_in')}
              className="col-span-2 cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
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
              disabled={isPending}
              onClick={() => onPunch('reopen')}
              className="col-span-2 cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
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

        {onOpenAdjust ? (
          <button
            type="button"
            data-testid="timecard-adjust-btn"
            onClick={onOpenAdjust}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition hover:opacity-90"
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
      </div>
    </section>
  );
}
