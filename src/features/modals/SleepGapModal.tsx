import * as Dialog from '@radix-ui/react-dialog';
import { Clock } from 'lucide-react';
import type { SleepGapDetectedEvent, SleepGapResolution } from '../../api/cadenceClient';
import type { Translations } from '../../hooks/useI18n';

export interface SleepGapModalProps {
  gap: SleepGapDetectedEvent | null;
  isPending: boolean;
  t: Translations;
  onResolve: (resolution: SleepGapResolution, gapMin: number) => void;
}

export function SleepGapModal({ gap, isPending, t, onResolve }: SleepGapModalProps) {
  return (
    <Dialog.Root open={gap !== null}>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-[120] backdrop-blur-sm"
          style={{ backgroundColor: 'var(--backdrop)' }}
        />
        <Dialog.Content
          onEscapeKeyDown={(event) => event.preventDefault()}
          onPointerDownOutside={(event) => event.preventDefault()}
          className="cadence-solid fixed top-1/2 left-1/2 z-[130] w-[420px] max-w-[92vw] -translate-x-1/2 -translate-y-1/2 rounded-2xl p-6"
        >
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'var(--amber-soft)',
                color: 'var(--amber-text)',
                border: '1px solid var(--amber-border)',
              }}
            >
              <Clock size={18} aria-hidden="true" />
            </div>
            <Dialog.Title className="text-base font-semibold">{t.sleepGap.title}</Dialog.Title>
          </div>

          <Dialog.Description className="mt-2.5 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
            {t.sleepGap.description}
          </Dialog.Description>

          {gap ? (
            <div
              className="mt-4 flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
            >
              <span style={{ color: 'var(--muted)' }}>{t.sleepGap.durationLabel}</span>
              <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--amber-text)' }}>
                {gap.gap_min}
                {t.common.minutesShort}
              </span>
            </div>
          ) : null}

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isPending || !gap}
              onClick={() => gap && onResolve('lunch_or_break', gap.gap_min)}
              className="cursor-pointer rounded-xl border px-3 py-2.5 text-xs font-semibold disabled:opacity-50"
              style={{
                backgroundColor: 'var(--emerald-soft)',
                borderColor: 'var(--emerald-border)',
                color: 'var(--emerald-text)',
              }}
            >
              {t.sleepGap.lunchOrBreak}
            </button>
            <button
              type="button"
              disabled={isPending || !gap}
              onClick={() => gap && onResolve('offline_work', gap.gap_min)}
              className="cursor-pointer rounded-xl border px-3 py-2.5 text-xs font-semibold disabled:opacity-50"
              style={{
                backgroundColor: 'var(--focus-soft)',
                borderColor: 'var(--focus-border)',
                color: 'var(--focus-text)',
              }}
            >
              {t.sleepGap.offlineWork}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
