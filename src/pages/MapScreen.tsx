import { useEffect, useRef, useState } from 'react';
import { Star, Lock, Gamepad2, Play, Snowflake, Link2, Timer, Footprints, GraduationCap, Crown, Dna, CalendarCheck, Trophy, Swords } from 'lucide-react';
import { useGame, todayStr } from '../lib/store';
import { levelConfig, hskOfLevel, hskSectionStart, examBeforeLevel, bossOf, isDoubleBoss } from '../game/levels';
import { useI18n, targetCode } from '../i18n';
import { sfx } from '../lib/audio';
import BannerAd from '../components/BannerAd';
import Elephant from '../components/Elephant';
import DailyCalendar from '../components/DailyCalendar';
import WheelModal from '../components/WheelModal';
import TesterModal from '../components/TesterModal';
import { useTesterCheats } from '../lib/buildFlags';
import RankingModal from '../components/RankingModal';

const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1']; // etiqueta de nivel para idiomas distintos del chino

/** Mapa serpenteante: los niveles suben en zig-zag agrupados por HSK; scroll arranca en el nivel actual. */
export default function MapScreen({ onPlay, onExam, onNavigate }: {
  onPlay: (level: number) => void;
  onExam: (hsk: number) => void;
  onNavigate: (tab: 'shop' | 'minigames') => void;
}) {
  const { state, toggleTester } = useGame();
  const cheats = useTesterCheats();
  const { t } = useI18n();
  const currentRef = useRef<HTMLButtonElement>(null);
  const [calOpen, setCalOpen] = useState(false);
  const [wheelOpen, setWheelOpen] = useState(false);
  const [rankOpen, setRankOpen] = useState(false); // Ranking social de perlas
  /* Modo Tester: 7 toques al elefante abren el panel de depuración */
  const [testerOpen, setTesterOpen] = useState(false);
  const [taps, setTaps] = useState(0);
  const tapTimer = useRef<number | null>(null);

  const elephantTap = () => {
    if (!cheats || testerOpen) return;
    const next = taps + 1;
    if (tapTimer.current) window.clearTimeout(tapTimer.current);
    if (next >= 7) {
      setTaps(0);
      // Cheat code: 7 toques = vidas infinitas + minijuegos libres al instante
      if (!state.tester) toggleTester();
      sfx.win();
      setTesterOpen(true);
      return;
    }
    setTaps(next);
    sfx.select();
    tapTimer.current = window.setTimeout(() => setTaps(0), 1500);
  };
  const isZh = targetCode(state.profile?.targetLang) === 'zh';
  const canClaim = state.calendar.lastClaim !== todayStr();
  /** Etiqueta de la sección: HSK n para chino, MCER (A1–C1) para el resto de idiomas. */
  const tierLabel = (n: number) => (isZh ? t('map.hsk', { n }) : CEFR[n - 1] ?? `C${n - 4}`);

  const shown = Math.max(state.maxLevel + 4, 30);
  const levels = Array.from({ length: shown }, (_, i) => shown - i); // descendente: arriba el futuro

  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'center' });
  }, []);

  const laneX = (n: number) => {
    const cycle = Math.floor((n - 1) / 5) % 2;
    const pos = (n - 1) % 5;
    const lane = cycle % 2 === 0 ? pos : 4 - pos;
    // Carriles (31–74%): dejan margen libre en los bordes para los botones flanqueantes
    return [21, 32, 43, 53, 64][lane];
  };

  return (
    <div className="h-full overflow-y-auto pb-44 pt-20 bg-candy-sky">
      <div className="mx-auto max-w-md px-4">
        <div className="text-center mb-4">
          <button
            onClick={elephantTap}
            aria-label="MEITIAN"
            className="relative mx-auto block cursor-pointer active:scale-90 transition-transform"
          >
            <Elephant size={84} className="mx-auto anim-float" />
            {cheats && taps >= 3 && (
              <span className="absolute -top-1 -right-3 font-display font-extrabold text-[10px] bg-candy-choco text-white rounded-full px-2 py-0.5 anim-pop">
                🛠 {taps}/7
              </span>
            )}
          </button>
          <h2 className="font-display font-extrabold text-2xl text-onbg mt-1">{t('map.title')}</h2>
          <p className="text-sm font-semibold text-onbg/70">
            {t('map.subtitle', { n: state.maxLevel, tier: tierLabel(hskOfLevel(state.maxLevel)) })}
          </p>
        </div>

        {/* Los accesos rápidos ya no forman barra: flanquean el stage actual (ver abajo) */}

        <div className="relative">
          <svg className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none" aria-hidden="true">
            <path
              className="map-path"
              d={levels.map((n, i) => `${i === 0 ? 'M' : 'L'} ${laneX(n) + 10} ${i * 96 + 40}`).join(' ')}
              fill="none"
              stroke="#bfdbfe"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray="2 16"
              style={{ animation: 'path-dash 1.6s linear infinite' }}
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {levels.map((n) => {
            const hsk = hskOfLevel(n);
            const gateHsk = examBeforeLevel(n); // >0 si este nivel exige examen previo
            const examPassed = gateHsk > 0 && state.exams[gateHsk];
            const gated = gateHsk > 0 && !examPassed && hsk > state.hskUnlocked;
            const isExamNode = gated && n <= state.maxLevel; // la puerta de examen activa
            const unlocked = n <= state.maxLevel && !gated;
            const stars = state.stars[n] ?? 0;
            const isCurrent = n === state.maxLevel && !gated;
            const cfg = levelConfig(n);
            const milestone = n % 10 === 0;
            const game20 = n % 20 === 0;
            const sectionStart = n === hskSectionStart(hsk);

            return (
              <div key={n} className="relative h-24">
                {sectionStart && (
                  <div className="absolute -top-3 inset-x-6 flex items-center gap-3" aria-hidden="true">
                    <span className="flex-1 border-t-2 border-dashed border-candy-pink/30" />
                    <span className={`font-display font-extrabold text-xs rounded-full px-3 py-1 shadow-sm ${
                      hsk <= state.hskUnlocked ? 'bg-gradient-to-r from-candy-pink to-candy-orange text-white' : 'bg-slate-100 text-slate-400'
                    }`}>
                      {tierLabel(hsk)}
                    </span>
                    <span className="flex-1 border-t-2 border-dashed border-candy-pink/30" />
                  </div>
                )}

                {/* Flanqueo lateral del stage actual: accesos rápidos anclados a los bordes */}
                {isCurrent && (
                  <>
                    <div data-testid="lobby-flank-left" className="absolute top-1/2 -translate-y-1/2 left-0 flex flex-col gap-2.5 z-10">
                      {[
                        { icon: Crown, label: t('lobby.premium'), act: () => onNavigate('shop'), color: 'from-slate-600 to-candy-choco', dot: !state.noAds },
                        { icon: Dna, label: t('lobby.wheel'), act: () => { sfx.select(); setWheelOpen(true); }, color: 'from-candy-blueberry to-blue-600', dot: state.spins > 0 },
                      ].map(({ icon: Icon, label, act, color, dot }) => (
                        <button key={label} onClick={act} aria-label={label} title={label}
                          className="card-float relative w-11 h-11 rounded-2xl flex items-center justify-center cursor-pointer active:scale-90 transition-transform !p-0">
                          <span className={`absolute inset-0 rounded-2xl bg-gradient-to-br ${color} tile-3d flex items-center justify-center`}>
                            <Icon className="w-5 h-5 text-white" />
                          </span>
                          {dot && <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-candy-pink anim-pulse-soft ring-2 ring-white" />}
                        </button>
                      ))}
                    </div>
                    <div data-testid="lobby-flank-right" className="absolute top-1/2 -translate-y-1/2 right-0 flex flex-col gap-2.5 z-10">
                      {[
                        { icon: CalendarCheck, label: t('lobby.calendar'), act: () => { sfx.select(); setCalOpen(true); }, color: 'from-candy-mint to-candy-mintdark', dot: canClaim },
                        { icon: Gamepad2, label: t('nav.minigames'), act: () => onNavigate('minigames'), color: 'from-slate-400 to-slate-600', dot: false },
                      ].map(({ icon: Icon, label, act, color, dot }) => (
                        <button key={label} onClick={act} aria-label={label} title={label}
                          className="card-float relative w-11 h-11 rounded-2xl flex items-center justify-center cursor-pointer active:scale-90 transition-transform !p-0">
                          <span className={`absolute inset-0 rounded-2xl bg-gradient-to-br ${color} tile-3d flex items-center justify-center`}>
                            <Icon className="w-5 h-5 text-white" />
                          </span>
                          {dot && <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-candy-pink anim-pulse-soft ring-2 ring-white" />}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                <button
                  ref={isCurrent || isExamNode ? currentRef : undefined}
                  disabled={!unlocked && !isExamNode}
                  onClick={() => (isExamNode ? onExam(gateHsk) : unlocked ? onPlay(n) : undefined)}
                  aria-label={isExamNode ? t('map.exam', { tier: tierLabel(gateHsk) }) : unlocked ? t('map.level', { n }) : t('map.locked', { n })}
                  className="absolute -translate-x-1/2 flex flex-col items-center cursor-pointer disabled:cursor-default group"
                  style={{ left: `${laneX(n) + 10}%` }}
                >
                  <div
                    className={`map-node relative w-16 h-16 rounded-full flex items-center justify-center transition-transform duration-150 ${
                      unlocked || isExamNode ? 'active:scale-90 group-hover:scale-105' : ''
                    } ${
                      isExamNode
                        ? 'bg-gradient-to-b from-candy-grape to-slate-600 tile-3d anim-pulse-soft'
                        : isCurrent
                          ? 'bg-gradient-to-b from-candy-pink to-candy-pinkdark tile-3d anim-pulse-soft'
                          : unlocked
                            ? milestone
                              ? `bg-gradient-to-b from-candy-gold to-candy-orange tile-3d ${isDoubleBoss(n) ? 'ring-4 ring-candy-pink/60 anim-pulse-soft' : ''}`
                              : 'bg-gradient-to-b from-candy-mint to-candy-mintdark tile-3d'
                            : 'bg-slate-100/80 border-2 border-slate-200/60'
                    }`}
                  >
                    {isExamNode ? (
                      <GraduationCap className="w-7 h-7 text-white" />
                    ) : unlocked ? (
                      bossOf(n) ? (
                        <Crown className="w-7 h-7 text-white fill-white/30" />
                      ) : milestone ? (
                        game20 ? <Gamepad2 className="w-7 h-7 text-white" /> : <Swords className="w-7 h-7 text-white" />
                      ) : isCurrent ? (
                        <Play className="w-7 h-7 text-white fill-white ml-0.5" />
                      ) : (
                        <span className="font-display font-extrabold text-white text-xl">{n}</span>
                      )
                    ) : (
                      <Lock className="w-5 h-5 text-slate-300" />
                    )}
                    {isCurrent && (
                      <span className="absolute -top-7 font-display font-extrabold text-candy-pink text-sm bg-white rounded-full px-2.5 py-0.5 shadow whitespace-nowrap">
                        {t('map.level', { n })}
                      </span>
                    )}
                    {isExamNode && (
                      <span className="absolute -top-7 font-display font-extrabold text-candy-grape text-sm bg-white rounded-full px-2.5 py-0.5 shadow whitespace-nowrap">
                        {t('map.exam', { tier: tierLabel(gateHsk) })}
                      </span>
                    )}
                  </div>

                  {unlocked && stars > 0 && (
                    <div className="flex gap-0.5 mt-1">
                      {[1, 2, 3].map((s) => (
                        <Star key={s} className={`w-3.5 h-3.5 ${s <= stars ? 'text-candy-gold fill-candy-gold' : 'text-slate-200'}`} />
                      ))}
                    </div>
                  )}

                  {isCurrent && (
                    <div className="flex gap-1 mt-1.5">
                      <span className="bg-white rounded-full p-1 shadow-sm" title={t(cfg.mode === 'time' ? 'match.time' : 'match.moves')}>
                        {cfg.mode === 'time' ? <Timer className="w-3 h-3 text-candy-blueberry" /> : <Footprints className="w-3 h-3 text-candy-blueberry" />}
                      </span>
                      {cfg.frozen > 0 && <span className="bg-white rounded-full p-1 shadow-sm"><Snowflake className="w-3 h-3 text-sky-400" /></span>}
                      {cfg.chained > 0 && <span className="bg-white rounded-full p-1 shadow-sm"><Link2 className="w-3 h-3 text-candy-grape" /></span>}
                    </div>
                  )}
                  {isCurrent && (
                    <button
                      onClick={() => { sfx.select(); setRankOpen(true); }}
                      aria-label={t('lobby.rank')}
                      className="mt-1.5 flex items-center justify-center gap-1 min-h-[44px] rounded-full bg-gradient-to-r from-candy-gold to-candy-orange text-white font-display font-extrabold text-xs px-3 py-1 shadow tile-3d cursor-pointer active:scale-90 transition-transform whitespace-nowrap"
                    >
                      <Trophy className="w-3 h-3" /> {t('lobby.rank')}
                    </button>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Banner AdMob: espacio fijo inferior en el Lobby (oculto con Premium) */}
      <BannerAd />

      {/* Calendario diario, Rueda de la Fortuna y Ranking social */}
      <DailyCalendar open={calOpen} onClose={() => setCalOpen(false)} />
      <WheelModal open={wheelOpen} onClose={() => setWheelOpen(false)} />
      <RankingModal open={rankOpen} onClose={() => setRankOpen(false)} />
      <TesterModal open={testerOpen} onClose={() => setTesterOpen(false)} />
    </div>
  );
}
