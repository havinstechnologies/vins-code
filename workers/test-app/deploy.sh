#!/bin/bash
# Deploys the Cloud Init test backend (Cloudflare Worker "test-app" on the cloudgcp08 account):
# FDE-only batch, CodeInit logins, and FDE test results/points/explanations saved to CodeInit Firestore.
# worker.js is the deployed bundle (the original source is not in this repo); edit it here and rerun.
# Rollback the backend at any time: wrangler rollback 12ae2ce0-63c7-4545-80f0-cce9a755c01c
set -euo pipefail
cd "$(dirname "$0")"

PROJECT=codeinit-bf520
SA=test-app-firestore@$PROJECT.iam.gserviceaccount.com
ACCOUNT=1d7c9b027250eafbdea3ff5d2fa017a7

echo "== 1/4 Service account (Firestore read/write only)"
gcloud iam service-accounts describe "$SA" --project "$PROJECT" >/dev/null 2>&1 \
  || gcloud iam service-accounts create test-app-firestore --project "$PROJECT" --display-name "Test app Firestore writer"
gcloud projects add-iam-policy-binding "$PROJECT" --member "serviceAccount:$SA" --role roles/datastore.user --condition=None --quiet >/dev/null
KEY=$(mktemp)
TMP=$(mktemp -d)
trap 'rm -rf "$KEY" "$TMP"' EXIT
gcloud iam service-accounts keys create "$KEY" --iam-account "$SA" --project "$PROJECT"
wrangler secret put FIRESTORE_SA --name test-app < "$KEY"
rm -f "$KEY"

echo "== 2/4 Deploy backend (keeps all existing settings and secrets)"
TOKEN=$(grep -E '^oauth_token' "$HOME/Library/Preferences/.wrangler/config/default.toml" | cut -d'"' -f2)
curl -s -H "Authorization: Bearer $TOKEN" "https://api.cloudflare.com/client/v4/accounts/$ACCOUNT/workers/scripts/test-app/settings" > "$TMP/settings.json"
python3 -I - "$TMP/settings.json" "$TMP/metadata.json" <<'PY'
import json, sys
r = json.load(open(sys.argv[1]))["result"]
binds = [b for b in r["bindings"] if b["type"] != "secret_text"]
json.dump({"main_module": "worker.js", "compatibility_date": r["compatibility_date"], "compatibility_flags": r["compatibility_flags"],
           "bindings": binds, "keep_bindings": ["secret_text"], "observability": r["observability"], "usage_model": r["usage_model"]},
          open(sys.argv[2], "w"))
PY
curl -s -X PUT -H "Authorization: Bearer $TOKEN" "https://api.cloudflare.com/client/v4/accounts/$ACCOUNT/workers/scripts/test-app" \
  -F "metadata=@$TMP/metadata.json;type=application/json" -F "worker.js=@worker.js;type=application/javascript+module" \
  | python3 -I -c 'import json,sys; d=json.load(sys.stdin); print("deployed:", d["success"], d.get("errors") or "")'

echo "== 3/4 Firestore rules (students can read their own test records, nobody can edit)"
(cd ../.. && firebase deploy --only firestore:rules --project "$PROJECT" --non-interactive)

echo "== 4/4 Check"
sleep 4
curl -s https://test-app.cloudgcp08.workers.dev/api/auth/portals \
  | python3 -I -c 'import json,sys; [print("  batch:", p["batch"]["name"], p["mode"], p["projectId"]) for p in json.load(sys.stdin)["portals"]]'
echo "Done."
