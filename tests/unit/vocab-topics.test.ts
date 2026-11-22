import { describe, expect, it } from 'vitest';
import { ALL_WORDS } from '../../src/data/vocabulary';
import { TOPIC_IDS, topicOf, WORD_TOPICS } from '../../src/data/vocab-topics';

describe('taxonomía del vocabulario (eventos semanales)', () => {
  it('toda palabra de ALL_WORDS tiene tema asignado', () => {
    const missing = ALL_WORDS.filter((w) => !topicOf(w.id)).map((w) => w.id);
    expect(missing).toEqual([]);
  });

  it('el mapa no tiene ids huérfanos (que no existen en ALL_WORDS)', () => {
    const known = new Set(ALL_WORDS.map((w) => w.id));
    const orphans = Object.keys(WORD_TOPICS).filter((id) => !known.has(id));
    expect(orphans).toEqual([]);
  });

  it('todos los temas usados pertenecen a la taxonomía', () => {
    for (const t of Object.values(WORD_TOPICS)) {
      expect(TOPIC_IDS).toContain(t);
    }
  });

  it('cobertura total: una entrada por palabra', () => {
    expect(Object.keys(WORD_TOPICS)).toHaveLength(ALL_WORDS.length);
  });

  it('los 9 temas tienen al menos una palabra (rotación jugable)', () => {
    for (const t of TOPIC_IDS) {
      expect(Object.values(WORD_TOPICS)).toContain(t);
    }
  });
});
