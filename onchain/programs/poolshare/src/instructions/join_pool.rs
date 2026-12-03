use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::errors::PoolError;
use crate::settlement;
use crate::state::*;

#[derive(Accounts)]
pub struct JoinPool<'info> {
    #[account(mut)]
    pub participant: Signer<'info>,

    #[account(
        mut,
        seeds = [POOL_SEED, pool.creator.as_ref(), &pool.pool_id.to_le_bytes()],
        bump = pool.bump,
    )]
    pub pool: Box<Account<'info, Pool>>,

    #[account(
        init,
        payer = participant,
        space = Ticket::SPACE,
        seeds = [TICKET_SEED, pool.key().as_ref(), &pool.ticket_count.to_le_bytes()],
        bump,
    )]
    pub ticket: Account<'info, Ticket>,

    #[account(
        init,
        payer = participant,
        space = EntryMarker::SPACE,
        seeds = [ENTRY_SEED, pool.key().as_ref(), participant.key().as_ref()],
        bump,
    )]
    pub entry: Account<'info, EntryMarker>,

    #[account(
        mut,
        associated_token::mint = pool.collateral_mint,
        associated_token::authority = participant,
    )]
    pub participant_token_account: Account<'info, TokenAccount>,

    #[account(
        mut,
        address = pool.vault,
        associated_token::mint = pool.collateral_mint,
        associated_token::authority = pool,
    )]
    pub vault: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<JoinPool>, picks: u32) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;

    let pool_key = ctx.accounts.pool.key();
    let pool = &ctx.accounts.pool;

    require!(
        crate::mints::is_supported_collateral(&pool.collateral_mint),
        PoolError::UnsupportedCollateralMint
    );

    require_keys_neq!(
        ctx.accounts.participant.key(),
        pool.creator,
        PoolError::CreatorCannotJoin
    );

    require!(pool.status == STATUS_OPEN, PoolError::PoolNotOpen);
    require!(now < pool.entry_deadline, PoolError::EntryClosed);
    require!(
        pool.ticket_count < pool.max_participants as u32,
        PoolError::PoolFull
    );
    require!(
        settlement::picks_within_legs(picks, pool.leg_count),
        PoolError::InvalidPicks
    );

    let index = pool.ticket_count;
    let entry_fee = pool.entry_fee;
    let max_participants = pool.max_participants as u32;

    token::transfer(
        CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.participant_token_account.to_account_info(),
                to: ctx.accounts.vault.to_account_info(),
                authority: ctx.accounts.participant.to_account_info(),
            },
        ),
        entry_fee,
    )?;

    let ticket = &mut ctx.accounts.ticket;
    ticket.pool = pool_key;
    ticket.wallet = ctx.accounts.participant.key();
    ticket.index = index;
    ticket.entry_amount = entry_fee;
    ticket.picks = picks;
    ticket.created_at = now;
    ticket.claimed = false;
    ticket.finalized = false;
    ticket.is_winner = false;
    ticket.bump = ctx.bumps.ticket;

    let entry = &mut ctx.accounts.entry;
    entry.pool = pool_key;
    entry.wallet = ctx.accounts.participant.key();
    entry.bump = ctx.bumps.entry;

    let pool = &mut ctx.accounts.pool;
    pool.ticket_count = index.checked_add(1).ok_or(PoolError::TicketCountOverflow)?;
    if pool.ticket_count >= max_participants {
        pool.status = STATUS_LOCKED;
    }

    Ok(())
}
