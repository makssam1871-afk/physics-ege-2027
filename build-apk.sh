#!/usr/bin/env bash
set -euo pipefail
umask 077

ROOT="$(cd "$(dirname "$0")" && pwd)"
SDK_ROOT="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/android-sdk}}"
if [ ! -d "$SDK_ROOT/platforms" ] && [ -d "/opt/android-sdk/platforms" ]; then
  SDK_ROOT="/opt/android-sdk"
fi
TARGET_API=""
PLATFORM=""
for api in 35 34; do
  if [ -f "$SDK_ROOT/platforms/android-$api/android.jar" ]; then
    TARGET_API="$api"
    PLATFORM="$SDK_ROOT/platforms/android-$api/android.jar"
    break
  fi
done
if [ -z "$PLATFORM" ]; then
  echo "ERROR: android-34 or android-35 platform not found under $SDK_ROOT/platforms" >&2
  exit 1
fi
if [ -d "$SDK_ROOT/build-tools" ] && ! command -v aapt2 >/dev/null 2>&1; then
  latest=$(find -L "$SDK_ROOT/build-tools" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -1)
  if [ -n "$latest" ]; then export PATH="$PATH:$latest"; fi
fi
PRIVATE="$ROOT/private"
SUFFIX=""
if [ "${PREVIEW:-0}" = 1 ]; then
  PRIVATE="$PRIVATE/preview"
  SUFFIX="-preview"
fi
mkdir -p "$PRIVATE"

A="$ROOT/android"
B="${TMPDIR:-${HOME:-/tmp}/tmp}/build-android"
rm -rf "$B"
mkdir -p "$B/classes" "$B/gen" "$B/dex" "$B/assets"

echo "[0/7] Building web bundle..."
NODE_PATH="${NODE_PATH:-$HOME/node_modules}" node "$ROOT/build-web.cjs"

echo "[1/7] Packaging web assets..."
cp -r "$ROOT/web" "$B/assets/trainer"
# A side-by-side preview is deliberately not an update to the user's installation.
python3 - "$A/AndroidManifest.xml" "$B/AndroidManifest.xml" "$TARGET_API" "$SUFFIX" <<'PYMAN'
import sys,pathlib,re
src,dst,api,suffix=sys.argv[1:]
s=re.sub(r'android:targetSdkVersion="[0-9]+"',f'android:targetSdkVersion="{api}"', pathlib.Path(src).read_text(encoding='utf-8'))
if suffix:
    s=s.replace('package="ru.physics.ege2025"','package="ru.physics.ege2027.preview"').replace('android:name=".MainActivity"','android:name="ru.physics.ege2025.MainActivity"').replace('Физика ЕГЭ', 'Физика ЕГЭ · 2027.2')
pathlib.Path(dst).write_text(s,encoding='utf-8')
PYMAN

echo "[2/7] Compiling resources with aapt2 (SDK API $TARGET_API)..."
aapt2 compile --dir "$A/res" -o "$B/resources.zip"
aapt2 link -o "$B/resources.apk" \
  --manifest "$B/AndroidManifest.xml" \
  -I "$PLATFORM" \
  --java "$B/gen" \
  --min-sdk-version 26 \
  --target-sdk-version "$TARGET_API" \
  -A "$B/assets" \
  "$B/resources.zip"

echo "[3/7] Compiling Java classes with javac..."
mapfile -d '' java_sources < <(find "$A/src" "$B/gen" -name '*.java' -print0)
javac -encoding UTF-8 -source 8 -target 8 -Xlint:-options \
  -classpath "$PLATFORM" \
  -d "$B/classes" \
  "${java_sources[@]}"

echo "[4/7] Converting bytecode to DEX with d8..."
mapfile -d '' classes < <(find "$B/classes" -name '*.class' -print0)
d8 --lib "$PLATFORM" --min-api 26 --output "$B/dex" "${classes[@]}"

echo "[5/7] Packing classes.dex into APK..."
cp "$B/resources.apk" "$B/unsigned.apk"
python3 - "$B" <<'PY'
import sys, zipfile, pathlib
p = pathlib.Path(sys.argv[1])
with zipfile.ZipFile(p / 'unsigned.apk', 'a', zipfile.ZIP_DEFLATED) as z:
    for f in (p / 'dex').glob('*.dex'):
        z.write(f, f.name)
PY

echo "[6/7] Aligning APK with zipalign..."
zipalign -p -f 4 "$B/unsigned.apk" "$B/aligned.apk"

echo "[7/7] Signing APK with new individual certificate..."
KEYSTORE="$PRIVATE/ege2025-signing.p12"
KEYPASS="$PRIVATE/ege2025-key.pass"

if [ ! -f "$KEYSTORE" ]; then
    python3 -c 'import secrets, pathlib, sys; pathlib.Path(sys.argv[1]).write_text(secrets.token_hex(24))' "$KEYPASS"
    keytool -genkeypair -keystore "$KEYSTORE" \
      -storetype PKCS12 \
      -storepass:file "$KEYPASS" \
      -keypass:file "$KEYPASS" \
      -alias ege2025 \
      -keyalg RSA -keysize 2048 -validity 10000 \
      -dname 'CN=Physics EGE 2025, OU=School Individual Project, O=Physics Lab, C=RU'
fi

OUT_APK="$ROOT/physics-ege-2025${SUFFIX}.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass "file:$KEYPASS" --out "$OUT_APK" "$B/aligned.apk"
apksigner verify --verbose "$OUT_APK"

echo "==========================================================="
echo "ГОТОВО! Новый автономный APK собран:"
echo "$OUT_APK"
echo "==========================================================="
