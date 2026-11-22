import { useMemo, useState } from 'react';
import { CloudOff, RefreshCw, Trophy } from 'lucide-react';
import { trpc } from '../providers/trpc';
import { useGame } from '../lib/store';
import { useI18n } from '../i18n';
import { getAuth } from '../lib/auth';
import { onlineCapable } from '../lib/apiConfig';
import { TARGET_LANGS } from '../game/levels';

/**
 * AC-03 — Ranking global por idioma estudiado.
 *
 * Top 100 calculado íntegramente en servidor + tarjeta con la posición propia
 * (aunque esté fuera del Top 100). Estados: carga, vacío, error con reintento,
 * sin conexión y sin cuenta. Reconexión: react-query reconsulta al volver la
 * red (refetchOnReconnect) y hay reintento manual en cada estado de fallo.
 */

const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1']; // etiqueta para idiomas distintos del chino
const MEDALS = ['🥇', '🥈', '🥉'];

/** Avatar público: mascota equipada (webp) o el elefante por defecto. */
function RankingAvatar({ avatar, className }: { avatar: string; className: string }) {
  const [broken, setBroken] = useState(false);
  if (avatar === 'default' || broken) {
    return (
      <span className={`flex items-center justify-center text-xl leading-none ${className}`} aria-hidden="true">
        🐘
      </span>
    );
  }
  return (
    <img
      src={`/images/pets/pet-${avatar}.webp`}
      alt=""
      draggable={false}
      onError={() => setBroken(true)}
      className={`select-none rounded-full object-cover bg-sky-50 ${className}`}
    />
  );
}

export default function Ranking() {
  const { state } = useGame();
  const { t } = useI18n();

  // Selector: idiomas que estudia el jugador (el par activo primero, sin duplicar).
  const studyLangs = useMemo(() => {
    const out: string[] = [];
    const push = (code: string | undefined) => {
      if (code && !out.includes(code)) out.push(code);
    };
    push(state.profile?.targetLang);
    for (const p of state.pairs) push(p.target);
    return out;
  }, [state.profile?.targetLang, state.pairs]);

  const [lang, setLang] = useState<string | null>(null);
  const active = lang && studyLangs.includes(lang) ? lang : (studyLangs[0] ?? 'zh');

  const authed = !!getAuth();
  const online = onlineCapable();
  const query = trpc.leaderboard.top.useQuery(
    { lang: active },
    { enabled: authed && online, retry: 1, staleTime: 30_000 },
  );

  const bandOf = (band: number) =>
    active === 'zh' ? t('map.hsk', { n: band }) : CEFR[band - 1] ?? `C${band - 4}`;

  return (
    <div className="mx-auto max-w-md px-4 pb-28 pt-4">
      <header className="text-center">
        <Trophy className="mx-auto h-11 w-11 text-candy-gold fill-candy-gold/30" />
        <h1 className="mt-1 font-display text-2xl font-extrabold text-candy-choco">{t('ranking.title')}</h1>
        <p className="mt-0.5 text-xs font-semibold text-candy-choco/55">{t('ranking.subtitle')}</p>
        {query.data && (
          <p className="mt-1 text-[11px] font-bold text-candy-choco/45">
            {t('ranking.participants', { n: query.data.totalParticipants })}
          </p>
        )}
      </header>

      {/* Selector de idioma estudiado */}
      {studyLangs.length > 1 && (
        <div role="tablist" aria-label={t('ranking.title')} className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {studyLangs.map((code) => {
            const meta = TARGET_LANGS.find((l) => l.code === code);
            const selected = code === active;
            return (
              <button
                key={code}
                role="tab"
                aria-selected={selected}
                onClick={() => setLang(code)}
                className={`flex shrink-0 items-center gap-1.5 rounded-2xl px-3.5 py-2 font-display text-sm font-bold transition-all cursor-pointer active:scale-95 ${
                  selected
                    ? 'bg-gradient-to-b from-candy-pink to-candy-pinkdark text-white shadow-md'
                    : 'bg-slate-100 text-candy-choco/70'
                }`}
              >
                <span aria-hidden="true">{meta?.flag}</span> {meta?.name ?? code}
              </button>
            );
          })}
        </div>
      )}

      {/* Estado: sin backend (APK sin API) */}
      {!online && (
        <div data-testid="ranking-offline" className="card-float mt-4 p-6 text-center">
          <CloudOff className="mx-auto h-10 w-10 text-candy-choco/35" />
          <p className="mt-2 text-sm font-bold text-candy-choco/70">{t('ranking.offline')}</p>
        </div>
      )}

      {/* Estado: sin cuenta */}
      {online && !authed && (
        <div data-testid="ranking-need-account" className="card-float mt-4 p-6 text-center">
          <span className="text-3xl" aria-hidden="true">🔐</span>
          <p className="mt-2 text-sm font-bold text-candy-choco/70">{t('ranking.needAccount')}</p>
        </div>
      )}

      {/* Estado: cargando */}
      {online && authed && query.isPending && (
        <div data-testid="ranking-loading" className="mt-4 space-y-2" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-2xl bg-slate-100" />
          ))}
        </div>
      )}

      {/* Estado: error con reintento */}
      {online && authed && query.isError && (
        <div data-testid="ranking-error" className="card-float mt-4 p-6 text-center">
          <p role="alert" className="text-sm font-bold text-candy-choco/70">{t('ranking.error')}</p>
          <button
            onClick={() => void query.refetch()}
            className="btn-candy mt-3 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-b from-candy-mint to-emerald-500 px-5 py-2.5 font-display text-sm font-bold text-white"
          >
            <RefreshCw className="h-4 w-4" /> {t('ranking.retry')}
          </button>
        </div>
      )}

      {online && authed && query.data && (
        <>
          {/* Tarjeta propia: posición real aunque esté fuera del Top 100 */}
          {query.data.me && (
            <div
              data-testid="ranking-me"
              className="mt-4 flex items-center gap-3 rounded-2xl bg-gradient-to-r from-candy-pink/15 to-candy-orange/15 p-3.5 ring-2 ring-candy-pink/40"
            >
              <span className="w-10 text-center font-display text-lg font-extrabold text-candy-choco/70 tabular-nums">
                {query.data.me.rank != null ? `#${query.data.me.rank}` : '—'}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-sm font-bold text-candy-pink">{t('rank.you')}</p>
                {query.data.me.hidden ? (
                  <p className="text-[11px] font-semibold text-candy-choco/55">{t('ranking.hidden')}</p>
                ) : (
                  <p className="text-[11px] font-semibold text-candy-choco/55">{t('ranking.yourPosition')}</p>
                )}
              </div>
              <span className="font-display text-sm font-extrabold text-candy-choco tabular-nums">
                {t('ranking.points', { n: query.data.me.score })}
              </span>
            </div>
          )}
          {query.data.me == null && (
            <p className="mt-4 text-center text-xs font-semibold text-candy-choco/55">{t('ranking.noScore')}</p>
          )}

          {/* Lista vacía */}
          {query.data.entries.length === 0 && (
            <div data-testid="ranking-empty" className="card-float mt-4 p-6 text-center">
              <span className="text-3xl" aria-hidden="true">🌱</span>
              <p className="mt-2 text-sm font-bold text-candy-choco/70">{t('ranking.empty')}</p>
            </div>
          )}

          {/* Top 100 */}
          {query.data.entries.length > 0 && (
            <ol data-testid="ranking-list" className="mt-4 space-y-1.5" aria-label={t('ranking.title')}>
              {query.data.entries.map((e) => (
                <li
                  key={`${e.rank}-${e.name}`}
                  className={`flex items-center gap-2.5 rounded-2xl px-3 py-2 ${
                    e.isYou
                      ? 'bg-gradient-to-r from-candy-pink/15 to-candy-orange/15 ring-2 ring-candy-pink/40'
                      : 'bg-slate-50'
                  }`}
                >
                  <span className="w-7 text-center font-display text-sm font-extrabold text-candy-choco/70 tabular-nums">
                    {MEDALS[e.rank - 1] ?? e.rank}
                  </span>
                  <RankingAvatar avatar={e.avatar} className="h-8 w-8" />
                  <span className={`min-w-0 flex-1 truncate text-left font-display text-sm font-bold ${
                    e.isYou ? 'text-candy-pink' : 'text-candy-choco/80'
                  }`}>
                    {e.isYou ? t('rank.you') : e.name}
                  </span>
                  <span className="rounded-lg bg-candy-blueberry/10 px-1.5 py-0.5 font-display text-[10px] font-extrabold text-candy-blueberry">
                    {bandOf(e.band)}
                  </span>
                  <span className="font-display text-sm font-extrabold text-candy-choco tabular-nums">
                    {t('ranking.points', { n: e.score })}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </div>
  );
}
