#!/usr/bin/env bash
set -euo pipefail
if ! grep -q 'precedence ::ffff:0:0/96' /etc/gai.conf; then
  echo 'precedence ::ffff:0:0/96  100' >> /etc/gai.conf
fi
echo "--- resolution order ---"
getent ahosts index.crates.io | head -4
