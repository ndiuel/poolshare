use anchor_lang::prelude::*;

use crate::errors::PoolError;
use crate::events::ConfigUpdated;
use crate::state::*;

#[derive(Accounts)]
pub struct UpdateConfig<'info> {
    pub admin: Signer<'info>,

    #[account(
        mut,
        seeds = [CONFIG_SEED],
        bump = config.bump,
        has_one = admin @ PoolError::Unauthorized,
    )]
    pub config: Account<'info, Config>,
}

#[allow(clippy::too_many_arguments)]
pub fn handler(
    ctx: Context<UpdateConfig>,
    treasury: Option<Pubkey>,
    creator_pass_price: Option<u64>,
    success_fee_bps: Option<u16>,
    creator_share_bps: Option<u16>,
    pass_purchases_enabled: Option<bool>,
    creation_paused: Option<bool>,
    new_admin: Option<Pubkey>,
) -> Result<()> {
    let config = &mut ctx.accounts.config;

    if let Some(treasury) = treasury {
        require!(treasury != Pubkey::default(), PoolError::InvalidTreasury);
        config.treasury = treasury;
    }
    if let Some(price) = creator_pass_price {
        config.creator_pass_price = price;
    }
    if let Some(fee_bps) = success_fee_bps {
        require!(fee_bps <= MAX_SUCCESS_FEE_BPS, PoolError::InvalidFeeBps);
        config.success_fee_bps = fee_bps;
    }
    if let Some(share_bps) = creator_share_bps {
        require!(
            share_bps <= MAX_CREATOR_SHARE_BPS,
            PoolError::InvalidCreatorShare
        );
        config.creator_share_bps = share_bps;
    }
    if let Some(enabled) = pass_purchases_enabled {
        config.pass_purchases_enabled = enabled;
    }
    if let Some(paused) = creation_paused {
        config.creation_paused = paused;
    }
    if let Some(admin) = new_admin {
        require!(admin != Pubkey::default(), PoolError::InvalidAdmin);
        config.admin = admin;
    }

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
