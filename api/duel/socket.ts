import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocketServer, WebSocket } from "ws";
import { RoomManager, type DuelPlayer } from "./rooms";
import { userForToken } from "../queries/users";
import { log } from "../lib/logger";
import type { ClientMsg, ServerMsg } from "@contracts/duel";

/**
 * Capa WebSocket del Duelo Online (/api/duel).
 * Toda la lógica de salas vive en RoomManager (puro y testeado); aquí solo
 * se autentica, se parsea JSON y se entregan eventos del outbox.
 */

interface Client {
  ws: WebSocket;
  player: DuelPlayer | null;
}

/** Mínimo contrato del servidor subyacente (@hono/node-server puede
 *  devolver http.Server o Http2Server). */
interface UpgradeCapable {
  on(event: "upgrade", listener: (req: IncomingMessage, socket: Duplex, head: Buffer) => void): unknown;
}

export function attachDuelSocket(server: UpgradeCapable, manager = new RoomManager()) {
  const wss = new WebSocketServer({ noServer: true });
  const clients = new Map<WebSocket, Client>();

  server.on("upgrade", (req, socket, head) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (url.pathname !== "/api/duel") return; // otros upgrades los maneja quien corresponda
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
  });

  const send = (ws: WebSocket, msg: ServerMsg) => {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  };

  const deliver = (outbox: { to: number; msg: ServerMsg }[]) => {
    for (const { to, msg } of outbox) {
      for (const c of clients.values()) {
        if (c.player?.id === to) send(c.ws, msg);
      }
    }
  };

  wss.on("connection", (ws: WebSocket) => {
    const client: Client = { ws, player: null };
    clients.set(ws, client);

    ws.on("message", async (raw) => {
      let msg: ClientMsg;
      try {
        msg = JSON.parse(String(raw)) as ClientMsg;
      } catch {
        send(ws, { t: "error", code: "bad_message" });
        return;
      }

      // Autenticación: primer mensaje debe ser hello con el token de sesión
      if (!client.player) {
        if (msg.t !== "hello") {
          send(ws, { t: "error", code: "auth_required" });
          return;
        }
        const user = await userForToken(msg.token).catch(() => null);
        if (!user) {
          send(ws, { t: "error", code: "auth_required" });
          return;
        }
        client.player = { id: user.id, name: user.name };
        send(ws, { t: "hello", userId: user.id, name: user.name });
        return;
      }

      try {
        deliver(manager.handle(client.player, msg));
      } catch (err) {
        log.error("duel message failed", {
          error: err instanceof Error ? err.message : String(err),
        });
        send(ws, { t: "error", code: "bad_message" });
      }
    });

    ws.on("close", () => {
      clients.delete(ws);
      if (client.player) deliver(manager.leave(client.player.id));
    });
  });

  return wss;
}
