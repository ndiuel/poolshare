use anchor_lang::prelude::*;

use crate::errors::PoolError;
use crate::state::*;

#[derive(Accounts)]
pub struct CancelPool<'info> {
    #[account(
        mut,
        has_one = creator @ PoolError::Unauthorized,
        seeds = [POOL_SEED, pool.creator.as_ref(), &pool.pool_id.to_le_bytes()],
        bump = pool.bump,
    )]
    pub pool: Box<Account<'info, Pool>>,

    pub creator: Signer<'info>,
}

pub fn handler(ctx: Context<CancelPool>) -> Result<()> {
    let pool = &mut ctx.accounts.pool;

    require!(pool.status == STATUS_OPEN, PoolError::PoolNotOpen);
    require!(!pool.cancelled, PoolError::PoolAlreadyCancelled);

    pool.cancelled = true;
    pool.status = STATUS_CANCELLED;
    Ok(())
}
