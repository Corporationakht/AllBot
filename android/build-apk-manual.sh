#!/usr/bin/env bash
# Build a debug APK without Gradle (aapt2 + javac + d8 + apksigner).
# Needs JDK 17 and Android SDK platform 34 + build-tools 34.
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_HOME:=$HOME/android-sdk}"
: "${JAVA_HOME:?Set JAVA_HOME to a JDK 17}"
export PATH="$JAVA_HOME/bin:$PATH"
BT="$ANDROID_HOME/build-tools/34.0.0"
JAR="$ANDROID_HOME/platforms/android-34/android.jar"
OUT=app/build/outputs/apk/debug
WORK=$(mktemp -d)
mkdir -p "$OUT" "$WORK/classes" "$WORK/dex"
"$BT/aapt2" compile --dir app/src/main/res -o "$WORK/res.zip"
"$BT/aapt2" link -o "$WORK/unsigned.apk" -I "$JAR" \
  --manifest app/src/main/AndroidManifest.xml \
  --java "$WORK/gen" --min-sdk-version 26 --target-sdk-version 34 \
  --version-code 4 --version-name 0.4.0 "$WORK/res.zip"
"$JAVA_HOME/bin/javac" -encoding UTF-8 -source 17 -target 17 -cp "$JAR" -d "$WORK/classes" \
  $(find app/src/main/java "$WORK/gen" -name '*.java')
"$BT/d8" --lib "$JAR" --min-api 26 --output "$WORK/dex" $(find "$WORK/classes" -name '*.class')
(cd "$WORK/dex" && zip -q "$WORK/unsigned.apk" classes.dex)
# Bundle PRoot native libs (arm64) so Android extracts them to nativeLibraryDir,
# the only location modern Android allows executing binaries from.
mkdir -p "$WORK/lib/arm64-v8a"
cp app/src/main/jniLibs/arm64-v8a/*.so "$WORK/lib/arm64-v8a/"
(cd "$WORK" && zip -q -r "$WORK/unsigned.apk" lib)
"$BT/zipalign" -f 4 "$WORK/unsigned.apk" "$WORK/aligned.apk"
KEYSTORE="$WORK/debug.keystore"
"$JAVA_HOME/bin/keytool" -genkeypair -keystore "$KEYSTORE" -storepass android \
  -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 \
  -validity 10000 -dname "CN=Android Debug,O=AllBot,C=ID" >/dev/null 2>&1
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass pass:android \
  --out "$OUT/app-debug.apk" "$WORK/aligned.apk"
"$BT/apksigner" verify "$OUT/app-debug.apk"
echo "APK: $OUT/app-debug.apk"
