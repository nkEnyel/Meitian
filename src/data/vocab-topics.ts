/**
 * Taxonomía temática del vocabulario (base de los eventos semanales).
 *
 * Vive aparte de vocabulary.ts para no tocar las 152 entradas de palabras:
 * es un mapa id → tema. El test guardián tests/unit/vocab-topics.test.ts
 * exige cobertura total: toda palabra de ALL_WORDS tiene tema y todo id del
 * mapa existe en ALL_WORDS (si se añade una palabra sin clasificar, el test
 * falla en CI).
 */

export const TOPIC_IDS = [
  'basico',
  'comida',
  'familia',
  'escuela',
  'tiempo',
  'naturaleza',
  'viajes',
  'vida',
  'mente',
] as const;

export type TopicId = (typeof TOPIC_IDS)[number];

/** id de palabra → tema. */
export const WORD_TOPICS: Record<string, TopicId> = {
  // — Esencial: saludos, pronombres, partículas, verbos y adjetivos comunes
  nihao: 'basico', xiexie: 'basico', zaijian: 'basico', wo: 'basico',
  ni: 'basico', ta: 'basico', ta2: 'basico', shi: 'basico', de: 'basico',
  bu: 'basico', hao: 'basico', ai: 'basico', kan: 'basico', ting: 'basico',
  shuo: 'basico', kai: 'basico', guan: 'basico', shang: 'basico',
  xia: 'basico', li: 'basico', duo: 'basico', shao: 'basico', da: 'basico',
  xiao: 'basico', gao: 'basico', xin: 'basico', kuai: 'basico',
  man: 'basico', hong: 'basico', lan: 'basico', lv: 'basico',
  huang: 'basico', you: 'basico', zai: 'basico', yao: 'basico',
  keyi: 'basico', hui: 'basico', xiang: 'basico', hen: 'basico',
  dou: 'basico', le: 'basico', ma: 'basico', piaoliang: 'basico',
  gaoxing: 'basico', mang: 'basico', lei: 'basico',
  // — Comida y bebida
  chi: 'comida', he: 'comida', shui: 'comida', cha: 'comida', fan: 'comida',
  pingguo: 'comida', niunai: 'comida', kafei: 'comida', mianbao: 'comida',
  rou: 'comida', shuiguo: 'comida', pijiu: 'comida', wanfan: 'comida',
  // — Familia y gente
  jia: 'familia', pengyou: 'familia', mama: 'familia', baba: 'familia',
  ren: 'familia',
  // — Escuela y aprendizaje
  xuexiao: 'escuela', laoshi: 'escuela', xuesheng: 'escuela',
  zhongwen: 'escuela', shu: 'escuela', zi: 'escuela', xie: 'escuela',
  chengji: 'escuela',
  // — Tiempo, días y clima
  jintian: 'tiempo', mingtian: 'tiempo', zuotian: 'tiempo',
  xianzai: 'tiempo', nian: 'tiempo', yue: 'tiempo', xingqi: 'tiempo',
  dian: 'tiempo', re: 'tiempo', leng: 'tiempo',
  // — Naturaleza y animales
  mao: 'naturaleza', gou: 'naturaleza', hua: 'naturaleza',
  niao: 'naturaleza', yu2: 'naturaleza', shan: 'naturaleza',
  hai2: 'naturaleza', taiyang: 'naturaleza', yueliang: 'naturaleza',
  yu: 'naturaleza',
  // — Viajes, transporte y lugares
  huoche: 'viajes', feiji: 'viajes', zuo2: 'viajes', zou: 'viajes',
  qu: 'viajes', lai: 'viajes', zhongguo: 'viajes',
  // — Vida diaria: dinero, compras, tecnología, ocio, trabajo, salud, ropa
  qian: 'vida', mai: 'vida', shouji: 'vida', diannao: 'vida',
  yinyue: 'vida', dianying: 'vida', gongzuo: 'vida', yisheng: 'vida',
  shangdian: 'vida', yifu: 'vida',
  // — Conceptos abstractos (grueso del HSK 4-5)
  guanxi: 'mente', jingyan: 'mente', huanjing: 'mente', jiejue: 'mente',
  anpai: 'mente', bijiao: 'mente', bianhua: 'mente', fangfa: 'mente',
  fangbian: 'mente', ganxie: 'mente', jihui: 'mente', jieguo: 'mente',
  jinbu: 'mente', kunnan: 'mente', liaojie: 'mente', yinxiang: 'mente',
  zeren: 'mente', youshi: 'mente', goutong: 'mente', xiaolv: 'mente',
  xianxiang: 'mente', gongxian: 'mente', biaozhun: 'mente',
  jieduan: 'mente', jingzheng: 'mente', chuantong: 'mente',
  zunzhong: 'mente', tiaozhan: 'mente', caifang: 'mente',
  'pin fan': 'mente', qushi: 'mente', maodun: 'mente', benzhi: 'mente',
  chouxiang: 'mente', quanwei: 'mente', jingjie: 'mente',
  yunniang: 'mente', huihuang: 'mente', niudai: 'mente',
  zhuoyue: 'mente', geju: 'mente', kanke: 'mente', chuaimo: 'mente',
};

/** Tema de una palabra; null si falta en el mapa (lo caza el test guardián). */
export function topicOf(wordId: string): TopicId | null {
  return WORD_TOPICS[wordId] ?? null;
}
