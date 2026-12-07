# PoolShare

**Pick every outcome. Share the pool.**

PoolShare is a social prediction pool for Solana. A pool is a parlay of 2–8 binary
prediction markets. Every participant pays one fixed entry fee and calls YES or NO on
every leg. Tickets that call **all** legs correctly split the pot equally, after a 5%
success fee that is split between the host and the platform. If nobody is perfect,
every entry is refunded in full and no fee is taken. No odds, no leverage, no fee on
entries.

Built for the **Solana Perps & Prediction Markets** hackathon.

---

## What works today

| Area | Status |
|---|---|
| Settlement core (integer money, ticket evaluation, equal split, success fee, refunds, dust sweep) | **Done**, 52 unit tests |
| Product UI (Landing, Browse, Create, Pool, Join, My Pools, Results, Rules, Leaderboard) | **Done**, responsive |
| Demo mode with 8 seeded scenarios (one winner, split, no winner, resolving, full, locked, cancelled) | **Done** |
| Live PREDICT devnet markets + probabilities from on-chain reserves | **Done** (2,300+ markets, ~300 open at time of writing) |
| Wallet connect (Phantom), demo identity fallback | **Done** |
| OrbitFlare JSON-RPC via a server-side proxy (key never in the bundle) | **Done** |
| Anchor escrow program (`onchain/`) | **Deployed to devnet** (`2F6Q…ZSTa`), 415 KB, 23 Rust tests |
| Config + host passes + success-fee split | **Live on devnet**; 2 USDC pass, config initialized, host pass granted |
| On-chain create + join + record + finalize + claim | **Verified end to end** on devnet (pool `5d5y…8XdH`, 3.8 USDC payout) |
| On-chain create/join/claim wired into the UI | **Done** in live mode (Phantom-signed); demo mode stays local |

The app is honest about the boundary: the demo bar says when escrow is simulated, and
the pool cards say `Demo escrow`. Nothing pretends a local mutation is a transaction.

---

## Why it belongs on Solana

- **Escrow without a custodian.** Entry fees sit in a program-owned PDA vault, not in a
  developer wallet. Settlement is permissionless.
- **Cheap, fast tickets.** A pick'em pool is a consumer product; a $1 entry only works
  when the transaction costs cents.
- **Composable markets.** The legs are real prediction markets. PoolShare does not
  recreate market mechanics; it composes them.
- **Transparent outcomes.** Results are read from the venue's on-chain market account,
  not typed in by an administrator.

---

## The rules, precisely

```text
if perfect_tickets > 0:
    fee  = gross_pool * 5%
    net  = gross_pool - fee
    payout = net / perfect_tickets          (remainder to the last claimer)
    creator_share = fee * 50%               (paid to the host)
    platform_share = fee - creator_share

if perfect_tickets == 0:
    payout = entry_fee                      (every entry refunded, no fee)
```

Money is `bigint` base units end to end. No floating point touches a balance. The final
claim sweeps integer-division dust. The fee is charged only in split mode; a refund is
always whole. The creator share, fee and treasury are snapshotted into the pool at
creation, so a later config change never touches a pool that already has entries.

Lifecycle: `OPEN → LOCKED → RESOLVING → SETTLED`, plus `CANCELLED`. Terminal states never
reopen. Status is derived from the clock, entries and resolved legs, not trusted from a
mutable field.

Guards:

- one ticket per wallet per pool (PDA marker),
- entry closes before the earliest leg ends,
- a creator may not include a market they are allowed to resolve,
- picks are immutable once submitted,
- no admin instruction can set an outcome or move funds.

---

## Trust model (read this before judging the word “trustless”)

PREDICT resolves its markets with a **single authority key**. There is no oracle yet.
PoolShare verifies outcomes by reading the PREDICT market account directly:

- account owner is the PREDICT program,
- account key and market id match the leg declared at pool creation,
- `resolved == true`,
- `winning_side` is 1 (YES) or 2 (NO).

No frontend or administrator can inject a result. But PoolShare **inherits PREDICT's
resolution assumption**; it neither adds nor removes trust. We do not call this
trustless, and the program is unaudited. The path to removing that assumption is an
oracle adapter plus a dispute window, which is future work.

A second guard matters: because the PREDICT market creator resolves, a PoolShare creator
could otherwise create and rig their own legs. Pool creation rejects any market whose
authority is the pool creator.

---

## Live venue integration

`src/protocol/predict.ts` reads the PREDICT pm-AMM program on devnet:

```
Program   GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y
Collateral 3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ (mUSDC, 6 decimals)
```

Probabilities are computed the way the swap path does it: reserves are rescaled from
`lastAccrualTs` to now using `L_eff = L_0 · sqrt(T − t)`, then
`P(YES) = Φ((y − x) / L_eff)`. Stored reserves alone over-promise on an idle market.

The free OrbitFlare plan aborts large `getProgramAccounts` scans, so market
**discovery** and escrow reads use a dedicated endpoint (public devnet by default)
while wallet balances and signed sends go through OrbitFlare. Set
`VITE_DISCOVERY_RPC` to move discovery too.

---

## Running it

```bash
npm install
cp .env.example .env.local   # optional; public devnet works with no env
npm run dev                  # http://localhost:5173 (also binds 0.0.0.0)
```

```bash
npm test                     # 52 settlement/core tests
npm run typecheck
npm run build
```

Environment (`.env.local`, gitignored):

```bash
VITE_CLUSTER=devnet
VITE_RPC_URL=https://devnet.rpc.orbitflare.com
ORBIT_API_KEY=...            # server-only license key, no VITE_ prefix
RPC_UPSTREAM=https://devnet.rpc.orbitflare.com
VITE_DISCOVERY_RPC=https://api.devnet.solana.com   # optional
VITE_POOLSHARE_PROGRAM_ID=2F6Q2ubyr6a2cKdRRTUr36MAtzC7ikXfpfz5eUqzZSTa
```

The browser calls `/api/rpc`. Locally a Vite middleware proxies it; in production
`api/rpc.js` (Vercel) does the same, injecting the license key server-side. This keeps
the key out of the client bundle and avoids the endpoint's missing CORS headers.

### Deploying to Vercel

1. Import the GitHub repo. Vercel detects Vite; build is `npm run build`, output `dist`.
2. In **Project → Settings → Environment Variables**, add:

   | Name | Value | Scope |
   |---|---|---|
   | `VITE_CLUSTER` | `devnet` | Production, Preview |
   | `VITE_RPC_URL` | `https://devnet.rpc.orbitflare.com` | Production, Preview |
   | `VITE_POOLSHARE_PROGRAM_ID` | `2F6Q…ZSTa` | Production, Preview |
   | `VITE_DISCOVERY_RPC` | `https://api.devnet.solana.com` | Production, Preview |
   | `ORBIT_API_KEY` | your OrbitFlare license key | Production, Preview |
   | `RPC_UPSTREAM` | `https://devnet.rpc.orbitflare.com` | Production, Preview |

3. Redeploy. `VITE_*` values are baked into the static bundle at build time, so changing
   one requires a new deployment. `ORBIT_API_KEY` is read only by `api/rpc.js` at
   request time and never reaches the browser.

`vercel.json` rewrites the app routes to `index.html`, so a direct link to
`/pools/<id>/results` works. `/api/rpc` is left to the serverless function.

---

## Architecture

```
src/core/           pure domain: money, bitmap, settlement, lifecycle, validation (+ tests)
src/protocol/       venue adapters: PREDICT reads + market state math
src/data/           demo repository (localStorage), seeded scenarios, derived pool views
src/components/     design system and pool/ticket/market components
src/pages/          Landing, Browse, Create, Pool, Join, My Pools, Results, Rules
src/wallet/         Phantom adapter, active-wallet identity
onchain/            Anchor escrow program (Rust), spec, README
api/rpc.js          server-side OrbitFlare proxy
```

State: TanStack Query for venue and chain reads, Zustand for the demo repository and
settings. Money is never a `number`.

Switch the header to **Live** to use the deployed program: it reads `Config`, pools and
tickets from devnet, and signs `create_pool`, `join_pool`, `purchase_creator_pass`,
`record_outcome`, `finalize_tickets` and `claim` with the connected wallet. **Demo** mode
is the local fixture walkthrough.

---

## The escrow program

`onchain/programs/poolshare` implements 13 instructions:

- `initialize_config` / `update_config` — admin-mutable fee, split, pass price, treasury,
  pause and admin rotation; emits `ConfigUpdated`,
- `purchase_creator_pass` / `grant_creator` / `revoke_creator` — lifetime host access,
- `create_pool` — requires an active pass, validates legs against the PREDICT accounts,
  snapshots the fee terms and stores the vault PDA,
- `join_pool` — transfers the entry fee, writes an immutable bitmap ticket; the creator
  cannot join,
- `lock_pool` / `cancel_pool` / `refund_stale`,
- `record_outcome` — permissionless, reads `resolved` + `winning_side` from the PREDICT
  account,
- `finalize_tickets` — batched, permissionless winner count,
- `claim` — equal split after the success fee, host/platform shares, refunds and the
  final-claimer dust sweep.

See `onchain/README.md` for account layouts, offsets and deploy steps. The generated
IDL is at `onchain/idl/poolshare.json`; `scripts/validate-idl.cjs` checks it against the
Rust sizes (Pool 1107, Ticket 100, EntryMarker 73, Config 87, CreatorPass 50 bytes).
Program id: `2F6Q2ubyr6a2cKdRRTUr36MAtzC7ikXfpfz5eUqzZSTa` — **deployed on devnet**.
The config is initialized (5% fee, 50/50 split, 2 USDC pass) and a host pass is
granted. A full lifecycle was verified on devnet in pool
`5d5yZ4aVt7bKhx8ajYv9JdiB6PMJuEPuLmj32PqE8XdH`: four tickets, two resolved legs,
finalize, one perfect ticket, and a 3.8 USDC claim.

---

## Mainnet readiness

The client is cluster-aware: `VITE_CLUSTER=mainnet-beta` moves the wallet, RPC,
USDC mint and explorer links together. Two things must happen before real funds:

1. **Deploy the escrow program to mainnet.** Only the devnet deployment
   (`2F6Q2ubyr6a2cKdRRTUr36MAtzC7ikXfpfz5eUqzZSTa`) exists today. The program
   whitelists mainnet and devnet USDC in `mints.rs`, so the same binary pins the
   right mint on both clusters. Initialize `Config` with a multisig treasury and
   a multisig admin.
2. **Have a live venue.** PREDICT is deployed at the same address on mainnet.
   As of 3 Dec 2026 it has 13 markets and **2 open** (`SOL +5% / -5% by Dec 4
   16:00 UTC`). That is enough to create a real pool, though the board is sparse
   until PREDICT opens more.

Run `node scripts/mainnet-preflight.cjs` before deploying. It checks the
cluster, program, USDC mint, deployer balance and live market count. The
deployer currently has **0 mainnet SOL**, so it must be funded first. To deploy:

```
SOLANA_URL=https://api.mainnet-beta.solana.com CONFIRM_MAINNET=yes \
  wsl bash scripts/wsl-deploy.sh
```

Then initialize `Config`, move the program upgrade authority to a multisig, and
set the client's `VITE_CLUSTER`, mainnet RPC and program id.

Changing the collateral later is a code change to `mints.rs`, not a config edit.

Production also needs an audit, a paid RPC that allows `getProgramAccounts`
scans (the free tier aborts them), and a legal review of real-money prediction
pools in the jurisdictions you serve.

---

## Known limitations

- On-chain escrow is live on devnet. **Demo mode** is a local simulation with fixture
  markets; **Live mode** reads PREDICT and the escrow program, and signs create / join /
  claim transactions with the connected wallet.
- PREDICT resolution is authority-controlled (above).
- The escrow program is unaudited. The host pass and fee config are admin-mutable; each
  pool snapshots its terms at creation.
- The free RPC tier is rate-limited; the app batches reads and polls slowly.

---

## Tests

```
src/core/*.test.ts   52 passing
onchain/.../settlement.rs   Rust unit tests for bitmap scoring and payout math
onchain/.../predict.rs      Rust unit tests for the PREDICT byte parser
```

The settlement tests cover: exact decimal parsing, rejection of excess precision,
bitmap round-trips, all-or-nothing tickets, equal splits, division dust, no-winner
refunds, conservation of the vault, lifecycle transitions and pool validation.
