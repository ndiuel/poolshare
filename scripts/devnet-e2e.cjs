/* Create a real pool on devnet and join it with a second wallet. */
const fs = require('fs');
const path = require('path');
const {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  ComputeBudgetProgram,
  sendAndConfirmTransaction,
} = require('@solana/web3.js');
const { AnchorProvider, Program, Wallet, BN } = require('@anchor-lang/core');
const {
  getOrCreateAssociatedTokenAccount,
  getAssociatedTokenAddressSync,
  createTransferInstruction,
  TOKEN_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID,
} = require('@solana/spl-token');
const { PmAmmClient, decodeName } = require('@pm-amm/sdk');

const idl = require('../onchain/idl/poolshare.json');
const PROGRAM_ID = new PublicKey(idl.address);
const USDC = new PublicKey('3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ');
const PREDICT = new PublicKey('GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y');
const RPC = process.env.RPC_URL || 'https://api.devnet.solana.com';
const KEYPAIR =
  process.env.KEYPAIR_PATH ||
  '\\\\wsl.localhost\\Ubuntu-22.04\\home\\ndiuel\\.config\\solana\\id.json';

const admin = Keypair.fromSecretKey(
  Uint8Array.from(JSON.parse(fs.readFileSync(KEYPAIR, 'utf8'))),
);
const connection = new Connection(RPC, 'confirmed');
const adminProvider = new AnchorProvider(connection, new Wallet(admin), {
  commitment: 'confirmed',
});
const program = new Program(idl, adminProvider);

const participantPath = path.resolve(__dirname, '..', '.scratch', 'devnet-participant.json');

function loadParticipant() {
  if (fs.existsSync(participantPath)) {
    return Keypair.fromSecretKey(
      Uint8Array.from(JSON.parse(fs.readFileSync(participantPath, 'utf8'))),
    );
  }
  const participant = Keypair.generate();
  fs.mkdirSync(path.dirname(participantPath), { recursive: true });
  fs.writeFileSync(participantPath, JSON.stringify(Array.from(participant.secretKey)));
  return participant;
}

(async () => {
  const now = Math.floor(Date.now() / 1000);
  const [configPda] = PublicKey.findProgramAddressSync([Buffer.from('config')], PROGRAM_ID);
  const [creatorPassPda] = PublicKey.findProgramAddressSync(
    [Buffer.from('creator'), admin.publicKey.toBuffer()],
    PROGRAM_ID,
  );

  const config = await program.account.config.fetch(configPda);
  console.log('config fee', config.successFeeBps, 'share', config.creatorShareBps);

  const predict = PmAmmClient.readOnly(connection, PREDICT, USDC);
  const markets = await predict.fetchAllMarkets(443);
  const eligible = markets.filter(({ account }) => {
    const endTs = account.endTs.toNumber();
    return (
      !account.resolved &&
      endTs > now + 4000 &&
      account.authority.toBase58() !== admin.publicKey.toBase58()
    );
  });
  if (eligible.length < 2) throw new Error('not enough live PREDICT markets');
  const legs = eligible.slice(0, 2).map(({ publicKey, account }) => ({
    market: publicKey,
    marketId: account.marketId,
    endTs: account.endTs.toNumber(),
    name: decodeName(account.name),
  }));
  console.log(
    'legs',
    legs.map((leg) => `${leg.name} (${leg.market.toBase58().slice(0, 8)})`),
  );

  const poolId = new BN(Date.now() % 1_000_000_000);
  const poolIdBytes = poolId.toArrayLike(Buffer, 'le', 8);
  const [poolPda] = PublicKey.findProgramAddressSync(
    [Buffer.from('pool'), admin.publicKey.toBuffer(), poolIdBytes],
    PROGRAM_ID,
  );
  const vault = getAssociatedTokenAddressSync(USDC, poolPda, true);

  const adminAta = await getOrCreateAssociatedTokenAccount(
    connection,
    admin,
    USDC,
    admin.publicKey,
  );

  const earliestEnd = Math.min(...legs.map((leg) => leg.endTs));
  const entryDeadline = Math.min(earliestEnd - 3_600, now + 86_400);
  if (entryDeadline <= now + 120) throw new Error('entry window too short');

  console.log('creating pool', poolPda.toBase58());
  const createSig = await program.methods
    .createPool(
      poolId,
      'Devnet E2E Pool',
      'Two live PREDICT markets, created by the deployed PoolShare program.',
      new BN(1_000_000),
      10,
      new BN(entryDeadline),
      legs.map((leg) => ({ market: leg.market, marketId: leg.marketId })),
    )
    .accounts({
      creator: admin.publicKey,
      config: configPda,
      creatorPass: creatorPassPda,
      collateralMint: USDC,
      creatorTokenAccount: adminAta.address,
      pool: poolPda,
      vault,
      tokenProgram: TOKEN_PROGRAM_ID,
      associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
    })
    .remainingAccounts(
      legs.map((leg) => ({
        pubkey: leg.market,
        isWritable: false,
        isSigner: false,
      })),
    )
    .preInstructions([ComputeBudgetProgram.setComputeUnitLimit({ units: 600_000 })])
    .rpc();
  console.log('create_pool', createSig);

  const pool = await program.account.pool.fetch(poolPda);
  console.log('pool status', pool.status, 'tickets', pool.ticketCount, 'legs', pool.legCount);

  // Second wallet: fund SOL + mUSDC, then join.
  const participant = loadParticipant();
  const participantAta = await getOrCreateAssociatedTokenAccount(
    connection,
    admin,
    USDC,
    participant.publicKey,
  );

  const balance = await connection.getBalance(participant.publicKey);
  if (balance < 20_000_000) {
    const fund = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: admin.publicKey,
        toPubkey: participant.publicKey,
        lamports: 50_000_000,
      }),
    );
    const fundSig = await sendAndConfirmTransaction(connection, fund, [admin]);
    console.log('fund participant sol', fundSig);
  }

  const usdcBalance = await connection.getTokenAccountBalance(participantAta.address);
  if (Number(usdcBalance.value.amount) < 10_000_000) {
    const transfer = new Transaction().add(
      createTransferInstruction(
        adminAta.address,
        participantAta.address,
        admin.publicKey,
        10_000_000,
      ),
    );
    const transferSig = await sendAndConfirmTransaction(connection, transfer, [admin]);
    console.log('fund participant usdc', transferSig);
  }

  const [ticketPda] = PublicKey.findProgramAddressSync(
    [Buffer.from('ticket'), poolPda.toBuffer(), new BN(0).toArrayLike(Buffer, 'le', 4)],
    PROGRAM_ID,
  );
  const [entryPda] = PublicKey.findProgramAddressSync(
    [Buffer.from('entry'), poolPda.toBuffer(), participant.publicKey.toBuffer()],
    PROGRAM_ID,
  );

  const participantProgram = new Program(
    idl,
    new AnchorProvider(connection, new Wallet(participant), { commitment: 'confirmed' }),
  );

  const joinSig = await participantProgram.methods
    .joinPool(1) // two legs: YES, NO
    .accounts({
      participant: participant.publicKey,
      pool: poolPda,
      ticket: ticketPda,
      entry: entryPda,
      participantTokenAccount: participantAta.address,
      vault,
      tokenProgram: TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
    })
    .preInstructions([ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 })])
    .rpc();
  console.log('join_pool', joinSig);

  const after = await program.account.pool.fetch(poolPda);
  const ticket = await program.account.ticket.fetch(ticketPda);
  console.log(
    'after join tickets',
    after.ticketCount,
    'ticket picks',
    ticket.picks,
    'wallet',
    ticket.wallet.toBase58(),
  );
  console.log('explorer', `https://explorer.solana.com/address/${poolPda.toBase58()}?cluster=devnet`);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
