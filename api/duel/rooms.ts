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
  rematch: Set<number>;            // playerIds que ya pidieron revancha
}

/** Entrada de la cola de emparejamiento aleatorio (quickmatch). */
interface QueueEntry {
  player: DuelPlayer;
  level: number;
  mode: DuelMode;
}

export interface Outbox {
  to: number; // playerId
  msg: ServerMsg;
}

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sin 0/O ni 1/I

export class RoomManager {
  private rooms = new Map<string, Room>();
  private playerRoom = new Map<number, string>();
  private queue: QueueEntry[] = [];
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
      rematch: new Set(),
    });
    this.playerRoom.set(player.id, code);
    return [{ to: player.id, msg: { t: "created", code } }];
  }

  /**
   * Emparejamiento aleatorio (quickmatch): si hay alguien esperando en la
   * cola con la misma modalidad, se crea la sala al instante y arranca la
   * partida para ambos; si no, el jugador espera en cola.
   * La sala usa el nivel del jugador que llevaba más tiempo esperando.
   */
  quickmatch(player: DuelPlayer, level: number, mode: DuelMode = "race"): Outbox[] {
    if (this.playerRoom.has(player.id)) {
      return [{ to: player.id, msg: { t: "error", code: "already_in_room" } }];
    }
    // Idempotente: reenviar quickmatch mientras esperas no duplica la entrada.
    if (this.queue.some((q) => q.player.id === player.id)) {
      return [{ to: player.id, msg: { t: "queued" } }];
    }
    const idx = this.queue.findIndex((q) => q.mode === mode && q.player.id !== player.id);
    if (idx === -1) {
      this.queue.push({ player, level: Math.max(1, Math.floor(level)), mode });
      return [{ to: player.id, msg: { t: "queued" } }];
    }
    const [host] = this.queue.splice(idx, 1);
    const code = this.makeCode();
    const players = [host.player, player];
    this.rooms.set(code, {
      code,
      level: host.level,
      seed: Math.floor(this.rand() * 2 ** 31),
      mode,
      state: "playing",
      players,
      matches: Object.fromEntries(players.map((p) => [p.id, 0])),
      charge: Object.fromEntries(players.map((p) => [p.id, 0])),
      quiz: Object.fromEntries(players.map((p) => [p.id, { score: 0, answered: 0 }])),
      rematch: new Set(),
    });
    for (const p of players) this.playerRoom.set(p.id, code);
    return players.map((p) => ({
      to: p.id,
      msg: {
        t: "start" as const,
        seed: this.rooms.get(code)!.seed,
        level: host.level,
        rival: { name: this.rivalOf(this.rooms.get(code)!, p.id).name },
        mode,
      },
    }));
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
      room.rematch.clear();
      // La sala NO se destruye: queda abierta para la revancha (rematch).
      return room.players.map((p) => ({
        to: p.id,
        msg: {
          t: "end" as const,
          youWon: p.id === playerId,
          yourPairs: room.matches[p.id],
          rivalPairs: room.matches[this.rivalOf(room, p.id).id],
        },
      }));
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
    room.rematch.clear();
    // La sala NO se destruye: queda abierta para la revancha (rematch).
    return room.players.map((p) => {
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
  }

  /**
   * Revancha en la MISMA sala: solo vale con la partida terminada y hace
   * falta el voto de los dos. Al completarse, la sala se reinicia con una
   * semilla nueva (mismo nivel y modalidad) y arranca de inmediato — nadie
   * sale de la sala ni crea otra.
   */
  rematch(playerId: number): Outbox[] {
    const room = this.roomOf(playerId);
    if (!room) return [{ to: playerId, msg: { t: "error", code: "not_in_room" } }];
    if (room.state !== "finished") return [{ to: playerId, msg: { t: "error", code: "not_finished" } }];
    if (room.rematch.has(playerId)) return []; // voto duplicado: ignora
    room.rematch.add(playerId);
    if (room.rematch.size < room.players.length) {
      const rival = this.rivalOf(room, playerId);
      return [{ to: rival.id, msg: { t: "rematchOffer" } }];
    }
    // Los dos quieren revancha: reinicio con semilla nueva.
    room.rematch.clear();
    room.seed = Math.floor(this.rand() * 2 ** 31);
    room.state = "playing";
    for (const p of room.players) {
      room.matches[p.id] = 0;
      room.charge[p.id] = 0;
      room.quiz[p.id] = { score: 0, answered: 0 };
    }
    return room.players.map((p) => ({
      to: p.id,
      msg: {
        t: "start" as const,
        seed: room.seed,
        level: room.level,
        rival: { name: this.rivalOf(room, p.id).name },
        mode: room.mode,
      },
    }));
  }

  /** Salida o desconexión: sale de la cola, el rival queda notificado y la sala se cierra. */
  leave(playerId: number): Outbox[] {
    this.queue = this.queue.filter((q) => q.player.id !== playerId);
    const room = this.roomOf(playerId);
    if (!room) return [];
    const out: Outbox[] = [];
    // En juego o en la pantalla final (decidiendo revancha): el rival debe saberlo.
    if (room.state === "playing" || room.state === "finished") {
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
      case "quickmatch": return this.quickmatch(player, msg.level, msg.mode);
      case "progress": return this.progress(player.id, msg.pairs);
      case "sabotage": return this.sabotage(player.id, msg.kind);
      case "answer": return this.answer(player.id, msg.q, msg.ok, msg.ms);
      case "rematch": return this.rematch(player.id);
      case "leave": return this.leave(player.id);
      default: return [{ to: player.id, msg: { t: "error", code: "bad_message" } }];
    }
  }
}
