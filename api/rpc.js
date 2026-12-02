/**
 * Server-side JSON-RPC proxy for OrbitFlare.
 *
 * The upstream endpoint does not send CORS headers, and the license key must
 * not ship in the client bundle. Deploy this as a Vercel function and set:
 *   ORBIT_API_KEY   the OrbitFlare license key (server-only)
 *   RPC_UPSTREAM    optional, defaults to the devnet OrbitFlare host
 *   RPC_FALLBACK    optional, defaults to the cluster's public RPC
 *
 * Locally, Vite's dev proxy serves the same `/api/rpc` path.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'POST only' });
    return;
  }

  const cluster = process.env.VITE_CLUSTER || 'devnet';
  const upstream = new URL(
    process.env.RPC_UPSTREAM ||
      (cluster === 'mainnet-beta'
        ? 'https://ny.rpc.orbitflare.com'
        : 'https://devnet.rpc.orbitflare.com'),
  );
  const fallback =
    process.env.RPC_FALLBACK ||
    (cluster === 'mainnet-beta'
      ? 'https://api.mainnet-beta.solana.com'
      : 'https://api.devnet.solana.com');
  const key = process.env.ORBIT_API_KEY;

  const targets = [
    { url: upstream, withKey: true },
    { url: upstream, withKey: true },
    { url: fallback, withKey: false },
  ];

  let response = null;
  let lastError = null;

  for (const target of targets) {
    try {
      const url = new URL(target.url.toString());
      if (target.withKey && key) url.searchParams.set('api_key', key);
      const candidate = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(req.body),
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

  if (!response) {
    res.status(502).json({ error: 'RPC upstream unavailable' });
    return;
  }

  const text = await response.text();
  res.status(response.status);
  res.setHeader('content-type', 'application/json');
  res.setHeader('cache-control', 'no-store');
  res.send(text);
}
