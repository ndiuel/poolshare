use anchor_lang::prelude::*;
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token::{Mint, Token, TokenAccount};

use crate::errors::PoolError;
use crate::predict;
use crate::state::*;

#[derive(Accounts)]
#[instruction(pool_id: u64)]
pub struct CreatePool<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,

    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,

    #[account(
        seeds = [CREATOR_SEED, creator.key().as_ref()],
        bump = creator_pass.bump,
        constraint = creator_pass.wallet == creator.key() @ PoolError::CreatorPassRequired,
        constraint = !creator_pass.revoked @ PoolError::CreatorPassRevoked,
    )]
    pub creator_pass: Account<'info, CreatorPass>,

    pub collateral_mint: Account<'info, Mint>,

    /// The creator's collateral account. Required so claim can pay the host fee.
    #[account(
        associated_token::mint = collateral_mint,
        associated_token::authority = creator,
    )]
    pub creator_token_account: Account<'info, TokenAccount>,

    #[account(
        init,
        payer = creator,
        space = Pool::SPACE,
        seeds = [POOL_SEED, creator.key().as_ref(), &pool_id.to_le_bytes()],
        bump,
    )]
    pub pool: Box<Account<'info, Pool>>,

    #[account(
        init,
        payer = creator,
        associated_token::mint = collateral_mint,
        associated_token::authority = pool,
    )]
    pub vault: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[allow(clippy::too_many_arguments)]
pub fn handler(
    ctx: Context<CreatePool>,
    pool_id: u64,
    name: String,
    description: String,
    entry_fee: u64,
    max_participants: u16,
    entry_deadline: i64,
    legs: Vec<LegInput>,
) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    require!(
        !ctx.accounts.config.creation_paused,
        PoolError::CreationPaused
    );
    require!(
        crate::mints::is_supported_collateral(&ctx.accounts.collateral_mint.key()),
        PoolError::UnsupportedCollateralMint
    );

    require!(
        !name.is_empty() && name.len() <= MAX_NAME_LEN,
        PoolError::InvalidName
    );
    require!(
        description.len() <= MAX_DESCRIPTION_LEN,
        PoolError::DescriptionTooLong
    );
    require!(entry_fee > 0, PoolError::EntryFeeZero);
    require!(
        max_participants >= MIN_PARTICIPANTS && max_participants <= MAX_PARTICIPANTS,
        PoolError::InvalidParticipantRange
    );
    require!(
        legs.len() >= MIN_LEGS && legs.len() <= MAX_LEGS,
        PoolError::InvalidLegCount
    );
    require!(
        ctx.remaining_accounts.len() == legs.len(),
        PoolError::MarketAccountCountMismatch
    );

    let earliest_allowed_deadline = now
        .checked_add(MIN_ENTRY_WINDOW_SECONDS)
        .ok_or(PoolError::MathOverflow)?;
    require!(
        entry_deadline > earliest_allowed_deadline,
        PoolError::EntryDeadlineTooSoon
    );

    let creator_key = ctx.accounts.creator.key();
    let mut earliest_leg_end = i64::MAX;

    for index in 0..legs.len() {
        let leg = legs[index];

        for previous in 0..index {
            require!(
                legs[previous].market != leg.market,
                PoolError::DuplicateMarket
            );
            require!(
                legs[previous].market_id != leg.market_id,
                PoolError::DuplicateMarket
            );
        }

        let market_info = &ctx.remaining_accounts[index];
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

        predict::validate_for_creation(&market, now, &creator_key).map_err(PoolError::from)?;

        earliest_leg_end = earliest_leg_end.min(market.end_ts);

        ctx.accounts.pool.legs[index] = PoolLeg {
            market: leg.market,
            market_id: leg.market_id,
            end_ts: market.end_ts,
            authority: market.authority,
            outcome: OUTCOME_UNRESOLVED,
        };
    }

    require!(
        entry_deadline <= earliest_leg_end,
        PoolError::EntryDeadlineAfterLegEnd
    );

    let pool = &mut ctx.accounts.pool;
    let success_fee_bps = ctx.accounts.config.success_fee_bps;
    let creator_share_bps = ctx.accounts.config.creator_share_bps;
    let fee_treasury = ctx.accounts.config.treasury;
    pool.creator = creator_key;
    pool.pool_id = pool_id;
    pool.collateral_mint = ctx.accounts.collateral_mint.key();
    pool.vault = ctx.accounts.vault.key();
    pool.entry_fee = entry_fee;
    pool.max_participants = max_participants;
    pool.entry_deadline = entry_deadline;
    pool.created_at = now;
    pool.leg_count = legs.len() as u8;
    pool.ticket_count = 0;
    pool.resolved_legs = 0;
    pool.winner_count = 0;
    pool.finalized_tickets = 0;
    pool.claimed_count = 0;
    pool.status = STATUS_OPEN;
    pool.cancelled = false;
    pool.bump = ctx.bumps.pool;
    pool.name = fixed_bytes::<MAX_NAME_LEN>(&name);
    pool.description = fixed_bytes::<MAX_DESCRIPTION_LEN>(&description);
    pool.success_fee_bps = success_fee_bps;
    pool.creator_share_bps = creator_share_bps;
    pool.fee_treasury = fee_treasury;

    Ok(())
}
