#!/bin/sh
# Installs the Code Init CLI for macOS and Linux:
#   curl -fsSL https://codeinit.site/cli/install.sh | sh
set -e
SITE="${CODEINIT_SITE:-https://codeinit.site}"
DIR="$HOME/.codeinit"
BIN="$HOME/.local/bin"

say() { printf '%s\n' "$*"; }
fail() { printf '\033[31m✖\033[0m %s\n' "$*" >&2; exit 1; }

command -v node >/dev/null 2>&1 || fail "Node.js 18+ is required. Install it from https://nodejs.org (or: brew install node), then run this again."
NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]')
[ "$NODE_MAJOR" -ge 18 ] || fail "Node.js 18+ is required (you have $(node -v)). Update from https://nodejs.org."

mkdir -p "$DIR" "$BIN"
curl -fsSL "$SITE/cli/codeinit.mjs" -o "$DIR/codeinit.mjs.tmp" || fail "Download failed."
grep -q "Code Init CLI" "$DIR/codeinit.mjs.tmp" || fail "Unexpected download."
mv "$DIR/codeinit.mjs.tmp" "$DIR/codeinit.mjs"

cat > "$BIN/codeinit" <<EOF
#!/bin/sh
exec node "$DIR/codeinit.mjs" "\$@"
EOF
chmod +x "$BIN/codeinit"

say ""
say "  ✔ Code Init CLI installed: $BIN/codeinit"
case ":$PATH:" in
  *":$BIN:"*) ;;
  *)
    SHELL_RC="$HOME/.profile"
    case "$SHELL" in */zsh) SHELL_RC="$HOME/.zshrc" ;; */bash) SHELL_RC="$HOME/.bashrc" ;; esac
    if ! grep -qs 'codeinit cli' "$SHELL_RC"; then
      printf '\n# codeinit cli\nexport PATH="$HOME/.local/bin:$PATH"\n' >> "$SHELL_RC"
    fi
    say "  Added ~/.local/bin to your PATH in $SHELL_RC — open a new terminal (or run: export PATH=\"\$HOME/.local/bin:\$PATH\")."
    ;;
esac
say ""
if [ "${CODEINIT_SKIP_START:-0}" != "1" ] && [ -r /dev/tty ] && [ -w /dev/tty ]; then
  say "  Starting CodeInit — approve the login in your browser, then your full-screen assistant opens."
  exec node "$DIR/codeinit.mjs" login --start </dev/tty >/dev/tty 2>&1
else
  say "  Next: codeinit login --start"
fi
