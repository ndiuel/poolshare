import { Buffer } from 'buffer';

// Must run before any Solana/Anchor import is evaluated.
(globalThis as unknown as { Buffer: typeof Buffer }).Buffer = Buffer;
(globalThis as unknown as { global: typeof globalThis }).global = globalThis;
