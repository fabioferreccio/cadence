import * as Popover from '@radix-ui/react-popover';
import { Check, ListOrdered, Pause, Play } from 'lucide-react';
import type {
  DndState,
  Locale,
  ScheduleBlock,
  TimerAction,
  TimerSnapshot,
} from '../api/cadenceClient';
import { getBlockCategory, getCategoryColorVar } from '../components/blockMeta';
import {
  formatCountdown,
  formatTimeFromIso,
  localizeBlockTitle,
  type Translations,
} from '../hooks/useI18n';

export interface FloatingMiniWidgetProps {
  timer: TimerSnapshot;
  dnd: DndState;
  fadeIdle: boolean;
  upNextBlocks: ScheduleBlock[];
  locale: Locale;
  standalone?: boolean;
  t: Translations;
  onTimerAction: (action: TimerAction, snoozeMin?: number) => void;
}

export function FloatingMiniWidget({
  timer,
  dnd,
  fadeIdle,
  upNextBlocks,
  locale,
  standalone = false,
  t,
  onTimerAction,
}: FloatingMiniWidgetProps) {
  const category = timer.active_block_type ? getBlockCategory(timer.active_block_type) : 'focus';
  const dotColor = dnd.active ? 'var(--amber)' : getCategoryColorVar(category);
  const isHidden = dnd.hide_mini_widget;

  return (
    <aside
      data-testid="floating-mini-widget"
      aria-label={t.miniWidget.label}
      aria-hidden={isHidden ? 'true' : undefined}
      data-fade-idle={fadeIdle ? 'true' : 'false'}
      data-hidden-by-dnd={isHidden ? 'true' : 'false'}
      className={[
        'cadence-solid flex h-16 w-[300px] items-center justify-between gap-2 rounded-full px-3.5 transition-opacity duration-200',
        standalone ? 'mx-auto my-auto' : 'fixed right-5 bottom-5 z-40',
        isHidden ? 'hidden' : '',
        fadeIdle ? 'opacity-65 hover:opacity-100' : 'opacity-100',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{
        borderColor: 'var(--focus-border)',
      }}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: dotColor }}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-1.5">
            <span
              data-testid="mini-widget-countdown"
              className="text-sm font-bold tabular-nums"
              style={{ color: 'var(--focus-text)' }}
            >
              {formatCountdown(timer.remaining_sec)}
            </span>
            <span
              className="truncate text-[11px] font-semibold"
              title={timer.active_block_title ? localizeBlockTitle(timer.active_block_title, locale) : ''}
            >
              {timer.active_block_title
                ? localizeBlockTitle(timer.active_block_title, locale)
                : t.timer.noActiveBlock}
            </span>
          </div>
          {timer.next_hint ? (
            <div className="truncate text-[10px]" style={{ color: 'var(--muted)' }}>
              {t.miniWidget.upNext}: {localizeBlockTitle(timer.next_hint, locale)}
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {timer.state === 'running' ? (
          <button
            type="button"
            onClick={() => onTimerAction('pause')}
            aria-label={t.miniWidget.pause}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border"
            style={{
              backgroundColor: 'var(--surface-2)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text)',
            }}
          >
            <Pause size={12} aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            disabled={!timer.active_block_id}
            onClick={() => onTimerAction(timer.state === 'paused' ? 'resume' : 'start')}
            aria-label={t.miniWidget.resume}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border disabled:opacity-40"
            style={{
              backgroundColor: 'var(--focus-soft)',
              borderColor: 'var(--focus-border)',
              color: 'var(--focus-text)',
            }}
          >
            <Play size={12} aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          disabled={!timer.active_block_id}
          onClick={() => onTimerAction('snooze', 5)}
          aria-label={t.miniWidget.snooze5}
          className="flex h-7 cursor-pointer items-center justify-center rounded-full border px-1.5 text-[10px] font-semibold disabled:opacity-40"
          style={{
            backgroundColor: 'var(--surface-2)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
          }}
        >
          +5m
        </button>

        <button
          type="button"
          disabled={!timer.active_block_id}
          onClick={() => onTimerAction('complete')}
          aria-label={t.miniWidget.complete}
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border disabled:opacity-40"
          style={{
            backgroundColor: 'var(--emerald-soft)',
            borderColor: 'var(--emerald-border)',
            color: 'var(--emerald-text)',
          }}
        >
          <Check size={12} aria-hidden="true" />
        </button>

        <Popover.Root>
          <Popover.Trigger asChild>
            <button
              type="button"
              aria-label={t.miniWidget.upNext}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border"
              style={{
                backgroundColor: 'var(--surface-2)',
                borderColor: 'var(--border)',
                color: 'var(--muted)',
              }}
            >
              <ListOrdered size={12} aria-hidden="true" />
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              side="top"
              align="end"
              sideOffset={8}
              className="cadence-solid z-50 w-64 rounded-xl p-3 text-xs"
            >
              <div
                className="mb-2 text-[10px] font-bold tracking-wider uppercase"
                style={{ color: 'var(--muted)' }}
              >
                {t.miniWidget.upNext}
              </div>
              {upNextBlocks.length === 0 ? (
                <p style={{ color: 'var(--muted)' }}>{t.timer.upNextEmpty}</p>
              ) : (
                <ul className="flex flex-col gap-1.5">
                  {upNextBlocks.map((block) => {
                    const cat = getBlockCategory(block.block_type);
                    return (
                      <li
                        key={block.id}
                        className="flex items-center justify-between gap-2 rounded-lg px-2 py-1"
                        style={{ backgroundColor: 'var(--bg)' }}
                      >
                        <span className="flex min-w-0 items-center gap-1.5">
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
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </div>
    </aside>
  );
}
