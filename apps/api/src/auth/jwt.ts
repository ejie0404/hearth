import crypto from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";

export interface JwtPayload {
  sub: string;
  wallet: string;
  iat: number;
  exp: number;
}

function b64url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function unb64url(input: string): string {
  const pad = input.length % 4 === 0 ? "" : "=".repeat(4 - (input.length % 4));
  return Buffer.from(input.replace(/-/g, "+").replace(/_/g, "/") + pad, "base64").toString("utf8");
}

export function signJwt(payload: Omit<JwtPayload, "iat" | "exp">, secret: string, ttlSec = 7 * 86400): string {
  const now = Math.floor(Date.now() / 1000);
  const full: JwtPayload = { ...payload, iat: now, exp: now + ttlSec };
  const head = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64url(JSON.stringify(full));
  const sig = b64url(crypto.createHmac("sha256", secret).update(`${head}.${body}`).digest());
  return `${head}.${body}.${sig}`;
}

export function verifyJwt(token: string, secret: string): JwtPayload | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [head, body, sig] = parts;
  const expected = b64url(crypto.createHmac("sha256", secret).update(`${head}.${body}`).digest());
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(unb64url(body)) as JwtPayload;
    if (!parsed.sub || !parsed.wallet || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function buildRequireAuth(secret: string) {
  return async function requireAuth(req: FastifyRequest, reply: FastifyReply) {
    const auth = req.headers.authorization || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
    const user = token ? verifyJwt(token, secret) : null;
    if (!user) {
      return reply.code(401).send({ error: "UNAUTHORIZED", message: "Valid Bearer JWT required." });
    }
    (req as FastifyRequest & { user: JwtPayload }).user = user;
  };
}
