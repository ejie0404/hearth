import type { FastifyInstance } from "fastify";
import websocket from "@fastify/websocket";
import type WebSocket from "ws";
import { verifyJwt, type JwtPayload } from "../auth/jwt.js";
import type { HearthStore } from "../db/store.js";

const PUBLIC_CHANNELS = new Set(["market:global", "world:clock"]);

export async function registerWsHub(app: FastifyInstance, store: HearthStore) {
  await app.register(websocket);
  const channels = new Map<string, Set<WebSocket>>();

  app.get("/v1/stream", { websocket: true }, (socket, req) => {
    const subs = new Set<string>();
    const queryToken = String(((req.query || {}) as { token?: string }).token || "");
    let authedUser: JwtPayload | null = queryToken ? verifyJwt(queryToken, store.config.jwtSecret) : null;

    const authorizeChannel = (channel: string): boolean => {
      if (PUBLIC_CHANNELS.has(channel)) return true;
      if (!authedUser) return false;
      if (channel.startsWith("account:")) {
        return channel.slice("account:".length) === authedUser.sub;
      }
      if (channel.startsWith("farm:")) {
        const farmId = channel.slice("farm:".length);
        return store.canAccessFarm(authedUser.sub, farmId);
      }
      return false;
    };

    socket.on("message", (raw: Buffer) => {
      try {
        const msg = JSON.parse(raw.toString("utf8")) as { op?: string; channel?: string; token?: string };
        if (msg.op === "auth" && msg.token) {
          authedUser = verifyJwt(msg.token, store.config.jwtSecret);
          socket.send(JSON.stringify({ type: "auth.ack", authenticated: Boolean(authedUser) }));
          return;
        }
        if (msg.op === "subscribe" && msg.channel) {
          if (!authorizeChannel(msg.channel)) {
            socket.send(JSON.stringify({ type: "error", error: "UNAUTHORIZED_CHANNEL", channel: msg.channel }));
            return;
          }
          subs.add(msg.channel);
          if (!channels.has(msg.channel)) channels.set(msg.channel, new Set());
          channels.get(msg.channel)!.add(socket);
          socket.send(JSON.stringify({ type: "subscribed", channel: msg.channel }));
        } else if (msg.op === "unsubscribe" && msg.channel) {
          subs.delete(msg.channel);
          channels.get(msg.channel)?.delete(socket);
        }
      } catch {}
    });

    socket.on("close", () => {
      for (const ch of subs) channels.get(ch)?.delete(socket);
    });
  });

  return function broadcast(channel: string, payload: unknown) {
    const set = channels.get(channel);
    if (!set) return;
    const msg = JSON.stringify({ channel, payload });
    for (const ws of set) {
      if (ws.readyState === 1) ws.send(msg);
    }
  };
}
