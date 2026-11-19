import { useGame } from '../lib/store';
import { STRINGS, type Lang } from './translations';

export type { Lang };
export const LANGS: Lang[] = ['es', 'en', 'it', 'pt', 'fr', 'de', 'ru', 'ar', 'zh'];

/** Acepta tanto el código ('es') como el nombre visible ('Español') de partidas antiguas. */
export function langCode(raw: string | undefined | null): Lang {
  const r = (raw ?? '').toLowerCase();
  if ((LANGS as string[]).includes(r)) return r as Lang;
  const byName: Record<string, Lang> = {
    español: 'es', espanol: 'es', spanish: 'es',
    english: 'en', inglés: 'en', ingles: 'en',
    italiano: 'it', italian: 'it',
    português: 'pt', portugues: 'pt', portuguese: 'pt',
    français: 'fr', francais: 'fr', french: 'fr',
    deutsch: 'de', german: 'de', alemán: 'de', aleman: 'de',
    ruso: 'ru', russian: 'ru', 'русский': 'ru',
    'árabe': 'ar', 'arabe': 'ar', arabic: 'ar', 'العربية': 'ar',
    '中文': 'zh', chinese: 'zh', zhongwen: 'zh', chino: 'zh', mandarin: 'zh', 'chino mandarín': 'zh', 'chino mandarin': 'zh',
  };
  return byName[r] ?? detectLang();
}

/** Idioma inicial antes de elegir perfil: el del navegador si está soportado. */
export function detectLang(): Lang {
  const nav = (navigator.language || 'es').slice(0, 2).toLowerCase();
  return (LANGS as string[]).includes(nav) ? (nav as Lang) : 'es';
}

export type TargetLang = 'zh' | Lang;
export const TARGET_CODES: TargetLang[] = ['zh', 'en', 'es', 'it', 'pt', 'fr', 'de', 'ru', 'ar'];

/** Normaliza el idioma a aprender (código o nombre visible de partidas antiguas). */
export function targetCode(raw: string | undefined | null): TargetLang {
  const r = (raw ?? '').toLowerCase();
  if ((TARGET_CODES as string[]).includes(r)) return r as TargetLang;
  const byName: Record<string, TargetLang> = {
    chino: 'zh', 'chino mandarín': 'zh', 'chino mandarin': 'zh', chinese: 'zh', mandarin: 'zh',
    inglés: 'en', ingles: 'en', english: 'en',
    español: 'es', espanol: 'es', spanish: 'es',
    italiano: 'it', italian: 'it',
    português: 'pt', portugues: 'pt', portuguese: 'pt',
    francés: 'fr', frances: 'fr', français: 'fr', french: 'fr',
    alemán: 'de', aleman: 'de', deutsch: 'de', german: 'de',
    ruso: 'ru', russian: 'ru', 'русский': 'ru',
    'árabe': 'ar', 'arabe': 'ar', arabic: 'ar', 'العربية': 'ar',
  };
  return byName[r] ?? 'zh';
}

/** Traducción pura (usable fuera de React, p. ej. onboarding sin perfil).
 * TC-FIX-003: si el valor es un objeto de plurales, la forma la elige
 * Intl.PluralRules (CLDR) según el contador vars.n / vars.count. */
export function translate(lang: Lang, key: string, vars?: Record<string, string | number>): string {
  const raw = STRINGS[lang]?.[key] ?? STRINGS.es[key];
  let s: string;
  if (raw == null) {
    s = key;
  } else if (typeof raw === 'string') {
    s = raw;
  } else {
    const n = Number(vars?.n ?? vars?.count ?? 0);
    const form = new Intl.PluralRules(lang).select(Number.isFinite(n) ? n : 0);
    s = raw[form] ?? raw.other;
  }
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

/** Hook principal: t('shop.title') usa el idioma nativo del perfil. */
export function useI18n() {
  const { state } = useGame();
  const lang = langCode(state.profile?.nativeLang);
  return { lang, t: (key: string, vars?: Record<string, string | number>) => translate(lang, key, vars) };
}

/** Aplica dirección RTL y atributo lang al documento (árabe). */
export function applyDocumentDirection(lang: Lang) {
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.lang = lang;
}
