/* Generate the Anchor IDL from the program's account/instruction surface. */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PROGRAM_ID = '2F6Q2ubyr6a2cKdRRTUr36MAtzC7ikXfpfz5eUqzZSTa';

const disc = (text) => Array.from(crypto.createHash('sha256').update(text).digest()).slice(0, 8);
const ixDisc = (name) => disc(`global:${name}`);
const acctDisc = (name) => disc(`account:${name}`);

const pubkey = 'pubkey';
const u8 = 'u8';
const u16 = 'u16';
const u32 = 'u32';
const u64 = 'u64';
const i64 = 'i64';
const bool = 'bool';
const bytes = (n) => ({ array: [u8, n] });
const vec = (name) => ({ vec: { defined: { name } } });
const arr = (name, n) => ({ array: [{ defined: { name } }, n] });

const legInput = {
  name: 'LegInput',
  type: {
    kind: 'struct',
    fields: [
      { name: 'market', type: pubkey },
      { name: 'market_id', type: u64 },
    ],
  },
};

const poolLeg = {
  name: 'PoolLeg',
  type: {
    kind: 'struct',
    fields: [
      { name: 'market', type: pubkey },
      { name: 'market_id', type: u64 },
      { name: 'end_ts', type: i64 },
      { name: 'authority', type: pubkey },
      { name: 'outcome', type: u8 },
    ],
  },
};

const pool = {
  name: 'Pool',
  type: {
    kind: 'struct',
    fields: [
      { name: 'creator', type: pubkey },
      { name: 'pool_id', type: u64 },
      { name: 'collateral_mint', type: pubkey },
      { name: 'vault', type: pubkey },
      { name: 'entry_fee', type: u64 },
      { name: 'max_participants', type: u16 },
      { name: 'entry_deadline', type: i64 },
      { name: 'created_at', type: i64 },
      { name: 'leg_count', type: u8 },
      { name: 'ticket_count', type: u32 },
      { name: 'resolved_legs', type: u8 },
      { name: 'winner_count', type: u32 },
      { name: 'finalized_tickets', type: u32 },
      { name: 'claimed_count', type: u32 },
      { name: 'status', type: u8 },
      { name: 'cancelled', type: bool },
      { name: 'bump', type: u8 },
      { name: 'name', type: bytes(64) },
      { name: 'description', type: bytes(200) },
      { name: 'legs', type: arr('PoolLeg', 8) },
    ],
  },
};

const ticket = {
  name: 'Ticket',
  type: {
    kind: 'struct',
    fields: [
      { name: 'pool', type: pubkey },
      { name: 'wallet', type: pubkey },
      { name: 'index', type: u32 },
      { name: 'entry_amount', type: u64 },
      { name: 'picks', type: u32 },
      { name: 'created_at', type: i64 },
      { name: 'claimed', type: bool },
      { name: 'finalized', type: bool },
      { name: 'is_winner', type: bool },
      { name: 'bump', type: u8 },
    ],
  },
};

const entryMarker = {
  name: 'EntryMarker',
  type: {
    kind: 'struct',
    fields: [
      { name: 'pool', type: pubkey },
      { name: 'wallet', type: pubkey },
      { name: 'bump', type: u8 },
    ],
  },
};

const account = (name) => ({ name, discriminator: acctDisc(name) });

const instructions = [
  {
    name: 'create_pool',
    discriminator: ixDisc('create_pool'),
    accounts: [
      { name: 'creator', writable: true, signer: true },
      { name: 'pool', writable: true },
      { name: 'collateral_mint' },
      { name: 'vault', writable: true },
      { name: 'token_program' },
      { name: 'associated_token_program' },
      { name: 'system_program' },
    ],
    args: [
      { name: 'pool_id', type: u64 },
      { name: 'name', type: 'string' },
      { name: 'description', type: 'string' },
      { name: 'entry_fee', type: u64 },
      { name: 'max_participants', type: u16 },
      { name: 'entry_deadline', type: i64 },
      { name: 'legs', type: vec('LegInput') },
    ],
  },
  {
    name: 'join_pool',
    discriminator: ixDisc('join_pool'),
    accounts: [
      { name: 'participant', writable: true, signer: true },
      { name: 'pool', writable: true },
      { name: 'ticket', writable: true },
      { name: 'entry', writable: true },
      { name: 'participant_token_account', writable: true },
      { name: 'vault', writable: true },
      { name: 'token_program' },
      { name: 'system_program' },
    ],
    args: [{ name: 'picks', type: u32 }],
  },
  {
    name: 'lock_pool',
    discriminator: ixDisc('lock_pool'),
    accounts: [{ name: 'pool', writable: true }],
    args: [],
  },
  {
    name: 'record_outcome',
    discriminator: ixDisc('record_outcome'),
    accounts: [
      { name: 'pool', writable: true },
      { name: 'market' },
    ],
    args: [{ name: 'leg_index', type: u8 }],
  },
  {
    name: 'finalize_tickets',
    discriminator: ixDisc('finalize_tickets'),
    accounts: [{ name: 'pool', writable: true }],
    args: [],
  },
  {
    name: 'claim',
    discriminator: ixDisc('claim'),
    accounts: [
      { name: 'claimer', writable: true, signer: true },
      { name: 'pool', writable: true },
      { name: 'ticket', writable: true },
      { name: 'vault', writable: true },
      { name: 'claimer_token_account', writable: true },
      { name: 'token_program' },
    ],
    args: [],
  },
  {
    name: 'cancel_pool',
    discriminator: ixDisc('cancel_pool'),
    accounts: [
      { name: 'pool', writable: true },
      { name: 'creator', signer: true },
    ],
    args: [],
  },
  {
    name: 'refund_stale',
    discriminator: ixDisc('refund_stale'),
    accounts: [{ name: 'pool', writable: true }],
    args: [],
  },
];

const errors = [
  ['InvalidName', 'Pool name must be 1 to 64 bytes'],
  ['DescriptionTooLong', 'Description must be 200 bytes or fewer'],
  ['EntryFeeZero', 'Entry fee must be greater than zero'],
  ['InvalidParticipantRange', 'Participants must be between 2 and 100'],
  ['InvalidLegCount', 'A pool must have between 2 and 8 legs'],
  ['EntryDeadlineTooSoon', 'Entry deadline must be more than 60 seconds in the future'],
  ['EntryDeadlineAfterLegEnd', 'Entry deadline must be at or before the earliest leg end'],
  ['DuplicateMarket', 'The same market cannot appear twice'],
  ['MarketAccountCountMismatch', 'One market account is required per leg, in leg order'],
  ['InvalidMarketOwner', 'Market account is not owned by the PREDICT program'],
  ['MarketMismatch', 'Market account does not match the declared market'],
  ['MarketIdMismatch', 'Market id does not match the declared market id'],
  ['InvalidMarketAccount', 'Market account data is truncated or malformed'],
  ['MarketAlreadyResolved', 'Market is already resolved'],
  ['MarketEndsTooSoon', 'Market ends too soon to create a pool'],
  ['CreatorControlsMarket', "Pool creator controls this market's resolution"],
  ['PoolNotOpen', 'Pool is not open'],
  ['EntryClosed', 'Pool entry deadline has passed'],
  ['PoolFull', 'Pool is full'],
  ['InvalidPicks', "Picks contain bits outside the pool's legs"],
  ['TicketCountOverflow', 'Ticket count overflow'],
  ['PoolTerminal', 'Pool is in a terminal state'],
  ['PoolCancelled', 'Pool is cancelled'],
  ['LegIndexOutOfRange', 'Leg index is out of range'],
  ['OutcomeAlreadyRecorded', 'Leg outcome has already been recorded'],
  ['MarketNotEnded', 'Market has not reached its end time'],
  ['MarketNotResolved', 'Market is not resolved'],
  ['InvalidWinningSide', 'Market winning side is invalid'],
  ['LegsNotResolved', 'Not all legs are resolved'],
  ['AllLegsResolved', 'All legs are resolved; finalize the pool instead of refunding'],
  ['TooManyTicketsInBatch', 'At most 10 tickets can be finalized per call'],
  ['TicketWrongPool', 'Ticket does not belong to this pool'],
  ['TicketIndexOutOfRange', 'Ticket index is out of range'],
  ['InvalidTicket', 'Ticket account is invalid'],
  ['FinalizedExceedsTicketCount', 'Finalized ticket count would exceed ticket count'],
  ['WinnerCountOverflow', 'Winner count overflow'],
  ['PoolNotClaimable', 'Pool is not claimable'],
  ['TicketAlreadyClaimed', 'Ticket already claimed'],
  ['TicketNotWinner', 'Ticket did not match every resolved leg'],
  ['TicketNotOwned', 'Ticket does not belong to the claimer'],
  ['NoClaimers', 'No claims are available'],
  ['AllClaimsPaid', 'All claims have been paid'],
  ['MathOverflow', 'Arithmetic overflow'],
  ['ZeroPayout', 'Payout would be zero'],
  ['InsufficientVault', 'Vault balance is insufficient for the next payout'],
  ['PoolNotLockable', 'Pool cannot be locked until the deadline passes or it fills'],
  ['PoolAlreadyCancelled', 'Pool is already cancelled'],
  ['NotStale', 'Pool is not stale yet'],
  ['Unauthorized', 'Signer is not the pool creator'],
  ['InvalidWinnerCount', 'More winners than tickets'],
].map(([name, msg], index) => ({ code: 6000 + index, name, msg }));

const idl = {
  address: PROGRAM_ID,
  metadata: { name: 'poolshare', version: '0.1.0', spec: '0.1.0' },
  instructions,
  accounts: [account('Pool'), account('Ticket'), account('EntryMarker')],
  types: [legInput, poolLeg, pool, ticket, entryMarker],
  errors,
};

const out = path.resolve(__dirname, '..', 'onchain', 'idl', 'poolshare.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(idl, null, 2) + '\n');
console.log('wrote', out, 'instructions', instructions.length, 'errors', errors.length);
