# PoolShare escrow program

Anchor 0.31 program for pari-mutuel prediction pools settled by PREDICT pm-AMM
markets. Program id (devnet, pending deploy):

```
2F6Q2ubyr6a2cKdRRTUr36MAtzC7ikXfpfz5eUqzZSTa
```

The generated IDL is at [`idl/poolshare.json`](./idl/poolshare.json). Its account
sizes are checked against the Rust layouts by `scripts/validate-idl.cjs`.

## Accounts

| Account | Size (incl. 8-byte discriminator) | Seeds |
|---|---:|---|
| `Config` | 87 | `["config"]` |
| `CreatorPass` | 50 | `["creator", wallet]` |
| `Pool` | 1107 | `["pool", creator, pool_id_le]` |
| `Ticket` | 100 | `["ticket", pool, index_le]` |
| `EntryMarker` | 73 | `["entry", pool, wallet]` |

A pool stores a snapshot of the economics at creation:

```rust
success_fee_bps: u16,   // 500 = 5%
creator_share_bps: u16, // 5000 = 50% of the fee to the host
fee_treasury: Pubkey,   // where the platform share is paid
```

Changing `Config` later never touches a pool that already has entries.

## Instructions (13)

### Admin and host access

- `initialize_config(treasury, creator_pass_price, success_fee_bps, creator_share_bps, pass_purchases_enabled)`
  creates the `Config`; the signer becomes `admin`. Call it once, immediately
  after deploy.
- `update_config(treasury?, creator_pass_price?, success_fee_bps?, creator_share_bps?, pass_purchases_enabled?, creation_paused?, new_admin?)`
  is admin-only and can be called at any time. Pass `null` for fields that stay
  unchanged. Bounds: fee ≤ 1000 bps, share ≤ 10000 bps, treasury/admin not the
  default key. Emits `ConfigUpdated`.
- `purchase_creator_pass()` charges the configured price to the treasury and
  mints a lifetime pass. Disabled when `pass_purchases_enabled` is false.
- `grant_creator(wallet)` / `revoke_creator(wallet)` are admin-only. Grant is
  idempotent (`init_if_needed`) and re-activates a revoked pass. Revoking blocks
  new pools; existing pools keep running.

### Pools

- `create_pool(pool_id, name, description, entry_fee, max_participants, entry_deadline, legs)`
  requires an active `CreatorPass`, a non-paused config, and the creator's
  collateral token account. It validates every leg against its PREDICT market
  account, snapshots the fee terms, and creates the pool vault.
- `join_pool(picks: u32)` transfers the entry fee and writes an immutable bitmap
  ticket. The pool creator cannot join.
- `lock_pool()` is permissionless after the deadline or when full.
- `record_outcome(leg_index)` is permissionless. It reads `resolved` and
  `winning_side` from the PREDICT market account; no caller supplies a result.
- `finalize_tickets()` processes up to 10 ticket accounts per call and counts
  perfect tickets. It persists each ticket without closing it.
- `claim()` pays the winner, the host share and the platform share. Refunds are
  whole and carry no fee.
- `cancel_pool()` (creator, before lock) and `refund_stale()` (permissionless,
  30 days after the last leg) refund every entry.

## Fee math

Only split mode (at least one perfect ticket, pool settled) charges a fee:

```
fee      = gross * success_fee_bps / 10000
creator  = fee * creator_share_bps / 10000
platform = fee - creator
net      = gross - fee
```

`gross` is the winner's share from `settlement::plan_claim`, including the final
claimer's dust sweep. Refund and cancellation mode always returns `fee = 0`.
The fee is transferred at claim: net to the winner, host share to the creator's
collateral account, platform share to the treasury snapshot.

## Trust model

- Outcomes are read from PREDICT's on-chain `Market` accounts. The admin cannot
  set an outcome or move escrow principal.
- The admin can change fee defaults, the treasury, the pass price, pause **new**
  pool creation, and rotate itself. It cannot change a live pool's terms.
- PREDICT resolution is authority-controlled; PoolShare inherits that assumption
  and does not claim otherwise.
- The program upgrade authority can replace all logic. That is a larger trust
  assumption than `Config`; move it to a multisig/timelock or burn it.
- The program is unaudited.

## Build and test

From WSL (the repo's scripts set the toolchain paths):

```bash
bash scripts/wsl-build.sh   # cargo build-sbf -> target/deploy/poolshare.so
bash scripts/wsl-test.sh    # 22 Rust tests
```

The SBF build is ~311 KB. Deploy needs about 2.2 SOL of rent.

```bash
bash scripts/wsl-deploy.sh  # solana program deploy --program-id .../poolshare-keypair.json
```

After deploy, call `initialize_config` once with the admin key, treasury, pass
price (20 USDC = `20_000_000`), fee (500 bps), creator share (5000 bps) and
`pass_purchases_enabled = true`.

## Tests

`settlement.rs` and `predict.rs` are pure modules with unit tests:

- bitmap scoring and all-or-nothing tickets,
- equal split, dust sweep, refunds,
- 5% success fee, rounding in the winner's favour, 50/50 split,
- PREDICT owner/key/market-id verification and offset parsing.

22 tests, all green.
