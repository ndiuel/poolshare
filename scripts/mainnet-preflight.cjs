/* Read-only mainnet preflight. Makes no transactions. */
const fs = require('fs');
const { Connection, Keypair, PublicKey } = require('@solana/web3.js');

const MAINNET_GENESIS = '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d';
const PROGRAM_ID = new PublicKey('2F6Q2ubyr6a2cKdRRTUr36MAtzC7ikXfpfz5eUqzZSTa');
const USDC = new PublicKey('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v');
const PREDICT = new PublicKey('GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y');
const RPC = process.env.SOLANA_URL || 'https://api.mainnet-beta.solana.com';
const KEYPAIR =
  process.env.KEYPAIR_PATH ||
  '\\\\wsl.localhost\\Ubuntu-22.04\\home\\ndiuel\\.config\\solana\\id.json';

(async () => {
  const connection = new Connection(RPC, 'confirmed');
  const genesis = await connection.getGenesisHash();
  console.log('cluster', genesis === MAINNET_GENESIS ? 'mainnet-beta' : 'NOT MAINNET', genesis);
  if (genesis !== MAINNET_GENESIS) process.exitCode = 1;

  const program = await connection.getAccountInfo(PROGRAM_ID);
  console.log('program deployed', Boolean(program));

  const keypair = Keypair.fromSecretKey(
    Uint8Array.from(JSON.parse(fs.readFileSync(KEYPAIR, 'utf8'))),
  );
  const balance = (await connection.getBalance(keypair.publicKey)) / 1e9;
  console.log('deployer', keypair.publicKey.toBase58(), 'balance', balance, 'SOL');
  if (balance < 3) console.log('WARNING: keep at least ~3 SOL for a program upgrade');

  const usdc = await connection.getAccountInfo(USDC);
  console.log('mainnet USDC mint', Boolean(usdc));

  const markets = await connection.getProgramAccounts(PREDICT, {
    encoding: 'base64',
    dataSlice: { offset: 0, length: 437 },
    filters: [{ dataSize: 443 }],
  });
  const now = Math.floor(Date.now() / 1000);
  const open = markets.filter(({ account }) => {
    const data = Buffer.isBuffer(account.data)
      ? account.data
      : Buffer.from(account.data[0], 'base64');
    return data[312] !== 1 && Number(data.readBigInt64LE(184)) > now;
  });
  console.log('PREDICT mainnet markets', markets.length, 'open', open.length);
  if (open.length === 0) console.log('WARNING: no live mainnet markets; live mode would be empty');

  console.log('\nChecklist:');
  console.log('- deploy the program with scripts/wsl-deploy.sh and SOLANA_URL + CONFIRM_MAINNET=yes');
  console.log('- initialize Config with a multisig treasury/admin and the intended 2-20 USDC pass');
  console.log('- move the program upgrade authority to a multisig');
  console.log('- set VITE_CLUSTER=mainnet-beta, mainnet RPC and VITE_POOLSHARE_PROGRAM_ID');
  console.log('- wait for PREDICT to open real mainnet markets');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
