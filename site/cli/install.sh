#!/bin/sh
# Installs the Vins Code CLI for macOS and Linux:
#   curl -fsSL https://vins-code.havinstechnologies.workers.dev/cli/install.sh | sh
set -e
SITE="${VINSCODE_SITE:-https://vins-code.havinstechnologies.workers.dev}"
DIR="$HOME/.vinscode"
BIN="$HOME/.local/bin"

say() { printf '%s\n' "$*"; }
fail() { printf '\033[31m✖\033[0m %s\n' "$*" >&2; exit 1; }

command -v node >/dev/null 2>&1 || fail "Node.js 18+ is required. Install it from https://nodejs.org (or: brew install node), then run this again."
NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]')
[ "$NODE_MAJOR" -ge 18 ] || fail "Node.js 18+ is required (you have $(node -v)). Update from https://nodejs.org."

mkdir -p "$DIR" "$BIN"
curl -fsSL "$SITE/cli/vinscode.mjs" -o "$DIR/vinscode.mjs.tmp" || fail "Download failed."
grep -q "Vins Code CLI" "$DIR/vinscode.mjs.tmp" || fail "Unexpected download."
mv "$DIR/vinscode.mjs.tmp" "$DIR/vinscode.mjs"

cat > "$BIN/vinscode" <<EOF
#!/bin/sh
exec node "$DIR/vinscode.mjs" "\$@"
EOF
chmod +x "$BIN/vinscode"

say ""
say "  ✔ Vins Code CLI installed: $BIN/vinscode"
case ":$PATH:" in
  *":$BIN:"*) ;;
  *)
    SHELL_RC="$HOME/.profile"
    case "$SHELL" in */zsh) SHELL_RC="$HOME/.zshrc" ;; */bash) SHELL_RC="$HOME/.bashrc" ;; esac
    if ! grep -qs 'vinscode cli' "$SHELL_RC"; then
      printf '\n# vinscode cli\nexport PATH="$HOME/.local/bin:$PATH"\n' >> "$SHELL_RC"
    fi
    say "  Added ~/.local/bin to your PATH in $SHELL_RC — open a new terminal (or run: export PATH=\"\$HOME/.local/bin:\$PATH\")."
    ;;
esac
say ""
if [ "${VINSCODE_SKIP_START:-0}" != "1" ] && [ -r /dev/tty ] && [ -w /dev/tty ]; then
  say "  Starting Vins Code — approve the login in your browser, then your full-screen assistant opens."
  exec node "$DIR/vinscode.mjs" login --start </dev/tty >/dev/tty 2>&1
else
  say "  Next: vinscode login --start"
fi
