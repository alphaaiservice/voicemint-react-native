# Releasing @voicemint/react-native

Releases are cut by pushing a tag. `.github/workflows/release.yml` then checks
the version, checks the native SDK dependencies, runs CI, publishes
[`@voicemint/react-native`](https://www.npmjs.com/package/@voicemint/react-native)
with npm trusted publishing (OIDC, with provenance) and creates the GitHub
Release.

## Release order

This package links the native SDKs by version:

| platform | dependency | declared in |
|---|---|---|
| Android | `com.alphaaiservice.voicemint:voicemint-android` (Maven Central) | `android/build.gradle` → `voicemintAndroidVersion` |
| iOS | [voicemint-ios](https://github.com/alphaaiservice/voicemint-ios) git tag `vX.Y.Z`: Swift package product `VoiceMint` (`spm_dependency`, React Native ≥ 0.75), or the `VoiceMint` pod from the tag (CocoaPods fallback) | `voicemint-react-native.podspec` → `voicemint_ios_version = "X.Y.Z"` |

So for a release that needs new native code:

1. release [voicemint-android](https://github.com/alphaaiservice/voicemint-android)
   and [voicemint-ios](https://github.com/alphaaiservice/voicemint-ios) first;
2. wait until voicemint-android is on Maven Central (repo1.maven.org) and the
   voicemint-ios tag `vX.Y.Z` is pushed (voicemint-ios is not on CocoaPods
   trunk, which has been read-only since 2 December 2026);
3. bump `voicemintAndroidVersion` and `voicemint_ios_version` here (and the
   `:tag` in the README's CocoaPods fallback), then release this package.

The release fails if either dependency is a local path (`mavenLocal()` without
the `voicemintUseMavenLocal` opt-in, `flatDir`, `files()`, a podspec `:path`
or `:git`, a package URL other than voicemint-ios) or a version that is not
published yet (no Maven Central artifact, no voicemint-ios tag). A dry run
only warns.

The `voicemint-react-native` podspec is not pushed to CocoaPods trunk: React
Native autolinking installs it from `node_modules`.

## Cut a release

1. Bump `version` in `package.json` (`npm version X.Y.Z --no-git-tag-version`
   also updates `package-lock.json`). The podspec reads it from there. While
   the major version is 0, a breaking change bumps the minor version. A
   pre-release (`X.Y.Z-rc.1`) goes to the npm dist-tag `next`.
2. Add a `## X.Y.Z` section at the top of `CHANGELOG.md`. It becomes the
   GitHub Release notes, and the release fails without it.
3. Check locally, then merge to `main` through a pull request:

   ```bash
   .github/scripts/release-verify.sh X.Y.Z   # prints the release notes
   .github/scripts/check-native-deps.sh android/build.gradle voicemint-react-native.podspec --require-published
   npm ci && npm test && npm pack --dry-run
   ```
4. Tag the merged commit on `main` and push the tag:

   ```bash
   git switch main && git pull
   git tag -a vX.Y.Z -m "@voicemint/react-native X.Y.Z"
   git push origin vX.Y.Z
   ```
5. Approve the `npm` environment deployment if it has required reviewers.

### Dry run

Actions → **Release** → Run workflow, leave **dry_run** ticked: every check
plus `npm publish --dry-run`, nothing published. A manual run on a tag with
**dry_run** unticked publishes.

## One-time setup

### GitHub (repository settings)

- **Environments → New environment → `npm`**. Recommended: required
  reviewers, and deployment tags limited to `v*`.
- Secret `NPM_TOKEN` (environment `npm`): **only for the first publish**, see
  below. Delete it once trusted publishing works.

### npm

1. The `@voicemint` scope must be an npm organization (`voicemint`) owned by
   the Alpha AI Service npm account.
2. **First publish.** npm can only attach a trusted publisher to a package
   that exists. Either publish once by hand from a clean checkout of the tag
   (`npm publish --access public`), or create a short-lived granular access
   token (packages: read and write, scope `@voicemint`), store it as the
   `NPM_TOKEN` environment secret, push the tag, then delete secret and token.
3. **Trusted publisher.** npmjs.com → `@voicemint/react-native` → Settings →
   Trusted publishing → GitHub Actions:

   | field | value |
   |---|---|
   | Organization or user | `alphaaiservice` |
   | Repository | `voicemint-react-native` |
   | Workflow filename | `release.yml` |
   | Environment name | `npm` |

4. Then Settings → Publishing access → **Require two-factor authentication and
   disallow tokens**.
