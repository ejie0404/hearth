import { Keypair } from "@solana/web3.js";
import type { FastifyInstance } from "fastify";
import { signJwt } from "../auth/jwt.js";
import type { HearthStore } from "../db/store.js";

function resolveSiwsOrigin(
  headers: Record<string, string | string[] | undefined>,
  corsOrigin: boolean | string | string[]
): { domain: string; uri: string } {
  const allowedOrigins =
    typeof corsOrigin === "string"
      ? [corsOrigin]
      : Array.isArray(corsOrigin)
      ? corsOrigin
      : null;

  const rawOrigin = Array.isArray(headers.origin) ? headers.origin[0] : headers.origin;
  if (rawOrigin) {
    try {
      const parsed = new URL(rawOrigin);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        if (!allowedOrigins || allowedOrigins.length === 0 || allowedOrigins.includes(parsed.origin)) {
          return { domain: parsed.host, uri: parsed.origin };
        }
      }
    } catch {
      // ignore invalid origin header
    }
  }

  const rawHost = Array.isArray(headers["x-forwarded-host"])
    ? headers["x-forwarded-host"][0]
    : headers["x-forwarded-host"] || (Array.isArray(headers.host) ? headers.host[0] : headers.host);
  const host = (rawHost || "").split(",")[0].trim();
  if (host && /^[a-zA-Z0-9.-]+(:\d+)?$/.test(host)) {
    const rawProto = Array.isArray(headers["x-forwarded-proto"])
      ? headers["x-forwarded-proto"][0]
      : headers["x-forwarded-proto"];
    const isLocal = host.startsWith("localhost") || host.startsWith("127.0.0.1");
    const proto = rawProto === "http" || rawProto === "https" ? rawProto : isLocal ? "http" : "https";
    return { domain: host, uri: `${proto}://${host}` };
  }

  return { domain: "hearthcroft.xyz", uri: "https://hearthcroft.xyz" };
}

export function registerAuthRoutes(app: FastifyInstance, store: HearthStore) {
  app.post("/v1/auth/challenge", async (req, reply) => {
    const body = (req.body || {}) as { walletPubkey?: string };
    if (!body.walletPubkey) {
      return reply.code(400).send({ error: "MISSING_WALLET", message: "walletPubkey is required." });
    }
    const { domain, uri } = resolveSiwsOrigin(req.headers, store.config.corsOrigin);
    return store.createChallenge(body.walletPubkey, { domain, uri });
  });

  app.post("/v1/auth/verify", async (req, reply) => {
    const body = (req.body || {}) as {
      walletPubkey?: string;
      nonce?: string;
      signature?: string;
      displayName?: string;
    };
    if (!body.walletPubkey || !body.nonce || !body.signature) {
      return reply.code(400).send({ error: "MISSING_FIELDS", message: "walletPubkey, nonce, and signature required." });
    }
    const ok = store.consumeChallengeAndVerify(body.walletPubkey, body.nonce, body.signature);
    if (!ok) {
      return reply.code(401).send({ error: "INVALID_SIGNATURE", message: "SIWS Ed25519 signature verification failed." });
    }
    const account = store.getOrCreateAccountByWallet(body.walletPubkey, {
      displayName: body.displayName,
      seedStarterDemoAssets: store.config.seedDemoAssetsOnSiws,
      isDemo: false,
    });
    const token = signJwt({ sub: account.id, wallet: account.primary_wallet_pubkey }, store.config.jwtSecret);
    return {
      token,
      account: {
        id: account.id,
        walletPubkey: account.primary_wallet_pubkey,
        displayName: account.display_name,
      },
      balances: store.getBalances(account.id),
    };
  });

  /**
   * 1-click Devnet Demo Wallet login for local testing without a browser extension.
   * Disabled in production and strictly blocked from impersonating any real SIWS wallet.
   */
  app.post("/v1/auth/demo", async (req, reply) => {
    if (!store.config.allowDemoAuth) {
      return reply.code(403).send({ error: "DEMO_AUTH_DISABLED", message: "Demo wallet login is disabled in production." });
    }
    const body = (req.body || {}) as { label?: string; walletPubkey?: string };
    if (body.walletPubkey) {
      const existing = store.findAccountByWallet(body.walletPubkey);
      if (existing && !existing.is_demo) {
        return reply.code(403).send({
          error: "REAL_WALLET_REQUIRES_SIWS",
          message: "Cannot log into a real SIWS wallet using demo auth.",
        });
      }
    }
    const walletPubkey = body.walletPubkey || Keypair.generate().publicKey.toBase58();
    const account = store.getOrCreateAccountByWallet(walletPubkey, {
      displayName: body.label || `Demo ${walletPubkey.slice(0, 4)}`,
      seedStarterDemoAssets: true,
      isDemo: true,
    });
    const token = signJwt({ sub: account.id, wallet: account.primary_wallet_pubkey }, store.config.jwtSecret);
    return {
      token,
      demoMode: true,
      account: {
        id: account.id,
        walletPubkey: account.primary_wallet_pubkey,
        displayName: account.display_name,
      },
      balances: store.getBalances(account.id),
    };
  });
}
