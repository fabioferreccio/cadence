import { useMemo, useState } from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  ExternalLink,
  GitBranch,
  Link2,
  MessageSquare,
  PanelRightClose,
  RefreshCw,
  Send,
  Sparkles,
  Timer,
  Unlink,
} from 'lucide-react';
import type {
  DemandItem,
  DemandReplyDrafts,
  PipelineStatus,
  ScheduleBlock,
  TaskItem,
  TaskTriageItem,
  TimerSnapshot,
} from '../api/cadenceClient';
import {
  useAutoCorrelateTasks,
  useBindTaskToBlock,
  useDemandQueue,
  useDraftDemandReplies,
  useLinkTaskCorrelation,
  useSendDemandReply,
  useSyncDemands,
  useSyncTasks,
  useTasks,
  useTriageTasksAi,
  useUnlinkTaskCorrelation,
  useUpdateDemandStatus,
} from '../hooks/useCadenceData';
import type { Translations } from '../hooks/useI18n';

export interface DemandHubPanelProps {
  blocks: ScheduleBlock[];
  timer: TimerSnapshot;
  t: Translations;
  onCollapse: () => void;
}

type TaskFilter = 'all' | 'gitlab' | 'github' | 'clickup' | 'failed_ci';

const inputStyle = {
  backgroundColor: 'var(--bg)',
  borderColor: 'var(--border-strong)',
  color: 'var(--text)',
};

function formatWaitMinutes(receivedAt: string): string {
  const receivedMs = Date.parse(receivedAt);
  if (Number.isNaN(receivedMs)) return '—';
  const diffMin = Math.max(0, Math.round((Date.now() - receivedMs) / 60000));
  if (diffMin < 60) return `${diffMin}m`;
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

function getPipelineStyle(status: PipelineStatus) {
  switch (status) {
    case 'passing':
      return {
        backgroundColor: 'var(--emerald-soft)',
        borderColor: 'var(--emerald-border)',
        color: 'var(--emerald-text)',
      };
    case 'failed':
      return {
        backgroundColor: 'var(--danger-soft)',
        borderColor: 'var(--danger-border)',
        color: 'var(--danger-text)',
      };
    case 'running':
      return {
        backgroundColor: 'var(--focus-soft)',
        borderColor: 'var(--focus-border)',
        color: 'var(--focus-text)',
      };
    case 'pending':
      return {
        backgroundColor: 'var(--amber-soft)',
        borderColor: 'var(--amber-border)',
        color: 'var(--amber-text)',
      };
  }
}

export function DemandHubPanel({ blocks, timer, t, onCollapse }: DemandHubPanelProps) {
  const [activeTab, setActiveTab] = useState<'slack' | 'tasks'>('slack');

  // Slack FIFO state
  const demandsQuery = useDemandQueue(false, true);
  const syncDemands = useSyncDemands();
  const draftReplies = useDraftDemandReplies();
  const sendReply = useSendDemandReply();
  const updateDemandStatus = useUpdateDemandStatus();

  const [slackSearch, setSlackSearch] = useState('');
  const [openDrawerId, setOpenDrawerId] = useState<string | null>(null);
  const [draftsByDemand, setDraftsByDemand] = useState<Record<string, DemandReplyDrafts>>({});
  const [replyTextByDemand, setReplyTextByDemand] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [slackNotice, setSlackNotice] = useState<string | null>(null);

  // Tasks state
  const tasksQuery = useTasks(activeTab === 'tasks');
  const syncTasks = useSyncTasks();
  const autoCorrelate = useAutoCorrelateTasks();
  const linkCorrelation = useLinkTaskCorrelation();
  const unlinkCorrelation = useUnlinkTaskCorrelation();
  const bindTaskToBlock = useBindTaskToBlock();
  const triageTasksAi = useTriageTasksAi();

  const [taskSearch, setTaskSearch] = useState('');
  const [taskFilter, setTaskFilter] = useState<TaskFilter>('all');
  const [aiRanks, setAiRanks] = useState<Record<string, TaskTriageItem>>({});
  const [taskNotice, setTaskNotice] = useState<string | null>(null);

  const sortedDemands = useMemo(() => {
    const items = demandsQuery.data ?? [];
    const q = slackSearch.trim().toLowerCase();
    return [...items]
      .sort((a, b) => a.received_at.localeCompare(b.received_at))
      .filter((item) => {
        if (!q) return true;
        return (
          item.requester.toLowerCase().includes(q) ||
          (item.channel_label ?? '').toLowerCase().includes(q) ||
          item.raw_preview.toLowerCase().includes(q) ||
          (item.ai_summary ?? '').toLowerCase().includes(q)
        );
      });
  }, [demandsQuery.data, slackSearch]);

  const allTasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data]);
  const taskById = useMemo(() => new Map(allTasks.map((task) => [task.id, task])), [allTasks]);
  const clickUpTasks = useMemo(
    () => allTasks.filter((task) => task.provider === 'clickup'),
    [allTasks],
  );

  const filteredTasks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    const list = allTasks.filter((task) => {
      if (taskFilter === 'gitlab' && task.provider !== 'gitlab') return false;
      if (taskFilter === 'github' && task.provider !== 'github') return false;
      if (taskFilter === 'clickup' && task.provider !== 'clickup') return false;
      if (taskFilter === 'failed_ci' && task.pipeline_status !== 'failed') return false;
      if (!q) return true;
      return (
        task.title.toLowerCase().includes(q) ||
        task.external_id.toLowerCase().includes(q) ||
        task.provider.toLowerCase().includes(q)
      );
    });
    if (Object.keys(aiRanks).length > 0) {
      return [...list].sort((a, b) => {
        const ra = aiRanks[a.id]?.rank ?? Number.MAX_SAFE_INTEGER;
        const rb = aiRanks[b.id]?.rank ?? Number.MAX_SAFE_INTEGER;
        return ra - rb;
      });
    }
    return list;
  }, [allTasks, taskFilter, taskSearch, aiRanks]);

  const targetPomodoroBlock = useMemo(() => {
    const activePomo = blocks.find(
      (b) => b.id === timer.active_block_id && b.block_type === 'pomodoro',
    );
    if (activePomo) return activePomo;
    return blocks.find((b) => b.block_type === 'pomodoro' && b.status === 'planned') ?? null;
  }, [blocks, timer.active_block_id]);

  const handleOpenReplyDrawer = (demand: DemandItem) => {
    if (openDrawerId === demand.id) {
      setOpenDrawerId(null);
      return;
    }
    setOpenDrawerId(demand.id);
    setSlackNotice(null);
    if (!draftsByDemand[demand.id]) {
      draftReplies.mutate(demand.id, {
        onSuccess: (drafts) => {
          setDraftsByDemand((prev) => ({ ...prev, [demand.id]: drafts }));
          const firstOption = drafts.options[0];
          if (firstOption) {
            setReplyTextByDemand((prev) =>
              prev[demand.id] ? prev : { ...prev, [demand.id]: firstOption.text },
            );
          }
        },
      });
    }
  };

  const handleSendReply = (demandId: string) => {
    const text = (replyTextByDemand[demandId] ?? '').trim();
    if (!text) return;
    sendReply.mutate(
      { demandId, text },
      {
        onSuccess: () => {
          setOpenDrawerId(null);
          setSlackNotice(t.demandHub.slack.sentNotice);
        },
      },
    );
  };

  const handleCopyReply = async (demandId: string) => {
    const text = (replyTextByDemand[demandId] ?? '').trim();
    if (!text) return;
    try {
      await navigator.clipboard?.writeText(text);
    } catch {
      // Clipboard may be unavailable in headless test environments.
    }
    setCopiedId(demandId);
  };

  const handleAiRank = () => {
    setTaskNotice(null);
    triageTasksAi.mutate(undefined, {
      onSuccess: (result) => {
        const nextMap: Record<string, TaskTriageItem> = {};
        for (const item of result.ranked) {
          nextMap[item.task_id] = item;
        }
        setAiRanks(nextMap);
      },
    });
  };

  const handleBindToPomodoro = (task: TaskItem) => {
    if (!targetPomodoroBlock) {
      setTaskNotice(t.demandHub.tasks.noPomodoroBlock);
      return;
    }
    bindTaskToBlock.mutate(
      { blockId: targetPomodoroBlock.id, taskId: task.id },
      {
        onSuccess: () => {
          setTaskNotice(`${t.demandHub.tasks.boundNotice} (${task.external_id})`);
        },
      },
    );
  };

  const queuedCount = (demandsQuery.data ?? []).length;

  return (
    <aside
      aria-label={t.demandHub.title}
      data-testid="demand-hub-panel"
      className="cadence-surface flex flex-col gap-3 rounded-2xl p-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          className="text-[11px] font-bold tracking-widest uppercase"
          style={{ color: 'var(--muted)' }}
        >
          {t.demandHub.title}
        </h2>
        <button
          type="button"
          onClick={onCollapse}
          aria-label={t.demandHub.collapsePanel}
          title={t.demandHub.collapsePanel}
          className="inline-flex cursor-pointer items-center justify-center rounded-lg border p-1"
          style={{
            backgroundColor: 'var(--surface-2)',
            borderColor: 'var(--border)',
            color: 'var(--muted)',
          }}
        >
          <PanelRightClose size={13} aria-hidden="true" />
        </button>
      </div>

      <Tabs.Root
        value={activeTab}
        onValueChange={(value) => setActiveTab(value as 'slack' | 'tasks')}
        className="flex flex-col gap-3"
      >
        <Tabs.List
          className="grid grid-cols-2 gap-1 rounded-xl border p-1"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          <Tabs.Trigger
            value="slack"
            data-testid="tab-slack-fifo"
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition"
            style={
              activeTab === 'slack'
                ? {
                    backgroundColor: 'var(--surface-solid)',
                    color: 'var(--text)',
                    boxShadow: 'var(--shadow-sm)',
                  }
                : { color: 'var(--muted)', backgroundColor: 'transparent' }
            }
          >
            <MessageSquare size={12} aria-hidden="true" />
            <span>{t.demandHub.tabs.slack}</span>
            <span
              data-testid="slack-queued-count"
              className="rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums"
              style={{
                backgroundColor: queuedCount > 0 ? 'var(--amber-soft)' : 'var(--surface-2)',
                color: queuedCount > 0 ? 'var(--amber-text)' : 'var(--muted)',
              }}
            >
              {queuedCount}
            </span>
          </Tabs.Trigger>
          <Tabs.Trigger
            value="tasks"
            data-testid="tab-dev-tasks"
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition"
            style={
              activeTab === 'tasks'
                ? {
                    backgroundColor: 'var(--surface-solid)',
                    color: 'var(--text)',
                    boxShadow: 'var(--shadow-sm)',
                  }
                : { color: 'var(--muted)', backgroundColor: 'transparent' }
            }
          >
            <GitBranch size={12} aria-hidden="true" />
            <span>{t.demandHub.tabs.tasks}</span>
            <span
              className="rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums"
              style={{
                backgroundColor: 'var(--surface-2)',
                color: 'var(--muted)',
              }}
            >
              {allTasks.length}
            </span>
          </Tabs.Trigger>
        </Tabs.List>

        <Tabs.Content value="slack" className="flex flex-col gap-2.5">
          <div className="flex items-center gap-1.5">
            <input
              type="search"
              aria-label={t.demandHub.slack.searchPlaceholder}
              placeholder={t.demandHub.slack.searchPlaceholder}
              value={slackSearch}
              onChange={(e) => setSlackSearch(e.target.value)}
              className="min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-xs"
              style={inputStyle}
            />
            <button
              type="button"
              disabled={syncDemands.isPending}
              onClick={() => syncDemands.mutate()}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium disabled:opacity-60"
              style={{
                backgroundColor: 'var(--surface-2)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              <RefreshCw
                size={12}
                aria-hidden="true"
                className={syncDemands.isPending ? 'animate-spin' : undefined}
              />
              {syncDemands.isPending ? t.demandHub.slack.syncing : t.demandHub.slack.sync}
            </button>
          </div>

          {slackNotice ? (
            <div
              role="status"
              data-testid="slack-notice"
              className="rounded-lg border px-2.5 py-1.5 text-[11px]"
              style={{
                backgroundColor: 'var(--emerald-soft)',
                borderColor: 'var(--emerald-border)',
                color: 'var(--emerald-text)',
              }}
            >
              {slackNotice}
            </div>
          ) : null}

          {sortedDemands.length === 0 ? (
            <div
              data-testid="slack-empty-state"
              className="rounded-xl border border-dashed p-5 text-center"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--muted)' }}
            >
              <p className="text-xs font-semibold" style={{ color: 'var(--text)' }}>
                {t.demandHub.slack.emptyTitle}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed">{t.demandHub.slack.emptyBody}</p>
            </div>
          ) : (
            <ol className="flex flex-col gap-2" data-testid="slack-fifo-list">
              {sortedDemands.map((demand, idx) => {
                const isDrawerOpen = openDrawerId === demand.id;
                const drafts = draftsByDemand[demand.id];
                const replyText = replyTextByDemand[demand.id] ?? '';

                return (
                  <li
                    key={demand.id}
                    data-testid={`demand-card-${demand.id}`}
                    className="flex flex-col gap-2 rounded-xl border p-3 text-xs"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-bold tabular-nums"
                          style={{
                            backgroundColor: 'var(--focus-soft)',
                            color: 'var(--focus-text)',
                          }}
                        >
                          #{idx + 1}
                        </span>
                        <span className="truncate font-semibold">{demand.requester}</span>
                        {demand.channel_label ? (
                          <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
                            {demand.channel_label}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {demand.urgency_flag === 'urgent_suggested' ? (
                          <span
                            className="inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor: 'var(--danger-soft)',
                              borderColor: 'var(--danger-border)',
                              color: 'var(--danger-text)',
                            }}
                          >
                            <AlertTriangle size={10} aria-hidden="true" />
                            {t.demandHub.slack.urgentBadge}
                          </span>
                        ) : null}
                        <span
                          className="inline-flex items-center gap-0.5 text-[10px] tabular-nums"
                          style={{ color: 'var(--muted)' }}
                        >
                          <Clock size={10} aria-hidden="true" />
                          {formatWaitMinutes(demand.received_at)}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text)' }}>
                      {demand.ai_summary ?? demand.raw_preview}
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenReplyDrawer(demand)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold"
                        style={{
                          backgroundColor: 'var(--focus-soft)',
                          borderColor: 'var(--focus-border)',
                          color: 'var(--focus-text)',
                        }}
                      >
                        <Sparkles size={11} aria-hidden="true" />
                        {isDrawerOpen ? t.demandHub.slack.closeDrawer : t.demandHub.slack.replyBtn}
                      </button>
                      <button
                        type="button"
                        disabled={updateDemandStatus.isPending}
                        onClick={() =>
                          updateDemandStatus.mutate({ demandId: demand.id, status: 'done' })
                        }
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium disabled:opacity-50"
                        style={{
                          backgroundColor: 'var(--emerald-soft)',
                          borderColor: 'var(--emerald-border)',
                          color: 'var(--emerald-text)',
                        }}
                      >
                        <Check size={11} aria-hidden="true" />
                        {t.demandHub.slack.markDone}
                      </button>
                      <button
                        type="button"
                        disabled={updateDemandStatus.isPending}
                        onClick={() =>
                          updateDemandStatus.mutate({ demandId: demand.id, status: 'deferred' })
                        }
                        className="cursor-pointer rounded-lg border px-2 py-1 text-[11px] font-medium disabled:opacity-50"
                        style={{
                          backgroundColor: 'var(--surface-2)',
                          borderColor: 'var(--border)',
                          color: 'var(--muted)',
                        }}
                      >
                        {t.demandHub.slack.defer}
                      </button>
                    </div>

                    {isDrawerOpen ? (
                      <div
                        data-testid={`reply-drawer-${demand.id}`}
                        className="mt-1 flex flex-col gap-2 rounded-xl border p-2.5"
                        style={{
                          backgroundColor: 'var(--surface)',
                          borderColor: 'var(--border-strong)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-[10px] font-bold tracking-wider uppercase"
                            style={{ color: 'var(--muted)' }}
                          >
                            {t.demandHub.slack.aiOptionsTitle}
                          </span>
                          {drafts ? (
                            <span
                              className="rounded-full border px-1.5 py-0.5 text-[10px]"
                              style={{
                                borderColor: 'var(--border)',
                                color: 'var(--muted)',
                              }}
                            >
                              {drafts.source === 'local_ai'
                                ? t.demandHub.slack.sourceAi
                                : t.demandHub.slack.sourceDeterministic}
                            </span>
                          ) : null}
                        </div>

                        {draftReplies.isPending && !drafts ? (
                          <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                            {t.demandHub.slack.drafting}
                          </p>
                        ) : drafts ? (
                          <div className="flex flex-wrap gap-1.5">
                            {drafts.options.map((opt) => (
                              <button
                                key={opt.tone}
                                type="button"
                                onClick={() =>
                                  setReplyTextByDemand((prev) => ({
                                    ...prev,
                                    [demand.id]: opt.text,
                                  }))
                                }
                                className="cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition"
                                style={
                                  replyText === opt.text
                                    ? {
                                        backgroundColor: 'var(--focus)',
                                        borderColor: 'var(--focus-border)',
                                        color: '#ffffff',
                                      }
                                    : {
                                        backgroundColor: 'var(--surface-2)',
                                        borderColor: 'var(--border)',
                                        color: 'var(--text)',
                                      }
                                }
                              >
                                {opt.tone}
                              </button>
                            ))}
                          </div>
                        ) : null}

                        <textarea
                          rows={3}
                          aria-label={t.demandHub.slack.replyPlaceholder}
                          placeholder={t.demandHub.slack.replyPlaceholder}
                          value={replyText}
                          onChange={(e) =>
                            setReplyTextByDemand((prev) => ({
                              ...prev,
                              [demand.id]: e.target.value,
                            }))
                          }
                          className="w-full rounded-lg border p-2 text-xs leading-relaxed"
                          style={inputStyle}
                        />

                        <p className="text-[10px]" style={{ color: 'var(--muted)' }}>
                          {t.demandHub.slack.hitlNotice}
                        </p>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={sendReply.isPending || !replyText.trim()}
                            onClick={() => handleSendReply(demand.id)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
                            style={{
                              backgroundColor: 'var(--focus)',
                              borderColor: 'var(--focus-border)',
                            }}
                          >
                            <Send size={11} aria-hidden="true" />
                            {sendReply.isPending
                              ? t.demandHub.slack.sending
                              : t.demandHub.slack.sendToSlack}
                          </button>
                          <button
                            type="button"
                            disabled={!replyText.trim()}
                            onClick={() => void handleCopyReply(demand.id)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium disabled:opacity-50"
                            style={{
                              backgroundColor: 'var(--surface-2)',
                              borderColor: 'var(--border)',
                              color: 'var(--text)',
                            }}
                          >
                            <Copy size={11} aria-hidden="true" />
                            {copiedId === demand.id
                              ? t.demandHub.slack.copied
                              : t.demandHub.slack.copy}
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          )}
        </Tabs.Content>

        <Tabs.Content value="tasks" className="flex flex-col gap-2.5">
          <div className="flex items-center gap-1.5">
            <input
              type="search"
              aria-label={t.demandHub.tasks.searchPlaceholder}
              placeholder={t.demandHub.tasks.searchPlaceholder}
              value={taskSearch}
              onChange={(e) => setTaskSearch(e.target.value)}
              className="min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-xs"
              style={inputStyle}
            />
            <button
              type="button"
              disabled={syncTasks.isPending}
              onClick={() => syncTasks.mutate()}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium disabled:opacity-60"
              style={{
                backgroundColor: 'var(--surface-2)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              <RefreshCw
                size={12}
                aria-hidden="true"
                className={syncTasks.isPending ? 'animate-spin' : undefined}
              />
              {syncTasks.isPending ? t.demandHub.tasks.syncing : t.demandHub.tasks.sync}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Task filters">
            {(
              [
                ['all', t.demandHub.tasks.filters.all],
                ['gitlab', t.demandHub.tasks.filters.gitlab],
                ['github', t.demandHub.tasks.filters.github],
                ['clickup', t.demandHub.tasks.filters.clickup],
                ['failed_ci', t.demandHub.tasks.filters.failedCi],
              ] as const
            ).map(([key, label]) => {
              const active = taskFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTaskFilter(key)}
                  className="cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition"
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
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={autoCorrelate.isPending}
              onClick={() => autoCorrelate.mutate()}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold disabled:opacity-60"
              style={{
                backgroundColor: 'var(--emerald-soft)',
                borderColor: 'var(--emerald-border)',
                color: 'var(--emerald-text)',
              }}
            >
              <Link2 size={11} aria-hidden="true" />
              {autoCorrelate.isPending
                ? t.demandHub.tasks.autoMapping
                : t.demandHub.tasks.autoMap}
            </button>
            <button
              type="button"
              disabled={triageTasksAi.isPending}
              onClick={handleAiRank}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-60"
              style={{
                backgroundColor: 'var(--focus)',
                borderColor: 'var(--focus-border)',
              }}
            >
              <Sparkles size={11} aria-hidden="true" />
              {triageTasksAi.isPending ? t.demandHub.tasks.aiRanking : t.demandHub.tasks.aiRank}
            </button>
          </div>

          {taskNotice ? (
            <div
              role="status"
              data-testid="task-notice"
              className="rounded-lg border px-2.5 py-1.5 text-[11px]"
              style={{
                backgroundColor: 'var(--emerald-soft)',
                borderColor: 'var(--emerald-border)',
                color: 'var(--emerald-text)',
              }}
            >
              {taskNotice}
            </div>
          ) : null}

          {filteredTasks.length === 0 ? (
            <div
              className="rounded-xl border border-dashed p-5 text-center"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--muted)' }}
            >
              <p className="text-xs font-semibold" style={{ color: 'var(--text)' }}>
                {t.demandHub.tasks.emptyTitle}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed">{t.demandHub.tasks.emptyBody}</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-2" data-testid="dev-tasks-list">
              {filteredTasks.map((task) => {
                const rankInfo = aiRanks[task.id];
                const correlatedTargets = task.correlated_task_ids
                  .map((id) => taskById.get(id))
                  .filter((item): item is TaskItem => Boolean(item));
                const availableClickUpTargets = clickUpTasks.filter(
                  (cu) => cu.id !== task.id && !task.correlated_task_ids.includes(cu.id),
                );

                return (
                  <li
                    key={task.id}
                    data-testid={`task-card-${task.id}`}
                    className="flex flex-col gap-2 rounded-xl border p-3 text-xs"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                          style={{
                            backgroundColor: 'var(--surface-2)',
                            borderColor: 'var(--border)',
                            color: 'var(--text)',
                          }}
                        >
                          {t.connections.providers[task.provider]}
                        </span>
                        <span className="font-mono text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
                          {task.external_id}
                        </span>
                        {task.pipeline_status ? (
                          <span
                            data-testid={`pipeline-badge-${task.id}`}
                            className="rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                            style={getPipelineStyle(task.pipeline_status)}
                          >
                            {t.demandHub.tasks.pipeline[task.pipeline_status]}
                          </span>
                        ) : null}
                        {rankInfo ? (
                          <span
                            data-testid={`ai-rank-${task.id}`}
                            className="rounded-full border px-2 py-0.5 text-[10px] font-bold"
                            style={{
                              backgroundColor: 'var(--focus-soft)',
                              borderColor: 'var(--focus-border)',
                              color: 'var(--focus-text)',
                            }}
                            title={rankInfo.reason}
                          >
                            {t.demandHub.tasks.rankBadge} #{rankInfo.rank}
                          </span>
                        ) : null}
                      </div>
                      <a
                        href={task.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${t.demandHub.tasks.openExternal} ${task.external_id}`}
                        className="shrink-0 rounded p-0.5"
                        style={{ color: 'var(--muted)' }}
                      >
                        <ExternalLink size={12} aria-hidden="true" />
                      </a>
                    </div>

                    <p className="font-medium leading-snug">{task.title}</p>

                    {correlatedTargets.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {correlatedTargets.map((target) => (
                          <span
                            key={target.id}
                            data-testid={`correlation-badge-${task.id}-${target.id}`}
                            className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor: 'var(--amber-soft)',
                              borderColor: 'var(--amber-border)',
                              color: 'var(--amber-text)',
                            }}
                          >
                            <Link2 size={10} aria-hidden="true" />
                            {target.external_id}
                            <button
                              type="button"
                              aria-label={`${t.demandHub.tasks.unlink} ${target.external_id}`}
                              onClick={() =>
                                unlinkCorrelation.mutate({
                                  sourceTaskId: task.id,
                                  targetTaskId: target.id,
                                })
                              }
                              className="ml-0.5 cursor-pointer"
                            >
                              <Unlink size={10} aria-hidden="true" />
                            </button>
                          </span>
                        ))}
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      {task.provider !== 'clickup' && availableClickUpTargets.length > 0 ? (
                        <select
                          aria-label={`${t.demandHub.tasks.linkClickUp} ${task.external_id}`}
                          defaultValue=""
                          onChange={(e) => {
                            const targetId = e.target.value;
                            if (!targetId) return;
                            linkCorrelation.mutate({
                              sourceTaskId: task.id,
                              targetTaskId: targetId,
                            });
                            e.target.value = '';
                          }}
                          className="rounded-lg border px-2 py-1 text-[10px]"
                          style={inputStyle}
                        >
                          <option value="">{t.demandHub.tasks.linkClickUp}</option>
                          {availableClickUpTargets.map((cu) => (
                            <option key={cu.id} value={cu.id}>
                              {cu.external_id} — {cu.title}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span />
                      )}

                      <button
                        type="button"
                        disabled={bindTaskToBlock.isPending}
                        onClick={() => handleBindToPomodoro(task)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold disabled:opacity-50"
                        style={{
                          backgroundColor: 'var(--focus-soft)',
                          borderColor: 'var(--focus-border)',
                          color: 'var(--focus-text)',
                        }}
                      >
                        <Timer size={11} aria-hidden="true" />
                        {t.demandHub.tasks.bindToPomodoro}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Tabs.Content>
      </Tabs.Root>
    </aside>
  );
}
