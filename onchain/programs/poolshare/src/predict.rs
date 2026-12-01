//! Verification of PREDICT pm-AMM `Market` accounts.
//!
//! The PREDICT crate is deliberately not a dependency. Instead this module
//! checks the account owner and parses the documented fixed offsets out of the
//! raw account data. Every value that describes a market outcome is read from
//! the verified account; no caller ever supplies an outcome.
//!
//! This module contains no Anchor account types, so it is unit testable with a
//! plain `cargo test`.

use anchor_lang::prelude::Pubkey;

/// Base58 id of the program that owns PREDICT `Market` accounts.
pub const PREDICT_PROGRAM_ID: &str = "GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y";

/// Serialized size of a PREDICT `Market` account (verified live size).
pub const MARKET_ACCOUNT_LEN: usize = 443;

/// The first 8 bytes of a PREDICT market account are the Anchor discriminator.
pub const DISCRIMINATOR_LEN: usize = 8;

// Byte offsets verified against live PREDICT market accounts. All multi-byte
// integers are little endian.
pub const AUTHORITY_OFFSET: usize = 8;
pub const AUTHORITY_END: usize = 40;
pub const MARKET_ID_OFFSET: usize = 40;
pub const MARKET_ID_END: usize = 48;
pub const END_TS_OFFSET: usize = 184;
pub const END_TS_END: usize = 192;
pub const RESOLVED_OFFSET: usize = 312;
pub const WINNING_SIDE_OFFSET: usize = 313;
pub const NAME_OFFSET: usize = 315;
pub const NAME_END: usize = 379;
pub const INITIAL_PRICE_BPS_OFFSET: usize = 379;
pub const INITIAL_PRICE_BPS_END: usize = 381;
pub const GROUP_OFFSET: usize = 381;
pub const GROUP_END: usize = 413;

/// A market must stay open for at least this long after a pool is created.
pub const MIN_MARKET_LIFETIME_SECONDS: i64 = 300;

/// Winning side values stored by PREDICT.
pub const SIDE_UNRESOLVED: u8 = 0;
pub const SIDE_YES: u8 = 1;
pub const SIDE_NO: u8 = 2;

/// The fields PoolShare reads from a PREDICT `Market` account.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct PredictMarket {
    pub authority: Pubkey,
    pub market_id: u64,
    pub end_ts: i64,
    pub resolved: bool,
    pub winning_side: u8,
    pub name: [u8; 64],
    pub initial_price_bps: u16,
    pub group: Pubkey,
}

/// Pure verification failures. Instructions map these onto `PoolError`.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PredictError {
    WrongOwner,
    KeyMismatch,
    MarketIdMismatch,
    Truncated,
    AlreadyResolved,
    EndsTooSoon,
    CreatorIsAuthority,
    NotEnded,
    NotResolved,
    InvalidWinningSide,
}

/// The PREDICT program id as a `Pubkey`.
pub fn predict_program_id() -> Pubkey {
    PREDICT_PROGRAM_ID
        .parse()
        .expect("PREDICT program id is valid base58")
}

/// True when `owner` is the PREDICT program.
pub fn is_predict_program(owner: &Pubkey) -> bool {
    *owner == predict_program_id()
}

fn read<const N: usize>(data: &[u8], start: usize) -> Result<[u8; N], PredictError> {
    let end = start.checked_add(N).ok_or(PredictError::Truncated)?;
    let slice = data.get(start..end).ok_or(PredictError::Truncated)?;
    let mut out = [0u8; N];
    out.copy_from_slice(slice);
    Ok(out)
}

fn read_u16(data: &[u8], start: usize) -> Result<u16, PredictError> {
    Ok(u16::from_le_bytes(read::<2>(data, start)?))
}

fn read_u64(data: &[u8], start: usize) -> Result<u64, PredictError> {
    Ok(u64::from_le_bytes(read::<8>(data, start)?))
}

fn read_i64(data: &[u8], start: usize) -> Result<i64, PredictError> {
    Ok(i64::from_le_bytes(read::<8>(data, start)?))
}

fn read_pubkey(data: &[u8], start: usize) -> Result<Pubkey, PredictError> {
    Ok(Pubkey::new_from_array(read::<32>(data, start)?))
}

/// Parse the documented fields out of a raw PREDICT market account.
pub fn parse_market(data: &[u8]) -> Result<PredictMarket, PredictError> {
    if data.len() < MARKET_ACCOUNT_LEN {
        return Err(PredictError::Truncated);
    }

    Ok(PredictMarket {
        authority: read_pubkey(data, AUTHORITY_OFFSET)?,
        market_id: read_u64(data, MARKET_ID_OFFSET)?,
        end_ts: read_i64(data, END_TS_OFFSET)?,
        resolved: data[RESOLVED_OFFSET] != 0,
        winning_side: data[WINNING_SIDE_OFFSET],
        name: read::<64>(data, NAME_OFFSET)?,
        initial_price_bps: read_u16(data, INITIAL_PRICE_BPS_OFFSET)?,
        group: read_pubkey(data, GROUP_OFFSET)?,
    })
}

/// Verify ownership, address and market id, then parse the market.
///
/// `account_key` is the key of the account that was passed in; `declared_key`
/// is the market address the pool declares for this leg. They must match, so a
/// caller cannot substitute a different market account for a leg.
pub fn verify_market_account(
    account_owner: &Pubkey,
    account_key: &Pubkey,
    declared_key: &Pubkey,
    declared_market_id: u64,
    data: &[u8],
) -> Result<PredictMarket, PredictError> {
    if !is_predict_program(account_owner) {
        return Err(PredictError::WrongOwner);
    }
    if account_key != declared_key {
        return Err(PredictError::KeyMismatch);
    }

    let market = parse_market(data)?;
    if market.market_id != declared_market_id {
        return Err(PredictError::MarketIdMismatch);
    }

    Ok(market)
}

/// Checks applied when a market is admitted as a pool leg.
///
/// The creator must not be the market authority: otherwise they could resolve
/// the market after betting against the pool.
pub fn validate_for_creation(
    market: &PredictMarket,
    now: i64,
    creator: &Pubkey,
) -> Result<(), PredictError> {
    if market.resolved {
        return Err(PredictError::AlreadyResolved);
    }
    if market.end_ts <= now.saturating_add(MIN_MARKET_LIFETIME_SECONDS) {
        return Err(PredictError::EndsTooSoon);
    }
    if market.authority == *creator {
        return Err(PredictError::CreatorIsAuthority);
    }
    Ok(())
}

/// Checks applied when recording a leg outcome.
///
/// The outcome comes only from the verified PREDICT account. `stored_end_ts` is
/// the leg's end timestamp captured at pool creation; the outcome may not be
/// recorded before it has passed.
pub fn validate_resolution(
    market: &PredictMarket,
    stored_end_ts: i64,
    now: i64,
) -> Result<u8, PredictError> {
    if now < stored_end_ts {
        return Err(PredictError::NotEnded);
    }
    if !market.resolved {
        return Err(PredictError::NotResolved);
    }
    match market.winning_side {
        SIDE_YES | SIDE_NO => Ok(market.winning_side),
        _ => Err(PredictError::InvalidWinningSide),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const AUTHORITY: [u8; 32] = [7u8; 32];
    const GROUP: [u8; 32] = [9u8; 32];
    const MARKET_ID: u64 = 0x0102_0304_0506_0708;
    const END_TS: i64 = 1_900_000_000;
    const NOW: i64 = 1_800_000_000;

    fn authority() -> Pubkey {
        Pubkey::new_from_array(AUTHORITY)
    }

    fn market_bytes() -> Vec<u8> {
        let mut data = vec![0u8; MARKET_ACCOUNT_LEN];
        data[0..8].copy_from_slice(&[1u8; 8]);
        data[AUTHORITY_OFFSET..AUTHORITY_END].copy_from_slice(&AUTHORITY);
        data[MARKET_ID_OFFSET..MARKET_ID_END].copy_from_slice(&MARKET_ID.to_le_bytes());
        data[END_TS_OFFSET..END_TS_END].copy_from_slice(&END_TS.to_le_bytes());
        data[RESOLVED_OFFSET] = 1;
        data[WINNING_SIDE_OFFSET] = SIDE_YES;
        data[NAME_OFFSET..NAME_OFFSET + 5].copy_from_slice(b"hello");
        data[INITIAL_PRICE_BPS_OFFSET..INITIAL_PRICE_BPS_END]
            .copy_from_slice(&6_250u16.to_le_bytes());
        data[GROUP_OFFSET..GROUP_END].copy_from_slice(&GROUP);
        data
    }

    fn open_market() -> PredictMarket {
        PredictMarket {
            authority: authority(),
            market_id: MARKET_ID,
            end_ts: END_TS,
            resolved: false,
            winning_side: SIDE_UNRESOLVED,
            name: [0u8; 64],
            initial_price_bps: 5_000,
            group: Pubkey::new_from_array(GROUP),
        }
    }

    #[test]
    fn parses_all_documented_offsets() {
        let parsed = parse_market(&market_bytes()).expect("market parses");
        assert_eq!(parsed.authority, authority());
        assert_eq!(parsed.market_id, MARKET_ID);
        assert_eq!(parsed.end_ts, END_TS);
        assert!(parsed.resolved);
        assert_eq!(parsed.winning_side, SIDE_YES);
        assert_eq!(&parsed.name[..5], b"hello");
        assert_eq!(parsed.initial_price_bps, 6_250);
        assert_eq!(parsed.group, Pubkey::new_from_array(GROUP));
    }

    #[test]
    fn rejects_truncated_account() {
        let data = market_bytes();
        assert_eq!(
            parse_market(&data[..MARKET_ACCOUNT_LEN - 1]).unwrap_err(),
            PredictError::Truncated
        );
        assert_eq!(parse_market(&[]).unwrap_err(), PredictError::Truncated);
    }

    #[test]
    fn owner_must_be_predict_program() {
        assert!(is_predict_program(&predict_program_id()));
        assert!(!is_predict_program(&Pubkey::new_from_array([0u8; 32])));

        let data = market_bytes();
        let key = Pubkey::new_from_array([3u8; 32]);
        assert_eq!(
            verify_market_account(
                &Pubkey::new_from_array([0u8; 32]),
                &key,
                &key,
                MARKET_ID,
                &data,
            )
            .unwrap_err(),
            PredictError::WrongOwner
        );
        assert!(verify_market_account(&predict_program_id(), &key, &key, MARKET_ID, &data).is_ok());
    }

    #[test]
    fn account_key_and_market_id_must_match_declaration() {
        let data = market_bytes();
        let key = Pubkey::new_from_array([3u8; 32]);
        let other = Pubkey::new_from_array([4u8; 32]);

        assert_eq!(
            verify_market_account(&predict_program_id(), &key, &other, MARKET_ID, &data)
                .unwrap_err(),
            PredictError::KeyMismatch
        );
        assert_eq!(
            verify_market_account(&predict_program_id(), &key, &key, MARKET_ID + 1, &data)
                .unwrap_err(),
            PredictError::MarketIdMismatch
        );
    }

    #[test]
    fn creation_rejects_resolved_markets() {
        let mut market = open_market();
        market.resolved = true;
        assert_eq!(
            validate_for_creation(&market, NOW, &Pubkey::new_from_array([1u8; 32])).unwrap_err(),
            PredictError::AlreadyResolved
        );
    }

    #[test]
    fn creation_requires_a_minimum_lifetime() {
        let market = open_market();
        assert_eq!(
            validate_for_creation(
                &market,
                END_TS - MIN_MARKET_LIFETIME_SECONDS,
                &Pubkey::new_from_array([1u8; 32]),
            )
            .unwrap_err(),
            PredictError::EndsTooSoon
        );
        assert!(validate_for_creation(
            &market,
            END_TS - MIN_MARKET_LIFETIME_SECONDS - 1,
            &Pubkey::new_from_array([1u8; 32]),
        )
        .is_ok());
    }

    #[test]
    fn creation_rejects_creator_as_authority() {
        let market = open_market();
        assert_eq!(
            validate_for_creation(&market, NOW, &authority()).unwrap_err(),
            PredictError::CreatorIsAuthority
        );
    }

    #[test]
    fn resolution_requires_end_time_and_final_side() {
        let mut market = open_market();
        assert_eq!(
            validate_resolution(&market, END_TS, END_TS - 1).unwrap_err(),
            PredictError::NotEnded
        );
        assert_eq!(
            validate_resolution(&market, END_TS, END_TS).unwrap_err(),
            PredictError::NotResolved
        );

        market.resolved = true;
        market.winning_side = SIDE_NO;
        assert_eq!(validate_resolution(&market, END_TS, END_TS).unwrap(), SIDE_NO);

        market.winning_side = 3;
        assert_eq!(
            validate_resolution(&market, END_TS, END_TS).unwrap_err(),
            PredictError::InvalidWinningSide
        );
    }
}
