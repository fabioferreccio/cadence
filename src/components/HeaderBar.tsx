import * as Popover from '@radix-ui/react-popover';
import {
  BarChart3,
  Bell,
  BellOff,
  Calendar,
  CalendarDays,
  ChevronDown,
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
import { useState } from 'react';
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
  onOpenWorkdayMap?: () => void;
  onOpenWhatsNew?: () => void;
  onOpenUpdateNotes?: () => void;
  onToggleMiniWidgetPreview: () => void;
  onDismissUpdate?: () => void;
}

const LOCALE_OPTIONS: Array<{ value: Locale; label: string }> = [
  { value: 'pt-BR', label: 'PT-BR' },
  { value: 'en', label: 'EN' },
  { value: 'es', label: 'ES' },
  { value: 'it', label: 'IT' },
];

type OpenMenu = 'workday' | 'view' | 'system' | null;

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
  onOpenWorkdayMap,
  onOpenWhatsNew,
  onOpenUpdateNotes,
  onToggleMiniWidgetPreview,
  onDismissUpdate,
}: HeaderBarProps) {
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);

  const versionBadge = `v${metrics.app_version} · ${metrics.release_channel.toUpperCase()}`;
  const showUpdateBanner = Boolean(
    updateInfo && updateInfo.update_available && updateInfo.latest_version && !updateDismissed,
  );
  const truncatedNotes = updateInfo?.release_notes
    ? updateInfo.release_notes.length > 100
      ? `${updateInfo.release_notes.slice(0, 100).trimEnd()}…`
      : updateInfo.release_notes
    : null;

  const runAndClose = (fn?: () => void) => {
    setOpenMenu(null);
    fn?.();
  };

  const menuItemClass =
    'flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition hover:bg-white/5';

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
            {onOpenUpdateNotes ? (
              <button
                type="button"
                data-testid="update-view-notes-btn"
                onClick={onOpenUpdateNotes}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition hover:opacity-85"
                style={{
                  backgroundColor: 'var(--surface-solid)',
                  borderColor: 'var(--emerald-border)',
                  color: 'var(--emerald-text)',
                }}
              >
                {t.updates.viewNotes}
              </button>
            ) : null}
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
        className="cadence-surface flex flex-wrap items-center justify-between gap-3 border-x-0 border-t-0 px-4 py-2 backdrop-blur-md"
        style={{ borderRadius: 0 }}
      >
        {/* Left: Brand + Clickable Version + Structured Desktop Menu Bar */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <CadenceLogo size={24} />
            <strong className="text-sm font-semibold tracking-tight">{t.appName}</strong>
            <button
              type="button"
              data-testid="version-badge-btn"
              onClick={onOpenWhatsNew}
              title={t.header.whatsNew}
              className="cursor-pointer rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide transition hover:opacity-85"
              style={{
                color: 'var(--amber-text)',
                backgroundColor: 'var(--amber-soft)',
                border: '1px solid var(--amber-border)',
              }}
            >
              {versionBadge}
            </button>
          </div>

          <span
            aria-hidden="true"
            className="hidden h-4 w-px sm:inline-block"
            style={{ backgroundColor: 'var(--border-strong)' }}
          />

          <nav aria-label="Application menu" className="flex items-center gap-1">
            {/* Workday Menu */}
            <Popover.Root
              open={openMenu === 'workday'}
              onOpenChange={(isOpen) => setOpenMenu(isOpen ? 'workday' : null)}
            >
              <Popover.Trigger asChild>
                <button
                  type="button"
                  data-testid="menu-workday-btn"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition hover:bg-white/5"
                  style={{
                    color: openMenu === 'workday' ? 'var(--focus-text)' : 'var(--text)',
                    backgroundColor: openMenu === 'workday' ? 'var(--focus-soft)' : 'transparent',
                  }}
                >
                  <span>{t.header.menuWorkday}</span>
                  <ChevronDown size={12} aria-hidden="true" />
                </button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  align="start"
                  sideOffset={6}
                  className="cadence-solid z-[110] w-52 rounded-xl border p-1.5 shadow-xl"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <button
                    type="button"
                    data-testid="open-reports-btn"
                    onClick={() => runAndClose(onOpenReports)}
                    className={menuItemClass}
                    style={{ color: 'var(--text)' }}
                  >
                    <BarChart3 size={14} aria-hidden="true" style={{ color: 'var(--muted)' }} />
                    <span>{t.header.reports}</span>
                  </button>
                  {onOpenWorkdayMap ? (
                    <button
                      type="button"
                      onClick={() => runAndClose(onOpenWorkdayMap)}
                      className={menuItemClass}
                      style={{ color: 'var(--text)' }}
                    >
                      <CalendarDays size={14} aria-hidden="true" style={{ color: 'var(--muted)' }} />
                      <span>{t.header.workdayMap}</span>
                    </button>
                  ) : null}
                  <div className="my-1 h-px" style={{ backgroundColor: 'var(--border)' }} />
                  <button
                    type="button"
                    onClick={() => runAndClose(onOpenWindDown)}
                    className={menuItemClass}
                    style={{ color: 'var(--text)' }}
                  >
                    <Sunset size={14} aria-hidden="true" style={{ color: 'var(--amber-text)' }} />
                    <span>{t.header.windDown}</span>
                  </button>
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>

            {/* View Menu */}
            <Popover.Root
              open={openMenu === 'view'}
              onOpenChange={(isOpen) => setOpenMenu(isOpen ? 'view' : null)}
            >
              <Popover.Trigger asChild>
                <button
                  type="button"
                  data-testid="menu-view-btn"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition hover:bg-white/5"
                  style={{
                    color: openMenu === 'view' ? 'var(--focus-text)' : 'var(--text)',
                    backgroundColor: openMenu === 'view' ? 'var(--focus-soft)' : 'transparent',
                  }}
                >
                  <span>{t.header.menuView}</span>
                  <ChevronDown size={12} aria-hidden="true" />
                </button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  align="start"
                  sideOffset={6}
                  className="cadence-solid z-[110] w-56 rounded-xl border p-1.5 shadow-xl"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <button
                    type="button"
                    data-testid="toggle-demand-hub-btn"
                    onClick={() => runAndClose(onToggleDemandHub)}
                    aria-pressed={showDemandHub}
                    className={menuItemClass}
                    style={{ color: 'var(--text)' }}
                  >
                    <PanelRight size={14} aria-hidden="true" style={{ color: 'var(--muted)' }} />
                    <span className="flex-1">
                      {showDemandHub ? t.header.demandHubHide : t.header.demandHubShow}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => runAndClose(onToggleMiniWidgetPreview)}
                    aria-pressed={showMiniWidgetPreview}
                    className={menuItemClass}
                    style={{ color: 'var(--text)' }}
                  >
                    <PictureInPicture2 size={14} aria-hidden="true" style={{ color: 'var(--muted)' }} />
                    <span className="flex-1">
                      {showMiniWidgetPreview ? t.header.miniWidgetHide : t.header.miniWidgetShow}
                    </span>
                  </button>
                  <div className="my-1 h-px" style={{ backgroundColor: 'var(--border)' }} />
                  <button
                    type="button"
                    onClick={() => runAndClose(onToggleTheme)}
                    className={menuItemClass}
                    style={{ color: 'var(--text)' }}
                  >
                    {resolvedTheme === 'dark' ? (
                      <Sun size={14} aria-hidden="true" style={{ color: 'var(--muted)' }} />
                    ) : (
                      <Moon size={14} aria-hidden="true" style={{ color: 'var(--muted)' }} />
                    )}
                    <span>
                      {resolvedTheme === 'dark' ? t.header.themeLight : t.header.themeDark}
                    </span>
                  </button>
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>

            {/* System Menu */}
            <Popover.Root
              open={openMenu === 'system'}
              onOpenChange={(isOpen) => setOpenMenu(isOpen ? 'system' : null)}
            >
              <Popover.Trigger asChild>
                <button
                  type="button"
                  data-testid="menu-system-btn"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition hover:bg-white/5"
                  style={{
                    color: openMenu === 'system' ? 'var(--focus-text)' : 'var(--text)',
                    backgroundColor: openMenu === 'system' ? 'var(--focus-soft)' : 'transparent',
                  }}
                >
                  <span>{t.header.menuSystem}</span>
                  <ChevronDown size={12} aria-hidden="true" />
                </button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  align="start"
                  sideOffset={6}
                  className="cadence-solid z-[110] w-52 rounded-xl border p-1.5 shadow-xl"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <button
                    type="button"
                    onClick={() => runAndClose(onOpenIntegrations)}
                    className={menuItemClass}
                    style={{ color: 'var(--text)' }}
                  >
                    <Calendar size={14} aria-hidden="true" style={{ color: 'var(--muted)' }} />
                    <span>{t.header.integrations}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => runAndClose(onOpenSettings)}
                    className={menuItemClass}
                    style={{ color: 'var(--text)' }}
                  >
                    <Settings size={14} aria-hidden="true" style={{ color: 'var(--muted)' }} />
                    <span>{t.header.settings}</span>
                  </button>
                  {onOpenWhatsNew ? (
                    <>
                      <div className="my-1 h-px" style={{ backgroundColor: 'var(--border)' }} />
                      <button
                        type="button"
                        onClick={() => runAndClose(onOpenWhatsNew)}
                        className={menuItemClass}
                        style={{ color: 'var(--text)' }}
                      >
                        <Sparkles size={14} aria-hidden="true" style={{ color: 'var(--focus-text)' }} />
                        <span>{t.header.whatsNew}</span>
                      </button>
                    </>
                  ) : null}
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          </nav>
        </div>

        {/* Right: Quick Status Controls (Locale + DND) */}
        <div className="flex items-center gap-1.5">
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
            {dnd.active ? (
              <BellOff size={13} aria-hidden="true" />
            ) : (
              <Bell size={13} aria-hidden="true" />
            )}
            <span>{dnd.active ? t.header.autoDndOn : t.header.autoDndOff}</span>
          </button>
        </div>
      </header>
    </div>
  );
}
