# PoolShare escrow program — build spec

Authoritative spec for the on-chain program. Read this file completely, then implement it.
**No network access is required or permitted.** Do not run builds or package installs (the
Rust/Solana/Anchor toolchain is not installed here). Write code that would compile.

Scope: create files only under `onchain/`. Never modify `src/`, the root `package.json`, or
anything outside `onchain/`.

## Product rules enforced on-chain

A pool contains 2..8 binary prediction-market legs. Each participant pays a fixed entry fee in
an SPL token (USDC, 6 decimals) and submits one YES/NO pick per leg as a u32 bitmap
(bit i = leg i, 1 = YES). A ticket wins only if **every** pick matches the final resolved
outcome of its leg. If winners exist, the whole vault is split **equally** among winners
(no odds, no fee). If nobody is perfect, every participant is refunded their entry fee.
No platform fee. No creator fee.

## PREDICT pm-AMM market verification

Underlying markets are accounts owned by:

```
GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y
```

Do not add their crate. Verify by owner + raw byte parsing. Verified live offsets
(account size 443, 8-byte Anchor discriminator):

| Field | Bytes |
|---|---|
| authority pubkey | 8..40 |
| market_id u64 LE | 40..48 |
| end_ts i64 LE | 184..192 |
| resolved bool | 312 |
| winning_side u8 (0 unresolved, 1 YES, 2 NO) | 313 |
| name [u8;64] | 315..379 |
| initial_price_bps u16 LE | 379..381 |
| group pubkey | 381..413 |

Rules:
- At pool creation, each leg's PREDICT Market account is passed in `remaining_accounts`, in leg
  order. Verify: owner == PREDICT_PROGRAM_ID; key == the leg's declared market; parsed market_id
  == declared id; `resolved == false`; `end_ts > now + 300`; parsed `authority != pool.creator`
  (a creator must not be able to resolve a market in their own pool). Reject duplicate markets.
- `record_outcome(leg_index)` takes that leg's market account. Verify owner, key, market_id,
  `now >= stored end_ts`, `resolved == true`, `winning_side in {1,2}`. Store 1/2. Reject if
  already recorded. Permissionless.
- **Never** accept an outcome supplied by a caller. The PREDICT account is the only source.

## Program

Anchor 0.31.1 (`anchor-lang`, `anchor-spl`). Placeholder program id (valid base58):
`Fg6PaFpoGXkYsidMpWTK6W2BeZ7FEfcYkg476zPFsLnS`.

Seeds:
- Pool PDA: `["pool", creator, pool_id.to_le_bytes()]`
- Ticket PDA: `["ticket", pool, index.to_le_bytes()]`, index u32
- Entry marker PDA: `["entry", pool, wallet]` — one ticket per wallet per pool
- Vault: associated token account of the Pool PDA for the collateral mint

Accounts:

```rust
Pool {
  creator: Pubkey, pool_id: u64, collateral_mint: Pubkey, vault: Pubkey,
  entry_fee: u64, max_participants: u16, entry_deadline: i64, created_at: i64,
  leg_count: u8, ticket_count: u32, resolved_legs: u8,
  winner_count: u32, finalized_tickets: u32, claimed_count: u32,
  status: u8, // 0 Open, 1 Locked, 2 Resolving, 3 Settled, 4 Cancelled
  cancelled: bool, bump: u8,
  name: [u8;64], description: [u8;200],
  legs: [PoolLeg; 8],
}
PoolLeg { market: Pubkey, market_id: u64, end_ts: i64, authority: Pubkey, outcome: u8 }

Ticket { pool: Pubkey, wallet: Pubkey, index: u32, entry_amount: u64, picks: u32,
         created_at: i64, claimed: bool, finalized: bool, is_winner: bool, bump: u8 }
```

Instructions:

1. `create_pool(pool_id, name, description, entry_fee, max_participants, entry_deadline, legs: Vec<LegInput>)`
   `LegInput { market: Pubkey, market_id: u64 }`.
   Validate: name 1..64 bytes, description <= 200, entry_fee > 0, participants 2..=100,
   legs 2..=8, entry_deadline > now+60, entry_deadline <= min(leg.end_ts), unique markets,
   all PREDICT checks above. Store vault = ATA of pool PDA.
2. `join_pool(picks: u32)` — require status Open, now < entry_deadline,
   ticket_count < max_participants, no bits set at index >= leg_count. Create entry marker and
   ticket (index = ticket_count). Transfer entry_fee from payer ATA to vault. Increment
   ticket_count; set Locked when full.
3. `lock_pool()` — permissionless; now >= entry_deadline or full; Open -> Locked.
4. `record_outcome(leg_index)` — as above; increment resolved_legs; status -> Resolving.
5. `finalize_tickets()` — permissionless; requires all legs resolved. Iterate
   `ctx.remaining_accounts` (max 10 Ticket accounts). Verify each ticket belongs to this pool and
   is not finalized; mark finalized; if perfect, mark is_winner and increment winner_count.
   Increment finalized_tickets. When finalized_tickets == ticket_count, status = Settled.
6. `claim()` — require Settled or Cancelled and ticket not claimed. Settled: winners claim; if
   winner_count == 0 everyone is refunded. Cancelled: everyone refunded. Payout =
   winner_count > 0 ? vault.amount / winner_count : entry_fee. The final claimer
   (claimed_count + 1 == payers) sweeps the remainder so the vault ends at exactly zero.
   Transfer signed by the pool PDA. Set claimed, increment claimed_count.
7. `cancel_pool()` — creator only, only while Open. Set cancelled and status Cancelled.
8. `refund_stale()` — permissionless; if not Settled/Cancelled and
   now > max(leg.end_ts) + 30 days, set cancelled/Cancelled. Protects funds if a market never
   resolves.

Security: checked arithmetic; no overflow; no admin path that can set an outcome or move funds;
claim cannot pay twice; finalize is idempotent; winner_count <= ticket_count; one-way status.

## Deliverables

```
onchain/
  Anchor.toml
  Cargo.toml
  package.json                      # scripts only, do not install
  programs/poolshare/Cargo.toml
  programs/poolshare/src/lib.rs
  programs/poolshare/src/state.rs
  programs/poolshare/src/errors.rs
  programs/poolshare/src/predict.rs      # owner + offset verification, pure, unit-tested
  programs/poolshare/src/settlement.rs   # perfection + payout math, pure, unit-tested
  programs/poolshare/src/instructions/{mod,create_pool,join_pool,lock_pool,record_outcome,finalize_tickets,claim,cancel_pool,refund_stale}.rs
  README.md
```

`README.md` must document: architecture, account layout, the trust model (PREDICT resolution is
authority-controlled; PoolShare verifies the on-chain `winningSide` and neither adds nor removes
trust), build/deploy commands (`anchor build`, `anchor deploy --provider.cluster devnet`), and
that the program is unaudited. Do not fabricate build artifacts.

Write idiomatic, consistent Rust. Prefer explicit `require!` checks with named errors. Keep
`settlement.rs` and `predict.rs` free of Anchor account types so they can be unit tested.
