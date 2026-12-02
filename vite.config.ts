import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv, type Connect } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import type { IncomingMessage, ServerResponse } from 'node:http';

/**
 * Same-origin JSON-RPC proxy. OrbitFlare sends no CORS headers and its license
 * key must stay server-side, so both dev and production route through /api/rpc.
 * This uses Node's fetch (the same path that works in api/rpc.js on Vercel)
 * instead of Vite's http-proxy, which fails the TLS handshake to this host.
 */
function rpcProxyPlugin(upstream: string, key: string | undefined, fallback: string) {
  const middleware: Connect.NextHandleFunction = (
    req: IncomingMessage,
    res: ServerResponse,
    next,
  ) => {
    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.end(JSON.stringify({ error: 'POST only' }));
      return;
    }

    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', async () => {
      try {
        const targets = [
          { url: upstream, withKey: true },
          { url: upstream, withKey: true },
          { url: fallback, withKey: false },
        ];
        let response: Response | null = null;
        let lastError: unknown = null;

        for (const target of targets) {
          try {
            const url = new URL(target.url);
            if (target.withKey && key) url.searchParams.set('api_key', key);
            const candidate = await fetch(url, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body,
              signal: AbortSignal.timeout(4000),
            });
            const retryable =
              candidate.status === 401 ||
              candidate.status === 403 ||
              candidate.status === 429 ||
              candidate.status >= 500;
            if (retryable) {
              lastError = new Error(`upstream ${candidate.status}`);
              continue;
            }
            response = candidate;
            break;
          } catch (error) {
            lastError = error;
          }
        }

        if (!response) throw lastError ?? new Error('RPC unavailable');
        res.statusCode = response.status;
        res.setHeader('content-type', 'application/json');
        res.setHeader('cache-control', 'no-store');
        res.end(await response.text());
      } catch (error) {
        // eslint-disable-next-line no-console
        console.log('[rpc-proxy] error', error instanceof Error ? error.message : error);
        res.statusCode = 502;
        res.end(JSON.stringify({ error: 'RPC upstream unavailable' }));
      }
    });
    void next;
  };

  return {
    name: 'poolshare-rpc-proxy',
    configureServer(server: { middlewares: Connect.Server }) {
      server.middlewares.use('/api/rpc', middleware);
    },
    configurePreviewServer(server: { middlewares: Connect.Server }) {
      server.middlewares.use('/api/rpc', middleware);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const upstream = env.VITE_RPC_URL?.trim();
  const key = env.ORBIT_API_KEY?.trim();
  const fallback =
    env.RPC_FALLBACK?.trim() ||
    (env.VITE_CLUSTER === 'mainnet-beta'
      ? 'https://api.mainnet-beta.solana.com'
      : 'https://api.devnet.solana.com');

  return {
    plugins: [
      react(),
      tailwindcss(),
      ...(upstream ? [rpcProxyPlugin(upstream, key, fallback)] : []),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    define: {
      global: 'globalThis',
    },
    optimizeDeps: {
      include: ['buffer'],
    },
    server: {
      host: '0.0.0.0',
      port: 5173,
      strictPort: true,
      allowedHosts: true,
    },
    preview: {
      host: '0.0.0.0',
      port: 4173,
    },
  };
});
