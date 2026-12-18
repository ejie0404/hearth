/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_REQUIRE_WALLET_LOGIN?: string;
  readonly VITE_ALLOW_DEMO_WALLET?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
