#!/bin/bash
# One-time setup for the Code Init Notes Telegram bot. Run: bash workers/notes-bot/setup.sh
# BOT=<token> CHAT=<chat id> bash setup.sh skips those two questions. No password needed:
# the bot gets its own Firebase account (notesbot@admin.codeinit.site) with a random password.
# Steps: create the bot account -> deploy the notes rules -> deploy the worker -> secrets -> connect Telegram.
set -euo pipefail
cd "$(dirname "$0")"
API_KEY=AIzaSyC3SjzehfKmIbcI7H5ur9Ry5l6bLMw3WGw
BOT_EMAIL=notesbot@admin.codeinit.site
PW_FILE="$HOME/.codeinit/notes-bot.pw"     # kept so a re-run can reuse the account
json() { python3 -I -c "import json,sys; d=json.load(sys.stdin); print(eval(sys.argv[1], {}, {'d': d}))" "$1"; }
auth() { curl -s -X POST "https://identitytoolkit.googleapis.com/v1/accounts:$1?key=$API_KEY" -H 'Content-Type: application/json' -H 'Referer: https://codeinit.site/' \
  --data "$(python3 -I -c 'import json,sys; print(json.dumps({"email": sys.argv[1], "password": sys.argv[2], "returnSecureToken": True}))' "$BOT_EMAIL" "$2")" \
  | json "'yes' if 'idToken' in d else d.get('error', {}).get('message', 'error')"; }

echo "== 1/6 Telegram bot"
BOT=${BOT:-}
[ -n "$BOT" ] || { read -rsp "  Bot token (from @BotFather, hidden): " BOT; echo; }
NAME=$(curl -s "https://api.telegram.org/bot$BOT/getMe" | json "d['result']['username'] if d.get('ok') else ''")
[ -n "$NAME" ] || { echo "  That token was not accepted by Telegram."; exit 1; }
echo "  ✔ Bot @$NAME"
CHAT=${CHAT:-}
if [ -z "$CHAT" ]; then
  curl -s "https://api.telegram.org/bot$BOT/deleteWebhook" >/dev/null
  echo "  Open Telegram and send any message (e.g. hi) to @$NAME …"
  for i in $(seq 1 60); do
    CHAT=$(curl -s "https://api.telegram.org/bot$BOT/getUpdates?timeout=5" | json "([u['message']['chat']['id'] for u in d.get('result', []) if 'message' in u] or [''])[-1]")
    [ -n "$CHAT" ] && break
  done
  [ -n "$CHAT" ] || { echo "  No message arrived. Run this again and message the bot."; exit 1; }
fi
echo "  ✔ Chat id $CHAT"

echo "== 2/6 Bot's Firebase account ($BOT_EMAIL)"
mkdir -p "$(dirname "$PW_FILE")"; chmod 700 "$(dirname "$PW_FILE")"
if [ -s "$PW_FILE" ] && [ "$(auth signInWithPassword "$(cat "$PW_FILE")")" = "yes" ]; then
  echo "  ✔ Account already set up"
else
  # The project's password policy allows at most 15 characters; include upper, lower, digit and symbol.
  PW="Nb7_$(openssl rand -base64 24 | tr -dc 'A-Za-z0-9' | cut -c1-11)"
  R=$(auth signUp "$PW")
  [ "$R" = "yes" ] || { echo "  Could not create the account ($R). If it says EMAIL_EXISTS, delete $BOT_EMAIL in Firebase Console → Authentication and run this again."; exit 1; }
  (umask 077; printf '%s' "$PW" > "$PW_FILE")
  echo "  ✔ Account created"
fi
PW=$(cat "$PW_FILE")

echo "== 3/6 Notes rules (let the bot account add notes)"
(cd ../.. && firebase deploy --only firestore:rules,storage --project codeinit-bf520 --non-interactive | tail -2)

echo "== 4/6 Deploy the bot"
OUT=$(npx wrangler deploy 2>&1) || { echo "$OUT"; exit 1; }
URL=$(echo "$OUT" | grep -oE 'https://[a-z0-9.-]+\.workers\.dev' | head -1)
[ -n "$URL" ] || { echo "$OUT"; echo "  Could not find the worker URL above."; exit 1; }
echo "  ✔ $URL"

echo "== 5/6 Secrets"
HOOK=$(openssl rand -hex 24)
printf '%s' "$BOT"  | npx wrangler secret put TELEGRAM_BOT_TOKEN   >/dev/null
printf '%s' "$HOOK" | npx wrangler secret put WEBHOOK_SECRET       >/dev/null
printf '%s' "$PW"   | npx wrangler secret put NOTES_ADMIN_PASSWORD >/dev/null
printf '%s' "$CHAT" | npx wrangler secret put ALLOWED_CHAT_IDS     >/dev/null
echo "  ✔ Saved"

echo "== 6/6 Connect Telegram"
curl -s "https://api.telegram.org/bot$BOT/setWebhook" -H 'Content-Type: application/json' \
  --data "{\"url\":\"$URL/telegram\",\"secret_token\":\"$HOOK\",\"allowed_updates\":[\"message\"],\"drop_pending_updates\":true}" | json "'  ✔ Webhook set' if d.get('ok') else '  ✖ ' + d.get('description', '')"
curl -s "https://api.telegram.org/bot$BOT/setMyCommands" -H 'Content-Type: application/json' \
  --data '{"commands":[{"command":"help","description":"How to add a note"},{"command":"skip","description":"Leave the description empty"},{"command":"cancel","description":"Stop the current note"}]}' >/dev/null
curl -s "https://api.telegram.org/bot$BOT/sendMessage" -d chat_id="$CHAT" -d text="✅ Code Init Notes bot is ready. Send a PDF, PNG or JPG to add a note." >/dev/null
echo "Done. Send a PDF, PNG or JPG to @$NAME."
