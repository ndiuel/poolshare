#!/usr/bin/env bash
set -uo pipefail
echo "--- ipv4 https ---"
curl -4 -s -o /dev/null -w "%{http_code}\n" -m 12 https://index.crates.io/config.json || echo fail
echo "--- ipv6 https ---"
curl -6 -s -o /dev/null -w "%{http_code}\n" -m 8 https://index.crates.io/config.json || echo fail
echo "--- v4 addrs ---"
getent ahostsv4 index.crates.io || true
echo "--- v6 addrs ---"
getent ahostsv6 index.crates.io || true
echo "--- gai ---"
grep -v '^#' /etc/gai.conf | grep -v '^$' | head -10 || true
