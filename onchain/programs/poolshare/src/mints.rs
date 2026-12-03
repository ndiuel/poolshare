//! Accepted collateral mints.
//!
//! The escrow does not take an arbitrary SPL mint from the caller: the only
//! accepted collateral is USDC. Keeping the whitelist in the program closes the
//! fake-mint path for both the host pass and pool creation without changing the
//! `Config` account layout (and therefore without a migration).

use anchor_lang::prelude::*;

/// Circle USDC on Solana mainnet.
pub const USDC_MAINNET: Pubkey = pubkey!("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v");
/// PREDICT's devnet USDC (6 decimals).
pub const USDC_DEVNET: Pubkey = pubkey!("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");

pub fn is_supported_collateral(mint: &Pubkey) -> bool {
    *mint == USDC_MAINNET || *mint == USDC_DEVNET
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_only_usdc() {
        assert!(is_supported_collateral(&USDC_DEVNET));
        assert!(is_supported_collateral(&USDC_MAINNET));
        assert!(!is_supported_collateral(&Pubkey::default()));
        assert!(!is_supported_collateral(&Pubkey::new_unique()));
    }
}
