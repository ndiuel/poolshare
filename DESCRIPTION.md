# PoolShare

**Pick every outcome. Share the pool.**

PoolShare is a social pick'em pool for on-chain prediction markets. A pool is a parlay of 2–8 real binary markets. Every player pays one fixed USDC entry and calls YES or NO on every leg. The tickets that call **all** legs correctly split the pot. If nobody is perfect, every entry is refunded in full.

Built on **PREDICT's pm-AMM** on Solana: PREDICT is the venue, PoolShare is the social layer that composes its markets into pools.

---

## The problem

Prediction markets on Solana are built for traders — order books, charts, positions, leverage. The format that actually brought event betting to a mass audience is the **pool**: one fixed entry, a set of picks, a shared prize. It's simple to understand, cheap to play, and social by default.

That format barely exists on-chain. Where it does, it's custodial, takes a rake on losing tickets, or hides the rules in a backend. PoolShare brings it on-chain with the rules written down and enforced by a program.

---

## The product

**Create.** A host picks 2–8 live PREDICT markets, sets one entry fee, a participant cap and a deadline. Hosting requires a one-time **2 USDC lifetime pass**. Creators cannot enter their own pools.

**Join.** A player pays the fixed fee and calls YES/NO on every leg. The ticket is stored on-chain as a bitmap and is immutable once submitted. One ticket per wallet.

**Win.** Only a perfect ticket wins. Perfect tickets split the pot equally after a **5% success fee**, split 50/50 between the host and the platform. If no ticket is perfect, every entry is refunded whole and no fee is charged.

**Share.** Referral links, a 1200×630 share card for X and Telegram, and a copy-a-friend's-ticket link (`?picks=`) that pre-fills their exact picks.

**Compete.** A leaderboard ranks hosts by earnings and players by perfect-ticket wins.

The app is explicit about state: the header switches between **Live** (devnet program, real wallets) and **Demo** (local fixtures), and pool cards say `Demo escrow` when a pool is simulated. Nothing pretends a local mutation is a transaction.

---

## The rules, precisely

```text
if perfect_tickets > 0:
    fee            = gross_pool * 5%
    net            = gross_pool - fee
    payout         = net / perfect_tickets        (dust to the last claimer)
    creator_share  = fee * 50%                    (paid to the host)
    platform_share = fee - creator_share

if perfect_tickets == 0:
    payout = entry_fee                            (full refund, no fee)
```

- All money is `bigint` base units end to end. No floating point touches a balance.
- The fee exists only in split mode; refunds are always whole.
- Fee, creator split and treasury are **snapshotted into each pool at creation**, so a later config change never alters a pool that already has entries.
- Lifecycle: `OPEN → LOCKED → RESOLVING → SETTLED`, plus `CANCELLED`. Terminal states never reopen. Status is derived from the clock, entries and resolved legs — not trusted from a mutable field.

**Guards enforced on-chain:**

- One ticket per wallet per pool (PDA marker).
- Entry closes before the earliest leg ends.
- A creator cannot include a market they are allowed to resolve.
- Picks are immutable once submitted.
- No admin instruction can set an outcome or move user funds.

---

## Why Solana

- **Escrow without a custodian.** Entry fees sit in a program-owned PDA vault, not a developer wallet. Settlement is permissionless.
- **Consumer-sized tickets.** A $1–$25 pick'em pool only works when a transaction costs cents.
- **Composable markets.** The legs are real prediction markets. PoolShare doesn't recreate venue mechanics — it composes them.
- **Transparent outcomes.** Results are read from the venue's on-chain market account, not entered by an administrator.

---

## PREDICT integration

Live mode reads the PREDICT pm-AMM program on devnet and computes implied YES probability from on-chain reserves the same way the swap path does:

```
L_eff = L_0 · sqrt(T − t)
P(YES) = Φ((y − x) / L_eff)
```

Stored reserves alone over-promise on an idle market, so reserves are rescaled to now before pricing. Discovery currently returns **2,300+ markets, ~300 open**, and the creator's picker shows live probabilities next to each leg.

PoolShare does not reimplement prediction markets. It reads them, composes them, and settles against them.

---

## What is actually live

| Piece | State |
|---|---|
| Settlement core: integer money, ticket evaluation, equal split, success fee, refunds, dust sweep | Done — **52 TS tests** |
| Anchor escrow program (`onchain/`) | **Deployed to devnet**, 415 KB, 13 instructions, **23 Rust tests** |
| Config, host passes, success-fee split | **Live on devnet**: 2 USDC pass, config initialized, host pass issued |
| On-chain create → join → record → finalize → claim | **Verified end to end** (pool `5d5y…8XdH`, 3.8 USDC payout) |
| Collateral pinning | On-chain whitelist of mainnet + devnet USDC |
| Transaction confirmation | HTTP status polling — no WebSocket dependency |
| On-chain actions wired into the UI | Live mode signs with the connected wallet; demo mode is local |
| PREDICT market reads | Live on public devnet |
| Wallet | Phantom adapter, plus in-app browser deep link for mobile |

Program (devnet): `2F6Q2ubyr6a2cKdRRTUr36MAtzC7ikXfpfz5eUqzZSTa`

---

## The escrow program

`onchain/programs/poolshare` implements 13 instructions:

- `initialize_config` / `update_config` — admin-mutable fee, split, pass price, treasury, pause, admin rotation
- `purchase_creator_pass` / `grant_creator` / `revoke_creator` — lifetime host access
- `create_pool` — requires an active pass, validates legs against the PREDICT accounts, snapshots fee terms, stores the vault PDA
- `join_pool` — transfers the entry fee, writes an immutable bitmap ticket; the creator is rejected
- `lock_pool` / `cancel_pool` / `refund_stale`
- `record_outcome` — permissionless; reads `resolved` and `winning_side` from the PREDICT account
- `finalize_tickets` — batched, permissionless winner count
- `claim` — equal split after the success fee, host/platform shares, refunds, and the final-claimer dust sweep

---

## Trust model

PREDICT resolves markets with a **single authority key** — there is no oracle yet. PoolShare verifies outcomes by reading the PREDICT market account directly:

- account owner is the PREDICT program,
- account key and market id match the leg declared at pool creation,
- `resolved == true`,
- `winning_side` is 1 (YES) or 2 (NO).

No frontend or admin can inject a result. But PoolShare **inherits PREDICT's resolution assumption** — it neither adds nor removes trust. We don't call it trustless, and the program is unaudited. The path to removing the assumption is an oracle adapter plus a dispute window.

A second guard matters: because the PREDICT market creator resolves, a PoolShare creator could otherwise rig their own legs. Pool creation rejects any market whose authority is the pool creator.

---

## Stack

React 19 · TypeScript · Vite · Tailwind 4 · TanStack Query · Zustand · Solana wallet adapter · `@pm-amm/sdk` · Anchor 0.31 · OrbitFlare RPC behind a server-side proxy.

```
src/core/        pure domain: money, bitmap, settlement, lifecycle, validation (+ tests)
src/protocol/    venue adapters: PREDICT reads and market-state math
src/data/        demo repository, seeded scenarios, derived pool views
src/components/  design system, pool/ticket/market components
src/pages/       Landing, Browse, Create, Pool, Join, My Pools, Results, Rules, Leaderboard
onchain/         Anchor escrow program, spec, IDL
api/rpc.js       server-side OrbitFlare proxy (license key never in the bundle)
```

---

## What's next

- **Trade your view:** real pm-AMM swaps beside each leg, plus optional creator-seeded liquidity, so the pool deepens the venue instead of only reading it.
- **Oracle adapter + dispute window** to replace the authority-resolved outcome.
- **Creator analytics** and a curated featured list.
- Mainnet deploy: the client is cluster-aware and the program whitelists both USDC mints. Remaining work is funding the deployer, deploying, and moving upgrade authority to a multisig — plus an audit and legal review.

---

## Links

- Live demo: https://poolshare-gules.vercel.app/
- Repo: https://github.com/ndiuel/poolshare
