import { Keypair } from "@solana/web3.js";
import type { FastifyInstance } from "fastify";
import { signJwt } from "../auth/jwt.js";
import type { HearthStore } from "../db/store.js";

export function registerAuthRoutes(app: FastifyInstance, store: HearthStore) {
  app.post("/v1/auth/challenge", async (req, reply) => {
    const body = (req.body || {}) as { walletPubkey?: string };
    if (!body.walletPubkey) {
      return reply.code(400).send({ error: "MISSING_WALLET", message: "walletPubkey is required." });
    }
    return store.createChallenge(body.walletPubkey);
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
      seedStarterDemoAssets: true,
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

  /** 1-click Devnet Demo Wallet login for local testing without a browser extension. */
  app.post("/v1/auth/demo", async (req) => {
    const body = (req.body || {}) as { label?: string; walletPubkey?: string };
    const walletPubkey = body.walletPubkey || Keypair.generate().publicKey.toBase58();
    const account = store.getOrCreateAccountByWallet(walletPubkey, {
      displayName: body.label || `Demo ${walletPubkey.slice(0, 4)}`,
      seedStarterDemoAssets: true,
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
