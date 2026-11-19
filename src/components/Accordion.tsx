import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * FEAT-01 (Meitian3): sección acordeón de la Tienda.
 * - Cabecera siempre visible: título + cantidad + preview mini + chevron que rota.
 * - Cuerpo expandible con animación CSS de 280 ms (ver .acc-body en index.css).
 * - Accesibilidad: botón real con aria-expanded/aria-controls; área de toque ≥ 48 px;
 *   el lector de pantalla anuncia expandido/colapsado vía aria-expanded.
 * La exclusividad (una sola abierta) y la persistencia las gestiona el padre.
 */
interface AccordionProps {
  id: string;
  title: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  icon?: ReactNode;
  preview?: ReactNode;
  children: ReactNode;
}

export default function Accordion({ id, title, count, open, onToggle, icon, preview, children }: AccordionProps) {
  return (
    <div className="card-float mb-4 overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={`acc-${id}`}
        className="w-full min-h-[56px] px-4 py-3 flex items-center gap-2.5 cursor-pointer active:bg-slate-50/80 transition-colors"
      >
        {icon}
        <span className="font-display font-extrabold text-candy-choco">{title}</span>
        <span className="text-[11px] font-bold text-candy-choco/45 bg-slate-100 rounded-full px-2 py-0.5 tabular-nums">
          {count}
        </span>
        <span className="ml-auto flex items-center gap-2">
          {preview}
          <ChevronDown
            aria-hidden
            className={`w-5 h-5 text-candy-choco/50 transition-transform duration-300 ${open ? 'rotate-180' : ''}`}
          />
        </span>
      </button>
      <div id={`acc-${id}`} role="region" aria-label={title} className={`acc-body ${open ? 'open' : ''}`}>
        <div className="acc-inner">
          <div className="px-4 pb-4">{children}</div>
        </div>
      </div>
    </div>
  );
}
