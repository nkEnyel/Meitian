/**
 * Elefante con personalidad — contrato compartido cliente/servidor.
 * El servidor devuelve una frase para un contexto; el cliente siempre tiene
 * fallback estático local (translations `elephant.*`) para offline/sin cuota.
 */
export const ELEPHANT_CONTEXTS = [
  "start",    // empieza el duelo: saluda con humor confiado
  "ahead",    // el elefante va ganando: pica al jugador
  "behind",   // el elefante va perdiendo: nervioso pero desafiante
  "sabotage", // el jugador acaba de sabotear al elefante: indignación cómica
  "hit",      // el elefante acaba de sabotear al jugador: celebra con picardía
  "win",      // el elefante gana: arrogancia adorable
  "lose",     // el elefante pierde: mal perdedor entrañable, pide revancha
] as const;

export type ElephantContext = (typeof ELEPHANT_CONTEXTS)[number];

export interface ElephantComment {
  text: string | null; // null → el cliente usa su fallback estático
  source: "pool" | "none";
}
