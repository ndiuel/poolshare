//! Pure ticket scoring and payout math.
//!
//! There are exactly two settlement modes:
//!
//! * **Split** — at least one ticket matched every leg. The whole vault is
//!   divided equally between the perfect tickets.
//! * **Refund** — nobody was perfect. Every participant gets their entry fee
//!   back.
//!
//! In both modes the final claimer takes the entire remaining vault balance, so
//! integer-division dust and any accidentally donated tokens cannot strand
//! funds.
//!
//! This module contains no Anchor types, so it is unit testable.

/// Maximum number of legs a pool can contain (mirrors `state::MAX_LEGS`).
pub const MAX_LEGS: usize = 8;

/// Stored outcome / pick sides.
pub const SIDE_UNRESOLVED: u8 = 0;
pub const SIDE_YES: u8 = 1;
pub const SIDE_NO: u8 = 2;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SettlementError {
    MoreWinnersThanTickets,
    NoClaimers,
    AllClaimsPaid,
    Overflow,
    ZeroPayout,
    InsufficientVault,
    InvalidFee,
    InvalidCreatorShare,
}

/// The side a ticket picked for one leg. Bit `i` set means YES.
pub fn expected_side(picks: u32, leg_index: u8) -> u8 {
    if leg_index >= u32::BITS as u8 {
        return SIDE_NO;
    }
    if picks & (1u32 << leg_index) != 0 {
        SIDE_YES
    } else {
        SIDE_NO
    }
}

/// True when no pick bits are set outside the pool's legs.
pub fn picks_within_legs(picks: u32, leg_count: u8) -> bool {
    if leg_count >= u32::BITS as u8 {
        return true;
    }
    picks >> leg_count == 0
}

/// A ticket wins only when every resolved leg matches its pick.
pub fn is_perfect(picks: u32, outcomes: &[u8; MAX_LEGS], leg_count: u8) -> bool {
    let count = leg_count as usize;
    if count > MAX_LEGS {
        return false;
    }

    for index in 0..count {
        let outcome = outcomes[index];
        if outcome != SIDE_YES && outcome != SIDE_NO {
            return false;
        }
        if expected_side(picks, index as u8) != outcome {
            return false;
        }
    }
    true
}

/// Number of tickets that are entitled to a claim.
///
/// With winners the vault is split between them; without winners (or after a
/// cancellation) every ticket is refunded its entry fee.
pub fn claimers(winner_count: u32, ticket_count: u32) -> Result<u32, SettlementError> {
    if winner_count > ticket_count {
        return Err(SettlementError::MoreWinnersThanTickets);
    }
    if winner_count == 0 {
        Ok(ticket_count)
    } else {
        Ok(winner_count)
    }
}

/// True when the claim currently being processed is the final one.
pub fn is_final_claim(claimed_count: u32, payers: u32) -> bool {
    claimed_count
        .checked_add(1)
        .map(|next| next == payers)
        .unwrap_or(false)
}

/// Amount the next claimer receives.
///
/// * Final claimer: the remaining vault balance (sweeps dust).
/// * Split, non-final: `entry_fee * ticket_count / winner_count`.
/// * Refund, non-final: the entry fee.
pub fn plan_claim(
    vault_amount: u64,
    entry_fee: u64,
    ticket_count: u32,
    winner_count: u32,
    claimed_count: u32,
) -> Result<u64, SettlementError> {
    let payers = claimers(winner_count, ticket_count)?;
    if payers == 0 {
        return Err(SettlementError::NoClaimers);
    }
    if claimed_count >= payers {
        return Err(SettlementError::AllClaimsPaid);
    }
    if is_final_claim(claimed_count, payers) {
        return Ok(vault_amount);
    }

    if winner_count > 0 {
        let total_pool = entry_fee
            .checked_mul(ticket_count as u64)
            .ok_or(SettlementError::Overflow)?;
        let base_payout = total_pool / winner_count as u64;
        if base_payout == 0 {
            return Err(SettlementError::ZeroPayout);
        }
        if base_payout > vault_amount {
            return Err(SettlementError::InsufficientVault);
        }
        Ok(base_payout)
    } else {
        if entry_fee == 0 {
            return Err(SettlementError::ZeroPayout);
        }
        Ok(entry_fee)
    }
}

/// Maximum success fee the config can set (10%).
pub const MAX_FEE_BPS: u16 = 1_000;
/// Maximum creator share of the success fee (100%).
pub const MAX_CREATOR_SHARE_BPS: u16 = 10_000;

/// Split a gross payout into `(net, fee)`.
///
/// `charge` is false for refunds and cancellations: no fee is ever taken when
/// there is no winner. The fee is floored, so the winner keeps the remainder.
pub fn success_fee(
    gross: u64,
    fee_bps: u16,
    charge: bool,
) -> Result<(u64, u64), SettlementError> {
    if !charge || fee_bps == 0 {
        return Ok((gross, 0));
    }
    if fee_bps > MAX_FEE_BPS {
        return Err(SettlementError::InvalidFee);
    }
    let fee = ((gross as u128 * fee_bps as u128) / 10_000) as u64;
    Ok((gross - fee, fee))
}

/// Split a fee into `(creator_share, platform_share)`. The platform receives the
/// integer-division remainder.
pub fn split_fee(fee: u64, creator_share_bps: u16) -> Result<(u64, u64), SettlementError> {
    if creator_share_bps > MAX_CREATOR_SHARE_BPS {
        return Err(SettlementError::InvalidCreatorShare);
    }
    let creator = ((fee as u128 * creator_share_bps as u128) / 10_000) as u64;
    Ok((creator, fee - creator))
}

#[cfg(test)]
mod tests {
    use super::*;
    fn outcomes(values: [u8; MAX_LEGS]) -> [u8; MAX_LEGS] {
        values
    }

    #[test]
    fn bitmap_maps_yes_to_one_and_no_to_zero() {
        // Bits 0 and 2 set: YES, NO, YES, NO.
        let picks = 0b0101u32;
        assert_eq!(expected_side(picks, 0), SIDE_YES);
        assert_eq!(expected_side(picks, 1), SIDE_NO);
        assert_eq!(expected_side(picks, 2), SIDE_YES);
        assert_eq!(expected_side(picks, 3), SIDE_NO);
    }

    #[test]
    fn picks_must_fit_inside_leg_count() {
        assert!(picks_within_legs(0b0000_0111, 3));
        assert!(!picks_within_legs(0b0000_1000, 3));
        assert!(picks_within_legs(u32::MAX, 32));
    }

    #[test]
    fn perfect_ticket_matches_every_leg() {
        let resolved = outcomes([SIDE_YES, SIDE_NO, SIDE_NO, 0, 0, 0, 0, 0]);
        // YES, NO, NO.
        assert!(is_perfect(0b001, &resolved, 3));
        assert!(!is_perfect(0b000, &resolved, 3));
        assert!(!is_perfect(0b111, &resolved, 3));
    }

    #[test]
    fn unresolved_leg_cannot_produce_a_winner() {
        let resolved = outcomes([SIDE_YES, SIDE_UNRESOLVED, 0, 0, 0, 0, 0, 0]);
        assert!(!is_perfect(0b01, &resolved, 2));
    }

    #[test]
    fn refund_mode_pays_entry_fee_then_sweeps_the_vault() {
        assert_eq!(plan_claim(30, 10, 3, 0, 0).unwrap(), 10);
        assert_eq!(plan_claim(20, 10, 3, 0, 1).unwrap(), 10);
        assert_eq!(plan_claim(10, 10, 3, 0, 2).unwrap(), 10);
        assert_eq!(
            plan_claim(10, 10, 3, 0, 3).unwrap_err(),
            SettlementError::AllClaimsPaid
        );
    }

    #[test]
    fn split_mode_divides_equally_and_lets_the_last_winner_sweep() {
        // 10 tickets x 10 = 100; 3 winners -> 33 each, final winner gets 34.
        assert_eq!(plan_claim(100, 10, 10, 3, 0).unwrap(), 33);
        assert_eq!(plan_claim(67, 10, 10, 3, 1).unwrap(), 33);
        assert_eq!(plan_claim(34, 10, 10, 3, 2).unwrap(), 34);
        assert_eq!(
            plan_claim(34, 10, 10, 3, 3).unwrap_err(),
            SettlementError::AllClaimsPaid
        );
    }

    #[test]
    fn donation_is_swept_by_the_final_claimer() {
        // Vault has 5 extra donated tokens.
        assert_eq!(plan_claim(105, 10, 10, 3, 0).unwrap(), 33);
        assert_eq!(plan_claim(39, 10, 10, 3, 2).unwrap(), 39);
    }

    #[test]
    fn guards_against_invalid_counts() {
        assert_eq!(
            plan_claim(100, 10, 2, 3, 0).unwrap_err(),
            SettlementError::MoreWinnersThanTickets
        );
        assert_eq!(
            plan_claim(0, 10, 0, 0, 0).unwrap_err(),
            SettlementError::NoClaimers
        );
        assert_eq!(
            plan_claim(5, 10, 10, 3, 0).unwrap_err(),
            SettlementError::InsufficientVault
        );
    }

    #[test]
    fn final_claim_detection() {
        assert!(is_final_claim(0, 1));
        assert!(!is_final_claim(0, 2));
        assert!(is_final_claim(2, 3));
        assert!(!is_final_claim(3, 3));
        assert!(claimers(0, 4).unwrap() == 4);
        assert!(claimers(2, 4).unwrap() == 2);
    }

    #[test]
    fn success_fee_is_five_percent_and_only_on_winnings() {
        assert_eq!(success_fee(100, 500, true).unwrap(), (95, 5));
        assert_eq!(success_fee(10_000, 500, true).unwrap(), (9_500, 500));
        assert_eq!(success_fee(100, 500, false).unwrap(), (100, 0));
        assert_eq!(success_fee(100, 0, true).unwrap(), (100, 0));
    }

    #[test]
    fn fee_rounds_in_the_winners_favour() {
        // 5% of 1 is 0, so a tiny payout is not taxed.
        assert_eq!(success_fee(1, 500, true).unwrap(), (1, 0));
        // 5% of 100 is exact.
        assert_eq!(success_fee(100, 500, true).unwrap(), (95, 5));
    }

    #[test]
    fn fee_split_gives_the_platform_the_remainder() {
        assert_eq!(split_fee(5, 5_000).unwrap(), (2, 3));
        assert_eq!(split_fee(500, 5_000).unwrap(), (250, 250));
        assert_eq!(split_fee(500, 10_000).unwrap(), (500, 0));
        assert_eq!(split_fee(500, 0).unwrap(), (0, 500));
    }

    #[test]
    fn rejects_out_of_range_fee_config() {
        assert_eq!(
            success_fee(100, 1_001, true).unwrap_err(),
            SettlementError::InvalidFee
        );
        assert_eq!(
            split_fee(5, 10_001).unwrap_err(),
            SettlementError::InvalidCreatorShare
        );
    }
}
