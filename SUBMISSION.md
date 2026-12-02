# PoolShare — submission

## One line

A social pick'em pool for prediction markets: pick YES or NO on every leg of a parlay,
and the tickets that call them all split the pot. No odds. Winners pay a 5% success fee,
split with the host; refunds are whole.

## The problem

Prediction markets on Solana are built for traders: order books, charts, positions.
The format that actually brought event betting to a mass audience is the **pool** — a
fixed entry, a set of picks, and a shared prize. That format barely exists on-chain,
and where it does it is custodial or takes a rake.

## The product

- **Create** a pool from 2–8 real binary markets, set one entry fee, a participant cap
  and an entry deadline. Creators need a lifetime host pass; they cannot enter their own
  pools.
- **Join** by paying the fixed fee and calling YES/NO on every leg. The ticket is a
  bitmap and is immutable once submitted. One ticket per wallet.
- **Win** only by calling every leg. Perfect tickets split the pot equally, after a 5%
  success fee that is split between the host and the platform.
- **Refund** if nobody is perfect: every entry goes back in full, with no fee.
- **No fee** on entries, losing tickets or refunds. Winners pay a 5% success fee, split
  50/50 with the host. The fee is charged only when at least one perfect ticket exists.

The rules are enforced by the settlement core (`src/core`) and, for the escrow, by the
Anchor program in `onchain/`.

## Why Solana

- Non-custodial escrow in a PDA vault; settlement is permissionless.
- A consumer product with $1–$25 entries only works when transactions cost cents.
- The legs are composable on-chain markets, not a walled garden.

## PREDICT integration

Live mode reads the PREDICT pm-AMM program on devnet and computes the implied YES
probability from on-chain reserves (`L_eff = L_0·sqrt(T−t)`, `P = Φ((y−x)/L_eff)`).
Market discovery currently returns ~180 live markets. The pool creator picks from those
real markets; the UI shows live probabilities next to each leg.

The product does not reimplement prediction markets. PREDICT is the venue; PoolShare is
the social layer that composes its markets into pools.

## Hosts and config

Host passes are a one-time 20 USDC lifetime pass. Hosts choose the markets, set the
terms and earn 50% of the 5% success fee; they cannot enter their own pools.

The program admin can change the success fee, the creator split, the pass price, the
treasury, pause new pool creation and rotate the admin at any time. Each pool snapshots
its fee terms and treasury at creation, so a later change cannot alter a pool that
already has entries. Outcomes are never admin-controlled.

## What is actually on-chain

| Piece | State |
|---|---|
| Settlement math, ticket evaluation, equal split, success fee, dust sweep | Implemented, 52 TS tests + 22 Rust tests |
| Anchor escrow program (`onchain/`) | Deployed to devnet, 415 KB, 13 instructions, 22 Rust tests |
| Config + host passes + success-fee split | Live on devnet; config initialized, host pass granted |
| On-chain create + join | Verified end to end (pool `3PXW…fmhZ`) |
| On-chain create/join/claim wired into the UI | Live mode signs with the connected wallet; demo mode is local |
| Host pass gate + on-chain resolution controls | Wired (purchase, record, finalize, lock) |
| PREDICT market reads | Live, via OrbitFlare JSON-RPC proxy |
| Wallet | Phantom adapter; demo identity for the walkthrough |

We are explicit in the UI: the demo bar says when escrow is simulated, and pool cards
say `Demo escrow`. Nothing pretends a local mutation is a transaction.

## Trust model

PREDICT resolves markets with a single authority key. PoolShare verifies the outcome by
reading the PREDICT market account on-chain: owner, key, market id, `resolved`,
`winning_side`. No admin or frontend can inject a result. But we inherit PREDICT's
resolution assumption and do not call it trustless. The program is unaudited.

Pool creation also rejects a market whose authority is the pool creator, so a creator
cannot rig their own legs.

## Built during the hackathon

Everything in this repository: the product, the settlement core and tests, the PREDICT
adapter, the demo scenarios, the design system, and the Anchor program.

## Stack

React 19 · TypeScript · Vite · Tailwind 4 · TanStack Query · Zustand · Solana wallet
adapter · `@pm-amm/sdk` · Anchor 0.31 · OrbitFlare RPC (server-side proxy).

## Links

- Live demo: _add deployed URL_
- Repo: _add GitHub URL_
- Program (devnet): `2F6Q2ubyr6a2cKdRRTUr36MAtzC7ikXfpfz5eUqzZSTa`
- Verified create + join pool: `3PXWYMptSUM2eaoaCAzqJec9appM3MJTUb8TPGLNfmhZ`

## What's next

- Add real pm-AMM swaps beside each leg ("trade your view") and optional creator-seeded
  liquidity, so the pool deepens the venue instead of only reading it.
- Replace the authority-resolved outcome with an oracle adapter and a dispute window.
- A creator analytics page and a curated featured list.
