import { X } from 'lucide-react';
import type { Translations } from '../hooks/useI18n';

export interface ActionableToastProps {
  open: boolean;
  suppressedByDnd: boolean;
  t: Translations;
  onDone: () => void;
  onSnooze5: () => void;
  onSkip: () => void;
  onDismiss: () => void;
}

export function ActionableToast({
  open,
  suppressedByDnd,
  t,
  onDone,
  onSnooze5,
  onSkip,
  onDismiss,
}: ActionableToastProps) {
  if (!open || suppressedByDnd) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="tier2-toast"
      className="cadence-solid fixed top-16 right-4 z-[200] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2.5 rounded-xl p-4"
      style={{ borderColor: 'var(--emerald-border)' }}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold" style={{ color: 'var(--emerald-text)' }}>
            {t.alerts.toastTitle}
          </p>
          <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
            {t.alerts.toastBody}
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t.alerts.dismiss}
          className="cursor-pointer rounded-md p-1"
          style={{ color: 'var(--muted)' }}
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={onDone}
          className="cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--emerald-soft)',
            borderColor: 'var(--emerald-border)',
            color: 'var(--emerald-text)',
          }}
        >
          {t.alerts.done}
        </button>
        <button
          type="button"
          onClick={onSnooze5}
          className="cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium"
          style={{
            backgroundColor: 'var(--surface-2)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text)',
          }}
        >
          {t.alerts.snooze5}
        </button>
        <button
          type="button"
          onClick={onSkip}
          className="cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium"
          style={{
            backgroundColor: 'transparent',
            borderColor: 'var(--border)',
            color: 'var(--muted)',
          }}
        >
          {t.alerts.skip}
        </button>
      </div>
    </div>
  );
}
