import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { useI18n } from '../i18n';

export default function Modal({
  open, onClose, children, dismissible = true,
}: {
  open: boolean;
  onClose?: () => void;
  children: ReactNode;
  dismissible?: boolean;
}) {
  const { t } = useI18n();
  useEffect(() => {
    if (!open || !dismissible || !onClose) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, dismissible, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-5 bg-candy-choco/45 backdrop-blur-[2px]"
      onClick={dismissible ? onClose : undefined}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="anim-pop card-float relative w-full max-w-sm max-h-[85dvh] overflow-y-auto p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {dismissible && onClose && (
          <button
            onClick={onClose}
            aria-label={t('common.close')}
            className="absolute top-3 right-3 w-9 h-9 rounded-full bg-slate-50 text-candy-choco/60 flex items-center justify-center cursor-pointer active:scale-90 transition-transform hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-candy-pink"
          >
            <X className="w-4 h-4" />
          </button>
        )}
        {children}
      </div>
    </div>
  );
}
