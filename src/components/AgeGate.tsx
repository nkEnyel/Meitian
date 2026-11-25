import Elephant from './Elephant';
import { translate, detectLang } from '../i18n';
import { writeAgeCohort, type AgeCohort } from '../lib/age';
import { sfx } from '../lib/audio';

/** Asked once, before ads and before any account is created. */
export default function AgeGate({ onChoose }: { onChoose: (cohort: AgeCohort) => void }) {
  const t = (key: string) => translate(detectLang(), key);
  const pick = (cohort: AgeCohort) => {
    writeAgeCohort(cohort);
    sfx.select();
    onChoose(cohort);
  };

  return (
    <div className="min-h-dvh bg-candy-sky flex flex-col items-center justify-center p-5">
      <div className="w-full max-w-sm anim-pop">
        <div className="text-center mb-6">
          <Elephant size={104} className="mx-auto drop-shadow-lg" />
          <h1 className="font-display font-extrabold text-3xl text-candy-choco mt-4">{t('age.title')}</h1>
        </div>
        <div className="card-float p-6 space-y-4">
          <p className="text-sm font-semibold text-candy-choco/70 leading-relaxed">{t('age.body')}</p>
          <button type="button" onClick={() => pick('13plus')}
            className="btn-candy w-full rounded-2xl bg-gradient-to-b from-candy-pink to-candy-pinkdark py-3.5 text-lg">
            {t('age.over')}
          </button>
          <button type="button" onClick={() => pick('under13')}
            className="btn-candy w-full rounded-2xl bg-gradient-to-b from-candy-mint to-candy-mintdark py-3.5 text-base">
            {t('age.under')}
          </button>
        </div>
      </div>
    </div>
  );
}
