use anchor_lang::prelude::*;

#[event]
pub struct ConfigUpdated {
    pub admin: Pubkey,
    pub treasury: Pubkey,
    pub creator_pass_price: u64,
    pub success_fee_bps: u16,
    pub creator_share_bps: u16,
    pub pass_purchases_enabled: bool,
    pub creation_paused: bool,
}

#[event]
pub struct CreatorStatusChanged {
    pub wallet: Pubkey,
    pub revoked: bool,
}
