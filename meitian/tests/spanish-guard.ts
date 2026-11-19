/** Tokens españoles inequívocos: no aparecen en alemán correcto ni en pinyin
 * con marcas de tono. Para detectar filtraciones de español cuando la lengua
 * materna es Alemán. ("es" y "so" se excluyen: también son palabras alemanas.) */
export const SPANISH_TOKENS = [
  'el', 'la', 'los', 'las', 'un', 'una', 'uno', 'de', 'del', 'que',
  'con', 'por', 'para', 'como', 'más', 'muy', 'este', 'esta', 'esto',
  'estos', 'estas', 'son', 'ser', 'estar', 'hay', 'su', 'sus', 'al',
  'lo', 'le', 'les', 'mi', 'mis', 'tu', 'tus', 'nos', 'pero', 'porque',
  'cuando', 'donde', 'quien', 'tanto', 'entre', 'sobre', 'hasta',
  'desde', 'hacia', 'tras', 'sin', 'también', 'tampoco', 'siempre',
  'nunca', 'jamás', 'ahora', 'antes', 'después', 'encima', 'debajo',
  'dentro', 'fuera', 'cerca', 'lejos', 'aquí', 'ahí', 'allí',
  'entonces', 'así', 'sino', 'aunque', 'mientras', 'durante',
  'mediante', 'ejemplo', 'verbo', 'sustantivo', 'adjetivo', 'adverbio',
  'pronombre', 'partícula', 'palabra', 'palabras', 'frase', 'oración',
  'significa', 'significado', 'usar', 'usa', 'usan', 'usado', 'lleva',
  'poner', 'pone', 'cambia', 'indica', 'expresa', 'sirve', 'funciona',
  'pregunta', 'respuesta', 'tiempo', 'persona', 'personas', 'cosa',
  'cosas', 'forma', 'manera', 'lugar', 'nombre', 'número', 'primera',
  'segunda', 'tercera', 'mismo', 'misma', 'otro', 'otra', 'otros',
  'otras', 'todo', 'toda', 'todos', 'todas', 'cada', 'mucho', 'mucha',
  'poco', 'poca', 'algún', 'alguna', 'ningún', 'ninguna', 'quiero',
  'tengo', 'hace', 'hacer', 'puede', 'pueden', 'debe', 'deben',
];

export const SPANISH_RE = new RegExp(
  `(?<![\\p{L}\\p{N}])(${SPANISH_TOKENS.join('|')})(?![\\p{L}\\p{N}])`,
  'iu',
);

export function spanishHits(text: string): string[] {
  return [...text.matchAll(new RegExp(SPANISH_RE.source, 'giu'))].map((m) => m[0].toLowerCase());
}
