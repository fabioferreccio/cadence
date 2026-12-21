import { useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { CadenceLogo } from '../../components/CadenceLogo';
import type { Translations } from '../../hooks/useI18n';

export interface OnboardingModalProps {
  open: boolean;
  initialStartTime: string;
  initialEndTime: string;
  initialLunchTime: string;
  isPending: boolean;
  t: Translations;
  onComplete: (startTime: string, endTime: string, lunchTime: string) => void;
}

export function OnboardingModal({
  open,
  initialStartTime,
  initialEndTime,
  initialLunchTime,
  isPending,
  t,
  onComplete,
}: OnboardingModalProps) {
  const [startTime, setStartTime] = useState(initialStartTime);
  const [endTime, setEndTime] = useState(initialEndTime);
  const [lunchTime, setLunchTime] = useState(initialLunchTime);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onComplete(startTime, endTime, lunchTime);
  };

  return (
    <Dialog.Root open={open}>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-[100] backdrop-blur-sm"
          style={{ backgroundColor: 'var(--backdrop)' }}
        />
        <Dialog.Content
          onEscapeKeyDown={(event) => event.preventDefault()}
          onPointerDownOutside={(event) => event.preventDefault()}
          className="cadence-solid fixed top-1/2 left-1/2 z-[110] w-[440px] max-w-[94vw] -translate-x-1/2 -translate-y-1/2 rounded-2xl p-6"
        >
          <div className="mb-3 flex items-center gap-2.5">
            <CadenceLogo size={28} />
            <Dialog.Title className="text-lg font-semibold tracking-tight">
              {t.onboarding.title}
            </Dialog.Title>
          </div>
          <Dialog.Description className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
            {t.onboarding.description}
          </Dialog.Description>

          <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-3.5">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="flex flex-col gap-1">
                <label htmlFor="onb-start" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                  {t.onboarding.startLabel}
                </label>
                <input
                  id="onb-start"
                  type="time"
                  required
                  value={startTime}
                  onChange={(event) => setStartTime(event.target.value)}
                  className="rounded-lg border px-2 py-1.5 text-xs tabular-nums"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text)',
                  }}
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="onb-end" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                  {t.onboarding.endLabel}
                </label>
                <input
                  id="onb-end"
                  type="time"
                  required
                  value={endTime}
                  onChange={(event) => setEndTime(event.target.value)}
                  className="rounded-lg border px-2 py-1.5 text-xs tabular-nums"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text)',
                  }}
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="onb-lunch" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                  {t.onboarding.lunchLabel}
                </label>
                <input
                  id="onb-lunch"
                  type="time"
                  required
                  value={lunchTime}
                  onChange={(event) => setLunchTime(event.target.value)}
                  className="rounded-lg border px-2 py-1.5 text-xs tabular-nums"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text)',
                  }}
                />
              </div>
            </div>

            <p className="rounded-lg px-3 py-2 text-[11px]" style={{ backgroundColor: 'var(--bg)', color: 'var(--muted)' }}>
              {t.onboarding.hint}
            </p>

            <button
              type="submit"
              disabled={isPending}
              className="mt-1 w-full cursor-pointer rounded-xl border px-4 py-2.5 text-sm font-semibold text-white transition disabled:opacity-60"
              style={{
                backgroundColor: 'var(--focus)',
                borderColor: 'var(--focus-border)',
              }}
            >
              {t.onboarding.cta}
            </button>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
