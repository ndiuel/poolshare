const { Connection, PublicKey } = require('@solana/web3.js');
const { AnchorProvider, Program } = require('@anchor-lang/core');
const { PmAmmClient, decodeName } = require('@pm-amm/sdk');
const idl = require('../onchain/idl/poolshare.json');

const POOL = new PublicKey('3PXWYMptSUM2eaoaCAzqJec9appM3MJTUb8TPGLNfmhZ');
const RPC = 'https://api.devnet.solana.com';
const PREDICT = new PublicKey('GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y');
const USDC = new PublicKey('3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ');

(async () => {
  const connection = new Connection(RPC, 'confirmed');
  const provider = new AnchorProvider(
    connection,
    { publicKey: PublicKey.default, signTransaction: async (t) => t, signAllTransactions: async (t) => t },
    { commitment: 'confirmed' },
  );
  const program = new Program(idl, provider);
  let pool;
  try {
    pool = await program.account.pool.fetch(POOL);
  } catch (error) {
    console.log('pool fetch error', error.message);
    return;
  }
  const legs = pool.legs.slice(0, pool.legCount);
  console.log('legs', legs.map((leg) => leg.market.toBase58()));
  const pm = PmAmmClient.readOnly(connection, PREDICT, USDC);
  for (const leg of legs) {
    try {
      const market = await pm.fetchMarket(leg.market);
      console.log(leg.market.toBase58().slice(0, 8), market ? decodeName(market.name) : 'null');
    } catch (error) {
      console.log(leg.market.toBase58().slice(0, 8), 'ERR', error.message);
    }
  }
})().catch((e) => console.error(e));
