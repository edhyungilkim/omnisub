#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
EXT_DIR="$ROOT_DIR/extension"
DIST_DIR="$ROOT_DIR/dist"
STAGE="$DIST_DIR/chrome-staging"
ZIP_PATH="$DIST_DIR/omnisub-chrome.zip"

rm -rf "$STAGE" "$ZIP_PATH"
mkdir -p "$STAGE"
cp -R "$EXT_DIR/"* "$STAGE/"

# Strip Safari-only nativeMessaging permission for a clean Chrome Web Store package.
python3 - "$STAGE/manifest.json" <<'PY'
import json, sys
p = sys.argv[1]
data = json.load(open(p, 'r', encoding='utf-8'))
data['permissions'] = [x for x in data.get('permissions', []) if x != 'nativeMessaging']
data.pop('browser_specific_settings', None)
with open(p, 'w', encoding='utf-8') as f:
    json.dump(data, f, indent=2)
    f.write('\n')
PY

(cd "$STAGE" && zip -r "$ZIP_PATH" . > /dev/null)
rm -rf "$STAGE"
echo "Done: $ZIP_PATH"
ls -lh "$ZIP_PATH"
