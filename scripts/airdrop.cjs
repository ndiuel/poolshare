/* Try every faucet we have for the deploy wallet. */
const fs = require('fs');

const PUBKEY = 'AmfZfnkR9H2kfadKrScDSrKhZzGVPe9wjCWn5rpNKmGo';
const LAMPORTS = 2_000_000_000;

const env = {};
for (const line of fs.readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
  if (!line || line.startsWith('#')) continue;
  const i = line.indexOf('=');
  if (i > 0) env[line.slice(0, i)] = line.slice(i + 1);
}

async function rpc(label, url, method, params) {
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
    const text = await r.text();
    console.log(label, r.status, text.slice(0, 220));
  } catch (error) {
    console.log(label, 'ERR', error.message);
  }
}

(async () => {
  const orbit = `https://ny.rpc.orbitflare.com?api_key=${env.ORBIT_API_KEY}`;
  await rpc('orbit-requestAirdrop', orbit, 'requestAirdrop', [PUBKEY, LAMPORTS]);
  await rpc('public-requestAirdrop', 'https://api.devnet.solana.com', 'requestAirdrop', [PUBKEY, LAMPORTS]);

  try {
    const r = await fetch('https://pm-amm-devnet.vercel.app/api/faucet', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ wallet: PUBKEY }),
    });
    console.log('predict-faucet', r.status, (await r.text()).slice(0, 300));
  } catch (error) {
    console.log('predict-faucet ERR', error.message);
  }
})();
