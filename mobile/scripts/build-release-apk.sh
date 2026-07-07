#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

# Parse --env flag (default: preview)
APP_ENV="preview"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --env) APP_ENV="$2"; shift 2 ;;
    *) echo "Unknown argument: $1" >&2; exit 1 ;;
  esac
done

ENV_FILE=".env.${APP_ENV}"
if [[ ! -f "$ENV_FILE" ]]; then
  echo "Error: env file '$ENV_FILE' not found" >&2
  exit 1
fi

VERSION=$(node -p "require('./package.json').version")
GITHUB_SHA=$(git rev-parse --short HEAD)
APK_NAME="oumischool-mobile-v${VERSION}-${GITHUB_SHA}-${APP_ENV}.apk"
RELEASES_DIR="./releases"

echo "Building release APK v${VERSION} (${GITHUB_SHA}) with env: ${APP_ENV}..."

# 1. Load env vars from the selected file and generate native Android project
set -a
# shellcheck source=/dev/null
source "$ENV_FILE"
set +a
NODE_ENV=production bunx expo prebuild --platform android

# 2. Build release APK
cd android
./gradlew assembleRelease
cd ..

# 3. Copy APK to releases/
mkdir -p "$RELEASES_DIR"
APK_SOURCE="android/app/build/outputs/apk/release/app-release.apk"

if [[ ! -f "$APK_SOURCE" ]]; then
  echo "Error: APK not found at $APK_SOURCE" >&2
  exit 1
fi

cp "$APK_SOURCE" "${RELEASES_DIR}/${APK_NAME}"
echo "APK saved to ${RELEASES_DIR}/${APK_NAME}"
