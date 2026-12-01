# PoolShare on-chain program

> **Unaudited.** This program has not been audited. Do not deploy it with real
> funds without an independent review. No build artifacts, IDL, keypairs, or
> deployments are included in this repository; `onchain/target/` is not part of
> the deliverable.

PoolShare is a pari-mutuel prediction pool program for Solana, written with
Anchor 0.31.1. A pool escrows a fixed entry fee from 2 to 100 participants.
Every participant submits one YES/NO pick per leg (2 to 8 legs) as a `u32`
bitmap. Each leg is a PREDICT pm-AMM binary market.

If at least one ticket matches **every** resolved leg, the entire vault is split
equally between the perfect tickets. If no ticket is perfect, every participant
is refunded their entry fee. There is no platform fee and no creator fee.

## Architecture

```
Creator ──create_pool──► Pool PDA ──► Vault ATA (collateral mint)
                              │
Participants ──join_pool──► Ticket PDA (one per wallet via EntryMarker PDA)
                              │
Anyone ──lock_pool───────────►│
Anyone ──record_outcome──────┤ reads PREDICT Market accounts (owner + offsets)
Anyone ──finalize_tickets────┤ marks perfect tickets, counts winners
                              ▼
Winner/participant ──claim──► vault transfer signed by the Pool PDA
```

### Program id and seeds

The committed program id is the Anchor placeholder (a valid base58 key):

```
Fg6PaFpoGXkYsidMpWTK6W2BeZ7FEfcYkg476zPFsLnS
```

It appears in both `programs/poolshare/src/lib.rs` (`declare_id!`) and
`Anchor.toml`. Run `anchor keys sync` after deploying to a new keypair.

| Account | PDA seeds |
|---|---|
| `Pool` | `["pool", creator, pool_id.to_le_bytes()]` |
| `Ticket` | `["ticket", pool, index.to_le_bytes()]` (`index` is `u32`) |
| `EntryMarker` | `["entry", pool, wallet]` — one ticket per wallet per pool |
| Vault | associated token account of the `Pool` PDA for `collateral_mint` |

### Account layout

All integers are little endian and all values are Borsh-serialized. The first
8 bytes of every account are the Anchor discriminator.

#### `Pool` — 1063 data bytes, 1071 allocated bytes

| Field | Type | Absolute bytes |
|---|---|---|
| discriminator | `[u8; 8]` | `0..8` |
| `creator` | `Pubkey` | `8..40` |
| `pool_id` | `u64` | `40..48` |
| `collateral_mint` | `Pubkey` | `48..80` |
| `vault` | `Pubkey` | `80..112` |
| `entry_fee` | `u64` | `112..120` |
| `max_participants` | `u16` | `120..122` |
| `entry_deadline` | `i64` | `122..130` |
| `created_at` | `i64` | `130..138` |
| `leg_count` | `u8` | `138` |
| `ticket_count` | `u32` | `139..143` |
| `resolved_legs` | `u8` | `143` |
| `winner_count` | `u32` | `144..148` |
| `finalized_tickets` | `u32` | `148..152` |
| `claimed_count` | `u32` | `152..156` |
| `status` | `u8` | `156` |
| `cancelled` | `bool` | `157` |
| `bump` | `u8` | `158` |
| `name` | `[u8; 64]` | `159..223` |
| `description` | `[u8; 200]` | `223..423` |
| `legs` | `[PoolLeg; 8]` | `423..1071` |

`PoolLeg` is 81 bytes: `market` (`Pubkey`, 0..32), `market_id` (`u64`,
32..40), `end_ts` (`i64`, 40..48), `authority` (`Pubkey`, 48..80), `outcome`
(`u8`, 80). Leg `i` starts at `423 + i * 81`.

Unused leg slots (index `>= leg_count`) are left as zero bytes.

#### `Ticket` — 92 data bytes, 100 allocated bytes

| Field | Type | Absolute bytes |
|---|---|---|
| discriminator | `[u8; 8]` | `0..8` |
| `pool` | `Pubkey` | `8..40` |
| `wallet` | `Pubkey` | `40..72` |
| `index` | `u32` | `72..76` |
| `entry_amount` | `u64` | `76..84` |
| `picks` | `u32` | `84..88` |
| `created_at` | `i64` | `88..96` |
| `claimed` | `bool` | `96` |
| `finalized` | `bool` | `97` |
| `is_winner` | `bool` | `98` |
| `bump` | `u8` | `99` |

`picks` bit `i` is leg `i`; `1` = YES, `0` = NO. Bits at or above `leg_count`
must be zero.

#### `EntryMarker` — 65 data bytes, 73 allocated bytes

`pool` (`Pubkey`, 8..40), `wallet` (`Pubkey`, 40..72), `bump` (`u8`, 72).
Its only purpose is the unique PDA that makes a second `join_pool` from the same
wallet fail.

### State machine

| Status | Value | Meaning |
|---|---|---|
| Open | 0 | accepts entries |
| Locked | 1 | entry closed or full, waiting for outcomes |
| Resolving | 2 | at least one leg outcome recorded |
| Settled | 3 | every ticket finalized, claims open |
| Cancelled | 4 | claims refund every participant |

Transitions are one-way:

```
Open ──lock_pool / join fills pool──► Locked ──record_outcome──► Resolving
  │                                                              │
  ├──cancel_pool (creator)───────────────────────────────────────┤
  │                                                              ▼
  └──refund_stale (after 30 days)──────────────────────────► Cancelled
                                                                 │
Resolving ──finalize_tickets (all tickets)──► Settled            │
Resolving ──refund_stale────────────────────────────────────────►┘
```

`Settled` and `Cancelled` are terminal.

## Instructions

1. **`create_pool(pool_id, name, description, entry_fee, max_participants, entry_deadline, legs)`**
   Creates the `Pool` PDA and its vault ATA. Each leg's PREDICT market account is
   passed in `remaining_accounts`, in leg order. Validates name (1..64 bytes),
   description (<= 200 bytes), `entry_fee > 0`, participants 2..=100, legs 2..=8,
   `entry_deadline > now + 60`, `entry_deadline <= min(leg.end_ts)`, unique
   markets, and every PREDICT check below. `LegInput { market, market_id }` is
   the input type; `end_ts` and `authority` are copied from the verified market.
2. **`join_pool(picks)`**
   Requires Open, `now < entry_deadline`, and space under `max_participants`.
   Rejects pick bits outside the leg range. Creates the entry marker and the
   ticket at `index = ticket_count`, transfers the entry fee into the vault, and
   sets Locked if the pool becomes full.
3. **`lock_pool()`**
   Permissionless. Requires Open and either `now >= entry_deadline` or a full
   pool. Moves to Locked.
4. **`record_outcome(leg_index)`**
   Permissionless. Takes that leg's PREDICT market account and verifies owner,
   key, `market_id`, `now >= stored end_ts`, `resolved == true`, and
   `winning_side in {1, 2}`. Stores 1 (YES) or 2 (NO), increments
   `resolved_legs`, and moves to Resolving. A leg can be recorded once.
5. **`finalize_tickets()`**
   Permissionless. Requires every leg to be resolved. Processes up to 10 ticket
   accounts from `remaining_accounts` per call; clients must pass those ticket
   accounts as writable. Each ticket must belong to this pool and be
   unfinalized; already-finalized tickets are skipped, so the
   instruction is idempotent. Marks `finalized`, sets `is_winner` for perfect
   tickets, counts winners, and moves to Settled once
   `finalized_tickets == ticket_count`. With 100 participants, call it 10 times.
6. **`claim()`**
   Requires Settled or Cancelled and an unclaimed ticket. In Settled pools with
   winners only `is_winner` tickets may claim; if nobody was perfect every
   ticket is refunded. In Cancelled pools every ticket is refunded. The claimer's
   associated token account must already exist.
7. **`cancel_pool()`**
   Creator only, only while Open. Sets `cancelled` and moves to Cancelled.
8. **`refund_stale()`**
   Permissionless. If the pool is not Settled/Cancelled and
   `now > max(leg.end_ts) + 30 days`, sets `cancelled` and Cancelled. This
   protects escrowed funds if a PREDICT market never resolves.

## PREDICT market verification

PREDICT `Market` accounts are owned by:

```
GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y
```

PoolShare does not depend on the PREDICT crate. `predict.rs` verifies the owner
and parses the raw account using the verified live layout (account size 443,
8-byte Anchor discriminator):

| Field | Bytes |
|---|---|
| authority pubkey | `8..40` |
| market_id `u64` | `40..48` |
| end_ts `i64` | `184..192` |
| resolved `bool` | `312` |
| winning_side `u8` | `313` |
| name `[u8; 64]` | `315..379` |
| initial_price_bps `u16` | `379..381` |
| group pubkey | `381..413` |

Creation checks: owner, account key equals the declared market, parsed
`market_id` equals the declared id, `resolved == false`, `end_ts > now + 300`,
and parsed `authority != pool.creator`. Duplicate market accounts/ids are
rejected.

Resolution checks: owner, key, market id, `now >= stored end_ts`,
`resolved == true`, and `winning_side in {1, 2}`. The outcome is stored only
from these parsed bytes. **No caller-supplied outcome is ever accepted.**

## Settlement math

`settlement.rs` is pure and unit tested.

* **Split** (`winner_count > 0`): let `T = entry_fee * ticket_count`. A
  non-final winner receives `T / winner_count`; the final claimer receives the
  entire remaining vault balance.
* **Refund** (`winner_count == 0`, or Cancelled): a non-final participant
  receives `entry_fee`; the final claimer receives the remaining vault balance.

The final claimer is the one for which `claimed_count + 1 == payers`, where
`payers = winner_count` in a split and `ticket_count` in a refund. Sweeping the
whole remainder means integer-division dust (and any tokens accidentally sent
to the vault) cannot strand funds when every eligible claimer claims.

All arithmetic uses checked operations. `winner_count` cannot exceed
`ticket_count`, `finalized_tickets` cannot exceed `ticket_count`, each ticket
finalizes once, and each ticket claims once.

## Trust model

* **PREDICT resolution is authority-controlled.** A market's authority (or
  whatever the PREDICT program permits) decides `winning_side`. PoolShare
  neither adds nor removes that trust: it verifies the on-chain
  `resolved`/`winning_side` bytes and uses them as the only source of truth.
  There is no PoolShare oracle, admin, or operator who can set an outcome.
* **Creator conflict guard.** At pool creation the program rejects a market
  whose PREDICT `authority` is the pool creator. This stops a creator from
  directly resolving a leg in their own pool, but it cannot stop the actual
  market authority from resolving however it wishes. That risk is PREDICT's,
  not hidden by PoolShare.
* **Escrow rules are enforced on-chain.** Entry fees go to the pool's ATA.
  Payouts are signed only by the pool PDA. There is no admin instruction that
  can move vault funds, change an outcome, or mint a ticket.
* **Permissionless cranks.** `lock_pool`, `record_outcome`, `finalize_tickets`,
  and `refund_stale` are permissionless. Their inputs are constrained by the
  pool state and PREDICT accounts, so any caller produces the same result.
* **Upgrade authority.** As with any Anchor deployment, whoever holds the
  program's upgrade authority can replace the code. For a production deployment
  that authority should be revoked or held by a reviewed multisig.
* **Hardcoded PREDICT layout.** The offsets above are a snapshot of the live
  PREDICT account layout. If PREDICT changes its account schema, this program
  would misread new accounts. PoolShare is a fixed integration, not a generic
  oracle adapter.
* **Collateral mint.** The program accepts any SPL Token mint as collateral; it
  does not enforce six decimals or a USDC allowlist. Clients should only offer
  the intended USDC mint. The vault is an associated token account, so the mint
  cannot be swapped after creation.
* **Ticket ownership.** Tickets are PDAs and are not transferable. Only the
  wallet recorded in `Ticket.wallet` can claim.

## Build and deploy

The toolchain is not installed in this repository, and no build has been run
here. With Solana CLI, Anchor 0.31.1, and the usual wallet configured:

```bash
cd onchain
anchor build
anchor deploy --provider.cluster devnet
```

Useful checks:

```bash
# Pure Rust unit tests for predict.rs and settlement.rs
cargo test --manifest-path programs/poolshare/Cargo.toml

# After deploying with a new keypair, keep lib.rs and Anchor.toml in sync
anchor keys sync
```

`Anchor.toml` declares the placeholder program id for both `localnet` and
`devnet`, and points the provider at `https://api.devnet.solana.com` by using
`cluster = "devnet"`.

## Source map

```
onchain/
  Anchor.toml
  Cargo.toml
  package.json
  programs/poolshare/
    Cargo.toml
    src/
      lib.rs                 # program entry points
      state.rs               # account layouts, seeds, status/outcome constants
      errors.rs              # named errors and pure-error mapping
      predict.rs             # owner + raw-offset PREDICT verification (unit tested)
      settlement.rs          # perfection + payout math (unit tested)
      instructions/
        mod.rs
        create_pool.rs
        join_pool.rs
        lock_pool.rs
        record_outcome.rs
        finalize_tickets.rs
        claim.rs
        cancel_pool.rs
        refund_stale.rs
```

## Known limitations

* `finalize_tickets` processes at most 10 tickets per transaction, so a full
  100-participant pool needs 10 finalize calls.
* `claim` requires the recipient's associated token account to exist; it is not
  created automatically.
* If not every eligible winner claims, the unclaimed share stays in the vault.
  There is no admin sweep and no reallocation.
* The program does not validate PREDICT's Anchor discriminator, only the owner
  and the documented byte offsets.
* The code is unaudited and the placeholder program id is not a deployment.
