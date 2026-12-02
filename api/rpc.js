/**
 * Server-side JSON-RPC proxy for OrbitFlare.
 *
 * The upstream endpoint does not send CORS headers, and the license key must
 * not ship in the client bundle. Deploy this as a Vercel function and set:
 *   ORBIT_API_KEY   the OrbitFlare license key (server-only)
 *   RPC_UPSTREAM    optional, defaults to https://ny.rpc.orbitflare.com
 *
 * Locally, Vite's dev proxy serves the same `/api/rpc` path.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'POST only' });
    return;
  }

  const upstream = new URL(
    process.env.RPC_UPSTREAM ||
      (process.env.VITE_CLUSTER === 'mainnet-beta'
        ? 'https://ny.rpc.orbitflare.com'
        : 'https://devnet.rpc.orbitflare.com'),
  );
  const key = process.env.ORBIT_API_KEY;
  if (key) upstream.searchParams.set('api_key', key);

  try {
    const response = await fetch(upstream, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(req.body),
    });
    const text = await response.text();
    res.status(response.status);
    res.setHeader('content-type', 'application/json');
    res.setHeader('cache-control', 'no-store');
    res.send(text);
  } catch (error) {
    res.status(502).json({ error: 'RPC upstream unavailable' });
  }
}
