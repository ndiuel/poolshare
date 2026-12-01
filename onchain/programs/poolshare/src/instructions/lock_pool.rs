use anchor_lang::prelude::*;

use crate::errors::PoolError;
use crate::state::*;

#[derive(Accounts)]
pub struct LockPool<'info> {
    #[account(
        mut,
        seeds = [POOL_SEED, pool.creator.as_ref(), &pool.pool_id.to_le_bytes()],
        bump = pool.bump,
    )]
    pub pool: Box<Account<'info, Pool>>,
}

pub fn handler(ctx: Context<LockPool>) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let pool = &mut ctx.accounts.pool;

    require!(pool.status == STATUS_OPEN, PoolError::PoolNotOpen);
    require!(
        now >= pool.entry_deadline || pool.ticket_count >= pool.max_participants as u32,
        PoolError::PoolNotLockable
    );

    pool.status = STATUS_LOCKED;
    Ok(())
}
