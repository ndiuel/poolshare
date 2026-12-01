#!/usr/bin/env bash
set -euo pipefail

export PATH="/home/ndiuel/.local/share/solana/install/active_release/bin:/home/ndiuel/.cargo/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
export CARGO_NET_OFFLINE=true

cd /home/ndiuel/poolshare-onchain
cargo test --manifest-path programs/poolshare/Cargo.toml 2>&1 | tail -60
