use anchor_lang::prelude::*;

use crate::errors::PoolError;
use crate::events::ConfigUpdated;
use crate::state::*;

#[derive(Accounts)]
pub struct InitializeConfig<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,

    #[account(
        init,
        payer = admin,
        space = Config::SPACE,
        seeds = [CONFIG_SEED],
        bump,
    )]
    pub config: Account<'info, Config>,

    pub system_program: Program<'info, System>,
}

pub fn handler(
    ctx: Context<InitializeConfig>,
    treasury: Pubkey,
    creator_pass_price: u64,
    success_fee_bps: u16,
    creator_share_bps: u16,
    pass_purchases_enabled: bool,
) -> Result<()> {
    require!(treasury != Pubkey::default(), PoolError::InvalidTreasury);
    require!(
        success_fee_bps <= MAX_SUCCESS_FEE_BPS,
        PoolError::InvalidFeeBps
    );
    require!(
        creator_share_bps <= MAX_CREATOR_SHARE_BPS,
        PoolError::InvalidCreatorShare
    );

    let config = &mut ctx.accounts.config;
    config.admin = ctx.accounts.admin.key();
    config.treasury = treasury;
    config.creator_pass_price = creator_pass_price;
    config.success_fee_bps = success_fee_bps;
    config.creator_share_bps = creator_share_bps;
    config.pass_purchases_enabled = pass_purchases_enabled;
    config.creation_paused = false;
    config.bump = ctx.bumps.config;

    emit!(ConfigUpdated {
        admin: config.admin,
        treasury: config.treasury,
        creator_pass_price: config.creator_pass_price,
        success_fee_bps: config.success_fee_bps,
        creator_share_bps: config.creator_share_bps,
        pass_purchases_enabled: config.pass_purchases_enabled,
        creation_paused: config.creation_paused,
    });

    Ok(())
}
