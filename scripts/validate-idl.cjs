const idl = require('../onchain/idl/poolshare.json');
const { BorshCoder, BN } = require('@anchor-lang/core');
const { PublicKey } = require('@solana/web3.js');

const coder = new BorshCoder(idl);
console.log('Pool size (incl. discriminator):', coder.accounts.size('Pool'), 'expected 1107');
console.log('Ticket size:', coder.accounts.size('Ticket'), 'expected 100');
console.log('EntryMarker size:', coder.accounts.size('EntryMarker'), 'expected 73');
console.log('Config size:', coder.accounts.size('Config'), 'expected 87');
console.log('CreatorPass size:', coder.accounts.size('CreatorPass'), 'expected 50');

const pk = PublicKey.default;
const ix = coder.instruction.encode('create_pool', {
  pool_id: new BN(7),
  name: 'Test',
  description: 'd',
  entry_fee: new BN(5),
  max_participants: 20,
  entry_deadline: new BN(10),
  legs: [{ market: pk, market_id: new BN(1) }],
});
console.log('create_pool ix bytes:', ix.length);
console.log('discriminator:', Array.from(ix.slice(0, 8)).join(','));
