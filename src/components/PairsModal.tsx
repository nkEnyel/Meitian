import { useState } from 'react';
import { ArrowRight, Check, Crown, Globe, Plus, Sparkles } from 'lucide-react';
import Modal from './Modal';
import { useGame, maxPairs } from '../lib/store';
import { NATIVE_LANGS, TARGET_LANGS } from '../game/levels';
import { sfx } from '../lib/audio';
import { useI18n, targetCode, langCode } from '../i18n';

function langName(code: string): string {
  return NATIVE_LANGS.find((l) => l.code === code)?.name
      ?? TARGET_LANGS.find((l) => l.code === code)?.name
      ?? code;
}
function flag(code: string): string {
  return NATIVE_LANGS.find((l) => l.code === code)?.flag
      ?? TARGET_LANGS.find((l) => l.code === code)?.flag
      ?? '🏳️';
}

/** Selector dual persistente: varias combinaciones de estudio simultáneas (Premium). */
export default function PairsModal({ open, onClose, onGoShop }: { open: boolean; onClose: () => void; onGoShop: () => void }) {
  const { state, addPair, switchPair } = useGame();
  const { t } = useI18n();
  const [adding, setAdding] = useState(false);
  const [native, setNative] = useState(langCode(state.profile?.nativeLang));
  const [target, setTarget] = useState('zh');

  const activeNative = langCode(state.profile?.nativeLang);
  const activeTarget = targetCode(state.profile?.targetLang);
  const limit = maxPairs(state.noAds);
  const targetOptions = TARGET_LANGS.filter((l) => l.code !== native);
  const effectiveTarget = targetOptions.some((l) => l.code === target) ? target : targetOptions[0].code;

  const confirmAdd = () => {
    if (addPair({ native, target: effectiveTarget })) {
      sfx.unlock();
      switchPair({ native, target: effectiveTarget });
      setAdding(false);
    } else sfx.wrong();
  };

  return (
    <Modal open={open} onClose={onClose}>
      <div>
        <div className="flex items-center gap-3 mb-1">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-candy-blueberry to-blue-600 flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-display font-extrabold text-xl text-candy-choco">{t('pairs.title')}</h3>
            <p className="text-xs font-semibold text-candy-choco/55">{t('pairs.subtitle')}</p>
          </div>
        </div>

        {/* Pares configurados */}
        <div className="space-y-2 mt-4">
          {state.pairs.map((p) => {
            const active = langCode(p.native) === activeNative && targetCode(p.target) === activeTarget;
            return (
              <button
                key={`${p.native}-${p.target}`}
                onClick={() => { if (!active) { sfx.select(); switchPair(p); } }}
                className={`tile-3d w-full rounded-2xl px-4 py-3 flex items-center gap-3 cursor-pointer transition-all active:translate-y-0.5 ${
                  active ? 'bg-gradient-to-r from-candy-pink to-candy-orange text-white' : 'bg-slate-50 text-candy-choco'
                }`}
              >
                <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-lg ${active ? 'bg-white/25' : 'bg-white shadow-sm'}`}>
                  {flag(langCode(p.native))}
                </span>
                <ArrowRight className="w-4 h-4 opacity-70" />
                <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-lg ${active ? 'bg-white/25' : 'bg-white shadow-sm'}`}>
                  {flag(targetCode(p.target))}
                </span>
                <span className="font-display font-bold text-sm flex-1 text-left truncate">
                  {langName(langCode(p.native))} → {langName(targetCode(p.target))}
                </span>
                {active && (
                  <span className="text-[10px] font-bold rounded-full bg-white/25 px-2 py-0.5 flex items-center gap-1">
                    <Check className="w-3 h-3" /> {t('pairs.active')}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Añadir nuevo par */}
        {!adding ? (
          state.pairs.length < limit ? (
            <button
              onClick={() => { sfx.select(); setAdding(true); }}
              className="btn-candy mt-4 w-full rounded-2xl bg-gradient-to-b from-candy-mint to-candy-mintdark py-3 flex items-center justify-center gap-2"
            >
              <Plus className="w-5 h-5" /> {t('pairs.add')}
            </button>
          ) : (
            <div className="mt-4 rounded-2xl bg-slate-50 border-2 border-dashed border-slate-200 p-4 text-center">
              <Crown className="w-6 h-6 text-candy-gold mx-auto mb-1.5" />
              <p className="text-xs font-bold text-candy-choco/60 mb-2.5">{t('pairs.locked')}</p>
              <button
                onClick={() => { sfx.select(); onClose(); onGoShop(); }}
                className="btn-candy rounded-xl bg-gradient-to-b from-slate-600 to-candy-choco px-5 py-2 text-sm"
              >
                {t('lobby.premium')}
              </button>
            </div>
          )
        ) : (
          <div className="mt-4 rounded-2xl bg-slate-50 p-4 space-y-3">
            <div>
              <p className="text-[11px] font-bold text-candy-choco/50 mb-1.5 uppercase tracking-wide">{t('pairs.native')}</p>
              <div className="flex flex-wrap gap-1.5">
                {NATIVE_LANGS.map((l) => (
                  <button key={l.code} onClick={() => { setNative(l.code as typeof native); sfx.select(); }}
                    className={`rounded-xl px-3 py-1.5 text-xs font-display font-bold cursor-pointer active:scale-95 transition-all ${
                      native === l.code ? 'bg-candy-blueberry text-white' : 'bg-white text-candy-choco/65 shadow-sm'
                    }`}>
                    {l.flag} {l.name}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[11px] font-bold text-candy-choco/50 mb-1.5 uppercase tracking-wide">{t('pairs.target')}</p>
              <div className="flex flex-wrap gap-1.5">
                {targetOptions.map((l) => (
                  <button key={l.code} onClick={() => { setTarget(l.code); sfx.select(); }}
                    className={`rounded-xl px-3 py-1.5 text-xs font-display font-bold cursor-pointer active:scale-95 transition-all flex items-center gap-1.5 ${
                      effectiveTarget === l.code ? 'bg-candy-pink text-white' : 'bg-white text-candy-choco/65 shadow-sm'
                    }`}>
                    <span>{l.flag}</span> {l.name}
                  </button>
                ))}
              </div>
            </div>
            <button onClick={confirmAdd}
              className="btn-candy w-full rounded-xl bg-gradient-to-b from-candy-mint to-candy-mintdark py-2.5 flex items-center justify-center gap-2 text-sm">
              <Sparkles className="w-4 h-4" /> {t('pairs.confirm')}
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
