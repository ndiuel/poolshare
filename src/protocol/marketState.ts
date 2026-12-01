import type { MarketAccount } from '@pm-amm/sdk';
import { capitalPhi, i80f48ToNumber } from '@pm-amm/sdk/math';

export interface PredictMarketState {
  price: number;
  secondsLeft: number;
  expired: boolean;
  resolved: boolean;
  winner: 'yes' | 'no' | null;
}

/**
 * The market as the program would see it now (post-accrual). Reserves are stored
 * at `lastAccrualTs`; quoting them directly against today's L_eff over-promises,
 * so we rescale exactly the way the on-chain swap does.
 *
 * Copied from the PREDICT helper kit (MIT), trimmed to what the UI reads.
 */
export function predictMarketState(
  market: MarketAccount,
  now = Math.floor(Date.now() / 1000),
): PredictMarketState {
  const endTs = market.endTs.toNumber();
  const lZero = i80f48ToNumber(market.lZero);
  const secondsLeft = Math.max(endTs - now, 0);
  const lEff = lZero * Math.sqrt(Math.max(endTs - now, 1));
  const lLast = lZero * Math.sqrt(Math.max(endTs - market.lastAccrualTs.toNumber(), 1));
  const scale = lLast > 0 ? lEff / lLast : 0;
  const x = i80f48ToNumber(market.reserveYes) * scale;
  const y = i80f48ToNumber(market.reserveNo) * scale;
  const winner = market.winningSide === 1 ? 'yes' : market.winningSide === 2 ? 'no' : null;
  const price = winner ? (winner === 'yes' ? 1 : 0) : lEff > 0 ? capitalPhi((y - x) / lEff) : 0.5;

  return { price, secondsLeft, expired: secondsLeft === 0, resolved: market.resolved, winner };
}
