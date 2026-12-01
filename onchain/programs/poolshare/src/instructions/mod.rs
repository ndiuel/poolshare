pub mod cancel_pool;
pub mod claim;
pub mod create_pool;
pub mod finalize_tickets;
pub mod join_pool;
pub mod lock_pool;
pub mod record_outcome;
pub mod refund_stale;

// Wildcard re-exports so the generated `__client_accounts_*` modules reach the
// crate root, where `#[program]` expects to find them.
pub use cancel_pool::*;
pub use claim::*;
pub use create_pool::*;
pub use finalize_tickets::*;
pub use join_pool::*;
pub use lock_pool::*;
pub use record_outcome::*;
pub use refund_stale::*;
