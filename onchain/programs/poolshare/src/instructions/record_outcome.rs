use anchor_lang::prelude::*;

use crate::errors::PoolError;
use crate::predict;
use crate::state::*;

#[derive(Accounts)]
pub struct RecordOutcome<'info> {
    #[account(
        mut,
        seeds = [POOL_SEED, pool.creator.as_ref(), &pool.pool_id.to_le_bytes()],
        bump = pool.bump,
    )]
    pub pool: Box<Account<'info, Pool>>,

    /// CHECK: Verified in the handler as a PREDICT `Market` account: owned by
    /// PREDICT_PROGRAM_ID, matching this leg's declared key and market id.
    pub market: UncheckedAccount<'info>,
}

pub fn handler(ctx: Context<RecordOutcome>, leg_index: u8) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let pool = &mut ctx.accounts.pool;

    require!(!pool.is_terminal(), PoolError::PoolTerminal);
    require!(
        (leg_index as usize) < pool.leg_count as usize,
        PoolError::LegIndexOutOfRange
    );

    let leg = pool.legs[leg_index as usize];
    require!(
        leg.outcome == OUTCOME_UNRESOLVED,
        PoolError::OutcomeAlreadyRecorded
    );

    let market_info = ctx.accounts.market.to_account_info();
    let data = market_info.try_borrow_data()?;
    let market = predict::verify_market_account(
        market_info.owner,
        market_info.key,
        &leg.market,
        leg.market_id,
        &data,
    )
    .map_err(PoolError::from)?;
    drop(data);

    let outcome = predict::validate_resolution(&market, leg.end_ts, now)
        .map_err(PoolError::from)?;

    pool.legs[leg_index as usize].outcome = outcome;
    pool.resolved_legs = pool
        .resolved_legs
        .checked_add(1)
        .ok_or(PoolError::MathOverflow)?;
    if pool.status == STATUS_OPEN {
        pool.status = STATUS_LOCKED;
    }
    pool.status = STATUS_RESOLVING;

    Ok(())
}
