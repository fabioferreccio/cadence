import * as Popover from '@radix-ui/react-popover';
import {
  BarChart3,
  Bell,
  BellOff,
  Calendar,
  ExternalLink,
  Moon,
  PanelRight,
  PictureInPicture2,
  Settings,
  Sparkles,
  Sun,
  Sunset,
  X,
} from 'lucide-react';
import type { DndState, Locale, RuntimeMetrics, UpdateCheckResult } from '../api/cadenceClient';
import type { Translations } from '../hooks/useI18n';
import { CadenceLogo } from './CadenceLogo';

export interface HeaderBarProps {
  metrics: RuntimeMetrics;
  locale: Locale;
  resolvedTheme: 'dark' | 'light';
  dnd: DndState;
  showMiniWidgetPreview: boolean;
  showDemandHub: boolean;
  updateInfo?: UpdateCheckResult | null;
  updateDismissed?: boolean;
  t: Translations;
  onLocaleChange: (locale: Locale) => void;
  onToggleDnd: () => void;
  onToggleTheme: () => void;
  onToggleDemandHub: () => void;
  onOpenReports: () => void;
  onOpenSettings: () => void;
  onOpenIntegrations: () => void;
  onOpenWindDown: () => void;
  onToggleMiniWidgetPreview: () => void;
  onPreviewToast: () => void;
  onPreviewCalmBreak: () => void;
  onDismissUpdate?: () => void;
}

const LOCALE_OPTIONS: Array<{ value: Locale; label: string }> = [
  { value: 'pt-BR', label: 'PT-BR' },
  { value: 'en', label: 'EN' },
  { value: 'es', label: 'ES' },
  { value: 'it', label: 'IT' },
];

export function HeaderBar({
  metrics,
  locale,
  resolvedTheme,
  dnd,
  showMiniWidgetPreview,
  showDemandHub,
  updateInfo,
  updateDismissed = false,
  t,
  onLocaleChange,
  onToggleDnd,
  onToggleTheme,
  onToggleDemandHub,
  onOpenReports,
  onOpenSettings,
  onOpenIntegrations,
  onOpenWindDown,
  onToggleMiniWidgetPreview,
  onPreviewToast,
  onPreviewCalmBreak,
  onDismissUpdate,
}: HeaderBarProps) {
  const versionBadge = `v${metrics.app_version} · ${metrics.release_channel.toUpperCase()}`;
  const showUpdateBanner = Boolean(
    updateInfo && updateInfo.update_available && updateInfo.latest_version && !updateDismissed,
  );
  const truncatedNotes = updateInfo?.release_notes
    ? updateInfo.release_notes.length > 100
      ? `${updateInfo.release_notes.slice(0, 100).trimEnd()}…`
      : updateInfo.release_notes
    : null;

  return (
    <div className="sticky top-0 z-20 flex flex-col">
      {showUpdateBanner && updateInfo ? (
        <div
          role="status"
          data-testid="update-available-banner"
          className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-1.5 text-xs"
          style={{
            backgroundColor: 'var(--emerald-soft)',
            borderColor: 'var(--emerald-border)',
            color: 'var(--emerald-text)',
          }}
        >
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Sparkles size={13} className="shrink-0" aria-hidden="true" />
            <span className="font-semibold">
              {t.updates.available}: v{updateInfo.latest_version}
            </span>
            {truncatedNotes ? (
              <span className="truncate text-[11px] opacity-90">{truncatedNotes}</span>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {updateInfo.release_url ? (
              <a
                href={updateInfo.release_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: 'var(--surface-solid)',
                  borderColor: 'var(--emerald-border)',
                  color: 'var(--emerald-text)',
                }}
              >
                {t.updates.downloadRelease}
                <ExternalLink size={11} aria-hidden="true" />
              </a>
            ) : null}
            {onDismissUpdate ? (
              <button
                type="button"
                aria-label={t.updates.dismiss}
                onClick={onDismissUpdate}
                className="inline-flex cursor-pointer items-center rounded-md p-0.5 transition hover:opacity-80"
                style={{ color: 'var(--emerald-text)' }}
              >
                <X size={13} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
      <header
        className="cadence-surface flex flex-wrap items-center justify-between gap-3 border-x-0 border-t-0 px-4 py-2.5 backdrop-blur-md"
        style={{ borderRadius: 0 }}
      >
      <div className="flex items-center gap-2.5">
        <CadenceLogo size={26} />
        <div className="flex flex-wrap items-center gap-2">
          <strong className="text-sm font-semibold tracking-tight">{t.appName}</strong>
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide"
            style={{
              color: 'var(--amber-text)',
              backgroundColor: 'var(--amber-soft)',
              border: '1px solid var(--amber-border)',
            }}
          >
            {versionBadge}
          </span>
        </div>
      </div>

      <nav aria-label="Primary actions" className="flex flex-wrap items-center gap-1.5">
        <label className="sr-only" htmlFor="header-locale-select">
          {t.localeLabel}
        </label>
        <select
          id="header-locale-select"
          aria-label={t.localeLabel}
          value={locale}
          onChange={(event) => onLocaleChange(event.target.value as Locale)}
          className="cursor-pointer rounded-lg border px-2 py-1.5 text-xs font-medium"
          style={{
            backgroundColor: 'var(--surface-2)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text)',
          }}
        >
          {LOCALE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={onToggleDnd}
          aria-pressed={dnd.active}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition"
          style={
            dnd.active
              ? {
                  backgroundColor: 'var(--amber-soft)',
                  borderColor: 'var(--amber-border)',
                  color: 'var(--amber-text)',
                }
              : {
                  backgroundColor: 'var(--surface-2)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }
          }
        >
          {dnd.active ? <BellOff size={13} aria-hidden="true" /> : <Bell size={13} aria-hidden="true" />}
          <span>{dnd.active ? t.header.autoDndOn : t.header.autoDndOff}</span>
        </button>

        <button
          type="button"
          data-testid="toggle-demand-hub-btn"
          onClick={onToggleDemandHub}
          aria-pressed={showDemandHub}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition"
          style={
            showDemandHub
              ? {
                  backgroundColor: 'var(--focus-soft)',
                  borderColor: 'var(--focus-border)',
                  color: 'var(--focus-text)',
                }
              : {
                  backgroundColor: 'var(--surface-2)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }
          }
        >
          <PanelRight size={13} aria-hidden="true" />
          <span className="hidden sm:inline">
            {showDemandHub ? t.header.demandHubHide : t.header.demandHubShow}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleMiniWidgetPreview}
          aria-pressed={showMiniWidgetPreview}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition"
          style={
            showMiniWidgetPreview
              ? {
                  backgroundColor: 'var(--focus-soft)',
                  borderColor: 'var(--focus-border)',
                  color: 'var(--focus-text)',
                }
              : {
                  backgroundColor: 'var(--surface-2)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }
          }
        >
          <PictureInPicture2 size={13} aria-hidden="true" />
          <span className="hidden sm:inline">
            {showMiniWidgetPreview ? t.header.miniWidgetHide : t.header.miniWidgetShow}
          </span>
        </button>

        <button
          type="button"
          data-testid="open-reports-btn"
          onClick={onOpenReports}
          aria-label={t.header.reports}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition"
          style={{
            backgroundColor: 'var(--surface-2)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
          }}
        >
          <BarChart3 size={13} aria-hidden="true" />
          <span className="hidden md:inline">{t.header.reports}</span>
        </button>

        <button
          type="button"
          onClick={onOpenIntegrations}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition"
          style={{
            backgroundColor: 'var(--surface-2)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
          }}
        >
          <Calendar size={13} aria-hidden="true" />
          <span className="hidden md:inline">{t.header.integrations}</span>
        </button>

        <button
          type="button"
          onClick={onOpenWindDown}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition"
          style={{
            backgroundColor: 'var(--surface-2)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
          }}
        >
          <Sunset size={13} aria-hidden="true" />
          <span className="hidden md:inline">{t.header.windDown}</span>
        </button>

        <Popover.Root>
          <Popover.Trigger asChild>
            <button
              type="button"
              aria-label={t.header.previewAlerts}
              title={t.header.previewAlerts}
              className="inline-flex cursor-pointer items-center justify-center rounded-lg border p-1.5 text-xs font-medium transition"
              style={{
                backgroundColor: 'var(--surface-2)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            >
              <Bell size={14} aria-hidden="true" />
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="end"
              sideOffset={6}
              className="cadence-solid z-50 w-56 rounded-xl p-2 text-xs"
            >
              <p className="px-2 py-1 text-[10px] font-semibold tracking-wider uppercase" style={{ color: 'var(--muted)' }}>
                {t.header.previewAlerts}
              </p>
              <button
                type="button"
                onClick={onPreviewToast}
                className="flex w-full cursor-pointer items-center rounded-lg px-2 py-1.5 text-left transition hover:opacity-90"
                style={{ color: 'var(--text)', backgroundColor: 'transparent' }}
              >
                {t.header.previewToast}
              </button>
              <button
                type="button"
                onClick={onPreviewCalmBreak}
                className="flex w-full cursor-pointer items-center rounded-lg px-2 py-1.5 text-left transition hover:opacity-90"
                style={{ color: 'var(--text)', backgroundColor: 'transparent' }}
              >
                {t.header.previewCalmBreak}
              </button>
              {dnd.suppress_tier2_tier3 ? (
                <p className="mt-1 px-2 py-1 text-[11px]" style={{ color: 'var(--amber-text)' }}>
                  {t.header.alertsSuppressedNote}
                </p>
              ) : null}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label={t.header.settings}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition"
          style={{
            backgroundColor: 'var(--surface-2)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
          }}
        >
          <Settings size={13} aria-hidden="true" />
          <span className="hidden sm:inline">{t.header.settings}</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={resolvedTheme === 'dark' ? t.header.themeLight : t.header.themeDark}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition"
          style={{
            backgroundColor: 'var(--surface-2)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
          }}
        >
          {resolvedTheme === 'dark' ? (
            <Sun size={13} aria-hidden="true" />
          ) : (
            <Moon size={13} aria-hidden="true" />
          )}
          <span className="hidden sm:inline">
            {resolvedTheme === 'dark' ? t.header.themeLight : t.header.themeDark}
          </span>
        </button>
      </nav>
      </header>
    </div>
  );
}
