#!/usr/bin/env bash
# Build the AllBot debug APK. Needs JDK 17 + Android SDK (platform 34).
# For the siap-pakai APK run ./make-rootfs.sh first (bundled rootfs asset).
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_HOME:=$HOME/android-sdk}"
export ANDROID_HOME
if [ ! -x "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" ]; then
  echo "Android SDK not found at $ANDROID_HOME" >&2
  echo "Install command-line tools, then: sdkmanager 'platforms;android-34' 'build-tools;34.0.0'" >&2
  exit 1
fi
if [ ! -x ./gradlew ]; then
  GRADLE_VERSION=8.7
  curl -fsSL -o /tmp/gradle.zip "https://services.gradle.org/distributions/gradle-${GRADLE_VERSION}-bin.zip"
  unzip -qo /tmp/gradle.zip -d /tmp
  "/tmp/gradle-${GRADLE_VERSION}/bin/gradle" wrapper --gradle-version "$GRADLE_VERSION"
fi
./gradlew assembleDebug
echo "APK: app/build/outputs/apk/debug/app-debug.apk"
