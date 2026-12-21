import { Droplets, PersonStanding } from 'lucide-react';
import type { WellnessDailyLog } from '../api/cadenceClient';
import type { Translations } from '../hooks/useI18n';

export interface HealthCardProps {
  wellness: WellnessDailyLog;
  isPending: boolean;
  t: Translations;
  onLogWater: () => void;
  onLogStretch: () => void;
  onEditGoals: () => void;
}

export function HealthCard({
  wellness,
  isPending,
  t,
  onLogWater,
  onLogStretch,
  onEditGoals,
}: HealthCardProps) {
  const waterGoal = Math.max(1, wellness.water_goal);
  const stretchGoal = Math.max(1, wellness.stretch_goal);
  const waterPct = Math.min(100, Math.round((wellness.water_cups / waterGoal) * 100));
  const stretchPct = Math.min(100, Math.round((wellness.stretch_count / stretchGoal) * 100));

  return (
    <section aria-labelledby="health-heading" className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2
          id="health-heading"
          className="text-[11px] font-bold tracking-widest uppercase"
          style={{ color: 'var(--muted)' }}
        >
          {t.health.title}
        </h2>
        <button
          type="button"
          onClick={onEditGoals}
          className="cursor-pointer rounded-md border px-2 py-0.5 text-[11px] font-medium"
          style={{
            backgroundColor: 'var(--surface-2)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
          }}
        >
          {t.health.editGoals}
        </button>
      </div>

      <div className="cadence-surface flex flex-col gap-3 rounded-2xl p-3.5">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Droplets size={13} aria-hidden="true" style={{ color: 'var(--emerald-text)' }} />
              {t.health.water}
            </span>
            <div className="flex items-center gap-2">
              <span className="font-semibold tabular-nums" data-testid="water-count">
                {wellness.water_cups}/{wellness.water_goal}
              </span>
              <button
                type="button"
                disabled={isPending}
                onClick={onLogWater}
                aria-label={t.health.logWater}
                className="cursor-pointer rounded-md border px-2 py-0.5 text-[11px] font-semibold disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--emerald-soft)',
                  borderColor: 'var(--emerald-border)',
                  color: 'var(--emerald-text)',
                }}
              >
                +1
              </button>
            </div>
          </div>
          <div
            role="progressbar"
            aria-label={t.health.waterProgressLabel}
            aria-valuenow={wellness.water_cups}
            aria-valuemin={0}
            aria-valuemax={wellness.water_goal}
            className="h-2 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--surface-2)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${waterPct}%`, backgroundColor: 'var(--emerald)' }}
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <PersonStanding size={14} aria-hidden="true" style={{ color: 'var(--emerald-text)' }} />
              {t.health.stretch}
            </span>
            <div className="flex items-center gap-2">
              <span className="font-semibold tabular-nums" data-testid="stretch-count">
                {wellness.stretch_count}/{wellness.stretch_goal}
              </span>
              <button
                type="button"
                disabled={isPending}
                onClick={onLogStretch}
                aria-label={t.health.logStretch}
                className="cursor-pointer rounded-md border px-2 py-0.5 text-[11px] font-semibold disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--emerald-soft)',
                  borderColor: 'var(--emerald-border)',
                  color: 'var(--emerald-text)',
                }}
              >
                +1
              </button>
            </div>
          </div>
          <div
            role="progressbar"
            aria-label={t.health.stretchProgressLabel}
            aria-valuenow={wellness.stretch_count}
            aria-valuemin={0}
            aria-valuemax={wellness.stretch_goal}
            className="h-2 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--surface-2)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${stretchPct}%`, backgroundColor: 'var(--emerald)' }}
            />
          </div>
        </div>

        <div
          className="flex items-center justify-between border-t pt-2 text-[11px]"
          style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
        >
          <span>{t.health.pomodorosDone}</span>
          <span className="font-semibold tabular-nums" style={{ color: 'var(--focus-text)' }}>
            {wellness.pomodoros_done}
          </span>
        </div>
      </div>
    </section>
  );
}
