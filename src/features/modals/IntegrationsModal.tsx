import { useEffect, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { RefreshCw, ShieldCheck, Trash2, X } from 'lucide-react';
import type { Account, ConnectIcsInput, ConnectOAuthInput } from '../../api/cadenceClient';
import type { Translations } from '../../hooks/useI18n';

export interface IntegrationsModalProps {
  open: boolean;
  accounts: Account[];
  reconnectAccount: Account | null;
  isPending: boolean;
  isSyncing: boolean;
  t: Translations;
  onConnectIcs: (input: ConnectIcsInput) => void;
  onConnectOAuth: (input: ConnectOAuthInput) => void;
  onDisconnect: (accountId: string) => void;
  onSyncAll: () => void;
  onClose: () => void;
}

const inputStyle = {
  backgroundColor: 'var(--bg)',
  borderColor: 'var(--border-strong)',
  color: 'var(--text)',
};

export function IntegrationsModal({
  open,
  accounts,
  reconnectAccount,
  isPending,
  isSyncing,
  t,
  onConnectIcs,
  onConnectOAuth,
  onDisconnect,
  onSyncAll,
  onClose,
}: IntegrationsModalProps) {
  const [icsLabel, setIcsLabel] = useState('');
  const [icsUrl, setIcsUrl] = useState('');
  const [icsError, setIcsError] = useState<string | null>(null);

  const [oauthProvider, setOauthProvider] = useState<'google_calendar' | 'outlook'>('google_calendar');
  const [oauthLabel, setOauthLabel] = useState('');
  const [clientId, setClientId] = useState('');

  useEffect(() => {
    if (open && reconnectAccount) {
      if (reconnectAccount.provider === 'google_calendar' || reconnectAccount.provider === 'outlook') {
        setOauthProvider(reconnectAccount.provider);
        setOauthLabel(reconnectAccount.label);
      } else if (reconnectAccount.provider === 'ics') {
        setIcsLabel(reconnectAccount.label);
        setIcsUrl(reconnectAccount.base_url ?? '');
      }
    }
  }, [open, reconnectAccount]);

  const handleIcsSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const label = icsLabel.trim();
    const url = icsUrl.trim();
    if (!/^https?:\/\/\S+/i.test(url)) {
      setIcsError(t.integrations.invalidUrl);
      return;
    }
    setIcsError(null);
    onConnectIcs({ label: label || 'ICS Calendar', url });
    setIcsLabel('');
    setIcsUrl('');
  };

  const handleOAuthSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const label = oauthLabel.trim();
    const cid = clientId.trim();
    if (!cid) return;
    onConnectOAuth({
      provider: oauthProvider,
      label: label || (oauthProvider === 'google_calendar' ? 'Google Calendar' : 'Outlook'),
      client_id: cid,
    });
    setOauthLabel('');
    setClientId('');
  };

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-[100] backdrop-blur-sm"
          style={{ backgroundColor: 'var(--backdrop)' }}
        />
        <Dialog.Content className="cadence-solid fixed top-1/2 left-1/2 z-[110] flex max-h-[88vh] w-[540px] max-w-[95vw] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-2xl p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <Dialog.Title className="text-base font-semibold">{t.integrations.title}</Dialog.Title>
              <Dialog.Description className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                {t.integrations.description}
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

          <div
            className="flex items-start gap-2 rounded-xl border p-3 text-[11px] leading-relaxed"
            style={{
              backgroundColor: 'var(--emerald-soft)',
              borderColor: 'var(--emerald-border)',
              color: 'var(--emerald-text)',
            }}
          >
            <ShieldCheck size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{t.integrations.securityNote}</span>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-bold tracking-wider uppercase" style={{ color: 'var(--muted)' }}>
                {t.integrations.connectedTitle} ({accounts.length})
              </h3>
              <button
                type="button"
                disabled={isSyncing || accounts.length === 0}
                onClick={onSyncAll}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--surface-2)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                <RefreshCw size={11} className={isSyncing ? 'animate-spin' : undefined} aria-hidden="true" />
                {t.integrations.syncAll}
              </button>
            </div>
            {accounts.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                {t.connections.empty}
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {accounts.map((acc) => (
                  <li
                    key={acc.id}
                    className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{acc.label}</div>
                      <div className="text-[10px]" style={{ color: 'var(--muted)' }}>
                        {t.connections.providers[acc.provider]} · {acc.auth_status}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => onDisconnect(acc.id)}
                      aria-label={`${t.integrations.disconnect} ${acc.label}`}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium disabled:opacity-50"
                      style={{
                        color: 'var(--danger-text)',
                        borderColor: 'var(--danger-border)',
                        backgroundColor: 'var(--danger-soft)',
                      }}
                    >
                      <Trash2 size={11} aria-hidden="true" />
                      {t.integrations.disconnect}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <form
            onSubmit={handleIcsSubmit}
            className="flex flex-col gap-2.5 rounded-xl border p-3.5"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <h3 className="text-xs font-semibold">{t.integrations.connectIcsTitle}</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="ics-label" className="text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
                  {t.integrations.accountLabel}
                </label>
                <input
                  id="ics-label"
                  type="text"
                  placeholder="Work ICS"
                  value={icsLabel}
                  onChange={(e) => setIcsLabel(e.target.value)}
                  className="rounded-lg border px-2.5 py-1.5 text-xs"
                  style={inputStyle}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="ics-url" className="text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
                  {t.integrations.icsUrl}
                </label>
                <input
                  id="ics-url"
                  type="url"
                  required
                  placeholder="https://calendar.example/feed.ics"
                  value={icsUrl}
                  onChange={(e) => setIcsUrl(e.target.value)}
                  className="rounded-lg border px-2.5 py-1.5 text-xs"
                  style={inputStyle}
                />
              </div>
            </div>
            {icsError ? (
              <p className="text-[11px]" style={{ color: 'var(--danger-text)' }}>
                {icsError}
              </p>
            ) : null}
            <div>
              <button
                type="submit"
                disabled={isPending || !icsUrl.trim()}
                className="cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--emerald-soft)',
                  borderColor: 'var(--emerald-border)',
                  color: 'var(--emerald-text)',
                }}
              >
                {t.integrations.connectIcsBtn}
              </button>
            </div>
          </form>

          <form
            onSubmit={handleOAuthSubmit}
            className="flex flex-col gap-2.5 rounded-xl border p-3.5"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <h3 className="text-xs font-semibold">{t.integrations.connectOAuthTitle}</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label htmlFor="oauth-provider" className="text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
                  {t.integrations.provider}
                </label>
                <select
                  id="oauth-provider"
                  value={oauthProvider}
                  onChange={(e) => setOauthProvider(e.target.value as 'google_calendar' | 'outlook')}
                  className="rounded-lg border px-2.5 py-1.5 text-xs"
                  style={inputStyle}
                >
                  <option value="google_calendar">Google Calendar</option>
                  <option value="outlook">Outlook / Microsoft 365</option>
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="oauth-label" className="text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
                  {t.integrations.accountLabel}
                </label>
                <input
                  id="oauth-label"
                  type="text"
                  placeholder="Personal"
                  value={oauthLabel}
                  onChange={(e) => setOauthLabel(e.target.value)}
                  className="rounded-lg border px-2.5 py-1.5 text-xs"
                  style={inputStyle}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="oauth-client-id" className="text-[10px] font-semibold" style={{ color: 'var(--muted)' }}>
                {t.integrations.clientId}
              </label>
              <input
                id="oauth-client-id"
                type="text"
                required
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="rounded-lg border px-2.5 py-1.5 text-xs"
                style={inputStyle}
              />
              <span className="text-[10px]" style={{ color: 'var(--muted)' }}>
                {t.integrations.clientIdHint}
              </span>
            </div>
            <div>
              <button
                type="submit"
                disabled={isPending || !clientId.trim()}
                className="cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--focus)',
                  borderColor: 'var(--focus-border)',
                }}
              >
                {t.integrations.connectOAuthBtn}
              </button>
            </div>
          </form>

          <div className="flex justify-end">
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
              {t.integrations.close}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
