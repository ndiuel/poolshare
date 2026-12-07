use anchor_lang::prelude::*;

use crate::errors::PoolError;
use crate::settlement;
use crate::state::*;

/// Maximum number of ticket accounts processed in one finalize instruction.
pub const MAX_TICKETS_PER_CALL: usize = 10;

#[derive(Accounts)]
pub struct FinalizeTickets<'info> {
    #[account(
        mut,
        seeds = [POOL_SEED, pool.creator.as_ref(), &pool.pool_id.to_le_bytes()],
        bump = pool.bump,
    )]
    pub pool: Box<Account<'info, Pool>>,
}

pub fn handler(ctx: Context<FinalizeTickets>) -> Result<()> {
    require!(
        ctx.remaining_accounts.len() <= MAX_TICKETS_PER_CALL,
        PoolError::TooManyTicketsInBatch
    );

    let pool = &mut ctx.accounts.pool;
    require!(pool.status != STATUS_CANCELLED, PoolError::PoolCancelled);
    if pool.status == STATUS_SETTLED {
        // Idempotent: every ticket was already finalized when the status moved
        // to Settled.
        return Ok(());
    }
    require!(pool.resolved_legs == pool.leg_count, PoolError::LegsNotResolved);

    let leg_count = pool.leg_count;
    let mut outcomes = [OUTCOME_UNRESOLVED; MAX_LEGS];
    for index in 0..leg_count as usize {
        outcomes[index] = pool.legs[index].outcome;
    }

    let pool_key = pool.key();
    let ticket_count = pool.ticket_count;
    let mut finalized_tickets = pool.finalized_tickets;
    let mut winner_count = pool.winner_count;

    for account_info in ctx.remaining_accounts.iter() {
        // The ticket must be owned by this program and be the canonical PDA for
        // its (pool, index). A caller cannot substitute a forged account.
        require_keys_eq!(*account_info.owner, *ctx.program_id, PoolError::InvalidTicket);

        let mut data = account_info.try_borrow_mut_data()?;
        let mut ticket = {
            let mut slice: &[u8] = &data;
            Ticket::try_deserialize(&mut slice)?
        };

        require_keys_eq!(ticket.pool, pool_key, PoolError::TicketWrongPool);
        require!(ticket.index < ticket_count, PoolError::TicketIndexOutOfRange);

        if ticket.finalized {
            continue;
        }

        let expected = Pubkey::create_program_address(
            &[
                TICKET_SEED,
                pool_key.as_ref(),
                &ticket.index.to_le_bytes(),
                &[ticket.bump],
            ],
            ctx.program_id,
        )
        .map_err(|_| PoolError::InvalidTicket)?;
        require_keys_eq!(expected, account_info.key(), PoolError::InvalidTicket);

        let perfect = settlement::is_perfect(ticket.picks, &outcomes, leg_count);
        ticket.finalized = true;
        ticket.is_winner = perfect;

        // Persist the fields without closing the account (Account::exit would
        // close it and destroy the ticket). AccountSerialize writes the 8-byte
        // discriminator again, so give it the full account buffer.
        {
            let mut slice: &mut [u8] = &mut data[..];
            ticket.try_serialize(&mut slice)?;
        }

        finalized_tickets = finalized_tickets
            .checked_add(1)
            .ok_or(PoolError::MathOverflow)?;
        if perfect {
            winner_count = winner_count
                .checked_add(1)
                .ok_or(PoolError::WinnerCountOverflow)?;
        }
    }

    require!(
        finalized_tickets <= ticket_count,
        PoolError::FinalizedExceedsTicketCount
    );

    pool.finalized_tickets = finalized_tickets;
    pool.winner_count = winner_count;
    if finalized_tickets == ticket_count {
        pool.status = STATUS_SETTLED;
    }

    Ok(())
}
