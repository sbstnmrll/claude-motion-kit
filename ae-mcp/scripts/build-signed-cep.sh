#!/usr/bin/env bash
# macOS counterpart of build-signed-cep.ps1: builds artifacts/AeMcpCEP.zxp from
# cep-plugin/ with a self-signed certificate. `ae-mcp --sign-cep` runs it on macOS.
#
# REQUIRED on After Effects 2026, which rejects unsigned CEP bundles ("Signature
# verification failed" in ~/Library/Logs/CSXS/CEP12-AEFT.log) even with
# PlayerDebugMode set. Re-run it whenever cep-plugin/ changes. The resulting .zxp is
# cross-platform (it installs on Windows too).
#
# Needs Adobe's ZXPSignCmd for macOS (https://github.com/Adobe-CEP/CEP-Resources,
# folder ZXPSignCMD). Looked up in this order:
#   1) $ZXPSIGNCMD   2) tools/ZXPSignCmd or tools/ZXPSignCmd-64bit in this repo   3) PATH
#
# The certificate (artifacts/ae-mcp-selfsigned.p12) and its password (.env.local,
# AE_MCP_CERT_PASSWORD, generated at random on first run) stay on this machine and
# are git-ignored. Never commit them.
#
#   bash scripts/build-signed-cep.sh
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
PLUGIN_SOURCE="$PROJECT_DIR/cep-plugin"
ARTIFACTS="$PROJECT_DIR/artifacts"
OUTPUT="${AE_MCP_ZXP_OUTPUT:-$ARTIFACTS/AeMcpCEP.zxp}"
CERT="${AE_MCP_CERT_PATH:-$ARTIFACTS/ae-mcp-selfsigned.p12}"
ENV_FILE="$PROJECT_DIR/.env.local"

[ -f "$PLUGIN_SOURCE/CSXS/manifest.xml" ] || { echo "cep-plugin/CSXS/manifest.xml not found" >&2; exit 1; }

# ---- ZXPSignCmd
SIGNER=""
for candidate in "${ZXPSIGNCMD:-}" "$PROJECT_DIR/tools/ZXPSignCmd" "$PROJECT_DIR/tools/ZXPSignCmd-64bit" "$(command -v ZXPSignCmd 2>/dev/null || true)"; do
  if [ -n "$candidate" ] && [ -f "$candidate" ]; then SIGNER="$candidate"; break; fi
done
if [ -z "$SIGNER" ]; then
  cat >&2 <<EOF
ZXPSignCmd (macOS build) not found.
Download it from https://github.com/Adobe-CEP/CEP-Resources (folder ZXPSignCMD), then either
  - put the binary at $PROJECT_DIR/tools/ZXPSignCmd, or
  - export ZXPSIGNCMD=/path/to/ZXPSignCmd
and run: node dist/index.js --sign-cep
If macOS blocks it: chmod +x <path> && xattr -d com.apple.quarantine <path>
On After Effects 2025 or older you can skip signing: node dist/index.js --install-cep --unsigned
EOF
  exit 1
fi
if [ ! -x "$SIGNER" ]; then
  echo "ZXPSignCmd is not executable: $SIGNER (run: chmod +x \"$SIGNER\"; if macOS blocks it: xattr -d com.apple.quarantine \"$SIGNER\")" >&2
  exit 1
fi
echo "Signing with: $SIGNER"
mkdir -p "$ARTIFACTS"

# ---- certificate password: env, then .env.local, else generate one
PASSWORD="${AE_MCP_CERT_PASSWORD:-}"
if [ -z "$PASSWORD" ] && [ -f "$ENV_FILE" ]; then
  PASSWORD="$(grep -E '^AE_MCP_CERT_PASSWORD=' "$ENV_FILE" | head -1 | cut -d= -f2- || true)"
fi
if [ -z "$PASSWORD" ]; then
  if [ -f "$CERT" ]; then
    echo "$CERT exists but no password was found (AE_MCP_CERT_PASSWORD or .env.local). Delete that .p12 to create a new one, or set the password." >&2
    exit 1
  fi
  PASSWORD="$(od -An -N16 -tx1 /dev/urandom | tr -d ' \n')"
  printf 'AE_MCP_CERT_PASSWORD=%s\n' "$PASSWORD" >>"$ENV_FILE"
  chmod 600 "$ENV_FILE" 2>/dev/null || true
  echo "Generated a certificate password and stored it in .env.local (git-ignored)."
fi

# Warn loudly if the key material would be committed.
if command -v git >/dev/null 2>&1 && git -C "$PROJECT_DIR" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  for f in "$CERT" "$ENV_FILE"; do
    if ! git -C "$PROJECT_DIR" check-ignore -q "$f"; then
      echo "WARNING: $f is not git-ignored. Add it to .gitignore before committing anything." >&2
    fi
  done
fi

# ---- self-signed certificate
if [ ! -f "$CERT" ]; then
  "$SIGNER" -selfSignedCert US NA "ae-mcp" "AE MCP Bridge" "$PASSWORD" "$CERT"
  chmod 600 "$CERT" 2>/dev/null || true
fi

# ---- sign + verify
[ -f "$OUTPUT" ] && rm -f "$OUTPUT"
"$SIGNER" -sign "$PLUGIN_SOURCE" "$OUTPUT" "$CERT" "$PASSWORD"
"$SIGNER" -verify "$OUTPUT"
echo "Signed package: $OUTPUT"
echo "Next: node dist/index.js --install-cep   (After Effects fully closed)"
