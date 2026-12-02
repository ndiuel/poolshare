use anchor_lang::prelude::*;

use crate::errors::PoolError;
use crate::events::CreatorStatusChanged;
use crate::state::*;

#[derive(Accounts)]
pub struct GrantCreator<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,

    #[account(
        seeds = [CONFIG_SEED],
        bump = config.bump,
        has_one = admin @ PoolError::Unauthorized,
    )]
    pub config: Account<'info, Config>,

    /// CHECK: the wallet receiving the pass; it does not sign.
    pub wallet: UncheckedAccount<'info>,

    #[account(
        init_if_needed,
        payer = admin,
        space = CreatorPass::SPACE,
        seeds = [CREATOR_SEED, wallet.key().as_ref()],
        bump,
    )]
    pub pass: Account<'info, CreatorPass>,

    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<GrantCreator>) -> Result<()> {
    let wallet = ctx.accounts.wallet.key();
    require!(wallet != Pubkey::default(), PoolError::InvalidAdmin);

    let pass = &mut ctx.accounts.pass;
    pass.wallet = wallet;
    pass.granted_at = Clock::get()?.unix_timestamp;
    pass.revoked = false;
    pass.bump = ctx.bumps.pass;

    emit!(CreatorStatusChanged {
        wallet,
        revoked: false,
    });

    Ok(())
}
