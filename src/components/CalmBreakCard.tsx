import * as Dialog from '@radix-ui/react-dialog';
import { Wind } from 'lucide-react';
import type { Translations } from '../hooks/useI18n';

export interface CalmBreakCardProps {
  open: boolean;
  suppressedByDnd: boolean;
  t: Translations;
  onStartBreak: () => void;
  onDelay15: () => void;
  onClose: () => void;
}

export function CalmBreakCard({
  open,
  suppressedByDnd,
  t,
  onStartBreak,
  onDelay15,
  onClose,
}: CalmBreakCardProps) {
  const isVisible = open && !suppressedByDnd;

  return (
    <Dialog.Root open={isVisible} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-[120] backdrop-blur-sm"
          style={{ backgroundColor: 'var(--backdrop)' }}
        />
        <Dialog.Content
          data-testid="tier3-calm-break"
          className="cadence-solid fixed top-1/2 left-1/2 z-[130] w-[420px] max-w-[92vw] -translate-x-1/2 -translate-y-1/2 rounded-2xl p-6 text-center"
          style={{ borderColor: 'var(--emerald-border)' }}
        >
          <div
            className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full"
            style={{
              backgroundColor: 'var(--emerald-soft)',
              color: 'var(--emerald-text)',
              border: '1px solid var(--emerald-border)',
            }}
          >
            <Wind size={20} aria-hidden="true" />
          </div>
          <Dialog.Title className="text-lg font-semibold tracking-tight">
            {t.alerts.calmBreakTitle}
          </Dialog.Title>
          <Dialog.Description className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
            {t.alerts.calmBreakBody}
          </Dialog.Description>
          <div className="mt-5 flex justify-center gap-2.5">
            <button
              type="button"
              onClick={onStartBreak}
              className="cursor-pointer rounded-xl border px-4 py-2 text-sm font-semibold"
              style={{
                backgroundColor: 'var(--emerald-soft)',
                borderColor: 'var(--emerald-border)',
                color: 'var(--emerald-text)',
              }}
            >
              {t.alerts.startBreak}
            </button>
            <button
              type="button"
              onClick={onDelay15}
              className="cursor-pointer rounded-xl border px-4 py-2 text-sm font-medium"
              style={{
                backgroundColor: 'var(--surface-2)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text)',
              }}
            >
              {t.alerts.delay15}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
