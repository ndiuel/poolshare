use anchor_lang::prelude::*;

use crate::errors::PoolError;
use crate::state::*;

#[derive(Accounts)]
pub struct RefundStale<'info> {
    #[account(
        mut,
        seeds = [POOL_SEED, pool.creator.as_ref(), &pool.pool_id.to_le_bytes()],
        bump = pool.bump,
    )]
    pub pool: Box<Account<'info, Pool>>,
}

pub fn handler(ctx: Context<RefundStale>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let pool = &mut ctx.accounts.pool;

    require!(!pool.is_terminal(), PoolError::PoolTerminal);
    require!(!pool.cancelled, PoolError::PoolAlreadyCancelled);
    // A fully resolved pool must be settled, not refunded: cancelling here would
    // rob the perfect tickets of the pot after a keeper delay.
    require!(
        pool.resolved_legs < pool.leg_count,
        PoolError::AllLegsResolved
    );

    let mut last_leg_end = 0i64;
    for index in 0..pool.leg_count as usize {
        last_leg_end = last_leg_end.max(pool.legs[index].end_ts);
    }

    let stale_after = last_leg_end
        .checked_add(STALE_GRACE_SECONDS)
        .ok_or(PoolError::MathOverflow)?;
    require!(now > stale_after, PoolError::NotStale);

    pool.cancelled = true;
    pool.status = STATUS_CANCELLED;
    Ok(())
}
