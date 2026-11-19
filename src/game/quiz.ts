import { ALL_WORDS, type Word } from '../data/vocabulary';
import { mulberry32 } from '../lib/online';
import { QUIZ_QUESTIONS } from '@contracts/duel';

/**
 * Duelo Relámpago (PvP) — generador determinista de preguntas.
 *
 * Ambos jugadores reciben la MISMA semilla del servidor y generan en local
 * el mismo cuestionario (mismos wordIds, mismos distractores, mismo orden).
 * Cada cliente lo renderiza en su propio par de idiomas: el servidor no
 * necesita conocer el vocabulario, solo arbitra puntos y tiempos.
 */

export interface QuizQuestion {
  wordId: string;                    // respuesta correcta
  options: string[];                 // 4 wordIds (incluye la correcta), orden fijo
  direction: 'toNative' | 'toHanzi'; // hanzi→significado o significado→hanzi
}

/** Pool de palabras justo para el nivel de la sala (HSK crece con el mapa). */
export function quizPool(level: number): Word[] {
  const maxHsk = Math.min(6, 1 + Math.floor(Math.max(1, level) / 15));
  return ALL_WORDS.filter((w) => (w.hsk ?? 1) <= maxHsk);
}

/**
 * Distractores válidos: ni el mismo hanzi ni el mismo significado base que la
 * respuesta (evita opciones ambiguas en cualquier idioma de renderizado).
 */
function pickDistractors(pool: Word[], answer: Word, n: number, rand: () => number): Word[] {
  const candidates = pool.filter(
    (w) => w.id !== answer.id && w.hanzi !== answer.hanzi && w.meaning !== answer.meaning,
  );
  const picked: Word[] = [];
  const used = new Set<string>([answer.meaning]);
  while (picked.length < n && candidates.length > 0) {
    const i = Math.floor(rand() * candidates.length);
    const [w] = candidates.splice(i, 1);
    if (used.has(w.meaning)) continue; // dos palabras con el mismo significado confundirían
    used.add(w.meaning);
    picked.push(w);
  }
  return picked;
}

/** Cuestionario completo: determinista para (seed, level). */
export function generateQuiz(seed: number, level: number, count: number = QUIZ_QUESTIONS): QuizQuestion[] {
  const rand = mulberry32(seed);
  const pool = quizPool(level);
  const available = [...pool];
  const questions: QuizQuestion[] = [];

  for (let qi = 0; qi < count && available.length >= 4; qi++) {
    const wi = Math.floor(rand() * available.length);
    const [answer] = available.splice(wi, 1);
    const distractors = pickDistractors(pool, answer, 3, rand);
    if (distractors.length < 3) break;
    const options = [answer, ...distractors];
    // Barajado determinista de las 4 opciones
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    questions.push({
      wordId: answer.id,
      options: options.map((w) => w.id),
      direction: rand() < 0.5 ? 'toNative' : 'toHanzi',
    });
  }
  return questions;
}
