import { Megaphone } from 'lucide-react';
import { useI18n } from '../i18n';
import { useGame } from '../lib/store';

/**
 * Espacio de banner AdMob (inferior, en Lobby y Tienda).
 * En la app nativa el banner real lo pinta AdMob de forma nativa (ver lib/ads.ts);
 * en web se muestra este placeholder estilizado. Con Premium desaparece.
 */
export default function BannerAd() {
  const { state } = useGame();
  const { t } = useI18n();
  if (state.noAds) return null;
  return (
    <div className="fixed bottom-[84px] inset-x-0 z-30 mx-auto max-w-md px-3 pointer-events-none">
      <div className="rounded-2xl border-2 border-dashed border-sky-200/90 bg-white/70 backdrop-blur-sm flex items-center justify-center gap-2 py-2 text-sky-400/80">
        <Megaphone className="w-3.5 h-3.5" />
        <span className="text-[10px] font-bold tracking-widest uppercase">{t('ad.banner')}</span>
      </div>
    </div>
  );
}
