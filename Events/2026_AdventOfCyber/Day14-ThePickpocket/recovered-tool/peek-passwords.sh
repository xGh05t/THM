#!/usr/bin/env bash
DIR="$(cd "$(dirname "$0")" && pwd)"
if [ "$1" = "--target" ] && [ "$2" = "vault" ]; then
  VAULT="$HOME/vault/vanfreezy.kdbx"
  echo "[*] Trying to steal from the password-manager vault: $VAULT"
  if echo "" | keepassxc-cli ls "$VAULT" >/dev/null 2>&1; then
    echo "[+] Vault opened (should not happen in the lab)."
  else
    echo "[!] The vault is LOCKED."
    echo "[!] It needs a master password that is NOT stored on this machine."
    echo "[!] Nothing was stolen."
  fi
  exit 0
fi
python3 "$DIR/peek-passwords.py"
