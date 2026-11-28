import type { FastifyInstance } from "fastify";
import websocket from "@fastify/websocket";
import type WebSocket from "ws";

export async function registerWsHub(app: FastifyInstance) {
  await app.register(websocket);
  const channels = new Map<string, Set<WebSocket>>();

  app.get("/v1/stream", { websocket: true }, (socket) => {
    const subs = new Set<string>();
    socket.on("message", (raw: Buffer) => {
      try {
        const msg = JSON.parse(raw.toString("utf8")) as { op?: string; channel?: string };
        if (msg.op === "subscribe" && msg.channel) {
          subs.add(msg.channel);
          if (!channels.has(msg.channel)) channels.set(msg.channel, new Set());
          channels.get(msg.channel)!.add(socket);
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
