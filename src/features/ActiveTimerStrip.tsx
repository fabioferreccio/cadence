import { Check, FastForward, Pause, Play } from 'lucide-react';
import type { Locale, ScheduleBlock, TimerAction, TimerSnapshot } from '../api/cadenceClient';
import {
  getBlockCategory,
  getCategoryColorVar,
} from '../components/blockMeta';
import {
  formatCountdown,
  formatTimeFromIso,
  localizeBlockTitle,
  type Translations,
} from '../hooks/useI18n';

export interface ActiveTimerStripProps {
  timer: TimerSnapshot;
  upNextBlocks: ScheduleBlock[];
  locale: Locale;
  isPending: boolean;
  t: Translations;
  onTimerAction: (action: TimerAction, snoozeMin?: number) => void;
}

export function ActiveTimerStrip({
  timer,
  upNextBlocks,
  locale,
  isPending,
  t,
  onTimerAction,
}: ActiveTimerStripProps) {
  const category = timer.active_block_type ? getBlockCategory(timer.active_block_type) : 'focus';
  const accentColor = getCategoryColorVar(category);
  const progressPct =
    timer.total_sec > 0
      ? Math.min(100, Math.max(0, Math.round(((timer.total_sec - timer.remaining_sec) / timer.total_sec) * 100)))
      : 0;

  return (
    <section
      aria-label="Active timer"
      className="cadence-surface flex flex-col gap-3 rounded-2xl p-4"
      style={{
        borderColor: 'var(--focus-border)',
        background: `linear-gradient(135deg, var(--focus-soft), var(--surface) 62%)`,
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div
            data-testid="active-timer-countdown"
            className="text-2xl font-bold tracking-tight tabular-nums"
            style={{ color: 'var(--focus-text)' }}
          >
            {formatCountdown(timer.remaining_sec)}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: accentColor }}
                aria-hidden="true"
              />
              <span className="truncate text-sm font-semibold">
                {timer.active_block_title
                  ? localizeBlockTitle(timer.active_block_title, locale)
                  : t.timer.noActiveBlock}
              </span>
            </div>
            <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
              {t.timer[timer.state]}
              {timer.next_hint
                ? ` · ${t.timer.upNext}: ${localizeBlockTitle(timer.next_hint, locale)}`
                : ''}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {timer.state === 'idle' ? (
            <button
              type="button"
              disabled={isPending || !timer.active_block_id}
              onClick={() => onTimerAction('start')}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
              style={{
                backgroundColor: 'var(--focus)',
                borderColor: 'var(--focus-border)',
              }}
            >
              <Play size={12} aria-hidden="true" />
              {t.timer.start}
            </button>
          ) : timer.state === 'running' ? (
            <button
              type="button"
              disabled={isPending}
              onClick={() => onTimerAction('pause')}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
              style={{
                backgroundColor: 'var(--surface-2)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text)',
              }}
            >
              <Pause size={12} aria-hidden="true" />
              {t.timer.pause}
            </button>
          ) : (
            <button
              type="button"
              disabled={isPending}
              onClick={() => onTimerAction('resume')}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
              style={{
                backgroundColor: 'var(--focus)',
                borderColor: 'var(--focus-border)',
              }}
            >
              <Play size={12} aria-hidden="true" />
              {t.timer.resume}
            </button>
          )}

          <button
            type="button"
            disabled={isPending || !timer.active_block_id}
            onClick={() => onTimerAction('complete')}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
            style={{
              backgroundColor: 'var(--emerald-soft)',
              borderColor: 'var(--emerald-border)',
              color: 'var(--emerald-text)',
            }}
          >
            <Check size={12} aria-hidden="true" />
            {t.timer.complete}
          </button>

          <button
            type="button"
            disabled={isPending || !timer.active_block_id}
            onClick={() => onTimerAction('snooze', 5)}
            className="cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-medium disabled:opacity-50"
            style={{
              backgroundColor: 'var(--surface-2)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            {t.timer.snooze5}
          </button>

          <button
            type="button"
            disabled={isPending || !timer.active_block_id}
            onClick={() => onTimerAction('snooze', 10)}
            className="cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-medium disabled:opacity-50"
            style={{
              backgroundColor: 'var(--surface-2)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            {t.timer.snooze10}
          </button>

          <button
            type="button"
            disabled={isPending || !timer.active_block_id}
            onClick={() => onTimerAction('skip')}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium disabled:opacity-50"
            style={{
              backgroundColor: 'transparent',
              borderColor: 'var(--border)',
              color: 'var(--muted)',
            }}
          >
            <FastForward size={12} aria-hidden="true" />
            {t.timer.skip}
          </button>
        </div>
      </div>

      <div
        className="h-1.5 w-full overflow-hidden rounded-full"
        style={{ backgroundColor: 'var(--surface-2)' }}
        aria-hidden="true"
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${progressPct}%`, backgroundColor: accentColor }}
        />
      </div>

      <div className="border-t pt-2.5" style={{ borderColor: 'var(--border)' }}>
        <div className="mb-1.5 text-[10px] font-bold tracking-wider uppercase" style={{ color: 'var(--muted)' }}>
          {t.timer.upNext}
        </div>
        {upNextBlocks.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            {t.timer.upNextEmpty}
          </p>
        ) : (
          <ul className="flex flex-col gap-1">
            {upNextBlocks.map((block) => {
              const cat = getBlockCategory(block.block_type);
              return (
                <li
                  key={block.id}
                  className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1 text-xs"
                  style={{ backgroundColor: 'var(--bg)' }}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: getCategoryColorVar(cat) }}
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium">
                      {localizeBlockTitle(block.title, locale)}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums" style={{ color: 'var(--muted)' }}>
                    {formatTimeFromIso(block.start_at, locale)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
