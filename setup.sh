#!/bin/bash
#
# Create the tcopy configuration file from .env.example.
#
# The copy goes to .env in your config directory, not to this checkout. An
# existing .env is never overwritten.
#
# Usage:
#   ./setup.sh

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

case "${1:-}" in
  -h|--help)
    awk 'NR > 1 { if ($0 !~ /^#/) exit; sub(/^# ?/, ""); print }' "$0"
    exit 0
    ;;
  '') ;;
  *)
    echo "Error: unknown argument: $1 (use --help)" >&2
    exit 1
    ;;
esac

# Config lives in a per-user directory rather than the checkout — see config.js.
CONFIG_DIR="${TCOPY_CONFIG_DIR:-${XDG_CONFIG_HOME:-$HOME/.config}/tcopy}"
ENV_FILE="$CONFIG_DIR/.env"

# Settings from before the single .env count as an existing configuration.
node "$SCRIPT_DIR/utils/mergeEnvFiles.cjs" "$CONFIG_DIR"

if [ -e "$ENV_FILE" ]; then
  echo "==> $ENV_FILE already exists; left unchanged."
  echo "    Edit it to change settings. See .env.example for what each one means."
  exit 0
fi

mkdir -p "$CONFIG_DIR"
cp .env.example "$ENV_FILE"

echo "==> Created $ENV_FILE"
echo "Next step:  edit it and set MODE; the comments in it explain each setting."
