//! Persistent account layouts.
//!
//! Sizes are written out explicitly with `SPACE` constants instead of relying
//! on a derive, so the byte layout in the README and the on-chain allocation
//! can never drift apart silently.

use anchor_lang::prelude::*;

/// A pool has 2..=8 legs.
pub const MIN_LEGS: usize = 2;
pub const MAX_LEGS: usize = 8;

pub const MIN_PARTICIPANTS: u16 = 2;
pub const MAX_PARTICIPANTS: u16 = 100;

pub const MAX_NAME_LEN: usize = 64;
pub const MAX_DESCRIPTION_LEN: usize = 200;

/// PDA seeds.
pub const POOL_SEED: &[u8] = b"pool";
pub const TICKET_SEED: &[u8] = b"ticket";
pub const ENTRY_SEED: &[u8] = b"entry";

/// Pool status values stored in `Pool::status`.
pub const STATUS_OPEN: u8 = 0;
pub const STATUS_LOCKED: u8 = 1;
pub const STATUS_RESOLVING: u8 = 2;
pub const STATUS_SETTLED: u8 = 3;
pub const STATUS_CANCELLED: u8 = 4;

/// Leg outcome values stored in `PoolLeg::outcome`.
pub const OUTCOME_UNRESOLVED: u8 = 0;
pub const OUTCOME_YES: u8 = 1;
pub const OUTCOME_NO: u8 = 2;

/// Entry must stay open for more than this many seconds after creation.
pub const MIN_ENTRY_WINDOW_SECONDS: i64 = 60;

/// A stale pool may be cancelled 30 days after its last leg was due to end.
pub const STALE_GRACE_SECONDS: i64 = 30 * 24 * 60 * 60;

/// Instruction input for one leg of a new pool.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Debug)]
pub struct LegInput {
    pub market: Pubkey,
    pub market_id: u64,
}

/// One resolved-by-PREDICT leg stored inside a pool.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Debug, PartialEq, Eq)]
pub struct PoolLeg {
    pub market: Pubkey,
    pub market_id: u64,
    pub end_ts: i64,
    pub authority: Pubkey,
    pub outcome: u8,
}

impl PoolLeg {
    /// Serialized size of a `PoolLeg` (no discriminator; it is a struct field).
    pub const LEN: usize = 32 + 8 + 8 + 32 + 1;
}

impl Default for PoolLeg {
    fn default() -> Self {
        Self {
            market: Pubkey::default(),
            market_id: 0,
            end_ts: 0,
            authority: Pubkey::default(),
            outcome: OUTCOME_UNRESOLVED,
        }
    }
}

#[account]
pub struct Pool {
    pub creator: Pubkey,
    pub pool_id: u64,
    pub collateral_mint: Pubkey,
    pub vault: Pubkey,
    pub entry_fee: u64,
    pub max_participants: u16,
    pub entry_deadline: i64,
    pub created_at: i64,
    pub leg_count: u8,
    pub ticket_count: u32,
    pub resolved_legs: u8,
    pub winner_count: u32,
    pub finalized_tickets: u32,
    pub claimed_count: u32,
    /// 0 Open, 1 Locked, 2 Resolving, 3 Settled, 4 Cancelled.
    pub status: u8,
    pub cancelled: bool,
    pub bump: u8,
    pub name: [u8; MAX_NAME_LEN],
    pub description: [u8; MAX_DESCRIPTION_LEN],
    pub legs: [PoolLeg; MAX_LEGS],
}

impl Pool {
    pub const DATA_LEN: usize = 32
        + 8
        + 32
        + 32
        + 8
        + 2
        + 8
        + 8
        + 1
        + 4
        + 1
        + 4
        + 4
        + 4
        + 1
        + 1
        + 1
        + MAX_NAME_LEN
        + MAX_DESCRIPTION_LEN
        + PoolLeg::LEN * MAX_LEGS;

    /// Total account size including the 8-byte Anchor discriminator.
    pub const SPACE: usize = 8 + Self::DATA_LEN;

    pub fn is_terminal(&self) -> bool {
        self.status == STATUS_SETTLED || self.status == STATUS_CANCELLED
    }

    pub fn is_open(&self) -> bool {
        self.status == STATUS_OPEN
    }
}

#[account]
pub struct Ticket {
    pub pool: Pubkey,
    pub wallet: Pubkey,
    pub index: u32,
    pub entry_amount: u64,
    /// Bit `i` is leg `i`; 1 = YES, 0 = NO.
    pub picks: u32,
    pub created_at: i64,
    pub claimed: bool,
    pub finalized: bool,
    pub is_winner: bool,
    pub bump: u8,
}

impl Ticket {
    pub const DATA_LEN: usize = 32 + 32 + 4 + 8 + 4 + 8 + 1 + 1 + 1 + 1;

    /// Total account size including the 8-byte Anchor discriminator.
    pub const SPACE: usize = 8 + Self::DATA_LEN;
}

/// One ticket per wallet per pool. The marker exists for its PDA uniqueness;
/// `join_pool` cannot create it twice.
#[account]
pub struct EntryMarker {
    pub pool: Pubkey,
    pub wallet: Pubkey,
    pub bump: u8,
}

impl EntryMarker {
    pub const DATA_LEN: usize = 32 + 32 + 1;

    /// Total account size including the 8-byte Anchor discriminator.
    pub const SPACE: usize = 8 + Self::DATA_LEN;
}

/// Copy a UTF-8 string into a fixed zero-padded byte array.
///
/// Callers must validate the byte length first. Any extra bytes are ignored,
/// but nothing in the program calls this without a prior length check.
pub fn fixed_bytes<const N: usize>(value: &str) -> [u8; N] {
    let mut out = [0u8; N];
    let bytes = value.as_bytes();
    let len = bytes.len().min(N);
    out[..len].copy_from_slice(&bytes[..len]);
    out
}
