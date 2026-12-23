import * as Dialog from '@radix-ui/react-dialog';
import { ExternalLink, Sparkles, X } from 'lucide-react';
import changelogRaw from '../../../CHANGELOG.md?raw';
import type { Translations } from '../../hooks/useI18n';

export interface WhatsNewModalProps {
  open: boolean;
  version: string;
  customNotes?: string | null;
  releaseUrl?: string | null;
  isUpdatePreview?: boolean;
  t: Translations;
  onClose: () => void;
}

/**
 * Extracts the markdown section for a given SemVer version (e.g. "0.6.1") from CHANGELOG.md.
 * Falls back to the latest release section if the exact version header is not found.
 */
export function extractChangelogSection(version: string, raw: string = changelogRaw): string {
  const clean = version.replace(/^v/i, '').trim();
  const sections = raw.split(/\r?\n(?=## \[)/);
  const exact = sections.find((sec) => sec.startsWith(`## [${clean}]`));
  if (exact) return exact.trim();
  const firstRelease = sections.find((sec) => sec.startsWith('## ['));
  return (firstRelease ?? raw).trim();
}

export function WhatsNewModal({
  open,
  version,
  customNotes,
  releaseUrl,
  isUpdatePreview = false,
  t,
  onClose,
}: WhatsNewModalProps) {
  const content = customNotes?.trim() || extractChangelogSection(version);
  const lines = content.split(/\r?\n/);

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-[120] backdrop-blur-sm"
          style={{ backgroundColor: 'var(--backdrop)' }}
        />
        <Dialog.Content
          aria-label={t.whatsNew.title}
          data-testid="whats-new-modal"
          className="cadence-solid fixed top-1/2 left-1/2 z-[130] flex max-h-[82vh] w-[560px] max-w-[94vw] -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl p-5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles size={16} aria-hidden="true" style={{ color: 'var(--focus-text)' }} />
              <div>
                <Dialog.Title className="text-base font-semibold">
                  {isUpdatePreview ? t.whatsNew.updateTitle : t.whatsNew.title} · v
                  {version.replace(/^v/i, '')}
                </Dialog.Title>
                <Dialog.Description className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
                  {isUpdatePreview ? t.whatsNew.updateDescription : t.whatsNew.description}
                </Dialog.Description>
              </div>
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
            className="mt-4 flex-1 overflow-y-auto rounded-xl border p-4 text-xs leading-relaxed"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            {lines.map((line, idx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={idx} className="h-2" />;
              if (trimmed.startsWith('## ')) {
                return (
                  <h3 key={idx} className="mb-2 text-sm font-bold" style={{ color: 'var(--text)' }}>
                    {trimmed.replace(/^##\s+/, '')}
                  </h3>
                );
              }
              if (trimmed.startsWith('### ')) {
                return (
                  <h4
                    key={idx}
                    className="mt-3 mb-1 text-[11px] font-bold tracking-wider uppercase"
                    style={{ color: 'var(--focus-text)' }}
                  >
                    {trimmed.replace(/^###\s+/, '')}
                  </h4>
                );
              }
              if (trimmed.startsWith('- ')) {
                return (
                  <p key={idx} className="mb-1 pl-2" style={{ color: 'var(--text)' }}>
                    • {trimmed.slice(2)}
                  </p>
                );
              }
              return (
                <p key={idx} className="mb-1" style={{ color: 'var(--muted)' }}>
                  {trimmed}
                </p>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-end gap-2">
            {releaseUrl ? (
              <a
                href={releaseUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--focus)' }}
              >
                <ExternalLink size={13} aria-hidden="true" />
                {t.updates.downloadRelease}
              </a>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg border px-3.5 py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--surface-2)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text)',
              }}
            >
              {t.common.close}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
