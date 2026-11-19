import { useState } from 'react';
import { Lock, X } from 'lucide-react';
import { useGame } from '../lib/store';
import { ALBUM_ITEMS } from '../game/levels';
import { sfx } from '../lib/audio';
import { useI18n } from '../i18n';

export default function Album() {
  const { state } = useGame();
  const { t } = useI18n();
  const [openId, setOpenId] = useState<string | null>(null);
  const openItem = ALBUM_ITEMS.find((a) => a.id === openId);

  return (
    <div className="h-full overflow-y-auto pb-32 pt-20 bg-candy-sky">
      <div className="mx-auto max-w-md px-4">
        <h2 className="font-display font-extrabold text-2xl text-onbg text-center">{t('album.title')}</h2>
        <p className="text-center text-sm font-semibold text-onbg/50 mt-1 mb-5">
          {t('album.subtitle')} · {state.album.length}/{ALBUM_ITEMS.length}
        </p>

        <div className="grid grid-cols-2 gap-3.5">
          {ALBUM_ITEMS.map((a) => {
            const unlocked = state.album.includes(a.id);
            const title = t(`album.${a.id}.title`);
            return (
              <button
                key={a.id}
                onClick={() => { if (unlocked) { sfx.select(); setOpenId(a.id); } else sfx.wrong(); }}
                aria-label={unlocked ? title : `${title} · ${t('album.locked', { n: a.unlockAt })}`}
                className={`relative rounded-3xl overflow-hidden tile-3d aspect-square transition-transform ${
                  unlocked ? 'cursor-pointer active:scale-95' : 'cursor-default'
                }`}
              >
                <img src={a.src} alt={title} className={`w-full h-full object-cover ${unlocked ? '' : 'grayscale blur-[2px] brightness-75'}`} loading="lazy" />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-candy-choco/70 to-transparent p-2.5 pt-6 text-left">
                  <p className="font-display font-bold text-white text-sm leading-tight">{title}</p>
                </div>
                {!unlocked && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
                    <span className="w-10 h-10 rounded-full bg-white/85 flex items-center justify-center">
                      <Lock className="w-5 h-5 text-candy-choco/60" />
                    </span>
                    <span className="font-display font-bold text-white text-xs bg-candy-choco/50 rounded-full px-2.5 py-0.5">
                      {t('map.level', { n: a.unlockAt })}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Visor a pantalla completa */}
      {openItem && (
        <div className="fixed inset-0 z-50 bg-candy-choco/80 backdrop-blur-sm flex items-center justify-center p-5"
          onClick={() => setOpenId(null)} role="dialog" aria-modal="true" aria-label={t(`album.${openItem.id}.title`)}>
          <button onClick={() => setOpenId(null)} aria-label={t('common.close')}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/90 flex items-center justify-center cursor-pointer active:scale-90 transition-transform z-10">
            <X className="w-5 h-5 text-candy-choco" />
          </button>
          <div className="anim-pop max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
            <img src={openItem.src} alt={t(`album.${openItem.id}.title`)} className="w-full rounded-3xl shadow-2xl" />
            <div className="text-center mt-4">
              <h3 className="font-display font-extrabold text-2xl text-white">{t(`album.${openItem.id}.title`)}</h3>
              <p className="text-white/70 font-semibold text-sm mt-1">{t(`album.${openItem.id}.desc`)}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
