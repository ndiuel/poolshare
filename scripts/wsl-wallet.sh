#!/usr/bin/env bash
set -euo pipefail

export PATH="/home/ndiuel/.local/share/solana/install/active_release/bin:/home/ndiuel/.cargo/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

KEY=/home/ndiuel/.config/solana/id.json
mkdir -p /home/ndiuel/.config/solana

if [ ! -f "$KEY" ]; then
  solana-keygen new --no-bip39-passphrase --silent -o "$KEY"
fi

PUB=$(solana-keygen pubkey "$KEY")
echo "pubkey=$PUB"
echo "--- balance before ---"
solana balance "$PUB" --url https://api.devnet.solana.com || true

echo "--- airdrop 2 ---"
solana airdrop 2 "$PUB" --url https://api.devnet.solana.com || true
echo "--- airdrop 1 ---"
solana airdrop 1 "$PUB" --url https://api.devnet.solana.com || true

echo "--- balance after ---"
solana balance "$PUB" --url https://api.devnet.solana.com || true
