# 90-second demo script

Record at 1440×900, light mode off (the app is dark by design).

## 0:00 — Hook

> "Prediction markets on Solana are built like trading terminals. But the format that
> made event betting mainstream is the pool: pick every outcome, and the perfect
> tickets share the pot."

Show the Discover hero. Let the lime headline breathe.

## 0:12 — The pitch

> "PoolShare is a parlay for prediction markets. One entry fee, four or five calls, and
> a shared pot. No odds; winners pay a 5% success fee split with the host, and if nobody
> is perfect, everyone is refunded in full."

Hover the featured pool. Point at the pot, the entry, the legs.

## 0:25 — Join flow

Click **Join**. Pick favourites, then change one leg by hand.

> "Every participant has their own ticket. Pick YES or NO on every leg. Once it lands,
> it is immutable — one ticket per wallet."

Open **Review ticket**, show the summary, confirm. Land on the pool detail with the
ticket visible.

## 0:40 — The settlement story

Open **Perfect Split** (settled) and show the results page.

> "Three perfect tickets split the pot after the five percent success fee. The arithmetic
> is on the page: gross pot, fee, host share, platform share, net to winners, rounding
> remainder. The vault ends at exactly zero."

Then open **Nobody's Perfect**.

> "When nobody calls every leg, every entry is refunded in full. No success fee, no
> house, no funds kept."

## 0:52 — Live settlement proof

Open the settled **E2E Lifecycle** pool in Live mode. Point at the four tickets covering
all four pick combinations, the one winning ticket, and the 3.8 USDC payout.

> "This is the same flow on devnet: create, join, record both outcomes, finalize and
> claim. The winner received 3.8 USDC from the vault after the success fee."

## 0:55 — Live venue

Switch the header to **Live**. Scroll to the live venue section.

> "These are real PREDICT devnet markets. The probability comes from the pm-AMM's
> on-chain reserves — not a fixture. Market discovery uses a dedicated public endpoint,
> and OrbitFlare powers the wallet and signed sends through a server-side proxy, so the
> license key never ships in the bundle."

Click **Use in a pool** on a live market, show the Create flow prefilled with that real
market.

## 1:12 — On-chain

Open the program folder in the editor, or show the README.

> "The escrow is an Anchor program. Pools and tickets are PDAs, the vault is a token
> account owned by the pool, outcomes are read from the PREDICT account — never typed
> in by an admin — and finalization is a permissionless batch over frozen tickets.
> Twenty-three Rust tests and fifty-two TypeScript tests cover the money paths."

Show the settlement test names.

## 1:25 — Close

> "PoolShare turns prediction markets into a game people already understand: a pick'em
> pool. Pick every outcome. Share the pool."

End on the Discover page.

---

## Judge Q&A crib

**Is this just gambling?** It is a skill contest with fixed entries and equal payouts;
there is no house and no odds. The only fee is a 5% success fee on winnings, split with
the host, and refunds are whole. The format is the survivor/pick'em pool.

**Why not just trade on PREDICT?** Trading is a different audience. Pools are social and
bounded: you know the fee, the pot and the deadline. The AMM supplies the prices and the
markets.

**What stops a creator from rigging it?** The creator cannot include a market they are
allowed to resolve. Outcomes come from the venue account, not from a form.

**Is resolution trustless?** No — PREDICT's authority resolves. We verify the on-chain
result and inherit that assumption. The README says so.

**What happens if a market never resolves?** A permissionless stale refund opens 30 days
after the last leg was due.

**Where does the money live?** A PDA vault owned by the pool, never a developer wallet.
