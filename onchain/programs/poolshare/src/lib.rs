//! PoolShare — pari-mutuel prediction pools settled by PREDICT pm-AMM markets.
//!
//! A pool escrows a fixed entry fee per participant. Each ticket is a bitmap of
//! YES/NO picks over 2..=8 PREDICT markets. If any ticket matches every resolved
//! leg, the vault is split equally between the perfect tickets; otherwise every
//! participant is refunded. Outcomes are read from PREDICT market accounts and
//! never supplied by a caller.

use anchor_lang::prelude::*;

pub mod errors;
pub mod instructions;
pub mod predict;
pub mod settlement;
pub mod state;

pub use errors::PoolError;
// Re-export the whole instruction module: the `#[program]` macro resolves the
// generated `__client_accounts_*` helpers at the crate root, not just the structs.
pub use instructions::*;
pub use state::*;

declare_id!("2F6Q2ubyr6a2cKdRRTUr36MAtzC7ikXfpfz5eUqzZSTa");

#[program]
pub mod poolshare {
    use super::*;

    #[allow(clippy::too_many_arguments)]
    pub fn create_pool(
        ctx: Context<CreatePool>,
        pool_id: u64,
        name: String,
        description: String,
        entry_fee: u64,
        max_participants: u16,
        entry_deadline: i64,
        legs: Vec<LegInput>,
    ) -> Result<()> {
        instructions::create_pool::handler(
            ctx,
            pool_id,
            name,
            description,
            entry_fee,
            max_participants,
            entry_deadline,
            legs,
        )
    }

    pub fn join_pool(ctx: Context<JoinPool>, picks: u32) -> Result<()> {
        instructions::join_pool::handler(ctx, picks)
    }

    pub fn lock_pool(ctx: Context<LockPool>) -> Result<()> {
        instructions::lock_pool::handler(ctx)
    }

    pub fn record_outcome(ctx: Context<RecordOutcome>, leg_index: u8) -> Result<()> {
        instructions::record_outcome::handler(ctx, leg_index)
    }

    pub fn finalize_tickets(ctx: Context<FinalizeTickets>) -> Result<()> {
        instructions::finalize_tickets::handler(ctx)
    }

    pub fn claim(ctx: Context<Claim>) -> Result<()> {
        instructions::claim::handler(ctx)
    }

    pub fn cancel_pool(ctx: Context<CancelPool>) -> Result<()> {
        instructions::cancel_pool::handler(ctx)
    }

    pub fn refund_stale(ctx: Context<RefundStale>) -> Result<()> {
        instructions::refund_stale::handler(ctx)
    }
}
