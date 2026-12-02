use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

use crate::errors::PoolError;
use crate::settlement;
use crate::state::*;

#[derive(Accounts)]
pub struct Claim<'info> {
    #[account(mut)]
    pub claimer: Signer<'info>,

    #[account(
        mut,
        seeds = [POOL_SEED, pool.creator.as_ref(), &pool.pool_id.to_le_bytes()],
        bump = pool.bump,
    )]
    pub pool: Box<Account<'info, Pool>>,

    #[account(
        mut,
        has_one = pool @ PoolError::TicketWrongPool,
        constraint = ticket.wallet == claimer.key() @ PoolError::TicketNotOwned,
        constraint = ticket.index < pool.ticket_count @ PoolError::TicketIndexOutOfRange,
    )]
    pub ticket: Account<'info, Ticket>,

    #[account(
        mut,
        address = pool.vault,
        associated_token::mint = pool.collateral_mint,
        associated_token::authority = pool,
    )]
    pub vault: Account<'info, TokenAccount>,

    #[account(
        mut,
        associated_token::mint = pool.collateral_mint,
        associated_token::authority = claimer,
    )]
    pub claimer_token_account: Account<'info, TokenAccount>,

    /// The host's collateral account, receiving the creator share of the fee.
    #[account(
        mut,
        associated_token::mint = pool.collateral_mint,
        associated_token::authority = pool.creator,
    )]
    pub creator_token_account: Account<'info, TokenAccount>,

    /// The treasury snapshot stored in the pool, receiving the platform share.
    #[account(
        mut,
        associated_token::mint = pool.collateral_mint,
        associated_token::authority = pool.fee_treasury,
    )]
    pub treasury_token_account: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

pub fn handler(ctx: Context<Claim>) -> Result<()> {
    let pool_key = ctx.accounts.pool.key();
    let ticket_index = ctx.accounts.ticket.index.to_le_bytes();
    let ticket_bump = [ctx.accounts.ticket.bump];

    // The ticket account is program-owned and carries the program discriminator,
    // but re-derive its PDA so a forged account can never be used to claim.
    let expected_ticket = Pubkey::create_program_address(
        &[
            TICKET_SEED,
            pool_key.as_ref(),
            &ticket_index,
            &ticket_bump,
        ],
        ctx.program_id,
    )
    .map_err(|_| PoolError::InvalidTicket)?;
    require_keys_eq!(
        expected_ticket,
        ctx.accounts.ticket.key(),
        PoolError::InvalidTicket
    );

    let settled = ctx.accounts.pool.status == STATUS_SETTLED;
    let cancelled = ctx.accounts.pool.status == STATUS_CANCELLED;
    require!(settled || cancelled, PoolError::PoolNotClaimable);
    require!(!ctx.accounts.ticket.claimed, PoolError::TicketAlreadyClaimed);

    // Cancelled pools refund everybody. Settled pools with no perfect ticket
    // refund everybody too; with winners only a winner may claim.
    let effective_winner_count = if settled {
        ctx.accounts.pool.winner_count
    } else {
        0
    };
    require!(
        effective_winner_count == 0 || ctx.accounts.ticket.is_winner,
        PoolError::TicketNotWinner
    );

    let gross = settlement::plan_claim(
        ctx.accounts.vault.amount,
        ctx.accounts.pool.entry_fee,
        ctx.accounts.pool.ticket_count,
        effective_winner_count,
        ctx.accounts.pool.claimed_count,
    )
    .map_err(PoolError::from)?;

    // No fee on refunds or cancellations: the success fee is only charged when
    // somebody actually wins. The snapshot in the pool freezes the terms.
    let charge_fee = settled && effective_winner_count > 0;
    let (net, fee) = settlement::success_fee(
        gross,
        ctx.accounts.pool.success_fee_bps,
        charge_fee,
    )
    .map_err(PoolError::from)?;
    let (creator_fee, platform_fee) = settlement::split_fee(
        fee,
        ctx.accounts.pool.creator_share_bps,
    )
    .map_err(PoolError::from)?;

    let creator = ctx.accounts.pool.creator;
    let pool_id_bytes = ctx.accounts.pool.pool_id.to_le_bytes();
    let bump_bytes = [ctx.accounts.pool.bump];
    let signer_seeds: &[&[u8]] = &[POOL_SEED, creator.as_ref(), &pool_id_bytes, &bump_bytes];

    token::transfer(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.vault.to_account_info(),
                to: ctx.accounts.claimer_token_account.to_account_info(),
                authority: ctx.accounts.pool.to_account_info(),
            },
            &[signer_seeds],
        ),
        net,
    )?;

    if creator_fee > 0 {
        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.vault.to_account_info(),
                    to: ctx.accounts.creator_token_account.to_account_info(),
                    authority: ctx.accounts.pool.to_account_info(),
                },
                &[signer_seeds],
            ),
            creator_fee,
        )?;
    }

    if platform_fee > 0 {
        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.vault.to_account_info(),
                    to: ctx.accounts.treasury_token_account.to_account_info(),
                    authority: ctx.accounts.pool.to_account_info(),
                },
                &[signer_seeds],
            ),
            platform_fee,
        )?;
    }

    let pool = &mut ctx.accounts.pool;
    pool.claimed_count = pool
        .claimed_count
        .checked_add(1)
        .ok_or(PoolError::MathOverflow)?;
    ctx.accounts.ticket.claimed = true;

    Ok(())
}
