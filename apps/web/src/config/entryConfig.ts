export const ENTRY_CONFIG = {
  /**
   * Option A (default in dev): Wallet-first Title Screen with optional Guest trial.
   * Option B (production): Set VITE_REQUIRE_WALLET_LOGIN=true to require Solana wallet login.
   */
  requireWalletLogin: import.meta.env.VITE_REQUIRE_WALLET_LOGIN === "true",

  /**
   * Enables 1-Click Devnet Demo Wallet on the Title Screen & Wallet modal.
   * Enabled in local dev by default; disabled in production builds unless explicitly set to "true".
   */
  allowDemoWallet:
    import.meta.env.VITE_ALLOW_DEMO_WALLET === "true" ||
    (import.meta.env.VITE_ALLOW_DEMO_WALLET !== "false" && !import.meta.env.PROD),
} as const;

export const WALLET_INSTALL_META: Record<
  "phantom" | "solflare" | "backpack",
  { label: string; badge: string; installUrl: string }
> = {
  phantom: {
    label: "Phantom",
    badge: "Popular",
    installUrl: "https://phantom.app/",
  },
  solflare: {
    label: "Solflare",
    badge: "Solana Native",
    installUrl: "https://solflare.com/",
  },
  backpack: {
    label: "Backpack",
    badge: "xNFT Ready",
    installUrl: "https://backpack.app/",
  },
};

export const LOADING_TIPS: readonly string[] = [
  "Time pauses indoors — take your time chatting with Wickstead Hollow's 34 villagers.",
  "Press Q to cycle seeds quickly, or use 1–7 and the mouse wheel to swap tools.",
  "Check Sable's weather forecast before planting late-season crops before Sunday's rollover.",
  "Reach every 5th floor in Pinewood Forest's Old Mine to unlock permanent Elevator checkpoints.",
  "Connect a Solana wallet anytime to back up your estate, trade on the P2P Market, and earn weekly $HEARTH.",
  "Visit Oden's Carpenter Shop in Brindlewick to expand your starter cabin into a 4-tier Valley Manor.",
];
