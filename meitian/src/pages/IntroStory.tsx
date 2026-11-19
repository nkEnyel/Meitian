import { useEffect, useState } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { translate, type Lang } from '../i18n';
import { sfx } from '../lib/audio';

const PANELS = [1, 2, 3, 4] as const;

/**
 * Historieta de bienvenida: Meitian juega con sus Fichas del Conocimiento,
 * tropieza con su libro y el Viento del Olvido se las lleva volando.
 * Pide ayuda al jugador para recuperarlas (4 viñetas, saltable, <60 s).
 * Se muestra una sola vez, tras elegir idioma nativo y de aprendizaje.
 */
export default function IntroStory({ lang, onDone }: { lang: Lang; onDone: () => void }) {
  const [panel, setPanel] = useState(0);
  const t = (key: string) => translate(lang, key);
  const isLast = panel === PANELS.length - 1;

  // Precargar las viñetas para que el crossfade sea instantáneo
  useEffect(() => {
    PANELS.forEach((n) => {
      const img = new Image();
      img.src = `/images/intro/intro-${n}.webp`;
    });
  }, []);

  const next = () => {
    if (isLast) { onDone(); return; }
    sfx.coin();
    setPanel((p) => Math.min(p + 1, PANELS.length - 1));
  };

  const skip = () => {
    sfx.select();
    onDone();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900 select-none" role="dialog" aria-label="Meitian">
      {/* Viñetas apiladas con crossfade */}
      {PANELS.map((n, i) => (
        <img
          key={n}
          src={`/images/intro/intro-${n}.webp`}
          alt=""
          aria-hidden={i !== panel}
          draggable={false}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
            i === panel ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}

      {/* Gradiente inferior para legibilidad del diálogo */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/75 via-black/35 to-transparent" />

      {/* Botón Saltar */}
      {!isLast && (
        <button
          type="button"
          onClick={skip}
          className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] flex items-center gap-1 rounded-full bg-black/45 px-4 py-2 text-sm font-bold text-white backdrop-blur-sm transition-transform active:scale-95"
        >
          {t('intro.skip')} <X className="h-4 w-4" />
        </button>
      )}

      {/* Diálogo + controles */}
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-4 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4">
        {/* Bocadillo de Meitian */}
        <div key={panel} className="anim-pop w-full max-w-md">
          <div className="flex items-start gap-3 rounded-3xl bg-white/95 p-4 shadow-2xl backdrop-blur">
            <img
              src="/images/themes/mascot-cielo.webp"
              alt="Meitian"
              className="h-14 w-14 shrink-0 rounded-2xl bg-sky-100 object-contain p-1"
              draggable={false}
            />
            <p className="text-[15px] font-semibold leading-snug text-slate-800">
              {t(`intro.s${panel + 1}`)}
            </p>
          </div>
        </div>

        {/* Puntos de progreso */}
        <div className="flex items-center gap-2" aria-hidden="true">
          {PANELS.map((n, i) => (
            <span
              key={n}
              className={`h-2 rounded-full transition-all duration-300 ${
                i === panel ? 'w-6 bg-white' : 'w-2 bg-white/50'
              }`}
            />
          ))}
        </div>

        {/* Siguiente / ¡Vamos a jugar! */}
        <button
          type="button"
          onClick={next}
          className="btn-candy flex w-full max-w-md items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-b from-candy-pink to-candy-pinkdark py-3.5 text-lg"
        >
          {isLast ? t('intro.play') : t('intro.next')} <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
