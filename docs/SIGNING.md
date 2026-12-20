# Signing desktop installers

AllBot installers are **unsigned until the owner adds certificates**.
CI (`.github/workflows/desktop.yml`) already reads signing secrets and
builds unsigned successfully when they are absent. Never claim a build
is signed without a real certificate.

## Windows (NSIS + portable)
1. Buy an OV/EV code-signing certificate (or Azure Trusted Signing).
2. Export `.pfx`, base64-encode it.
3. GitHub repo → Settings → Secrets → Actions:
   - `WIN_CSC_LINK` (or `CSC_LINK`): base64 `.pfx` or HTTPS URL
   - `WIN_CSC_KEY_PASSWORD` (or `CSC_KEY_PASSWORD`)
4. Re-run the Desktop workflow. Signed builds avoid most SmartScreen warnings (EV/Azure: immediate reputation).

## macOS (dmg + zip, notarized)
1. Apple Developer Program membership ($99/yr).
2. Create a **Developer ID Application** certificate, export `.p12`, base64-encode.
3. Secrets: `CSC_LINK`, `CSC_KEY_PASSWORD`, `APPLE_ID`,
   `APPLE_APP_SPECIFIC_PASSWORD` (app-specific password), `APPLE_TEAM_ID`.
4. CI signs with hardened runtime and notarizes when all are present.

## Linux (AppImage + deb)
No OS gatekeeper signature. Optionally GPG-sign checksums:
`gpg --detach-sign --armor AllBot-*.AppImage` and publish the public key.
Debian repository signing is out of scope until a repo is hosted.

## Verify
- Windows: file Properties → Digital Signatures.
- macOS: `codesign --verify --deep --strict AllBot.app` and `spctl -a -vv AllBot.app`.
- Linux: `gpg --verify AllBot-*.AppImage.asc`.
