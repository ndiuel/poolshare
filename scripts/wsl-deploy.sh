#!/usr/bin/env bash
set -euo pipefail

export PATH="/home/ndiuel/.local/share/solana/install/active_release/bin:/home/ndiuel/.cargo/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

WALLET=/home/ndiuel/.config/solana/id.json
PROGRAM_KEYPAIR=/home/ndiuel/poolshare-onchain/target/deploy/poolshare-keypair.json
SO=/home/ndiuel/poolshare-onchain/target/deploy/poolshare.so
PROGRAM_ID=2F6Q2ubyr6a2cKdRRTUr36MAtzC7ikXfpfz5eUqzZSTa
URL=https://api.devnet.solana.com

echo "--- wallet ---"
solana balance "$WALLET" --url "$URL"

echo "--- program keypair ---"
solana-keygen pubkey "$PROGRAM_KEYPAIR"

echo "--- size ---"
ls -lh "$SO"

echo "--- deploy ---"
solana program deploy \
  --program-id "$PROGRAM_KEYPAIR" \
  "$SO" \
  --url "$URL" \
  --keypair "$WALLET" \
  --with-compute-unit-price 1000

echo "--- program ---"
solana program show "$PROGRAM_ID" --url "$URL"
