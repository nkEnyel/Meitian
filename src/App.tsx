import { useEffect, useRef, useState } from 'react';
import { Heart, Play, ShoppingBag, TimerReset, X } from 'lucide-react';
import { GameProvider, useGame, MAX_HEARTS, effectiveMaxHearts } from './lib/store';
import { sfx, music } from './lib/audio';
import { prepareAds, registerSimulatedAds, syncBanner, useAds } from './lib/ads';
import { adScreen } from './lib/admob.config';
import { useI18n, applyDocumentDirection } from './i18n';
import TopBar from './components/TopBar';
import BottomNav, { type Tab } from './components/BottomNav';
import Modal from './components/Modal';
import ExamModal from './components/ExamModal';
import PairsModal from './components/PairsModal';
import AccountModal from './components/AccountModal';
import LegacyThemeCompensation from './components/LegacyThemeCompensation';
import { startAutoSync, restoreSessionFromCloud } from './lib/sync';
import { getAuth } from './lib/auth';
import { onlineCapable } from './lib/apiConfig';
import { startAnalytics, track } from './lib/analytics';
import Elephant from './components/Elephant';
import PetCompanion from './components/PetCompanion';
import Onboarding from './pages/Onboarding';
import MapScreen from './pages/MapScreen';
import MatchGame from './pages/MatchGame';
import Minigames from './pages/Minigames';
import Shop from './pages/Shop';
import Album from './pages/Album';
import Library from './pages/Library';
import GhostDuel from './pages/GhostDuel';
import Ranking from './pages/Ranking';
import PrivacyPolicy, { isPrivacyPath } from './pages/PrivacyPolicy';
import AgeGate from './components/AgeGate';
import { readAgeCohort, type AgeCohort } from './lib/age';
import { applyTheme } from './themes/themes';
import { RANKING_ENABLED } from './lib/features';

/** Código de reto por enlace: /reto/CODIGO (o ?reto=CODIGO en previews sin SPA fallback). */
function ghostCodeFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  const m = /^\/reto\/([A-Za-z0-9]{4,10})\/?$/.exec(window.location.pathname);
  const raw = m?.[1] ?? new URLSearchParams(window.location.search).get('reto');
  return raw ? raw.toUpperCase() : null;
}

function Shell() {
  const { state, addHearts, watchAd } = useGame();
  const { lang, t } = useI18n();
  const ads = useAds();
  const [ageCohort, setAgeCohort] = useState<AgeCohort | null>(() => readAgeCohort());

  // Tema visual: <html data-theme="..."> sigue al estado (ver src/themes).
  // La copia en localStorage alimenta el arranque sin flash (index.html)
  // y las páginas de invitado (/reto/CODIGO) fuera de este Shell.
  useEffect(() => {
    applyTheme(state.theme);
    music.setTheme(state.theme); // §III.9.6: música ambiental propia de cada tema
    try { localStorage.setItem('meitian-theme', state.theme); } catch { /* sin storage */ }
  }, [state.theme]);

  // La música arranca con el primer gesto del usuario (políticas de autoplay)
  useEffect(() => {
    const kick = () => music.start(state.theme);
    window.addEventListener('pointerdown', kick, { once: true });
    return () => window.removeEventListener('pointerdown', kick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [tab, setTab] = useState<Tab>('map');
  const [playingLevel, setPlayingLevel] = useState<number | null>(null);
  const [noLivesOpen, setNoLivesOpen] = useState(false);
  const [examHsk, setExamHsk] = useState<number | null>(null);
  const [pairsOpen, setPairsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const levelsWonRef = useRef(state.levelsWon);
  levelsWonRef.current = state.levelsWon;

  // Sincronización automática con la nube (solo si hay sesión y backend)
  // Analítica anónima: cola offline-safe + evento de apertura (embudo D1/D7)
  useEffect(() => {
    startAnalytics();
    track('app_open');
  }, []);

  // Dispositivo nuevo con sesión ya iniciada (p. ej. reinstalación): baja la
  // partida de la nube y entra directo al mapa, sin pasar por el onboarding.
  const triedRestore = useRef(false);
  useEffect(() => {
    if (triedRestore.current || state.profile || !getAuth() || !onlineCapable()) return;
    triedRestore.current = true;
    void restoreSessionFromCloud();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.profile]);

  useEffect(() => {
    const stop = startAutoSync(() => {
      try {
        const raw = JSON.parse(localStorage.getItem('meitian-session') ?? 'null');
        return raw?.profile ? `${raw.profile.nativeLang}-${raw.profile.targetLang}` : undefined;
      } catch {
        return undefined;
      }
    });
    return stop;
  }, []);

  // RTL: el árabe invierte la dirección de toda la interfaz
  useEffect(() => { applyDocumentDirection(lang); }, [lang]);

  /* ---------- Proveedor de anuncios SIMULADO para web/PWA ----------
     En la app nativa (Capacitor) ads.ts usa AdMob real y estos handlers no se llaman. */
  const [rewarded, setRewarded] = useState<{ label: string; resolve: (ok: boolean) => void } | null>(null);
  const [rewardedSecs, setRewardedSecs] = useState(0);
  const [interstitial, setInterstitial] = useState<{ resolve: () => void } | null>(null);
  const [interstitialSecs, setInterstitialSecs] = useState(0);

  useEffect(() => {
    registerSimulatedAds({
      rewarded: (label) =>
        new Promise<boolean>((resolve) => {
          setRewarded({ label, resolve });
          setRewardedSecs(5);
          const tmr = setInterval(() => {
            setRewardedSecs((s) => {
              if (s <= 1) { clearInterval(tmr); return 0; }
              return s - 1;
            });
          }, 1000);
        }),
      interstitial: () =>
        new Promise<void>((resolve) => {
          setInterstitial({ resolve });
          setInterstitialSecs(3);
          const tmr = setInterval(() => {
            setInterstitialSecs((s) => {
              if (s <= 1) { clearInterval(tmr); return 0; }
              return s - 1;
            });
          }, 1000);
        }),
      // El banner web lo renderiza <BannerAd/> por estado; en nativo lo pinta AdMob.
      banner: () => {},
    });
  }, []);

  // Banner nativo: lobby y tienda. Oculto en partida, examen, otras pestañas y Premium.
  const hasProfile = Boolean(state.profile);
  useEffect(() => {
    const inApp = hasProfile && Boolean(ageCohort) && !ghostCodeFromLocation() && !isPrivacyPath();
    const screen = adScreen({
      inApp,
      playing: playingLevel !== null,
      exam: examHsk !== null,
      tab,
    });
    if (inApp && !state.noAds) void prepareAds();
    void syncBanner({ noAds: !inApp || state.noAds, screen });
  }, [hasProfile, ageCohort, state.noAds, playingLevel, examHsk, tab]);

  const collectRewarded = () => {
    if (!rewarded) return;
    watchAd();
    sfx.coin();
    rewarded.resolve(true);
    setRewarded(null);
  };

  const skipRewarded = () => {
    if (!rewarded) return;
    rewarded.resolve(false); // cerrar antes de tiempo = sin recompensa
    setRewarded(null);
  };

  const closeInterstitial = () => {
    if (!interstitial) return;
    interstitial.resolve();
    setInterstitial(null);
  };

  /* ---------------- flujo de niveles ---------------- */

  const startLevel = (n: number) => {
    if (!state.noAds && state.hearts <= 0) { sfx.wrong(); setNoLivesOpen(true); return; }
    setPlayingLevel(n);
  };

  /** Salida del Match: si ganó, intersticial controlado cada N niveles (Premium lo elimina). */
  const exitLevel = (won: boolean) => {
    setPlayingLevel(null);
    if (won) void ads.interstitialIfDue(levelsWonRef.current);
  };

  const refillByAd = async () => {
    setNoLivesOpen(false);
    const earned = await ads.rewarded(t('lives.watchCta'));
    if (earned) { addHearts(MAX_HEARTS); sfx.heart(); }
  };

  // Reto por enlace: pantalla completa, sin cuenta ni onboarding
  const ghostCode = ghostCodeFromLocation();
  if (ghostCode) return <GhostDuel code={ghostCode} />;

  // Política de privacidad pública (/privacidad): URL exigida por Google Play
  if (isPrivacyPath()) return <PrivacyPolicy />;

  // Edad antes de anuncios y de crear una cuenta. La respuesta queda en el dispositivo.
  if (!ageCohort) return <AgeGate onChoose={setAgeCohort} />;

  if (!state.profile) return <Onboarding />;

  return (
    <div className="h-dvh flex flex-col">
      {playingLevel !== null ? (
        <MatchGame level={playingLevel} onExit={exitLevel} />
      ) : (
        <>
          <TopBar onHearts={() => setNoLivesOpen(true)} onCoins={() => setTab('shop')} onProfile={() => setPairsOpen(true)} onAccount={() => { sfx.select(); setAccountOpen(true); }} />
          <main className="flex-1 overflow-hidden">
            {tab === 'map' && <MapScreen onPlay={startLevel} onExam={(h) => { sfx.select(); setExamHsk(h); }} onNavigate={(tb) => { sfx.select(); setTab(tb); }} />}
            {tab === 'minigames' && <Minigames />}
            {tab === 'shop' && <Shop />}
            {tab === 'album' && <Album />}
            {tab === 'library' && <Library />}
            {tab === 'ranking' && RANKING_ENABLED && <Ranking />}
          </main>
          {/* Parte IV: compañero mascota presente en lobby/mapa (badge de regalo/repaso) */}
          <PetCompanion />
          <BottomNav tab={tab} onChange={setTab} />
        </>
      )}

      {/* Modal: sin vidas */}
      <Modal open={noLivesOpen} onClose={() => setNoLivesOpen(false)} dismissible={state.noAds || state.hearts > 0}>
        <div className="text-center">
          <Elephant size={72} className="mx-auto" />
          <div className="flex justify-center gap-1.5 my-2">
            {Array.from({ length: effectiveMaxHearts(state.pets) }).map((_, i) => (
              <Heart key={i} className={`w-8 h-8 ${i < state.hearts ? 'text-candy-pink fill-candy-pink' : 'text-slate-200'}`} />
            ))}
          </div>
          <h3 className="font-display font-extrabold text-2xl text-candy-choco mt-2">
            {state.noAds
              ? t('shop.heartsInf')
              : state.hearts > 0
                ? t('lives.some', { n: state.hearts })
                : t('lives.none')}
          </h3>
          <p className="font-semibold text-candy-choco/55 text-sm mt-1">
            {state.noAds
              ? t('lives.infDesc')
              : state.hearts > 0
                ? t('lives.someDesc')
                : t('lives.noneDesc')}
          </p>
          {state.hearts === 0 && !state.noAds && (
            <div className="mt-5 space-y-2.5">
              <button
                onClick={refillByAd}
                className="btn-candy w-full rounded-2xl bg-gradient-to-b from-candy-blueberry to-blue-500 py-3.5 flex items-center justify-center gap-2"
              >
                <Play className="w-5 h-5" /> {t('lives.watchCta')}
              </button>
              <button
                onClick={() => { setNoLivesOpen(false); setTab('shop'); }}
                className="btn-candy w-full rounded-2xl bg-gradient-to-b from-candy-gold to-candy-orange py-3.5 flex items-center justify-center gap-2"
              >
                <ShoppingBag className="w-5 h-5" /> {t('lives.goShop')}
              </button>
            </div>
          )}
        </div>
      </Modal>

      {/* Examen de suficiencia por nivel (bloquea la progresión) */}
      {examHsk !== null && (
        <ExamModal hsk={examHsk} onPass={() => setExamHsk(null)} onClose={() => setExamHsk(null)} />
      )}

      {/* Gestor de pares de idiomas (cruce simultáneo) */}
      <PairsModal open={pairsOpen} onClose={() => setPairsOpen(false)} onGoShop={() => setTab('shop')} />

      {/* Cuenta: registro/login por correo + sincronización en la nube */}
      <AccountModal open={accountOpen} onClose={() => setAccountOpen(false)} />

      {/* TAREA-01: compensación a dueños de temas legacy retirados */}
      <LegacyThemeCompensation />

      {/* Video RECOMPENSADO simulado (vidas / ×2 monedas) */}
      {rewarded && (
        <div className="fixed inset-0 z-[60] bg-candy-choco/60 backdrop-blur-[2px] flex items-center justify-center p-5" role="dialog" aria-modal="true" aria-label={t('ad.simulated')}>
          <div className="anim-pop card-float w-full max-w-sm p-6 text-center">
            <div className="rounded-2xl bg-gradient-to-br from-candy-choco to-slate-900 aspect-video flex flex-col items-center justify-center mb-4 relative overflow-hidden">
              <div className="absolute inset-0 opacity-25 bg-[radial-gradient(circle_at_30%_30%,#3b82f6,transparent_50%),radial-gradient(circle_at_70%_70%,#94a3b8,transparent_50%)]" />
              <TimerReset className="w-10 h-10 text-white/80 anim-pulse-soft relative" />
              <p className="font-display font-bold text-white mt-2 relative">{t('ad.simulated')}</p>
              <p className="text-white/60 text-xs font-semibold relative">{t('ad.rewardIs', { r: rewarded.label })}</p>
            </div>
            {rewardedSecs > 0 ? (
              <p className="font-display font-extrabold text-2xl text-candy-choco tabular-nums">
                {t('ad.rewardIn', { s: rewardedSecs })}
              </p>
            ) : (
              <button onClick={collectRewarded}
                className="btn-candy w-full rounded-2xl bg-gradient-to-b from-candy-mint to-candy-mintdark py-3.5 text-lg">
                {t('ad.collect')}
              </button>
            )}
            <button onClick={skipRewarded}
              className="mt-2.5 w-full rounded-2xl py-2 font-display font-bold text-sm text-candy-choco/45 cursor-pointer active:scale-95 transition-transform">
              {t('ad.skip')}
            </button>
          </div>
        </div>
      )}

      {/* INTERSTICIAL simulado a pantalla completa */}
      {interstitial && (
        <div className="fixed inset-0 z-[60] bg-candy-choco flex flex-col items-center justify-center p-6" role="dialog" aria-modal="true" aria-label={t('ad.interstitial')}>
          <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_25%_25%,#2563eb,transparent_50%),radial-gradient(circle_at_75%_75%,#94a3b8,transparent_50%)]" />
          <p className="text-white/50 text-xs font-bold tracking-widest uppercase relative">{t('ad.interstitial')}</p>
          <TimerReset className="w-14 h-14 text-white/80 anim-pulse-soft relative mt-6" />
          <p className="font-display font-extrabold text-2xl text-white relative mt-3">MEITIAN</p>
          <button
            onClick={closeInterstitial}
            disabled={interstitialSecs > 0}
            aria-label={t('ad.skip')}
            className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/15 flex items-center justify-center cursor-pointer active:scale-90 transition-all disabled:opacity-40"
          >
            {interstitialSecs > 0
              ? <span className="font-display font-extrabold text-white tabular-nums">{interstitialSecs}</span>
              : <X className="w-5 h-5 text-white" />}
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <GameProvider>
      <Shell />
    </GameProvider>
  );
}
