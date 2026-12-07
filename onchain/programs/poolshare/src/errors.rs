//! Program errors. Every rejection has a named variant so clients can render a
//! useful message instead of a generic custom-program error.

use anchor_lang::prelude::*;

use crate::predict::PredictError;
use crate::settlement::SettlementError;

#[error_code]
pub enum PoolError {
    #[msg("Pool name must be 1 to 64 bytes")]
    InvalidName,
    #[msg("Description must be 200 bytes or fewer")]
    DescriptionTooLong,
    #[msg("Entry fee must be greater than zero")]
    EntryFeeZero,
    #[msg("Participants must be between 2 and 100")]
    InvalidParticipantRange,
    #[msg("A pool must have between 2 and 8 legs")]
    InvalidLegCount,
    #[msg("Entry deadline must be more than 60 seconds in the future")]
    EntryDeadlineTooSoon,
    #[msg("Entry deadline must be at or before the earliest leg end")]
    EntryDeadlineAfterLegEnd,
    #[msg("The same market cannot appear twice")]
    DuplicateMarket,
    #[msg("One market account is required per leg, in leg order")]
    MarketAccountCountMismatch,
    #[msg("Market account is not owned by the PREDICT program")]
    InvalidMarketOwner,
    #[msg("Market account does not match the declared market")]
    MarketMismatch,
    #[msg("Market id does not match the declared market id")]
    MarketIdMismatch,
    #[msg("Market account data is truncated or malformed")]
    InvalidMarketAccount,
    #[msg("Market is already resolved")]
    MarketAlreadyResolved,
    #[msg("Market ends too soon to create a pool")]
    MarketEndsTooSoon,
    #[msg("Pool creator controls this market's resolution")]
    CreatorControlsMarket,
    #[msg("Pool is not open")]
    PoolNotOpen,
    #[msg("Pool entry deadline has passed")]
    EntryClosed,
    #[msg("Pool is full")]
    PoolFull,
    #[msg("Picks contain bits outside the pool's legs")]
    InvalidPicks,
    #[msg("Ticket count overflow")]
    TicketCountOverflow,
    #[msg("Pool is in a terminal state")]
    PoolTerminal,
    #[msg("Pool is cancelled")]
    PoolCancelled,
    #[msg("Leg index is out of range")]
    LegIndexOutOfRange,
    #[msg("Leg outcome has already been recorded")]
    OutcomeAlreadyRecorded,
    #[msg("Market has not reached its end time")]
    MarketNotEnded,
    #[msg("Market is not resolved")]
    MarketNotResolved,
    #[msg("Market winning side is invalid")]
    InvalidWinningSide,
    #[msg("Not all legs are resolved")]
    LegsNotResolved,
    #[msg("All legs are resolved; finalize the pool instead of refunding")]
    AllLegsResolved,
    #[msg("At most 10 tickets can be finalized per call")]
    TooManyTicketsInBatch,
    #[msg("Ticket does not belong to this pool")]
    TicketWrongPool,
    #[msg("Ticket index is out of range")]
    TicketIndexOutOfRange,
    #[msg("Ticket account is invalid")]
    InvalidTicket,
    #[msg("Finalized ticket count would exceed ticket count")]
    FinalizedExceedsTicketCount,
    #[msg("Winner count overflow")]
    WinnerCountOverflow,
    #[msg("Pool is not claimable")]
    PoolNotClaimable,
    #[msg("Ticket already claimed")]
    TicketAlreadyClaimed,
    #[msg("Ticket did not match every resolved leg")]
    TicketNotWinner,
    #[msg("Ticket does not belong to the claimer")]
    TicketNotOwned,
    #[msg("No claims are available")]
    NoClaimers,
    #[msg("All claims have been paid")]
    AllClaimsPaid,
    #[msg("Arithmetic overflow")]
    MathOverflow,
    #[msg("Payout would be zero")]
    ZeroPayout,
    #[msg("Vault balance is insufficient for the next payout")]
    InsufficientVault,
    #[msg("Pool cannot be locked until the deadline passes or it fills")]
    PoolNotLockable,
    #[msg("Pool is already cancelled")]
    PoolAlreadyCancelled,
    #[msg("Pool is not stale yet")]
    NotStale,
    #[msg("Signer is not the pool creator")]
    Unauthorized,
    #[msg("More winners than tickets")]
    InvalidWinnerCount,
    #[msg("New pool creation is paused")]
    CreationPaused,
    #[msg("An active host pass is required to create a pool")]
    CreatorPassRequired,
    #[msg("This host pass has been revoked")]
    CreatorPassRevoked,
    #[msg("Host pass purchases are disabled; ask the admin for a pass")]
    PassPurchasesDisabled,
    #[msg("Pool creators cannot enter their own pools")]
    CreatorCannotJoin,
    #[msg("Success fee must be between 0 and 1000 bps")]
    InvalidFeeBps,
    #[msg("Creator share must be between 0 and 10000 bps")]
    InvalidCreatorShare,
    #[msg("Treasury cannot be the default public key")]
    InvalidTreasury,
    #[msg("Admin cannot be the default public key")]
    InvalidAdmin,
    #[msg("Token account does not match the expected owner or mint")]
    InvalidTokenAccount,
    #[msg("Collateral must be USDC")]
    UnsupportedCollateralMint,
    #[msg("This wallet already has an active host pass")]
    PassAlreadyActive,
}

impl From<PredictError> for PoolError {
    fn from(error: PredictError) -> Self {
        match error {
            PredictError::WrongOwner => PoolError::InvalidMarketOwner,
            PredictError::KeyMismatch => PoolError::MarketMismatch,
            PredictError::MarketIdMismatch => PoolError::MarketIdMismatch,
            PredictError::Truncated => PoolError::InvalidMarketAccount,
            PredictError::AlreadyResolved => PoolError::MarketAlreadyResolved,
            PredictError::EndsTooSoon => PoolError::MarketEndsTooSoon,
            PredictError::CreatorIsAuthority => PoolError::CreatorControlsMarket,
            PredictError::NotEnded => PoolError::MarketNotEnded,
            PredictError::NotResolved => PoolError::MarketNotResolved,
            PredictError::InvalidWinningSide => PoolError::InvalidWinningSide,
        }
    }
}

impl From<SettlementError> for PoolError {
    fn from(error: SettlementError) -> Self {
        match error {
            SettlementError::MoreWinnersThanTickets => PoolError::InvalidWinnerCount,
            SettlementError::NoClaimers => PoolError::NoClaimers,
            SettlementError::AllClaimsPaid => PoolError::AllClaimsPaid,
            SettlementError::Overflow => PoolError::MathOverflow,
            SettlementError::ZeroPayout => PoolError::ZeroPayout,
            SettlementError::InsufficientVault => PoolError::InsufficientVault,
            SettlementError::InvalidFee => PoolError::InvalidFeeBps,
            SettlementError::InvalidCreatorShare => PoolError::InvalidCreatorShare,
        }
    }
}
