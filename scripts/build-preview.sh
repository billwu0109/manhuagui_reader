#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
export JAVA_HOME="${JAVA_HOME:-/Applications/Android Studio.app/Contents/jbr/Contents/Home}"
export PATH="$HOME/.local/share/manhuagui-tools/node/bin:$ANDROID_HOME/platform-tools:$JAVA_HOME/bin:$PATH"
export NODE_ENV=production
if [[ ! -d node_modules ]]; then npm ci --include=dev; fi
npm run check
npx expo prebuild --platform android --no-install
(cd android && ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a --max-workers=4)
mkdir -p build
cp android/app/build/outputs/apk/release/app-release.apk build/manhuagui_reader-preview-arm64.apk
