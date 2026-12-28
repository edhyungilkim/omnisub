#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
EXT_DIR="$ROOT_DIR/extension"
SAFARI_RES="$ROOT_DIR/safari-app/Local Live Translate/Local Live Translate Extension/Resources"
XCODEPROJ="$ROOT_DIR/safari-app/Local Live Translate/Local Live Translate.xcodeproj"
DERIVED="$ROOT_DIR/safari-app/DerivedData"
DIST_DIR="$ROOT_DIR/dist"
STAGING_DIR="$DIST_DIR/dmg-staging"
DMG_PATH="$DIST_DIR/OmniSub.dmg"
CONFIG="${CONFIG:-Release}"
SIGN_ID="${DEVELOPER_ID:--}"

echo "==> 1/4 Syncing extension/ -> Safari extension Resources/"
mkdir -p "$SAFARI_RES"
cp -R "$EXT_DIR/"* "$SAFARI_RES/"

echo "==> 2/4 Running JS syntax checks & unit tests"
for f in "$EXT_DIR/background.js" "$EXT_DIR/offscreen.js" "$EXT_DIR/popup/popup.js" "$EXT_DIR"/src/*.js "$EXT_DIR"/src/adapters/*.js; do
  node --check "$f"
done
node --test "$ROOT_DIR/tests/core.test.js"

echo "==> 3/4 Building Local Live Translate.app ($CONFIG)"
if [ "$SIGN_ID" = "-" ]; then
  xcodebuild \
    -project "$XCODEPROJ" \
    -scheme "Local Live Translate" \
    -configuration "$CONFIG" \
    -derivedDataPath "$DERIVED" \
    CODE_SIGN_IDENTITY="-" \
    CODE_SIGNING_ALLOWED=YES \
    CODE_SIGNING_REQUIRED=NO \
    DEVELOPMENT_TEAM="" \
    build
else
  xcodebuild \
    -project "$XCODEPROJ" \
    -scheme "Local Live Translate" \
    -configuration "$CONFIG" \
    -derivedDataPath "$DERIVED" \
    CODE_SIGN_IDENTITY="$SIGN_ID" \
    OTHER_CODE_SIGN_FLAGS="--options=runtime" \
    build
fi

APP_PATH="$DERIVED/Build/Products/$CONFIG/Local Live Translate.app"
test -d "$APP_PATH"

echo "==> 4/4 Creating drag-to-Applications DMG (OmniSub.app)"
rm -rf "$STAGING_DIR" "$DMG_PATH"
mkdir -p "$STAGING_DIR"
cp -R "$APP_PATH" "$STAGING_DIR/OmniSub.app"
ln -s /Applications "$STAGING_DIR/Applications"

hdiutil create \
  -volname "OmniSub" \
  -srcfolder "$STAGING_DIR" \
  -ov \
  -format UDZO \
  "$DMG_PATH"

rm -rf "$STAGING_DIR"
echo "Done: $DMG_PATH"
ls -lh "$DMG_PATH"
