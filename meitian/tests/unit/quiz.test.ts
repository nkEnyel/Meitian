import { describe, it, expect } from 'vitest';
import { generateQuiz, quizPool } from '../../src/game/quiz';
import { getWord } from '../../src/data/vocabulary';
import { QUIZ_QUESTIONS, QUIZ_ANSWER_MS, quizPoints } from '../../contracts/duel';

/**
 * Duelo del Elefante — generador determinista de preguntas y puntuación.
 * Ambos clientes deben producir el MISMO cuestionario con la misma semilla.
 */
describe('generateQuiz — determinismo entre clientes', () => {
  it('misma semilla y nivel → cuestionario idéntico', () => {
    const a = generateQuiz(123456, 10);
    const b = generateQuiz(123456, 10);
    expect(a).toEqual(b);
    expect(a.length).toBe(QUIZ_QUESTIONS);
  });

  it('semillas distintas → cuestionarios distintos', () => {
    const a = generateQuiz(1, 10);
    const b = generateQuiz(2, 10);
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
  });

  it('cada pregunta tiene 4 opciones únicas que incluyen la respuesta', () => {
    for (const q of generateQuiz(999, 20)) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(q.wordId);
    }
  });

  it('los distractores no comparten significado con la respuesta (sin ambigüedad)', () => {
    for (const q of generateQuiz(777, 25)) {
      const answer = getWord(q.wordId);
      for (const optId of q.options) {
        if (optId === q.wordId) continue;
        const opt = getWord(optId);
        expect(opt.meaning).not.toBe(answer.meaning);
        expect(opt.hanzi).not.toBe(answer.hanzi);
      }
    }
  });

  it('las palabras existen en el vocabulario y respetan el techo HSK del nivel', () => {
    const qs = generateQuiz(42, 1);
    expect(qs.length).toBeGreaterThan(0);
    for (const q of qs) {
      const w = getWord(q.wordId);
      expect(w.id).toBeTruthy();
      expect(w.hsk ?? 1).toBeLessThanOrEqual(1); // nivel 1 → solo HSK 1
    }
  });

  it('el pool crece con el nivel de la sala', () => {
    expect(quizPool(1).every((w) => (w.hsk ?? 1) <= 1)).toBe(true);
    expect(quizPool(90).length).toBeGreaterThan(quizPool(1).length);
  });
});

describe('quizPoints — puntuación compartida cliente/servidor', () => {
  it('acierto instantáneo = 150 puntos (100 base + 50 velocidad)', () => {
    expect(quizPoints(true, 0)).toBe(150);
  });

  it('acierto en el límite de tiempo = 100 puntos (solo base)', () => {
    expect(quizPoints(true, QUIZ_ANSWER_MS)).toBe(100);
  });

  it('acierto a mitad de tiempo ≈ 125 puntos', () => {
    expect(quizPoints(true, QUIZ_ANSWER_MS / 2)).toBe(125);
  });

  it('fallo = 0 puntos', () => {
    expect(quizPoints(false, 1000)).toBe(0);
    expect(quizPoints(false, 0)).toBe(0);
  });

  it('tiempos fuera de rango se clampan sin romper', () => {
    expect(quizPoints(true, -500)).toBe(150);
    expect(quizPoints(true, 999_999)).toBe(100);
  });
});
