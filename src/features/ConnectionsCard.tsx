import { Plug, RefreshCw, Sparkles } from 'lucide-react';
import type { Account, LocalAiHealth } from '../api/cadenceClient';
import type { Translations } from '../hooks/useI18n';

export interface ConnectionsCardProps {
  accounts: Account[];
  syncingAccountIds: string[];
  syncErrors: Record<string, string>;
  localAiHealth: LocalAiHealth;
  localAiModel: string;
  t: Translations;
  onManage: () => void;
  onOpenLocalAi: () => void;
  onOpenDevMessaging: () => void;
  onReconnect: (account: Account) => void;
}

export function ConnectionsCard({
  accounts,
  syncingAccountIds,
  syncErrors,
  localAiHealth,
  localAiModel,
  t,
  onManage,
  onOpenLocalAi,
  onOpenDevMessaging,
  onReconnect,
}: ConnectionsCardProps) {
  const devProviders = new Set(['slack', 'gitlab', 'github', 'clickup']);
  const devAccountsCount = accounts.filter((a) => devProviders.has(a.provider)).length;
  return (
    <section aria-labelledby="connections-heading" className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2
          id="connections-heading"
          className="text-[11px] font-bold tracking-widest uppercase"
          style={{ color: 'var(--muted)' }}
        >
          {t.connections.title}
        </h2>
        <button
          type="button"
          onClick={onManage}
          className="cursor-pointer rounded-md border px-2 py-0.5 text-[11px] font-medium"
          style={{
            backgroundColor: 'var(--surface-2)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
          }}
        >
          {t.connections.manage}
        </button>
      </div>

      <div className="flex flex-col gap-1.5">
        {accounts.length === 0 ? (
          <div
            className="cadence-surface rounded-xl p-3 text-xs leading-relaxed"
            style={{ color: 'var(--muted)' }}
          >
            {t.connections.empty}
          </div>
        ) : (
          accounts.map((account) => {
            const isSyncing = syncingAccountIds.includes(account.id);
            const errorMsg = syncErrors[account.id];
            const dotColor = isSyncing
              ? 'var(--focus)'
              : account.auth_status === 'connected'
                ? 'var(--emerald)'
                : account.auth_status === 'expired'
                  ? 'var(--amber)'
                  : account.auth_status === 'error'
                    ? 'var(--danger)'
                    : 'var(--slate)';
            const statusText = isSyncing
              ? t.connections.syncing
              : account.auth_status === 'connected'
                ? t.connections.connected
                : account.auth_status === 'expired'
                  ? t.connections.expired
                  : account.auth_status === 'error'
                    ? t.connections.error
                    : t.connections.disabled;

            return (
              <div
                key={account.id}
                className="cadence-surface flex flex-col gap-1.5 rounded-xl px-3 py-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="inline-flex h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: dotColor }}
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium" title={account.label}>
                      {account.label}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {isSyncing ? (
                      <RefreshCw
                        size={11}
                        className="animate-spin"
                        aria-hidden="true"
                        style={{ color: 'var(--focus-text)' }}
                      />
                    ) : null}
                    <span
                      className="text-[10px] font-semibold"
                      style={{
                        color:
                          account.auth_status === 'expired'
                            ? 'var(--amber-text)'
                            : account.auth_status === 'error'
                              ? 'var(--danger-text)'
                              : 'var(--muted)',
                      }}
                    >
                      {statusText}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 text-[10px]" style={{ color: 'var(--muted)' }}>
                  <span>
                    {t.connections.providers[account.provider]} ·{' '}
                    {account.write_enabled
                      ? t.connections.writeEnabledBadge
                      : t.connections.readOnlyBadge}
                  </span>
                  {account.auth_status === 'expired' ? (
                    <button
                      type="button"
                      onClick={() => onReconnect(account)}
                      className="cursor-pointer rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                      style={{
                        color: 'var(--amber-text)',
                        borderColor: 'var(--amber-border)',
                        backgroundColor: 'var(--amber-soft)',
                      }}
                    >
                      {t.connections.reconnect}
                    </button>
                  ) : null}
                </div>
                {errorMsg ? (
                  <p className="text-[10px]" style={{ color: 'var(--danger-text)' }}>
                    {errorMsg}
                  </p>
                ) : null}
              </div>
            );
          })
        )}

        <button
          type="button"
          data-testid="connections-local-ai-row"
          onClick={onOpenLocalAi}
          className="cadence-surface flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition hover:opacity-95"
        >
          <span className="flex min-w-0 items-center gap-2">
            <span
              className="inline-flex h-2 w-2 shrink-0 rounded-full"
              style={{
                backgroundColor: localAiHealth.online ? 'var(--emerald)' : 'var(--slate)',
              }}
              aria-hidden="true"
            />
            <span className="flex min-w-0 flex-col">
              <span className="inline-flex items-center gap-1 truncate font-medium">
                <Sparkles size={11} aria-hidden="true" style={{ color: 'var(--focus-text)' }} />
                {t.connections.localAiLabel}
              </span>
              <span className="truncate text-[10px]" style={{ color: 'var(--muted)' }}>
                {localAiModel}
              </span>
            </span>
          </span>
          <span
            className="shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold"
            style={
              localAiHealth.online
                ? {
                    backgroundColor: 'var(--emerald-soft)',
                    borderColor: 'var(--emerald-border)',
                    color: 'var(--emerald-text)',
                  }
                : {
                    backgroundColor: 'var(--surface-2)',
                    borderColor: 'var(--border)',
                    color: 'var(--muted)',
                  }
            }
          >
            {localAiHealth.online
              ? t.connections.localAiOnline
              : t.connections.localAiDeterministic}
          </span>
        </button>

        <button
          type="button"
          data-testid="connections-dev-row"
          onClick={onOpenDevMessaging}
          className="cadence-surface flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition hover:opacity-95"
        >
          <span className="flex min-w-0 items-center gap-2">
            <span
              className="inline-flex h-2 w-2 shrink-0 rounded-full"
              style={{
                backgroundColor: devAccountsCount > 0 ? 'var(--emerald)' : 'var(--slate)',
              }}
              aria-hidden="true"
            />
            <span className="inline-flex items-center gap-1 truncate font-medium">
              <Plug size={11} aria-hidden="true" style={{ color: 'var(--focus-text)' }} />
              {t.connections.devMessagingLabel}
            </span>
          </span>
          <span
            className="shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold"
            style={
              devAccountsCount > 0
                ? {
                    backgroundColor: 'var(--emerald-soft)',
                    borderColor: 'var(--emerald-border)',
                    color: 'var(--emerald-text)',
                  }
                : {
                    backgroundColor: 'var(--surface-2)',
                    borderColor: 'var(--border)',
                    color: 'var(--muted)',
                  }
            }
          >
            {devAccountsCount > 0
              ? `${devAccountsCount} ${t.connections.devMessagingConnectedCount}`
              : t.connections.devMessagingConfigure}
          </span>
        </button>
      </div>
    </section>
  );
}
