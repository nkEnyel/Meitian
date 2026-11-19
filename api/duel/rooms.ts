import {
  DUEL_PAIRS,
  DUEL_CHARGE_PER_MATCH,
  DUEL_SABOTAGE_KINDS,
  QUIZ_QUESTIONS,
  QUIZ_ANSWER_MS,
  quizPoints,
  type ClientMsg,
  type ServerMsg,
  type SabotageKind,
  type DuelMode,
} from "@contracts/duel";

/**
 * Máquina de estados de las salas de Duelo Online.
 * Lógica pura y determinista: recibe mensajes de jugadores y devuelve
 * eventos dirigidos (outbox). La capa WebSocket solo entrega mensajes —
 * así la máquina se testea sin red.
 *
 * Dos modos: 'race' (carrera de parejas con sabotajes) y 'quiz' (Duelo del
 * Elefante: 5 preguntas cronometradas; el servidor puntúa con la fórmula
 * compartida y arbitra el resultado).
 */

export interface DuelPlayer {
  id: number;
  name: string;
}

type RoomState = "waiting" | "playing" | "finished";

interface QuizState {
  score: number;     // puntos acumulados (servidor = árbitro)
  answered: number;  // respuestas procesadas en orden (0..QUIZ_QUESTIONS)
}

interface Room {
  code: string;
  level: number;
  seed: number;
  mode: DuelMode;
  state: RoomState;
  players: DuelPlayer[];           // [host, guest]
  matches: Record<number, number>; // playerId → parejas emparejadas
  charge: Record<number, number>;  // playerId → carga acumulada (0-100+)
  quiz: Record<number, QuizState>; // playerId → progreso del quiz (modo quiz)
}

export interface Outbox {
  to: number; // playerId
  msg: ServerMsg;
}

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sin 0/O ni 1/I

export class RoomManager {
  private rooms = new Map<string, Room>();
  private playerRoom = new Map<number, string>();
  private rand: () => number;

  constructor(rand: () => number = Math.random) {
    this.rand = rand;
  }

  private makeCode(): string {
    let code = "";
    do {
      code = Array.from({ length: 6 }, () =>
        CODE_ALPHABET[Math.floor(this.rand() * CODE_ALPHABET.length)],
      ).join("");
    } while (this.rooms.has(code));
    return code;
  }

  roomOf(playerId: number): Room | undefined {
    const code = this.playerRoom.get(playerId);
    return code ? this.rooms.get(code) : undefined;
  }

  /** Crea una sala en espera. Devuelve el código para invitar a un amigo. */
  create(player: DuelPlayer, level: number, mode: DuelMode = "race"): Outbox[] {
    if (this.playerRoom.has(player.id)) {
      return [{ to: player.id, msg: { t: "error", code: "already_in_room" } }];
    }
    const code = this.makeCode();
    this.rooms.set(code, {
      code,
      level: Math.max(1, Math.floor(level)),
      seed: Math.floor(this.rand() * 2 ** 31),
      mode,
      state: "waiting",
      players: [player],
      matches: { [player.id]: 0 },
      charge: { [player.id]: 0 },
      quiz: { [player.id]: { score: 0, answered: 0 } },
    });
    this.playerRoom.set(player.id, code);
    return [{ to: player.id, msg: { t: "created", code } }];
  }

  /** Une al segundo jugador: la sala arranca con la misma semilla para ambos. */
  join(player: DuelPlayer, code: string): Outbox[] {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return [{ to: player.id, msg: { t: "error", code: "room_not_found" } }];
    if (room.state !== "waiting" || room.players.length >= 2) {
      return [{ to: player.id, msg: { t: "error", code: "room_full" } }];
    }
    if (this.playerRoom.has(player.id)) {
      return [{ to: player.id, msg: { t: "error", code: "already_in_room" } }];
    }
    room.players.push(player);
    room.matches[player.id] = 0;
    room.charge[player.id] = 0;
    room.quiz[player.id] = { score: 0, answered: 0 };
    room.state = "playing";
    this.playerRoom.set(player.id, room.code);
    const [host, guest] = room.players;
    return [
      { to: host.id, msg: { t: "start", seed: room.seed, level: room.level, rival: { name: guest.name }, mode: room.mode } },
      { to: guest.id, msg: { t: "start", seed: room.seed, level: room.level, rival: { name: host.name }, mode: room.mode } },
    ];
  }

  private rivalOf(room: Room, playerId: number): DuelPlayer {
    return room.players.find((p) => p.id !== playerId)!;
  }

  /** Progreso de parejas: se reenvía al rival y decide la victoria. */
  progress(playerId: number, pairs: number): Outbox[] {
    const room = this.roomOf(playerId);
    if (!room) return [{ to: playerId, msg: { t: "error", code: "not_in_room" } }];
    if (room.state !== "playing") return [{ to: playerId, msg: { t: "error", code: "not_playing" } }];
    if (room.mode !== "race") return [{ to: playerId, msg: { t: "error", code: "bad_message" } }];
    const clean = Math.max(0, Math.min(DUEL_PAIRS, Math.floor(pairs)));
    const prev = room.matches[playerId];
    if (clean < prev) return []; // nunca retrocede (ignora duplicados fuera de orden)
    room.matches[playerId] = clean;
    room.charge[playerId] += (clean - prev) * DUEL_CHARGE_PER_MATCH;
    const rival = this.rivalOf(room, playerId);
    if (clean >= DUEL_PAIRS) {
      room.state = "finished";
      const out: Outbox[] = room.players.map((p) => ({
        to: p.id,
        msg: {
          t: "end",
          youWon: p.id === playerId,
          yourPairs: room.matches[p.id],
          rivalPairs: room.matches[this.rivalOf(room, p.id).id],
        },
      }));
      this.destroy(room);
      return out;
    }
    return [{ to: rival.id, msg: { t: "rival", pairs: clean } }];
  }

  /** Sabotaje: exige carga completa en el servidor (anti-trampa básica). */
  sabotage(playerId: number, kind: SabotageKind): Outbox[] {
    const room = this.roomOf(playerId);
    if (!room) return [{ to: playerId, msg: { t: "error", code: "not_in_room" } }];
    if (room.state !== "playing") return [{ to: playerId, msg: { t: "error", code: "not_playing" } }];
    if (room.mode !== "race") return [{ to: playerId, msg: { t: "error", code: "bad_message" } }];
    if (!DUEL_SABOTAGE_KINDS.includes(kind)) {
      return [{ to: playerId, msg: { t: "error", code: "bad_sabotage" } }];
    }
    if (room.charge[playerId] < 100) {
      return [{ to: playerId, msg: { t: "error", code: "charge_not_ready" } }];
    }
    room.charge[playerId] -= 100;
    const rival = this.rivalOf(room, playerId);
    return [{ to: rival.id, msg: { t: "sabotage", kind } }];
  }

  /**
   * Respuesta del quiz (modo Duelo del Elefante): en orden estricto, una por
   * pregunta; el servidor puntúa con la fórmula compartida y avisa al rival.
   * Cuando ambos completan las 5 preguntas, arbitra el resultado.
   */
  answer(playerId: number, q: number, ok: boolean, ms: number): Outbox[] {
    const room = this.roomOf(playerId);
    if (!room) return [{ to: playerId, msg: { t: "error", code: "not_in_room" } }];
    if (room.state !== "playing") return [{ to: playerId, msg: { t: "error", code: "not_playing" } }];
    if (room.mode !== "quiz") return [{ to: playerId, msg: { t: "error", code: "bad_message" } }];
    const me = room.quiz[playerId];
    const cleanQ = Math.floor(q);
    // Solo la pregunta que toca (anti duplicados/reordenaciones)
    if (cleanQ !== me.answered || cleanQ < 0 || cleanQ >= QUIZ_QUESTIONS) {
      return [{ to: playerId, msg: { t: "error", code: "bad_answer" } }];
    }
    const cleanMs = Math.max(0, Math.min(QUIZ_ANSWER_MS, Math.floor(ms)));
    me.score += quizPoints(!!ok, cleanMs);
    me.answered += 1;
    const rival = this.rivalOf(room, playerId);

    const bothDone = room.players.every((p) => room.quiz[p.id].answered >= QUIZ_QUESTIONS);
    if (!bothDone) {
      return [{ to: rival.id, msg: { t: "quizRival", q: cleanQ, score: me.score } }];
    }
    room.state = "finished";
    const out: Outbox[] = room.players.map((p) => {
      const mine = room.quiz[p.id].score;
      const theirs = room.quiz[this.rivalOf(room, p.id).id].score;
      return {
        to: p.id,
        msg: {
          t: "quizEnd" as const,
          youWon: mine > theirs,
          draw: mine === theirs,
          yourScore: mine,
          rivalScore: theirs,
        },
      };
    });
    this.destroy(room);
    return out;
  }

  /** Salida o desconexión: el rival queda notificado y la sala se cierra. */
  leave(playerId: number): Outbox[] {
    const room = this.roomOf(playerId);
    if (!room) return [];
    const out: Outbox[] = [];
    if (room.state === "playing") {
      const rival = room.players.find((p) => p.id !== playerId);
      if (rival) out.push({ to: rival.id, msg: { t: "rivalLeft" } });
    }
    this.destroy(room);
    return out;
  }

  private destroy(room: Room): void {
    this.rooms.delete(room.code);
    for (const p of room.players) this.playerRoom.delete(p.id);
  }

  /** Enruta un mensaje de cliente a la operación correspondiente. */
  handle(player: DuelPlayer, msg: ClientMsg): Outbox[] {
    switch (msg.t) {
      case "create": return this.create(player, msg.level, msg.mode);
      case "join": return this.join(player, msg.code);
      case "progress": return this.progress(player.id, msg.pairs);
      case "sabotage": return this.sabotage(player.id, msg.kind);
      case "answer": return this.answer(player.id, msg.q, msg.ok, msg.ms);
      case "leave": return this.leave(player.id);
      default: return [{ to: player.id, msg: { t: "error", code: "bad_message" } }];
    }
  }
}
