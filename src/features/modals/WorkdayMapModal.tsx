import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { CalendarDays, X } from 'lucide-react';
import type { Translations } from '../../hooks/useI18n';
import { WorkdayMapGrid } from '../WorkdayMapGrid';

export interface WorkdayMapModalProps {
  open: boolean;
  initialYearMonth: string;
  todayDate: string;
  t: Translations;
  onClose: () => void;
  onViewDay: (date: string) => void;
  onAdjustDay: (date: string) => void;
}

export function WorkdayMapModal({
  open,
  initialYearMonth,
  todayDate,
  t,
  onClose,
  onViewDay,
  onAdjustDay,
}: WorkdayMapModalProps) {
  const [yearMonth, setYearMonth] = useState(initialYearMonth);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setYearMonth(initialYearMonth);
    }
    wasOpenRef.current = open;
  }, [open, initialYearMonth]);

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-[100] backdrop-blur-sm"
          style={{ backgroundColor: 'var(--backdrop)' }}
        />
        <Dialog.Content
          aria-label={t.workdayMap.title}
          data-testid="workday-map-modal"
          className="cadence-solid fixed top-1/2 left-1/2 z-[110] flex max-h-[88vh] w-[720px] max-w-[95vw] -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl p-5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarDays size={16} aria-hidden="true" style={{ color: 'var(--focus-text)' }} />
              <div>
                <Dialog.Title className="text-base font-semibold">
                  {t.workdayMap.title}
                </Dialog.Title>
                <Dialog.Description className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                  {t.workdayMap.description}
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

          <div className="mt-4 min-h-0 flex-1 overflow-y-auto pr-1">
            <WorkdayMapGrid
              yearMonth={yearMonth}
              todayDate={todayDate}
              t={t}
              onChangeYearMonth={setYearMonth}
              onSelectViewDay={(date) => {
                onViewDay(date);
                onClose();
              }}
              onSelectAdjustDay={(date) => {
                onAdjustDay(date);
                onClose();
              }}
            />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
