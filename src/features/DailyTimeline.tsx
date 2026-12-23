import { useState } from 'react';
import {
  CalendarDays,
  CalendarOff,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  Account,
  CalendarSlot,
  Locale,
  LocalAiHealth,
  RsvpCalendarInput,
  ScheduleBlock,
  TimerAction,
  TimerSnapshot,
  WorkdaySettings,
} from '../api/cadenceClient';
import {
  getBlockCategory,
  getCategoryBorderVar,
  getCategoryColorVar,
  getCategorySoftVar,
  getCategoryTextVar,
  type TimelineFilter,
} from '../components/blockMeta';
import { Time24Input } from '../components/Time24Input';
import {
  formatDateHeading,
  formatTimeFromIso,
  localizeBlockTitle,
  type Translations,
} from '../hooks/useI18n';
import { ActiveTimerStrip } from './ActiveTimerStrip';

export interface RebalanceNotice {
  source: 'local_ai' | 'deterministic_fallback';
  rationale: string;
}

export interface DailyTimelineProps {
  workdayDate: string;
  todayDate?: string;
  settings: WorkdaySettings;
  blocks: ScheduleBlock[];
  calendarSlots: CalendarSlot[];
  accounts: Account[];
  timer: TimerSnapshot;
  isSyncing: boolean;
  isTimerPending: boolean;
  isHolidayToday: boolean;
  todayHolidayName: string | null;
  localAiHealth: LocalAiHealth;
  isRebalancing: boolean;
  rebalanceNotice: RebalanceNotice | null;
  locale: Locale;
  t: Translations;
  onSync: () => void;
  onOpenNewEvent: () => void;
  onRebalance: () => void;
  onHideSlot: (slotId: string, hidden: boolean) => void;
  onRsvpSlot: (input: RsvpCalendarInput) => void;
  onTimerAction: (action: TimerAction, snoozeMin?: number) => void;
  onMoveBlock?: (blockId: string, newStartTime: string) => void;
  onDeleteBlock?: (blockId: string) => void;
  onSelectDate?: (date: string) => void;
  onOpenWorkdayMap?: () => void;
}

const FILTERS: TimelineFilter[] = ['all', 'focus', 'wellness', 'meetings', 'triage'];

function shiftDateIso(dateIso: string, deltaDays: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  if (!y || !m || !d) return dateIso;
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function currentHhMm(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function extractHhMm(iso: string): string {
  const match = /T(\d{2}:\d{2})/.exec(iso);
  if (match?.[1]) return match[1];
  return '09:00';
}

export function DailyTimeline({
  workdayDate,
  todayDate,
  settings,
  blocks,
  calendarSlots,
  accounts,
  timer,
  isSyncing,
  isTimerPending,
  isHolidayToday,
  todayHolidayName,
  localAiHealth,
  isRebalancing,
  rebalanceNotice,
  locale,
  t,
  onSync,
  onOpenNewEvent,
  onRebalance,
  onHideSlot,
  onRsvpSlot,
  onTimerAction,
  onMoveBlock,
  onDeleteBlock,
  onSelectDate,
  onOpenWorkdayMap,
}: DailyTimelineProps) {
  const [filter, setFilter] = useState<TimelineFilter>('all');
  const [movingBlockId, setMovingBlockId] = useState<string | null>(null);
  const [moveStartTime, setMoveStartTime] = useState<string>('');
  const isToday = !todayDate || workdayDate === todayDate;
  const slotById = new Map(calendarSlots.map((slot) => [slot.id, slot]));
  const accountById = new Map(accounts.map((acc) => [acc.id, acc]));

  const filteredBlocks = blocks.filter((block) => {
    if (filter === 'all') return true;
    return getBlockCategory(block.block_type) === filter;
  });

  const upNextBlocks = blocks
    .filter((block) => block.status === 'planned' && block.id !== timer.active_block_id)
    .slice(0, 3);

  const hiddenSlots = calendarSlots.filter((slot) => slot.hidden_locally);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base font-semibold tracking-tight">
              {t.timeline.title} · {formatDateHeading(workdayDate, locale)}
            </h1>
            <span
              data-testid="ai-mode-badge"
              className="rounded-full border px-2 py-0.5 text-[10px] font-semibold"
              style={
                localAiHealth.online
                  ? {
                      backgroundColor: 'var(--emerald-soft)',
                      borderColor: 'var(--emerald-border)',
                      color: 'var(--emerald-text)',
                    }
                  : {
                      backgroundColor: 'var(--surface-2)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--muted)',
                    }
              }
            >
              {localAiHealth.online
                ? t.timeline.aiOnlineBadge
                : t.timeline.deterministicModeBadge}
            </span>
          </div>
          <p className="mt-0.5 text-xs tabular-nums" style={{ color: 'var(--muted)' }}>
            {t.timeline.workdaySummary} {settings.start_time}–{settings.end_time} · Pomodoro{' '}
            {settings.pomodoro_min}/{settings.short_break_min}/{settings.long_break_min}m
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onSelectDate ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                data-testid="timeline-prev-day"
                aria-label={t.timeline.prevDay}
                onClick={() => onSelectDate(shiftDateIso(workdayDate, -1))}
                className="inline-flex cursor-pointer items-center justify-center rounded-lg border p-1.5"
                style={{
                  backgroundColor: 'var(--surface-2)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                <ChevronLeft size={13} aria-hidden="true" />
              </button>
              <input
                type="date"
                data-testid="timeline-date-input"
                aria-label={t.timeline.selectDate}
                value={workdayDate}
                onChange={(e) => {
                  if (e.target.value) onSelectDate(e.target.value);
                }}
                className="rounded-lg border px-2 py-1 text-xs tabular-nums"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text)',
                }}
              />
              <button
                type="button"
                data-testid="timeline-next-day"
                aria-label={t.timeline.nextDay}
                onClick={() => onSelectDate(shiftDateIso(workdayDate, 1))}
                className="inline-flex cursor-pointer items-center justify-center rounded-lg border p-1.5"
                style={{
                  backgroundColor: 'var(--surface-2)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                <ChevronRight size={13} aria-hidden="true" />
              </button>
              {!isToday && todayDate ? (
                <button
                  type="button"
                  data-testid="timeline-today-btn"
                  onClick={() => onSelectDate(todayDate)}
                  className="cursor-pointer rounded-lg border px-2 py-1 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--focus-soft)',
                    borderColor: 'var(--focus-border)',
                    color: 'var(--focus-text)',
                  }}
                >
                  {t.timeline.todayBtn}
                </button>
              ) : null}
            </div>
          ) : null}
          {onOpenWorkdayMap ? (
            <button
              type="button"
              data-testid="timeline-workday-map-btn"
              onClick={onOpenWorkdayMap}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium"
              style={{
                backgroundColor: 'var(--surface-2)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              <CalendarDays size={13} aria-hidden="true" />
              {t.timeline.workdayMapBtn}
            </button>
          ) : null}
          <button
            type="button"
            disabled={isSyncing}
            onClick={onSync}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium disabled:opacity-60"
            style={{
              backgroundColor: 'var(--surface-2)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          >
            <RefreshCw
              size={13}
              aria-hidden="true"
              className={isSyncing ? 'animate-spin' : undefined}
            />
            {isSyncing ? t.timeline.syncing : t.timeline.sync}
          </button>
          <button
            type="button"
            onClick={onOpenNewEvent}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--emerald-soft)',
              borderColor: 'var(--emerald-border)',
              color: 'var(--emerald-text)',
            }}
          >
            <Plus size={13} aria-hidden="true" />
            {t.timeline.newEvent.replace(/^\+\s*/, '')}
          </button>
          <button
            type="button"
            data-testid="ai-rebalance-btn"
            disabled={isRebalancing}
            onClick={onRebalance}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
            style={{
              backgroundColor: 'var(--focus)',
              borderColor: 'var(--focus-border)',
            }}
          >
            <Sparkles size={13} aria-hidden="true" />
            {isRebalancing ? t.timeline.aiRebalancing : t.timeline.aiRebalance}
          </button>
        </div>
      </div>

      {isHolidayToday ? (
        <div
          role="status"
          data-testid="holiday-banner"
          className="flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs"
          style={{
            backgroundColor: 'var(--emerald-soft)',
            borderColor: 'var(--emerald-border)',
            color: 'var(--emerald-text)',
          }}
        >
          <CalendarOff size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <strong className="font-semibold">
              {t.timeline.holidayBannerTitle}
              {todayHolidayName ? ` — ${todayHolidayName}` : ''}
            </strong>
            <p className="mt-0.5 text-[11px] opacity-90">{t.timeline.holidayBannerBody}</p>
          </div>
        </div>
      ) : null}

      {rebalanceNotice ? (
        <div
          role="status"
          data-testid="rebalance-notice"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs"
          style={{
            backgroundColor: 'var(--focus-soft)',
            borderColor: 'var(--focus-border)',
            color: 'var(--focus-text)',
          }}
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Sparkles size={13} aria-hidden="true" />
            {rebalanceNotice.rationale}
          </span>
          <span className="rounded-full border px-2 py-0.5 text-[10px] font-semibold" style={{ borderColor: 'var(--focus-border)' }}>
            {rebalanceNotice.source === 'local_ai'
              ? t.timeline.rebalanceSourceAi
              : t.timeline.rebalanceSourceDeterministic}
          </span>
        </div>
      ) : null}

      <ActiveTimerStrip
        timer={timer}
        upNextBlocks={upNextBlocks}
        locale={locale}
        isPending={isTimerPending}
        t={t}
        onTimerAction={onTimerAction}
      />

      <div
        role="group"
        aria-label="Timeline filters"
        className="flex flex-wrap items-center gap-1.5"
      >
        {FILTERS.map((key) => {
          const active = filter === key;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(key)}
              className="cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition"
              style={
                active
                  ? {
                      backgroundColor: 'var(--focus)',
                      borderColor: 'var(--focus)',
                      color: '#ffffff',
                    }
                  : {
                      backgroundColor: 'var(--surface)',
                      borderColor: 'var(--border)',
                      color: 'var(--muted)',
                    }
              }
            >
              {t.timeline.filters[key]}
            </button>
          );
        })}
      </div>

      {isSyncing ? (
        <div
          aria-label={t.timeline.syncing}
          data-testid="sync-skeleton"
          className="flex flex-col gap-2"
        >
          <div className="cadence-skeleton h-12 rounded-xl border" style={{ borderColor: 'var(--border)' }} />
          <div className="cadence-skeleton h-12 rounded-xl border" style={{ borderColor: 'var(--border)' }} />
        </div>
      ) : null}

      {filteredBlocks.length === 0 ? (
        <div
          className="cadence-surface rounded-xl p-6 text-center text-xs"
          style={{ color: 'var(--muted)' }}
        >
          {t.timeline.emptyFiltered}
        </div>
      ) : (
        <ul className="flex flex-col gap-2" data-testid="timeline-list">
          {filteredBlocks.map((block) => {
            const category = getBlockCategory(block.block_type);
            const isActive = block.id === timer.active_block_id;
            const isDone = block.status === 'completed' || block.status === 'skipped';
            const calendarSlotId = block.calendar_slot_id;
            const calendarSlot = calendarSlotId ? slotById.get(calendarSlotId) : undefined;
            const slotAccount = calendarSlot ? accountById.get(calendarSlot.account_id) : undefined;
            const canNotifyOrganizer = Boolean(slotAccount?.write_enabled);

            return (
              <li
                key={block.id}
                data-block-id={block.id}
                className="cadence-surface grid grid-cols-[62px_1fr_auto] items-center gap-3 rounded-xl px-3.5 py-2.5 transition"
                style={{
                  borderLeftWidth: '3px',
                  borderLeftColor: getCategoryColorVar(category),
                  borderColor: isActive ? 'var(--focus-border)' : undefined,
                  boxShadow: isActive ? '0 0 0 1px var(--focus-border), var(--shadow-sm)' : undefined,
                  opacity: isDone ? 0.56 : 1,
                }}
              >
                <div className="text-xs font-semibold tabular-nums" style={{ color: 'var(--muted)' }}>
                  <div>{formatTimeFromIso(block.start_at, locale)}</div>
                  <div className="text-[10px] font-normal">
                    {formatTimeFromIso(block.end_at, locale)}
                  </div>
                </div>

                <div className="min-w-0">
                  <div
                    className={`truncate text-sm font-semibold ${isDone ? 'line-through' : ''}`}
                    title={localizeBlockTitle(block.title, locale)}
                  >
                    {localizeBlockTitle(block.title, locale)}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                      style={{
                        color: getCategoryTextVar(category),
                        backgroundColor: getCategorySoftVar(category),
                        border: `1px solid ${getCategoryBorderVar(category)}`,
                      }}
                    >
                      {t.timeline.blockTypes[block.block_type]}
                    </span>
                    <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
                      {t.timeline.blockStatuses[block.status]}
                    </span>
                    {isToday && isActive ? (
                      <span
                        data-testid="timeline-now-badge"
                        className="rounded-full border px-1.5 py-0.5 text-[10px] font-bold tabular-nums"
                        style={{
                          backgroundColor: 'var(--focus-soft)',
                          borderColor: 'var(--focus-border)',
                          color: 'var(--focus-text)',
                        }}
                      >
                        {t.timeline.nowBadge} · {currentHhMm()}
                      </span>
                    ) : null}
                    {block.source === 'manual' ? (
                      <span
                        className="rounded-full px-1.5 py-0.5 text-[10px] font-medium"
                        style={{
                          backgroundColor: 'var(--surface-2)',
                          color: 'var(--muted)',
                        }}
                      >
                        {t.timeline.localTag}
                      </span>
                    ) : null}
                    {calendarSlot && calendarSlot.rsvp_status === 'accepted' ? (
                      <span
                        data-testid={`rsvp-accepted-${calendarSlot.id}`}
                        className="rounded-full border px-1.5 py-0.5 text-[10px] font-semibold"
                        style={{
                          backgroundColor: 'var(--emerald-soft)',
                          borderColor: 'var(--emerald-border)',
                          color: 'var(--emerald-text)',
                        }}
                      >
                        {t.timeline.rsvpAcceptedTag}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {block.block_type !== 'meeting' ? (
                    <>
                      {onMoveBlock ? (
                        movingBlockId === block.id ? (
                          <div className="inline-flex items-center gap-1">
                            <Time24Input
                              value={moveStartTime}
                              onChange={setMoveStartTime}
                              aria-label={`${t.timeline.moveBlock} ${localizeBlockTitle(block.title, locale)}`}
                              data-testid={`move-block-input-${block.id}`}
                              className="w-16 rounded-lg border px-2 py-1 text-[11px] tabular-nums"
                              style={{
                                backgroundColor: 'var(--bg)',
                                borderColor: 'var(--border-strong)',
                                color: 'var(--text)',
                              }}
                            />
                            <button
                              type="button"
                              data-testid={`move-block-save-${block.id}`}
                              onClick={() => {
                                if (/^\d{2}:\d{2}$/.test(moveStartTime)) {
                                  onMoveBlock(block.id, moveStartTime);
                                  setMovingBlockId(null);
                                }
                              }}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold"
                              style={{
                                backgroundColor: 'var(--focus-soft)',
                                borderColor: 'var(--focus-border)',
                                color: 'var(--focus-text)',
                              }}
                            >
                              {t.timeline.moveSave}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            data-testid={`move-block-btn-${block.id}`}
                            onClick={() => {
                              setMovingBlockId(block.id);
                              setMoveStartTime(extractHhMm(block.start_at));
                            }}
                            aria-label={`${t.timeline.moveBlock} ${localizeBlockTitle(block.title, locale)}`}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium"
                            style={{
                              backgroundColor: 'var(--surface-2)',
                              borderColor: 'var(--border)',
                              color: 'var(--muted)',
                            }}
                          >
                            <Clock size={12} aria-hidden="true" />
                            {t.timeline.moveBlock}
                          </button>
                        )
                      ) : null}
                      {onDeleteBlock ? (
                        <button
                          type="button"
                          data-testid={`remove-block-btn-${block.id}`}
                          onClick={() => {
                            if (movingBlockId === block.id) {
                              setMovingBlockId(null);
                            }
                            onDeleteBlock(block.id);
                          }}
                          aria-label={`${t.timeline.removeBlock} ${localizeBlockTitle(block.title, locale)}`}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium"
                          style={{
                            backgroundColor: 'var(--surface-2)',
                            borderColor: 'var(--border)',
                            color: 'var(--danger-text)',
                          }}
                        >
                          <Trash2 size={12} aria-hidden="true" />
                          {t.timeline.removeBlock}
                        </button>
                      ) : null}
                    </>
                  ) : null}
                  {calendarSlotId ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onRsvpSlot({
                            slot_id: calendarSlotId,
                            rsvp: 'accepted',
                            notify_organizer: canNotifyOrganizer,
                          })
                        }
                        aria-label={`${t.timeline.rsvpGoing} ${block.title}`}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium"
                        style={{
                          backgroundColor: 'var(--emerald-soft)',
                          borderColor: 'var(--emerald-border)',
                          color: 'var(--emerald-text)',
                        }}
                      >
                        <Check size={12} aria-hidden="true" />
                        {t.timeline.rsvpGoing}
                      </button>
                      <button
                        type="button"
                        onClick={() => onHideSlot(calendarSlotId, true)}
                        aria-label={`${t.timeline.hideLocally} ${block.title}`}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium"
                        style={{
                          backgroundColor: 'var(--surface-2)',
                          borderColor: 'var(--border)',
                          color: 'var(--text)',
                        }}
                      >
                        <EyeOff size={12} aria-hidden="true" />
                        {t.timeline.hideLocally}
                      </button>
                      <button
                        type="button"
                        disabled={!canNotifyOrganizer}
                        title={canNotifyOrganizer ? undefined : t.timeline.rsvpWriteDisabledHint}
                        onClick={() =>
                          onRsvpSlot({
                            slot_id: calendarSlotId,
                            rsvp: 'declined',
                            notify_organizer: true,
                          })
                        }
                        aria-label={`${t.timeline.rsvpDeclineNotify} ${block.title}`}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium disabled:cursor-not-allowed disabled:opacity-50"
                        style={{
                          backgroundColor: 'var(--danger-soft)',
                          borderColor: 'var(--danger-border)',
                          color: 'var(--danger-text)',
                        }}
                      >
                        <XCircle size={12} aria-hidden="true" />
                        {t.timeline.rsvpDeclineNotify}
                      </button>
                    </>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {hiddenSlots.length > 0 ? (
        <section
          aria-label={t.timeline.hiddenMeetingsTitle}
          className="cadence-surface flex flex-col gap-2 rounded-xl p-3"
        >
          <h3 className="text-[11px] font-bold tracking-wider uppercase" style={{ color: 'var(--muted)' }}>
            {t.timeline.hiddenMeetingsTitle} ({hiddenSlots.length})
          </h3>
          <ul className="flex flex-col gap-1.5">
            {hiddenSlots.map((slot) => (
              <li
                key={slot.id}
                className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs"
                style={{ backgroundColor: 'var(--bg)', border: '1px solid var(--border)' }}
              >
                <div className="min-w-0">
                  <span className="truncate font-medium">{slot.title}</span>
                  <span className="ml-2 text-[10px] tabular-nums" style={{ color: 'var(--muted)' }}>
                    {formatTimeFromIso(slot.start_at, locale)}–{formatTimeFromIso(slot.end_at, locale)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onHideSlot(slot.id, false)}
                  aria-label={`${t.timeline.unhideLocally} ${slot.title}`}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold"
                  style={{
                    backgroundColor: 'var(--amber-soft)',
                    borderColor: 'var(--amber-border)',
                    color: 'var(--amber-text)',
                  }}
                >
                  <Eye size={12} aria-hidden="true" />
                  {t.timeline.unhideLocally}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
