#!/bin/zsh
# Builds and packages the non-notarized community fork for Apple silicon and Intel.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.cargo/bin:$PATH"
./build.sh
version=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' Resources/Info.plist)
app='build/Snowhush Friends.app'
rm -rf "$app"
ditto build/Snowhush.app "$app"
cp LICENSE "$app/Contents/Resources/Fork-LICENSE.txt"
cp FRIENDS.md "$app/Contents/Resources/Fork-README.md"
codesign --force --deep --sign - "$app"
codesign --verify --deep --strict "$app"
mkdir -p dist
base="Snowhush-Friends-$version-universal"
ditto -c -k --sequesterRsrc --keepParent "$app" "dist/$base.zip"
stage=$(mktemp -d "$PWD/build/dmg.XXXXXX")
trap 'rm -rf "$stage"' EXIT
ditto "$app" "$stage/Snowhush Friends.app"
ln -s /Applications "$stage/Applications"
cp FRIENDS.md "$stage/READ-ME.md"
cp LICENSE "$stage/LICENSE.txt"
hdiutil create -volname 'Snowhush Friends' -srcfolder "$stage" -ov -format UDZO "dist/$base.dmg"
(cd dist && shasum -a 256 "$base.dmg" "$base.zip" > SHA256SUMS.txt)
echo "Packages: dist/$base.dmg and dist/$base.zip"
