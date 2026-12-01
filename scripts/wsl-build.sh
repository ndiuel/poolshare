#!/usr/bin/env bash
set -euo pipefail

export PATH="/home/ndiuel/.local/share/solana/install/active_release/bin:/home/ndiuel/.cargo/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
# crates.io resolves to IPv6 here but the route is dead; the registry cache is
# already populated by `cargo check`, so resolve offline.
export CARGO_NET_OFFLINE=true

SRC=/mnt/c/Users/USER/projects/hack-solana/onchain
DST=/home/ndiuel/poolshare-onchain

mkdir -p "$DST"
cp -r "$SRC/programs/." "$DST/programs/"
cp "$SRC/Anchor.toml" "$DST/Anchor.toml"
cp "$SRC/Cargo.toml" "$DST/Cargo.toml"

cd "$DST/programs/poolshare"

echo "--- toolchain ---"
rustc --version
solana --version
echo "--- build ---"
cargo build-sbf 2>&1 | tail -120
