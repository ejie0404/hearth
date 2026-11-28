import bs58 from "bs58";
import { api, type AuthSession, saveStoredSession } from "../net/apiClient.js";

export type WalletKind = "phantom" | "solflare" | "backpack" | "demo";

interface SolanaBrowserProvider {
  publicKey?: { toBase58(): string };
  connect(opts?: { onlyIfTrusted?: boolean }): Promise<{ publicKey: { toBase58(): string } }>;
  disconnect?(): Promise<void>;
  signMessage(message: Uint8Array, display?: string): Promise<{ signature: Uint8Array } | Uint8Array>;
}

export interface DetectedWallet {
  kind: Exclude<WalletKind, "demo">;
  label: string;
  installed: boolean;
}

function getProvider(kind: Exclude<WalletKind, "demo">): SolanaBrowserProvider | null {
  const w = window as unknown as {
    phantom?: { solana?: SolanaBrowserProvider };
    solflare?: SolanaBrowserProvider;
    backpack?: { solana?: SolanaBrowserProvider } & SolanaBrowserProvider;
    solana?: SolanaBrowserProvider & { isPhantom?: boolean };
  };
  if (kind === "phantom") return w.phantom?.solana || (w.solana?.isPhantom ? w.solana : null);
  if (kind === "solflare") return w.solflare || null;
  if (kind === "backpack") return w.backpack?.solana || w.backpack || null;
  return null;
}

export function detectWallets(): DetectedWallet[] {
  return [
    { kind: "phantom", label: "Phantom", installed: Boolean(getProvider("phantom")) },
    { kind: "solflare", label: "Solflare", installed: Boolean(getProvider("solflare")) },
    { kind: "backpack", label: "Backpack", installed: Boolean(getProvider("backpack")) },
  ];
}

async function resolvePrimaryFarmId(token: string): Promise<string | undefined> {
  try {
    const farms = await api.listFarms(token);
    return farms.owned.find((f) => f.land_nft_mint === null)?.id || farms.owned[0]?.id;
  } catch {
    return undefined;
  }
}

export async function signInWithWallet(kind: WalletKind, demoLabel?: string): Promise<AuthSession> {
  if (kind === "demo") {
    const res = await api.loginDemo(demoLabel || "wickstead-farmer");
    const farmId = await resolvePrimaryFarmId(res.token);
    const session: AuthSession = {
      token: res.token,
      accountId: res.account.id,
      walletPubkey: res.account.walletPubkey,
      displayName: res.account.displayName,
      farmId,
      demoMode: true,
    };
    saveStoredSession(session);
    return session;
  }

  const provider = getProvider(kind);
  if (!provider) {
    throw new Error(`${kind} wallet extension not detected. Install it or use Devnet Demo Wallet.`);
  }
  const connected = await provider.connect();
  const walletPubkey = connected.publicKey.toBase58();
  const challenge = await api.requestSiwsChallenge(walletPubkey);
  const msgBytes = new TextEncoder().encode(challenge.message);
  const signed = await provider.signMessage(msgBytes, "utf8");
  const sigBytes = signed instanceof Uint8Array ? signed : signed.signature;
  const sigBase58 = bs58.encode(sigBytes);

  const verified = await api.verifySiws({
    walletPubkey,
    nonce: challenge.nonce,
    signature: sigBase58,
  });
  const farmId = await resolvePrimaryFarmId(verified.token);
  const session: AuthSession = {
    token: verified.token,
    accountId: verified.account.id,
    walletPubkey: verified.account.walletPubkey,
    displayName: verified.account.displayName,
    farmId,
    demoMode: false,
  };
  saveStoredSession(session);
  return session;
}

export function shortWallet(pubkey: string | null | undefined): string {
  if (!pubkey) return "Not Connected";
  if (pubkey.length <= 12) return pubkey;
  return `${pubkey.slice(0, 4)}…${pubkey.slice(-4)}`;
}
