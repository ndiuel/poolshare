/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_RPC_URL?: string;
  readonly VITE_RPC_PROXY?: string;
  readonly VITE_DISCOVERY_RPC?: string;
  readonly VITE_POOLSHARE_PROGRAM_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
