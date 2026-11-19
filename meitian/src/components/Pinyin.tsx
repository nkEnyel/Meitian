/** Pinyin con los colores oficiales de los tonos:
 * 1º rojo (plano), 2º naranja (ascendente), 3º verde (bajada-subida), 4º azul (descendente), neutro gris. */
export default function Pinyin({
  pinyin, tones, className = '',
}: {
  pinyin: string;
  tones: number[];
  className?: string;
}) {
  const syllables = pinyin.split(/\s+/);
  return (
    <span className={`font-display font-bold tracking-wide ${className}`} aria-label={pinyin} data-pinyin="true">
      {syllables.map((syl, i) => (
        <span key={i} className={`tone-${tones[i] ?? 0}`}>
          {syl}{i < syllables.length - 1 ? ' ' : ''}
        </span>
      ))}
    </span>
  );
}
