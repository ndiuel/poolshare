use anchor_lang::prelude::*;

use crate::errors::PoolError;
use crate::events::CreatorStatusChanged;
use crate::state::*;

#[derive(Accounts)]
pub struct RevokeCreator<'info> {
    pub admin: Signer<'info>,

    #[account(
        seeds = [CONFIG_SEED],
        bump = config.bump,
        has_one = admin @ PoolError::Unauthorized,
    )]
    pub config: Account<'info, Config>,

    /// CHECK: the wallet whose pass is revoked.
    pub wallet: UncheckedAccount<'info>,

    #[account(
        mut,
        seeds = [CREATOR_SEED, wallet.key().as_ref()],
        bump = pass.bump,
    )]
    pub pass: Account<'info, CreatorPass>,
}

pub fn handler(ctx: Context<RevokeCreator>) -> Result<()> {
    let pass = &mut ctx.accounts.pass;
    pass.revoked = true;

    emit!(CreatorStatusChanged {
        wallet: pass.wallet,
        revoked: true,
    });

    Ok(())
}
