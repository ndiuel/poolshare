/* Update the devnet Config's creator pass price. Usage: node scripts/devnet-update-config.cjs 2000000 */
const fs = require('fs');
const { Connection, Keypair, PublicKey } = require('@solana/web3.js');
const { AnchorProvider, Program, Wallet, BN } = require('@anchor-lang/core');

const idl = require('../onchain/idl/poolshare.json');
const PROGRAM_ID = new PublicKey(idl.address);
const RPC = process.env.RPC_URL || 'https://api.devnet.solana.com';
const KEYPAIR =
  process.env.KEYPAIR_PATH ||
  '\\\\wsl.localhost\\Ubuntu-22.04\\home\\ndiuel\\.config\\solana\\id.json';

const price = BigInt(process.argv[2] || '2000000');
const admin = Keypair.fromSecretKey(
  Uint8Array.from(JSON.parse(fs.readFileSync(KEYPAIR, 'utf8'))),
);
const connection = new Connection(RPC, 'confirmed');
const provider = new AnchorProvider(connection, new Wallet(admin), {
  commitment: 'confirmed',
});
const program = new Program(idl, provider);
const [configPda] = PublicKey.findProgramAddressSync([Buffer.from('config')], PROGRAM_ID);

(async () => {
  const before = await program.account.config.fetch(configPda);
  console.log('admin', admin.publicKey.toBase58());
  console.log('config admin', before.admin.toBase58());
  console.log('before pass price', before.creatorPassPrice.toString());

  if (before.creatorPassPrice.toString() === price.toString()) {
    console.log('already set');
    return;
  }

  const signature = await program.methods
    .updateConfig(null, new BN(price.toString()), null, null, null, null, null)
    .accounts({ admin: admin.publicKey, config: configPda })
    .rpc();
  console.log('update_config', signature);

  const after = await program.account.config.fetch(configPda);
  console.log(
    'after',
    JSON.stringify({
      passPrice: after.creatorPassPrice.toString(),
      successFeeBps: after.successFeeBps,
      creatorShareBps: after.creatorShareBps,
      passPurchasesEnabled: after.passPurchasesEnabled,
      creationPaused: after.creationPaused,
    }),
  );
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
