import { useEffect, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type {
  Account,
  ExternalCalendarEventDraft,
  LocalEventDraft,
} from '../../api/cadenceClient';
import type { Translations } from '../../hooks/useI18n';

export interface NewLocalEventModalProps {
  open: boolean;
  workdayDate: string;
  defaultStartTime: string;
  accounts: Account[];
  isPending: boolean;
  t: Translations;
  onCreate: (draft: LocalEventDraft) => void;
  onCreateExternal: (draft: ExternalCalendarEventDraft) => void;
  onClose: () => void;
}

const inputStyle = {
  backgroundColor: 'var(--bg)',
  borderColor: 'var(--border-strong)',
  color: 'var(--text)',
};

export function NewLocalEventModal({
  open,
  workdayDate,
  defaultStartTime,
  accounts,
  isPending,
  t,
  onCreate,
  onCreateExternal,
  onClose,
}: NewLocalEventModalProps) {
  const [title, setTitle] = useState('');
  const [startTime, setStartTime] = useState(defaultStartTime);
  const [durationRaw, setDurationRaw] = useState('30');
  const [blockType, setBlockType] = useState<LocalEventDraft['block_type']>('meeting');
  const [destination, setDestination] = useState<string>('local');

  const writableAccounts = accounts.filter(
    (acc) =>
      (acc.provider === 'google_calendar' || acc.provider === 'outlook') &&
      acc.write_enabled === true,
  );

  useEffect(() => {
    if (open) {
      setTitle('');
      setStartTime(defaultStartTime);
      setDurationRaw('30');
      setBlockType('meeting');
      setDestination('local');
    }
  }, [open, defaultStartTime]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    const parsedDur = Number(durationRaw);
    const durationMin =
      Number.isNaN(parsedDur) || durationRaw.trim() === ''
        ? 30
        : Math.max(5, Math.min(240, Math.round(parsedDur)));

    if (destination !== 'local') {
      onCreateExternal({
        account_id: destination,
        workday_date: workdayDate,
        title: trimmed,
        start_time: startTime,
        duration_min: durationMin,
      });
      return;
    }

    onCreate({
      workday_date: workdayDate,
      title: trimmed,
      start_time: startTime,
      duration_min: durationMin,
      block_type: blockType,
    });
  };

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-[100] backdrop-blur-sm"
          style={{ backgroundColor: 'var(--backdrop)' }}
        />
        <Dialog.Content className="cadence-solid fixed top-1/2 left-1/2 z-[110] w-[440px] max-w-[94vw] -translate-x-1/2 -translate-y-1/2 rounded-2xl p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <Dialog.Title className="text-base font-semibold">{t.newEvent.title}</Dialog.Title>
              <Dialog.Description className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                {t.newEvent.description}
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

          <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="ne-title" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                {t.newEvent.eventTitle}
              </label>
              <input
                id="ne-title"
                type="text"
                required
                placeholder={t.newEvent.eventTitlePlaceholder}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded-lg border px-2.5 py-2 text-xs"
                style={inputStyle}
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="flex flex-col gap-1">
                <label htmlFor="ne-start" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                  {t.newEvent.startTime}
                </label>
                <input
                  id="ne-start"
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="rounded-lg border px-2 py-1.5 text-xs tabular-nums"
                  style={inputStyle}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="ne-dur" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                  {t.newEvent.durationMin}
                </label>
                <input
                  id="ne-dur"
                  type="number"
                  min={5}
                  max={240}
                  required
                  value={durationRaw}
                  onChange={(e) => setDurationRaw(e.target.value)}
                  className="rounded-lg border px-2 py-1.5 text-xs tabular-nums"
                  style={inputStyle}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="ne-type" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                  {t.newEvent.blockType}
                </label>
                <select
                  id="ne-type"
                  value={blockType}
                  onChange={(e) => setBlockType(e.target.value as LocalEventDraft['block_type'])}
                  className="rounded-lg border px-2 py-1.5 text-xs"
                  style={inputStyle}
                >
                  <option value="meeting">{t.timeline.blockTypes.meeting}</option>
                  <option value="pomodoro">{t.timeline.blockTypes.pomodoro}</option>
                  <option value="lunch">{t.timeline.blockTypes.lunch}</option>
                  <option value="coffee">{t.timeline.blockTypes.coffee}</option>
                  <option value="snack">{t.timeline.blockTypes.snack}</option>
                  <option value="stretch">{t.timeline.blockTypes.stretch}</option>
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="ne-destination" className="text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
                {t.newEvent.destination}
              </label>
              <select
                id="ne-destination"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="rounded-lg border px-2 py-1.5 text-xs"
                style={inputStyle}
              >
                <option value="local">{t.newEvent.destinationLocal}</option>
                {writableAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.label} ({t.connections.providers[acc.provider]})
                  </option>
                ))}
              </select>
            </div>

            <p
              className="rounded-lg border px-3 py-2 text-[11px]"
              style={{
                backgroundColor: destination !== 'local' ? 'var(--emerald-soft)' : 'var(--bg)',
                borderColor: destination !== 'local' ? 'var(--emerald-border)' : 'var(--border)',
                color: destination !== 'local' ? 'var(--emerald-text)' : 'var(--muted)',
              }}
            >
              {destination !== 'local' ? t.newEvent.externalWriteNotice : t.newEvent.localOnlyNotice}
            </p>

            <div className="mt-1 flex justify-end gap-2">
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
                {t.newEvent.cancel}
              </button>
              <button
                type="submit"
                disabled={isPending || !title.trim()}
                className="cursor-pointer rounded-lg border px-4 py-1.5 text-xs font-semibold disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--emerald-soft)',
                  borderColor: 'var(--emerald-border)',
                  color: 'var(--emerald-text)',
                }}
              >
                {t.newEvent.create}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
