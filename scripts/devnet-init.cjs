/* Initialize the devnet Config and grant the deployer a host pass. */
const fs = require('fs');
const {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
} = require('@solana/web3.js');
const { AnchorProvider, Program, Wallet, BN } = require('@anchor-lang/core');
const { getOrCreateAssociatedTokenAccount } = require('@solana/spl-token');

const idl = require('../onchain/idl/poolshare.json');
const PROGRAM_ID = new PublicKey(idl.address);
const USDC = new PublicKey('3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ');
const RPC = process.env.RPC_URL || 'https://api.devnet.solana.com';
const KEYPAIR =
  process.env.KEYPAIR_PATH ||
  '\\\\wsl.localhost\\Ubuntu-22.04\\home\\ndiuel\\.config\\solana\\id.json';

const admin = Keypair.fromSecretKey(
  Uint8Array.from(JSON.parse(fs.readFileSync(KEYPAIR, 'utf8'))),
);
const connection = new Connection(RPC, 'confirmed');
const provider = new AnchorProvider(connection, new Wallet(admin), {
  commitment: 'confirmed',
});
const program = new Program(idl, provider);

(async () => {
  console.log('program', PROGRAM_ID.toBase58());
  console.log('admin', admin.publicKey.toBase58());

  const ata = await getOrCreateAssociatedTokenAccount(
    connection,
    admin,
    USDC,
    admin.publicKey,
  );
  console.log('admin usdc ata', ata.address.toBase58());

  const [configPda] = PublicKey.findProgramAddressSync(
    [Buffer.from('config')],
    PROGRAM_ID,
  );

  const existing = await connection.getAccountInfo(configPda);
  if (!existing) {
    const signature = await program.methods
      .initializeConfig(admin.publicKey, new BN(20_000_000), 500, 5000, true)
      .accounts({
        admin: admin.publicKey,
        config: configPda,
        systemProgram: SystemProgram.programId,
      })
      .rpc();
    console.log('initialize_config', signature);
  } else {
    console.log('config already initialized');
  }

  const config = await program.account.config.fetch(configPda);
  console.log(
    'config',
    JSON.stringify({
      admin: config.admin.toBase58(),
      treasury: config.treasury.toBase58(),
      passPrice: config.creatorPassPrice.toString(),
      successFeeBps: config.successFeeBps,
      creatorShareBps: config.creatorShareBps,
      passPurchasesEnabled: config.passPurchasesEnabled,
      creationPaused: config.creationPaused,
    }),
  );

  const [passPda] = PublicKey.findProgramAddressSync(
    [Buffer.from('creator'), admin.publicKey.toBuffer()],
    PROGRAM_ID,
  );
  const passInfo = await connection.getAccountInfo(passPda);
  if (!passInfo) {
    const signature = await program.methods
      .grantCreator()
      .accounts({
        admin: admin.publicKey,
        config: configPda,
        wallet: admin.publicKey,
        pass: passPda,
        systemProgram: SystemProgram.programId,
      })
      .rpc();
    console.log('grant_creator', signature);
  } else {
    console.log('creator pass exists');
  }

  const pass = await program.account.creatorPass.fetch(passPda);
  console.log(
    'pass',
    JSON.stringify({ wallet: pass.wallet.toBase58(), revoked: pass.revoked }),
  );
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
