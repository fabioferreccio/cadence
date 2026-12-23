import { useEffect, useRef, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Clock, X } from 'lucide-react';
import type { AdjustTimecardInput, WorkdaySession } from '../../api/cadenceClient';
import { Time24Input } from '../../components/Time24Input';
import { useAdjustTimecard, useDayOverview } from '../../hooks/useCadenceData';
import type { Translations } from '../../hooks/useI18n';

export interface AdjustTimecardModalProps {
  open: boolean;
  initialDate: string;
  maxDate: string;
  initialSession?: WorkdaySession | null;
  t: Translations;
  onClose: () => void;
  onSaved?: () => void;
}

const inputStyle = {
  backgroundColor: 'var(--bg)',
  borderColor: 'var(--border-strong)',
  color: 'var(--text)',
};

function isoToHhMm(iso: string | null | undefined): string {
  if (!iso) return '';
  if (iso.length >= 16 && iso.includes('T')) {
    return iso.slice(11, 16);
  }
  return '';
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  if (
    typeof err === 'object' &&
    err !== null &&
    'message' in err &&
    typeof (err as { message?: unknown }).message === 'string' &&
    (err as { message: string }).message.trim().length > 0
  ) {
    return (err as { message: string }).message;
  }
  return fallback;
}

export function AdjustTimecardModal({
  open,
  initialDate,
  maxDate,
  initialSession,
  t,
  onClose,
  onSaved,
}: AdjustTimecardModalProps) {
  const adjustMutation = useAdjustTimecard();

  const [workdayDate, setWorkdayDate] = useState(initialDate);
  const [clockIn, setClockIn] = useState('');
  const [lunchOut, setLunchOut] = useState('');
  const [lunchIn, setLunchIn] = useState('');
  const [clockOut, setClockOut] = useState('');
  const [reason, setReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const dayOverviewQuery = useDayOverview(workdayDate, open);

  const wasOpenRef = useRef(false);
  const lastPrefilledDateRef = useRef<string | null>(null);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setWorkdayDate(initialDate);
      lastPrefilledDateRef.current = null;
      const matches = initialSession && initialSession.workday_date === initialDate;
      setClockIn(matches ? isoToHhMm(initialSession.clock_in_at) : '');
      setLunchOut(matches ? isoToHhMm(initialSession.lunch_out_at) : '');
      setLunchIn(matches ? isoToHhMm(initialSession.lunch_in_at) : '');
      setClockOut(matches ? isoToHhMm(initialSession.clock_out_at) : '');
      setReason(matches ? (initialSession.adjustment_reason ?? '') : '');
      setErrorMsg(null);
    }
    wasOpenRef.current = open;
  }, [open, initialDate, initialSession]);

  useEffect(() => {
    if (!open || !dayOverviewQuery.data) return;
    if (dayOverviewQuery.data.workday_date !== workdayDate) return;
    if (lastPrefilledDateRef.current === workdayDate) return;
    lastPrefilledDateRef.current = workdayDate;
    const sess = dayOverviewQuery.data.session;
    setClockIn(isoToHhMm(sess.clock_in_at));
    setLunchOut(isoToHhMm(sess.lunch_out_at));
    setLunchIn(isoToHhMm(sess.lunch_in_at));
    setClockOut(isoToHhMm(sess.clock_out_at));
    setReason(sess.adjustment_reason ?? '');
  }, [open, workdayDate, dayOverviewQuery.data]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMsg(null);

    const payload: AdjustTimecardInput = {
      workday_date: workdayDate,
      clock_in: clockIn.trim() || null,
      lunch_out: lunchOut.trim() || null,
      lunch_in: lunchIn.trim() || null,
      clock_out: clockOut.trim() || null,
      reason: reason.trim() || null,
    };

    try {
      await adjustMutation.mutateAsync(payload);
      onSaved?.();
      onClose();
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, t.adjustTimecard.validationError));
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-[120] backdrop-blur-sm"
          style={{ backgroundColor: 'var(--backdrop)' }}
        />
        <Dialog.Content
          aria-label={t.adjustTimecard.title}
          data-testid="adjust-timecard-modal"
          className="cadence-solid fixed top-1/2 left-1/2 z-[130] flex max-h-[88vh] w-[460px] max-w-[95vw] -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl p-5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock size={16} aria-hidden="true" style={{ color: 'var(--focus-text)' }} />
              <div>
                <Dialog.Title className="text-base font-semibold">
                  {t.adjustTimecard.title}
                </Dialog.Title>
                <Dialog.Description className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                  {t.adjustTimecard.description}
                </Dialog.Description>
              </div>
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

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="adj-workday-date"
                className="text-[11px] font-semibold"
                style={{ color: 'var(--muted)' }}
              >
                {t.adjustTimecard.dateLabel}
              </label>
              <input
                id="adj-workday-date"
                type="date"
                max={maxDate}
                required
                value={workdayDate}
                onChange={(e) => setWorkdayDate(e.target.value)}
                className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                style={inputStyle}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="adj-clock-in"
                  className="text-[11px] font-semibold"
                  style={{ color: 'var(--muted)' }}
                >
                  {t.adjustTimecard.clockIn}
                </label>
                <Time24Input
                  id="adj-clock-in"
                  value={clockIn}
                  onChange={setClockIn}
                  placeholder="08:00"
                  className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                  style={inputStyle}
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="adj-lunch-out"
                  className="text-[11px] font-semibold"
                  style={{ color: 'var(--muted)' }}
                >
                  {t.adjustTimecard.lunchOut}
                </label>
                <Time24Input
                  id="adj-lunch-out"
                  value={lunchOut}
                  onChange={setLunchOut}
                  placeholder="12:00"
                  className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                  style={inputStyle}
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="adj-lunch-in"
                  className="text-[11px] font-semibold"
                  style={{ color: 'var(--muted)' }}
                >
                  {t.adjustTimecard.lunchIn}
                </label>
                <Time24Input
                  id="adj-lunch-in"
                  value={lunchIn}
                  onChange={setLunchIn}
                  placeholder="13:00"
                  className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                  style={inputStyle}
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="adj-clock-out"
                  className="text-[11px] font-semibold"
                  style={{ color: 'var(--muted)' }}
                >
                  {t.adjustTimecard.clockOut}
                </label>
                <Time24Input
                  id="adj-clock-out"
                  value={clockOut}
                  onChange={setClockOut}
                  placeholder="17:24"
                  className="rounded-lg border px-2.5 py-1.5 text-xs tabular-nums"
                  style={inputStyle}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="adj-reason"
                className="text-[11px] font-semibold"
                style={{ color: 'var(--muted)' }}
              >
                {t.adjustTimecard.reasonLabel}
              </label>
              <input
                id="adj-reason"
                type="text"
                maxLength={200}
                placeholder={t.adjustTimecard.reasonPlaceholder}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="rounded-lg border px-2.5 py-1.5 text-xs"
                style={inputStyle}
              />
            </div>

            {errorMsg ? (
              <div
                role="alert"
                data-testid="adjust-timecard-error"
                className="rounded-lg border px-3 py-2 text-xs"
                style={{
                  backgroundColor: 'var(--danger-soft)',
                  borderColor: 'var(--danger-border)',
                  color: 'var(--danger-text)',
                }}
              >
                {errorMsg}
              </div>
            ) : null}

            <div
              className="mt-1 flex justify-end gap-2 border-t pt-3"
              style={{ borderColor: 'var(--border)' }}
            >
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
                {t.adjustTimecard.cancel}
              </button>
              <button
                type="submit"
                disabled={adjustMutation.isPending}
                className="cursor-pointer rounded-lg border px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--focus)',
                  borderColor: 'var(--focus-border)',
                }}
              >
                {t.adjustTimecard.save}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
