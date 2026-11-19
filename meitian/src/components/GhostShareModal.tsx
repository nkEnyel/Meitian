import { useState } from 'react';
import { Copy, Share2, X, Link2 } from 'lucide-react';
import { useI18n } from '../i18n';
import { getAuth } from '../lib/auth';
import { installId, track } from '../lib/analytics';
import { sfx } from '../lib/audio';
import { trpcVanilla } from '../providers/trpc';
import type { GhostTimelineEntry } from '@contracts/ghost';

export interface GhostSharePayload {
  level: number;
  seed: number;
  pairs: number;
  creatorPairs: number;
  timeline: GhostTimelineEntry[];
  durationMs: number;
  nativeLang: string;
  targetLang: string;
}

/**
 * Modal "Desafiar a un amigo": pide el nombre del retador, crea el reto en
 * el servidor y muestra el enlace listo para WhatsApp/Telegram.
 * Lo usan DuelGame (tras un duelo) y GhostDuel (cadena de retos del invitado).
 */
export default function GhostShareModal({ payload, initialName, onClose }: { payload: GhostSharePayload; initialName?: string; onClose: () => void }) {
  const { t } = useI18n();
  const [name, setName] = useState(() => initialName ?? getAuth()?.user.name ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const create = async () => {
    const clean = name.trim();
    if (!clean || busy) return;
    setBusy(true);
    setError(false);
    try {
      const r = await trpcVanilla.ghost.create.mutate({ ...payload, name: clean, installId: installId() });
      const link = `${location.origin}/reto/${r.code}`;
      setUrl(link);
      track('ghost_create', { pairs: payload.creatorPairs });
      sfx.win();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    track('ghost_share', { via: 'copy' });
    sfx.coin();
    setTimeout(() => setCopied(false), 2000);
  };

  const share = async () => {
    if (!url) return;
    track('ghost_share', { via: 'native' });
    if (navigator.share) {
      try {
        await navigator.share({ title: 'MEITIAN', text: t('ghost.shareText'), url });
      } catch { /* cancelado por el usuario */ }
    } else {
      await copy();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-candy-choco/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
      role="dialog" aria-modal="true" onClick={onClose}>
      <div className="card-float w-full max-w-md p-6 anim-pop" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="font-display font-extrabold text-xl text-candy-choco flex items-center gap-2">
            <Link2 className="w-5 h-5 text-candy-pink" /> {t('ghost.shareTitle')}
          </h3>
          <button onClick={onClose} aria-label={t('common.back')}
            className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer active:scale-90 transition-transform">
            <X className="w-4 h-4 text-candy-choco" />
          </button>
        </div>

        {!url ? (
          <>
            <p className="mt-2 text-sm font-semibold text-candy-choco/60">{t('ghost.shareHint')}</p>
            <label className="block mt-4">
              <span className="font-display font-bold text-xs text-candy-choco/70">{t('ghost.yourName')}</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={24}
                autoFocus
                placeholder={t('ghost.namePlaceholder')}
                className="mt-1 w-full rounded-2xl border-2 border-slate-200 focus:border-candy-blueberry outline-none px-4 py-3 font-semibold text-candy-choco bg-white"
              />
            </label>
            {error && (
              <p className="mt-2 text-sm font-bold text-candy-pinkdark" role="alert">{t('ghost.createError')}</p>
            )}
            <button onClick={create} disabled={!name.trim() || busy}
              className="btn-candy mt-4 w-full rounded-2xl bg-gradient-to-b from-candy-pink to-candy-pinkdark py-3.5 text-lg disabled:opacity-50">
              {busy ? t('ghost.creating') : t('ghost.createLink')}
            </button>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm font-semibold text-candy-choco/60">{t('ghost.linkReady')}</p>
            <div className="mt-3 flex items-center gap-2 rounded-2xl bg-sky-50 border-2 border-sky-100 px-3 py-2.5">
              <span className="flex-1 min-w-0 truncate font-mono text-sm text-candy-choco/80" data-testid="ghost-link">{url}</span>
              <button onClick={copy} aria-label={t('ghost.copy')}
                className="w-9 h-9 shrink-0 rounded-xl bg-white tile-3d flex items-center justify-center cursor-pointer active:scale-90 transition-transform">
                <Copy className="w-4 h-4 text-candy-blueberry" />
              </button>
            </div>
            {copied && <p className="mt-1.5 text-center text-xs font-bold text-emerald-500">{t('ghost.copied')}</p>}
            <button onClick={share}
              className="btn-candy mt-4 w-full rounded-2xl bg-gradient-to-b from-emerald-400 to-emerald-600 py-3.5 text-lg flex items-center justify-center gap-2">
              <Share2 className="w-5 h-5" /> {t('ghost.send')}
            </button>
            <button onClick={onClose} className="mt-2 w-full py-2 font-display font-bold text-candy-choco/50 cursor-pointer">
              {t('common.back')}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
