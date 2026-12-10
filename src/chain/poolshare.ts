import { AnchorProvider, BN, Program } from '@anchor-lang/core';
import {
  ComputeBudgetProgram,
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
} from '@solana/web3.js';
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token';
import idlJson from '../../onchain/idl/poolshare.json';
import {
  bitmapToPicks,
  computeSettlement,
  countPerfectTickets,
  payoutForClaim,
  picksToBitmap,
  poolBalance,
  type Pool,
  type PoolStatus,
  type Side,
  type Ticket,
} from '@/core';
import type { PoolView } from '@/data/selectors';
import type { MarketSummary } from '@/protocol/types';
import {
  DISCOVERY_RPC,
  POOLSHARE_PROGRAM_ID,
  USDC_MINT as USDC_MINT_ADDRESS,
} from '@/state/settings';

export const PROGRAM_ID = POOLSHARE_PROGRAM_ID
  ? new PublicKey(POOLSHARE_PROGRAM_ID)
  : null;
export const USDC_MINT = new PublicKey(USDC_MINT_ADDRESS);

const CONFIG_SEED = 'config';
const POOL_SEED = 'pool';
const TICKET_SEED = 'ticket';
const ENTRY_SEED = 'entry';
const CREATOR_SEED = 'creator';

let readProgramCache: any = null;
let readConnectionCache: Connection | null = null;

function requireProgram(): PublicKey {
  if (!PROGRAM_ID) throw new Error('Escrow program is not configured');
  return PROGRAM_ID;
}

export function readConnection(): Connection {
  if (!readConnectionCache) {
    readConnectionCache = new Connection(DISCOVERY_RPC, 'confirmed');
  }
  return readConnectionCache;
}

export function readProgram(): any {
  if (!readProgramCache) {
    const provider = new AnchorProvider(
      readConnection(),
      {
        publicKey: PublicKey.default,
        signTransaction: async (tx: unknown) => tx,
        signAllTransactions: async (txs: unknown[]) => txs,
      } as any,
      { commitment: 'confirmed' },
    );
    readProgramCache = new Program(idlJson as any, provider) as any;
  }
  return readProgramCache;
}

export function configPda(): PublicKey {
  return PublicKey.findProgramAddressSync([Buffer.from(CONFIG_SEED)], requireProgram())[0];
}

export function poolPda(creator: PublicKey, poolId: BN): PublicKey {
  return PublicKey.findProgramAddressSync(
    [Buffer.from(POOL_SEED), creator.toBuffer(), poolId.toArrayLike(Buffer, 'le', 8)],
    requireProgram(),
  )[0];
}

export function ticketPda(pool: PublicKey, index: number): PublicKey {
  return PublicKey.findProgramAddressSync(
    [Buffer.from(TICKET_SEED), pool.toBuffer(), new BN(index).toArrayLike(Buffer, 'le', 4)],
    requireProgram(),
  )[0];
}

export function entryPda(pool: PublicKey, wallet: PublicKey): PublicKey {
  return PublicKey.findProgramAddressSync(
    [Buffer.from(ENTRY_SEED), pool.toBuffer(), wallet.toBuffer()],
    requireProgram(),
  )[0];
}

export function creatorPassPda(wallet: PublicKey): PublicKey {
  return PublicKey.findProgramAddressSync(
    [Buffer.from(CREATOR_SEED), wallet.toBuffer()],
    requireProgram(),
  )[0];
}

export interface ChainPoolEntry {
  publicKey: PublicKey;
  account: Record<string, any>;
}

export interface ChainTicketEntry {
  publicKey: PublicKey;
  account: Record<string, any>;
}

export interface ChainSnapshot {
  config: Record<string, any> | null;
  pools: ChainPoolEntry[];
  tickets: ChainTicketEntry[];
  markets: Record<string, MarketSummary>;
}

/**
 * Devnet pools from early development. Hidden from the board, leaderboard and
 * My pools so the demo only shows real product data; a direct link still works.
 */
const HIDDEN_POOLS = new Set([
  'D3E5EDAKjT86SsAT5VSRkim9mitBQkFcQSRmsmDcgPH4',
  'pcy8nu2HbyqRK8vEdYuP4c8iuZtqL74gCGp1skUqZXb',
  'DmTjZzumrXYvwKe5t1FEsKjfWGNQTjwLxFKN3KUovTkA',
]);

export async function fetchChainConfig(): Promise<Record<string, any> | null> {
  if (!PROGRAM_ID) return null;
  return readProgram().account.config.fetchNullable(configPda()) as Promise<
    Record<string, any> | null
  >;
}

export async function fetchCreatorPass(
  wallet: string,
): Promise<Record<string, any> | null> {
  if (!PROGRAM_ID) return null;
  return readProgram().account.creatorPass.fetchNullable(
    creatorPassPda(new PublicKey(wallet)),
  ) as Promise<Record<string, any> | null>;
}

export async function fetchChainSnapshot(): Promise<ChainSnapshot> {
  if (!PROGRAM_ID) {
    return { config: null, pools: [], tickets: [], markets: {} };
  }
  const program = readProgram();
  const [allPools, tickets] = (await Promise.all([
    program.account.pool.all([{ dataSize: 1107 }]),
    program.account.ticket.all([{ dataSize: 100 }]),
  ])) as [ChainPoolEntry[], ChainTicketEntry[]];

  // The program does not pin the collateral mint yet, so ignore pools backed by
  // anything other than USDC instead of displaying them as dollar pools.
  const pools = allPools
    .filter(({ account }) =>
      (account.collateralMint as PublicKey).equals(USDC_MINT),
    )
    .filter(({ publicKey }) => !HIDDEN_POOLS.has(publicKey.toBase58()));

  let config: Record<string, any> | null = null;
  try {
    config = (await program.account.config.fetchNullable(configPda())) as Record<
      string,
      any
    > | null;
  } catch {
    config = null;
  }

  const addresses = new Set<string>();
  for (const { account } of pools) {
    const legCount = Number(account.legCount ?? 0);
    for (let index = 0; index < legCount; index += 1) {
      addresses.add(account.legs[index].market.toBase58());
    }
  }

  const { fetchPredictMarket } = await import('@/protocol/predict');
  const entries = await Promise.all(
    [...addresses].map(async (address) => {
      try {
        return [address, await fetchPredictMarket(address)] as const;
      } catch {
        return [address, null] as const;
      }
    }),
  );
  const markets: Record<string, MarketSummary> = {};
  for (const [address, market] of entries) {
    if (market) markets[address] = market;
  }

  return { config, pools, tickets, markets };
}

/**
 * Read one pool directly, instead of waiting for the whole-account snapshot.
 * Used right after `create_pool`, where the snapshot cache cannot contain the
 * new pool yet and a failed scan would otherwise strand the page on NotFound.
 */
export async function fetchChainPool(
  poolAddress: string,
): Promise<{
  pool: ChainPoolEntry;
  tickets: ChainTicketEntry[];
  markets: Record<string, MarketSummary>;
} | null> {
  if (!PROGRAM_ID) return null;
  const program = readProgram();
  const pool = new PublicKey(poolAddress);
  const account = (await program.account.pool
    .fetchNullable(pool)
    .catch(() => null)) as Record<string, any> | null;
  if (!account) return null;

  // Ticket layout: 8-byte discriminator, then `pool: Pubkey`.
  const tickets = (await program.account.ticket
    .all([{ dataSize: 100 }, { memcmp: { offset: 8, bytes: pool.toBase58() } }])
    .catch(() => [])) as ChainTicketEntry[];

  const { fetchPredictMarket } = await import('@/protocol/predict');
  const markets: Record<string, MarketSummary> = {};
  const legCount = Number(account.legCount ?? 0);
  for (let index = 0; index < legCount; index += 1) {
    const address = account.legs[index].market.toBase58();
    const market = await fetchPredictMarket(address).catch(() => null);
    if (market) markets[address] = market;
  }

  return { pool: { publicKey: pool, account }, tickets, markets };
}


function decodeBytes(bytes: number[] | Uint8Array): string {
  return new TextDecoder().decode(new Uint8Array(bytes)).replace(/\0+$/g, '');
}

const toBig = (value: unknown): bigint => BigInt(String(value));
const toNum = (value: unknown): number => Number(String(value));

function deriveStatus(account: Record<string, any>, ticketCount: number, outcomes: (Side | null)[], now: number): PoolStatus {
  if (account.cancelled || Number(account.status) === 4) return 'CANCELLED';
  if (Number(account.status) === 3) return 'SETTLED';

  const allResolved = outcomes.every((outcome) => outcome !== null);
  if (allResolved) {
    return Number(account.finalizedTickets) >= ticketCount && ticketCount > 0
      ? 'SETTLED'
      : 'RESOLVING';
  }

  const deadline = toNum(account.entryDeadline);
  const closed = now >= deadline || ticketCount >= Number(account.maxParticipants);
  if (!closed) return 'OPEN';
  return Number(account.resolvedLegs) > 0 ? 'RESOLVING' : 'LOCKED';
}

export function mapChainView(
  entry: ChainPoolEntry,
  tickets: ChainTicketEntry[],
  markets: Record<string, MarketSummary>,
  wallet: string | null,
  now: number,
): PoolView {
  const account = entry.account;
  const address = entry.publicKey.toBase58();
  const legCount = Number(account.legCount);

  const legs = Array.from({ length: legCount }, (_, index) => {
    const leg = account.legs[index];
    const marketAddress = leg.market.toBase58();
    const market = markets[marketAddress];
    return {
      marketId: leg.marketId.toString(),
      marketAddress,
      question: market?.question ?? `PREDICT market ${leg.marketId.toString()}`,
      endTs: toNum(leg.endTs),
      authority: leg.authority.toBase58(),
    };
  });

  const outcomes: (Side | null)[] = Array.from({ length: legCount }, (_, index) => {
    const outcome = Number(account.legs[index].outcome);
    return outcome === 1 ? 'YES' : outcome === 2 ? 'NO' : null;
  });

  const poolTickets = tickets.filter((ticket) =>
    ticket.account.pool.equals(entry.publicKey),
  );

  const domainTickets: Ticket[] = poolTickets
    .map((ticket) => ({
      id: `${address}-${Number(ticket.account.index)}`,
      poolId: address,
      wallet: ticket.account.wallet.toBase58(),
      entryAmount: toBig(ticket.account.entryAmount),
      picks: bitmapToPicks(Number(ticket.account.picks), legCount),
      createdAt: toNum(ticket.account.createdAt),
      claimed: Boolean(ticket.account.claimed),
      address: ticket.publicKey.toBase58(),
      index: Number(ticket.account.index),
      finalized: Boolean(ticket.account.finalized),
      isWinner: Boolean(ticket.account.isWinner),
    }))
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));

  const status = deriveStatus(account, domainTickets.length, outcomes, now);
  const entryFee = toBig(account.entryFee);
  const balance = poolBalance(entryFee, domainTickets.length);
  const successFeeBps = Number(account.successFeeBps);
  const creatorShareBps = Number(account.creatorShareBps);

  const winnerCount =
    status === 'CANCELLED'
      ? 0
      : status === 'SETTLED'
        ? Number(account.winnerCount)
        : countPerfectTickets(domainTickets, outcomes);

  const settlement =
    status === 'SETTLED' || status === 'CANCELLED'
      ? computeSettlement(
          balance,
          winnerCount,
          domainTickets.length,
          entryFee,
          status === 'CANCELLED' ? 0 : successFeeBps,
          creatorShareBps,
        )
      : null;

  const eligible =
    settlement === null
      ? []
      : settlement.mode === 'split'
        ? domainTickets.filter((ticket) =>
            ticket.picks.every((pick, index) => pick === outcomes[index]),
          )
        : domainTickets;

  const myTicket = wallet
    ? (domainTickets.find((ticket) => ticket.wallet === wallet) ?? null)
    : null;

  let myPayout: bigint | null = null;
  if (settlement && myTicket && !myTicket.claimed) {
    const unclaimed = eligible.filter((ticket) => !ticket.claimed);
    const claimIndex = unclaimed.findIndex((ticket) => ticket.id === myTicket.id);
    if (claimIndex >= 0) myPayout = payoutForClaim(settlement, claimIndex);
  }

  const pool: Pool = {
    id: address,
    address,
    creator: account.creator.toBase58(),
    name: decodeBytes(account.name),
    description: decodeBytes(account.description),
    entryFee,
    maxParticipants: Number(account.maxParticipants),
    entryDeadline: toNum(account.entryDeadline),
    createdAt: toNum(account.createdAt),
    legs,
    escrow: 'onchain',
    cancelled: Boolean(account.cancelled),
    featured: false,
    successFeeBps,
    creatorShareBps,
    feeTreasury: account.feeTreasury.toBase58(),
  };

  return {
    pool,
    tickets: domainTickets,
    outcomes,
    status,
    balance,
    winnerCount,
    settlement,
    resolvedLegCount: outcomes.filter(Boolean).length,
    filled: domainTickets.length,
    myTicket,
    myPayout,
    claimedCount: Number(account.claimedCount),
    eligibleCount: eligible.length,
    marketStates: legs.map((leg) => ({
      resolved: Boolean(markets[leg.marketAddress]?.resolved),
      winningSide: (markets[leg.marketAddress]?.winningSide ?? 0) as 0 | 1 | 2,
    })),
    finalizedTickets: domainTickets.filter((ticket) => ticket.finalized).length,
  };
}

/* ------------------------------------------------------------------ actions */

export interface WalletLike {
  publicKey: PublicKey;
  signTransaction: (transaction: unknown) => Promise<unknown>;
  signAllTransactions: (transactions: unknown[]) => Promise<unknown[]>;
  sendTransaction?: (transaction: Transaction, connection: Connection) => Promise<string>;
}

export interface CreateChainInput {
  name: string;
  description: string;
  entryFee: bigint;
  maxParticipants: number;
  entryDeadline: number;
  markets: MarketSummary[];
}

function walletProgram(connection: Connection, wallet: WalletLike): any {
  requireProgram();
  const provider = new AnchorProvider(
    connection,
    {
      publicKey: wallet.publicKey,
      signTransaction: wallet.signTransaction,
      signAllTransactions: wallet.signAllTransactions,
    } as any,
    { commitment: 'confirmed' },
  );
  return new Program(idlJson as any, provider) as any;
}

function computeIx(units: number) {
  return ComputeBudgetProgram.setComputeUnitLimit({ units });
}

function idempotentAta(payer: PublicKey, owner: PublicKey): ReturnType<typeof createAssociatedTokenAccountIdempotentInstruction> {
  return createAssociatedTokenAccountIdempotentInstruction(
    payer,
    getAssociatedTokenAddressSync(USDC_MINT, owner),
    owner,
    USDC_MINT,
  );
}

/**
 * Send a transaction and confirm it over HTTP.
 *
 * web3.js `confirmTransaction` waits for a WebSocket subscription before it
 * checks the signature. Behind the `/api/rpc` proxy there is no WebSocket, so
 * every `.rpc()` call would sit for 30 seconds and report a timeout even when
 * the transaction had already landed. Polling `getSignatureStatuses` uses the
 * same HTTP endpoint and avoids the WebSocket entirely.
 */
async function confirmSignature(
  connection: Connection,
  signature: string,
  timeoutMs = 60_000,
): Promise<void> {
  const started = Date.now();
  let lastError: unknown = null;

  while (Date.now() - started < timeoutMs) {
    try {
      const { value } = await connection.getSignatureStatuses([signature]);
      const status = value[0];
      if (status?.err) {
        throw new Error(`Transaction failed: ${JSON.stringify(status.err)}`);
      }
      if (
        status &&
        (status.confirmationStatus === 'confirmed' || status.confirmationStatus === 'finalized')
      ) {
        return;
      }
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('Transaction failed:')) throw error;
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }

  throw new Error(
    `Transaction sent but not confirmed in ${Math.round(timeoutMs / 1_000)}s: ${signature}` +
      (lastError ? ` (${String(lastError)})` : ''),
  );
}

async function sendTx(
  connection: Connection,
  wallet: WalletLike,
  builder: { transaction: () => Promise<Transaction> },
): Promise<string> {
  const tx = await builder.transaction();
  tx.feePayer = wallet.publicKey;
  if (!tx.recentBlockhash) {
    tx.recentBlockhash = (await connection.getLatestBlockhash('confirmed')).blockhash;
  }

  // Phantom mobile is more reliable when it signs and sends in one step than
  // when the app serializes a transaction it signed.
  if (wallet.sendTransaction) {
    const signature = await wallet.sendTransaction(tx, connection);
    await confirmSignature(connection, signature);
    return signature;
  }

  const signed = (await wallet.signTransaction(tx)) as Transaction;
  const signature = await connection.sendRawTransaction(signed.serialize(), {
    skipPreflight: false,
    preflightCommitment: 'confirmed',
    maxRetries: 3,
  });
  await confirmSignature(connection, signature);
  return signature;
}

export async function createChainPool(
  connection: Connection,
  wallet: WalletLike,
  input: CreateChainInput,
): Promise<string> {
  const program = walletProgram(connection, wallet);
  const creatorAta = getAssociatedTokenAddressSync(USDC_MINT, wallet.publicKey);
  const poolId = new BN(Date.now()).muln(1_000).addn(Math.floor(Math.random() * 1_000));
  const pool = poolPda(wallet.publicKey, poolId);
  const vault = getAssociatedTokenAddressSync(USDC_MINT, pool, true);

  let confirmed = false;
  try {
    await sendTx(
      connection,
      wallet,
      program.methods
        .createPool(
          poolId,
          input.name,
          input.description,
          new BN(input.entryFee.toString()),
          input.maxParticipants,
          new BN(input.entryDeadline),
          input.markets.map((market) => ({
            market: new PublicKey(market.address),
            marketId: new BN(market.id),
          })),
        )
        .accounts({
          creator: wallet.publicKey,
          config: configPda(),
          creatorPass: creatorPassPda(wallet.publicKey),
          collateralMint: USDC_MINT,
          creatorTokenAccount: creatorAta,
          pool,
          vault,
          tokenProgram: TOKEN_PROGRAM_ID,
          associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .remainingAccounts(
          input.markets.map((market) => ({
            pubkey: new PublicKey(market.address),
            isWritable: false,
            isSigner: false,
          })),
        )
        .preInstructions([computeIx(600_000), idempotentAta(wallet.publicKey, wallet.publicKey)]),
    );
    confirmed = true;
  } catch (error) {
    // The transaction can land after the confirmation timeout. The pool PDA is
    // deterministic, so treat its existence as success instead of asking the
    // creator to retry and accidentally create a second pool.
    for (let attempt = 0; attempt < 6 && !confirmed; attempt += 1) {
      const info = await connection.getAccountInfo(pool, 'confirmed').catch(() => null);
      if (info) confirmed = true;
      else await new Promise((resolve) => setTimeout(resolve, 1500));
    }
    if (!confirmed) throw error;
  }

  return pool.toBase58();
}

export async function joinChainPool(
  connection: Connection,
  wallet: WalletLike,
  poolAddress: string,
  picks: Side[],
): Promise<void> {
  const program = walletProgram(connection, wallet);
  const pool = new PublicKey(poolAddress);
  const account = (await readProgram().account.pool.fetch(pool)) as Record<string, any>;
  const index = Number(account.ticketCount);
  const ticket = ticketPda(pool, index);
  const participantAta = getAssociatedTokenAddressSync(USDC_MINT, wallet.publicKey);

  try {
    await sendTx(
      connection,
      wallet,
      program.methods
        .joinPool(picksToBitmap(picks))
        .accounts({
          participant: wallet.publicKey,
          pool,
          ticket,
          entry: entryPda(pool, wallet.publicKey),
          participantTokenAccount: participantAta,
          vault: account.vault,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .preInstructions([computeIx(400_000), idempotentAta(wallet.publicKey, wallet.publicKey)]),
    );
  } catch (error) {
    // The join can land after a confirmation timeout; the ticket PDA proves it.
    const info = await connection.getAccountInfo(ticket, 'confirmed').catch(() => null);
    if (!info) throw error;
  }
}

export async function claimChain(
  connection: Connection,
  wallet: WalletLike,
  poolAddress: string,
  ticketAddress: string,
): Promise<void> {
  const program = walletProgram(connection, wallet);
  const pool = new PublicKey(poolAddress);
  const account = (await readProgram().account.pool.fetch(pool)) as Record<string, any>;
  const creatorAta = getAssociatedTokenAddressSync(
    USDC_MINT,
    account.creator as PublicKey,
  );
  const treasuryAta = getAssociatedTokenAddressSync(
    USDC_MINT,
    account.feeTreasury as PublicKey,
  );
  const claimerAta = getAssociatedTokenAddressSync(USDC_MINT, wallet.publicKey);
  const ticket = new PublicKey(ticketAddress);

  try {
    await sendTx(
      connection,
      wallet,
      program.methods
        .claim()
        .accounts({
          claimer: wallet.publicKey,
          pool,
          ticket,
          vault: account.vault,
          claimerTokenAccount: claimerAta,
          creatorTokenAccount: creatorAta,
          treasuryTokenAccount: treasuryAta,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .preInstructions([
          computeIx(400_000),
          idempotentAta(wallet.publicKey, wallet.publicKey),
          idempotentAta(wallet.publicKey, account.creator as PublicKey),
          idempotentAta(wallet.publicKey, account.feeTreasury as PublicKey),
        ]),
    );
  } catch (error) {
    // A confirmation timeout may hide a successful claim.
    const fetched = (await readProgram()
      .account.ticket.fetchNullable(ticket)
      .catch(() => null)) as Record<string, any> | null;
    if (!fetched?.claimed) throw error;
  }
}

export async function purchaseChainPass(
  connection: Connection,
  wallet: WalletLike,
): Promise<void> {
  const program = walletProgram(connection, wallet);
  const config = (await readProgram().account.config.fetch(configPda())) as Record<
    string,
    any
  >;
  const buyerAta = getAssociatedTokenAddressSync(USDC_MINT, wallet.publicKey);
  const treasuryAta = getAssociatedTokenAddressSync(
    USDC_MINT,
    config.treasury as PublicKey,
  );
  const pass = creatorPassPda(wallet.publicKey);

  try {
    await sendTx(
      connection,
      wallet,
      program.methods
        .purchaseCreatorPass()
        .accounts({
          buyer: wallet.publicKey,
          config: configPda(),
          collateralMint: USDC_MINT,
          buyerTokenAccount: buyerAta,
          treasuryTokenAccount: treasuryAta,
          pass,
          tokenProgram: TOKEN_PROGRAM_ID,
          associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .preInstructions([
          computeIx(400_000),
          idempotentAta(wallet.publicKey, wallet.publicKey),
          idempotentAta(wallet.publicKey, config.treasury as PublicKey),
        ]),
    );
  } catch (error) {
    // A confirmation timeout after the pass landed must not look like a failure.
    const info = await connection.getAccountInfo(pass, 'confirmed').catch(() => null);
    if (!info) throw error;
  }
}

export async function recordChainOutcome(
  connection: Connection,
  wallet: WalletLike,
  poolAddress: string,
  legIndex: number,
  marketAddress: string,
): Promise<void> {
  const program = walletProgram(connection, wallet);
  await sendTx(
    connection,
    wallet,
    program.methods
      .recordOutcome(legIndex)
      .accounts({
        pool: new PublicKey(poolAddress),
        market: new PublicKey(marketAddress),
      })
      .preInstructions([computeIx(200_000)]),
  );
}

export async function finalizeChainTickets(
  connection: Connection,
  wallet: WalletLike,
  poolAddress: string,
  ticketAddresses: string[],
): Promise<void> {
  const program = walletProgram(connection, wallet);
  const pool = new PublicKey(poolAddress);
  const batches: string[][] = [];
  for (let index = 0; index < ticketAddresses.length; index += 10) {
    batches.push(ticketAddresses.slice(index, index + 10));
  }
  // A pool with no tickets still has to be finalized: the program moves it to
  // Settled when `finalized_tickets == ticket_count`, which is 0 == 0 here.
  if (batches.length === 0) batches.push([]);
  for (const batch of batches) {
    await sendTx(
      connection,
      wallet,
      program.methods
        .finalizeTickets()
        .accounts({ pool })
        .remainingAccounts(
          batch.map((address) => ({
            pubkey: new PublicKey(address),
            isWritable: true,
            isSigner: false,
          })),
        )
        .preInstructions([computeIx(400_000)]),
    );
  }
}

export async function lockChainPool(
  connection: Connection,
  wallet: WalletLike,
  poolAddress: string,
): Promise<void> {
  const program = walletProgram(connection, wallet);
  await sendTx(
    connection,
    wallet,
    program.methods.lockPool().accounts({ pool: new PublicKey(poolAddress) }),
  );
}

