import { useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Trash2, X } from 'lucide-react';
import type { OvertimeLog, WellnessDailyLog, WorkdaySession } from '../../api/cadenceClient';
import { formatMinutesHm, formatSignedMinutes, type Translations } from '../../hooks/useI18n';

export interface WindDownModalProps {
  open: boolean;
  session: WorkdaySession;
  wellness: WellnessDailyLog;
  overtimeLogs: OvertimeLog[];
  isPending: boolean;
  t: Translations;
  onAuthorizeOvertime: (minutes: number, reason: string | null) => void;
  onRevokeOvertime?: (id: string) => void;
  onClose: () => void;
}

const inputStyle = {
  backgroundColor: 'var(--bg)',
  borderColor: 'var(--border-strong)',
  color: 'var(--text)',
};

export function WindDownModal({
  open,
  session,
  wellness,
  overtimeLogs,
  isPending,
  t,
  onAuthorizeOvertime,
  onRevokeOvertime,
  onClose,
}: WindDownModalProps) {
  const [minutesRaw, setMinutesRaw] = useState('30');
  const [reason, setReason] = useState('');

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = reason.trim();
    const parsed = Number(minutesRaw);
    const clamped =
      Number.isNaN(parsed) || minutesRaw.trim() === '' ? 30 : Math.max(5, Math.min(240, Math.round(parsed)));
    onAuthorizeOvertime(clamped, trimmed || null);
    setReason('');
  };

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-[100] backdrop-blur-sm"
          style={{ backgroundColor: 'var(--backdrop)' }}
        />
        <Dialog.Content className="cadence-solid fixed top-1/2 left-1/2 z-[110] flex max-h-[88vh] w-[480px] max-w-[94vw] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-2xl p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <Dialog.Title className="text-base font-semibold">{t.windDown.title}</Dialog.Title>
              <Dialog.Description className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                {t.windDown.description}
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

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--muted)' }}>
                {t.windDown.workedVsTarget}
              </div>
              <div className="mt-1 text-sm font-bold tabular-nums">
                {formatMinutesHm(session.actual_work_min)} / {formatMinutesHm(session.target_work_min)}
              </div>
            </div>
            <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--muted)' }}>
                {t.windDown.balance}
              </div>
              <div
                className="mt-1 text-sm font-bold tabular-nums"
                style={{
                  color:
                    session.balance_min < 0
                      ? 'var(--danger-text)'
                      : session.balance_min > 0
                        ? 'var(--amber-text)'
                        : 'var(--emerald-text)',
                }}
              >
                {formatSignedMinutes(session.balance_min)}
              </div>
            </div>
            <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--muted)' }}>
                {t.windDown.lunchDelta}
              </div>
              <div className="mt-1 text-sm font-bold tabular-nums">
                {formatSignedMinutes(session.lunch_delta_min)}
              </div>
            </div>
            <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--muted)' }}>
                {t.windDown.pomodoros}
              </div>
              <div className="mt-1 text-sm font-bold tabular-nums" style={{ color: 'var(--focus-text)' }}>
                {wellness.pomodoros_done}
              </div>
            </div>
            <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--muted)' }}>
                {t.windDown.water}
              </div>
              <div className="mt-1 text-sm font-bold tabular-nums" style={{ color: 'var(--emerald-text)' }}>
                {wellness.water_cups}/{wellness.water_goal}
              </div>
            </div>
            <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}>
              <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--muted)' }}>
                {t.windDown.stretch}
              </div>
              <div className="mt-1 text-sm font-bold tabular-nums" style={{ color: 'var(--emerald-text)' }}>
                {wellness.stretch_count}/{wellness.stretch_goal}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-wider uppercase" style={{ color: 'var(--muted)' }}>
                {t.windDown.overtimeLogged}
              </span>
              <span
                className="font-semibold tabular-nums"
                style={{
                  color: session.overtime_exceeds_cap ? 'var(--danger-text)' : 'var(--amber-text)',
                }}
              >
                {session.overtime_authorized_min}m
              </span>
            </div>
            {overtimeLogs.length > 0 ? (
              <ul className="flex flex-col gap-1">
                {overtimeLogs.map((log) => (
                  <li
                    key={log.id}
                    className="flex items-center justify-between rounded-lg border px-2.5 py-1.5"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <span className="truncate">{log.reason ?? '—'}</span>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-semibold tabular-nums">+{log.minutes_logged}m</span>
                      {onRevokeOvertime ? (
                        <button
                          type="button"
                          disabled={isPending}
                          aria-label={`${t.windDown.revokeOvertime} ${log.reason ?? `+${log.minutes_logged}m`}`}
                          onClick={() => onRevokeOvertime(log.id)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium disabled:opacity-50"
                          style={{
                            backgroundColor: 'var(--danger-soft)',
                            borderColor: 'var(--danger-border)',
                            color: 'var(--danger-text)',
                          }}
                        >
                          <Trash2 size={11} aria-hidden="true" />
                          {t.windDown.revokeOvertime}
                        </button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-2.5 rounded-xl border p-3.5"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <h3 className="text-xs font-semibold">{t.windDown.authorizeTitle}</h3>
            <p className="text-[11px] leading-relaxed" style={{ color: 'var(--muted)' }}>
              {t.windDown.overtimeExplainer}
            </p>
            <div className="grid grid-cols-[100px_1fr] gap-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="ot-minutes" className="text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
                  {t.windDown.minutes}
                </label>
                <input
                  id="ot-minutes"
                  type="number"
                  min={5}
                  max={240}
                  value={minutesRaw}
                  onChange={(e) => setMinutesRaw(e.target.value)}
                  className="rounded-lg border px-2 py-1.5 text-xs tabular-nums"
                  style={inputStyle}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="ot-reason" className="text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
                  {t.windDown.reason}
                </label>
                <input
                  id="ot-reason"
                  type="text"
                  placeholder={t.windDown.reasonPlaceholder}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="rounded-lg border px-2.5 py-1.5 text-xs"
                  style={inputStyle}
                />
              </div>
            </div>
            <div>
              <button
                type="submit"
                disabled={isPending}
                className="cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--amber-soft)',
                  borderColor: 'var(--amber-border)',
                  color: 'var(--amber-text)',
                }}
              >
                {t.windDown.authorizeBtn}
              </button>
            </div>
          </form>

          <div className="flex justify-end">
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
              {t.windDown.close}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
