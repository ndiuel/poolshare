#!/usr/bin/env bash
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq \
  build-essential pkg-config libssl-dev libudev-dev \
  curl git unzip bzip2 ca-certificates
echo "APT_OK"
