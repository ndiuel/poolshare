#!/usr/bin/env bash
set -euo pipefail

export PATH="/home/ndiuel/.local/share/solana/install/active_release/bin:/home/ndiuel/.cargo/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"

cd /home/ndiuel/.cargo/git/checkouts/anchor-abe899040bbade94/4c129b8
cargo install --path cli --locked --root /home/ndiuel/.anchor-cli 2>&1 | tail -60
