#!/usr/bin/env bash
# Check that this package depends on the native VoiceMint SDKs by explicit,
# released versions, never by local paths. Used by release.yml.
#
#   check-native-deps.sh <android build.gradle> <podspec> [--require-published]
#
# - <android build.gradle> must declare `def voicemintAndroidVersion = "X.Y.Z"`
#   and use it for com.alphaaiservice.voicemint:voicemint-android; mavenLocal()
#   is allowed only behind the voicemintUseMavenLocal opt-in, and flatDir /
#   files() / fileTree() / project() dependencies are refused.
# - <podspec> must take voicemint-ios from its GitHub repository at one
#   explicit version: voicemint_ios_url = "https://github.com/alphaaiservice/voicemint-ios.git",
#   voicemint_ios_version = "X.Y.Z", used by both the spm_dependency (React
#   Native >= 0.75, upToNextMinorVersion from that version, product VoiceMint)
#   and the CocoaPods fallback s.dependency "VoiceMint", "~> #{voicemint_ios_version}".
#   :path / :git dependencies and any other package URL are refused.
# - The versions must be published: voicemint-android on Maven Central and the
#   voicemint-ios git tag vX.Y.Z (CocoaPods trunk is read-only since
#   2 December 2026; SwiftPM and the CocoaPods :git fallback use the tag). An
#   error with --require-published (a real release), a warning otherwise (a
#   dry run).
set -euo pipefail

gradle_file="${1:?usage: check-native-deps.sh <build.gradle> <podspec> [--require-published]}"
podspec="${2:?usage: check-native-deps.sh <build.gradle> <podspec> [--require-published]}"
require_published="${3:-}"

errors=0
error() {
  echo "::error::$*" >&2
  errors=$((errors + 1))
}

# --- Android -----------------------------------------------------------------
android_version="$(sed -n 's/^ *def voicemintAndroidVersion = "\([^"]*\)".*$/\1/p' "$gradle_file")"
if [[ ! "$android_version" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]]; then
  error "$gradle_file: expected 'def voicemintAndroidVersion = \"X.Y.Z\"', found '${android_version}'"
fi
# shellcheck disable=SC2016 # the ${...} is Groovy, matched literally
if ! grep -qF 'com.alphaaiservice.voicemint:voicemint-android:${voicemintAndroidVersion}' "$gradle_file"; then
  error "$gradle_file: the voicemint-android dependency must use \${voicemintAndroidVersion}"
fi
gradle_code="$(sed 's#//.*$##' "$gradle_file")"
if printf '%s\n' "$gradle_code" | grep -n 'mavenLocal()' | grep -v 'voicemintUseMavenLocal'; then
  error "$gradle_file: mavenLocal() must stay behind the voicemintUseMavenLocal opt-in"
fi
if printf '%s\n' "$gradle_code" | grep -nE 'flatDir|files\(|fileTree\(|project\(' ; then
  error "$gradle_file: local (file/project) dependencies are not allowed in a release"
fi

# --- iOS ---------------------------------------------------------------------
ios_repo="https://github.com/alphaaiservice/voicemint-ios.git"
own_repo="https://github.com/alphaaiservice/voicemint-react-native.git"
podspec_code="$(grep -v '^[[:space:]]*#' "$podspec")"
ios_version="$(printf '%s\n' "$podspec_code" |
  sed -n 's/^ *voicemint_ios_version *= *"\([^"]*\)" *$/\1/p')"
if [[ ! "$ios_version" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]]; then
  error "$podspec: expected 'voicemint_ios_version = \"X.Y.Z\"', found '${ios_version}'"
fi
if ! grep -qxE " *voicemint_ios_url *= *\"${ios_repo//./\\.}\" *" <<<"$podspec_code"; then
  error "$podspec: expected 'voicemint_ios_url = \"$ios_repo\"'"
fi
# The only URLs are this package's own source and voicemint-ios.
if printf '%s\n' "$podspec_code" | grep -oE '[a-z]+://[^"'"'"' ]+' |
  grep -vxF -e "$ios_repo" -e "$own_repo"; then
  error "$podspec: unexpected URL above (the native SDK must come from $ios_repo)"
fi
# spm_dependency (React Native >= 0.75) and the CocoaPods fallback must both use
# voicemint_ios_url / voicemint_ios_version.
# shellcheck disable=SC2016 # #{...} is Ruby, matched literally
required=(
  'if defined?(spm_dependency)'
  'url: voicemint_ios_url,'
  'requirement: { kind: "upToNextMinorVersion", minimumVersion: voicemint_ios_version },'
  'products: ["VoiceMint"]'
  's.dependency "VoiceMint", "~> #{voicemint_ios_version}"'
)
for line in "${required[@]}"; do
  if ! grep -qF -- "$line" <<<"$podspec_code"; then
    error "$podspec: expected the line: $line"
  fi
done
# Local paths and git dependencies (anything but s.source, this package's own tag).
if printf '%s\n' "$podspec_code" | grep -v '^ *s\.source *=' | grep -nE ':path|:git|path:|:branch|:commit'; then
  error "$podspec: :path / :git / local-path dependencies are not allowed in a release"
fi

if [[ "$errors" -gt 0 ]]; then exit 1; fi
echo "voicemint-android $android_version (Maven Central), voicemint-ios $ios_version (git tag v$ios_version; SwiftPM upToNextMinor, CocoaPods ~> $ios_version)"

# --- Published? --------------------------------------------------------------
missing() {
  if [[ "$require_published" == --require-published ]]; then
    error "$*"
  else
    echo "::warning::$*"
  fi
}

pom="https://repo1.maven.org/maven2/com/alphaaiservice/voicemint/voicemint-android/$android_version/voicemint-android-$android_version.pom"
if ! curl -fs -o /dev/null "$pom"; then
  missing "voicemint-android $android_version is not on Maven Central ($pom). Release voicemint-android first."
fi

if ! git ls-remote --exit-code --tags "$ios_repo" "refs/tags/v$ios_version" >/dev/null; then
  missing "voicemint-ios has no tag v$ios_version ($ios_repo). Release voicemint-ios first."
fi

if [[ "$errors" -gt 0 ]]; then exit 1; fi
