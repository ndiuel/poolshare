use anchor_lang::prelude::*;
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer};

use crate::errors::PoolError;
use crate::events::CreatorStatusChanged;
use crate::state::*;

#[derive(Accounts)]
pub struct PurchaseCreatorPass<'info> {
    #[account(mut)]
    pub buyer: Signer<'info>,

    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, Config>,

    pub collateral_mint: Account<'info, Mint>,

    #[account(
        mut,
        associated_token::mint = collateral_mint,
        associated_token::authority = buyer,
    )]
    pub buyer_token_account: Account<'info, TokenAccount>,

    #[account(
        mut,
        associated_token::mint = collateral_mint,
        associated_token::authority = config.treasury,
    )]
    pub treasury_token_account: Account<'info, TokenAccount>,

    #[account(
        init_if_needed,
        payer = buyer,
        space = CreatorPass::SPACE,
        seeds = [CREATOR_SEED, buyer.key().as_ref()],
        bump,
    )]
    pub pass: Account<'info, CreatorPass>,

    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<PurchaseCreatorPass>) -> Result<()> {
    let config = &ctx.accounts.config;
    require!(
        config.pass_purchases_enabled,
        PoolError::PassPurchasesDisabled
    );
    require!(
        crate::mints::is_supported_collateral(&ctx.accounts.collateral_mint.key()),
        PoolError::UnsupportedCollateralMint
    );
    require!(
        ctx.accounts.pass.wallet != ctx.accounts.buyer.key() || ctx.accounts.pass.revoked,
        PoolError::PassAlreadyActive
    );

    token::transfer(
        CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.buyer_token_account.to_account_info(),
                to: ctx.accounts.treasury_token_account.to_account_info(),
                authority: ctx.accounts.buyer.to_account_info(),
            },
        ),
        config.creator_pass_price,
    )?;

    let pass = &mut ctx.accounts.pass;
    pass.wallet = ctx.accounts.buyer.key();
    pass.granted_at = Clock::get()?.unix_timestamp;
    pass.revoked = false;
    pass.bump = ctx.bumps.pass;

    emit!(CreatorStatusChanged {
        wallet: pass.wallet,
        revoked: false,
    });

    Ok(())
}
