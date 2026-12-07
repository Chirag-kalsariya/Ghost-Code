<p align="center"><img src="branding/files/apps/web/public/icon-192x192.png" width="96" alt="Ghost Code icon"></p>

<h1 align="center">Ghost Code</h1>

<p align="center">A no-telemetry desktop build of a GUI for coding agents (Claude Code, Codex and more), rebuilt automatically from every upstream release for macOS and Windows.</p>

> **Unofficial.** Ghost Code is an unofficial fork based on the [T3 Code](https://github.com/pingdotgg/t3code) source code (MIT). It is **not affiliated with, endorsed by, or maintained by T3 Tools, Inc.** T3 Code's name, logos and icons are replaced with Ghost Code's own, as T3 Tools' [trademark policy](https://github.com/pingdotgg/t3code/blob/main/TRADEMARK.md) requires for public forks. For the official app, go to [t3.codes](https://t3.codes).

## Download

Go to **[Releases](../../releases/latest)** and download:

- **Mac (Apple Silicon):** `Ghost-Code-<version>-arm64.dmg`
- **Windows:** `Ghost-Code-<version>-x64.exe`

The `.zip`, `.yml` and `.blockmap` files in each release power in-app updates. You don't need to download them.

### First launch

The builds aren't signed with paid Apple or Microsoft certificates, so each OS warns you the first time you open them. Nothing is wrong with the app: the OS just can't confirm who made it.

#### Mac: "Ghost Code" Not Opened

After you drag Ghost Code into Applications and open it, macOS shows:

> **"Ghost Code" Not Opened**
> Apple could not verify "Ghost Code" is free of malware that may harm your Mac or compromise your privacy.

1. Click **Done**. Do **not** click *Move to Trash*.
2. Open **Terminal** and run:
   ```bash
   xattr -cr "/Applications/Ghost Code.app"
   ```
3. Open Ghost Code again. It launches normally from now on.

**No Terminal?** After clicking **Done**, go to **System Settings → Privacy & Security**, scroll down to the message *"Ghost Code" was blocked…*, click **Open Anyway**, and confirm with your password. (On recent macOS versions, right-click → **Open** no longer skips this warning.)

**Repeat this after every update.** macOS flags each new download, so run the same `xattr` command after installing a new version.

Why: Apple only trusts apps signed and notarized with a paid Apple Developer account ($99/year). Ghost Code is a free personal build, so it isn't. If the repo ever gets a Developer account, signing can be added to the workflow; then this warning disappears and Mac updates install automatically.

#### Windows: SmartScreen

When *"Windows protected your PC"* appears, click **More info → Run anyway**. Updates after that install automatically.

## What's different from upstream

| | Upstream T3 Code | Ghost Code |
|---|---|---|
| Product usage analytics (to `ingest.t3.codes`) | On by default | **Off by default**; default destination is a dead local address |
| T3 Connect relay connection traces (to Axiom) | On by default | **Off by default** |
| App updates | From T3's releases | **From this repo's releases** (see below) |
| Agent updates (Claude, Codex, …) | On | Unchanged |
| Name, icon, logo | T3 Code | Ghost Code |

Everything else is the same as the upstream release it was built from.

### App updates

- **Windows:** fully automatic. Ghost Code checks this repo's releases, downloads the new version and installs it when you restart.
- **Mac:** Ghost Code tells you when a new version is out. Apple only lets *signed* apps install their own updates, so clicking **Download** opens the release page; drag the new version into Applications, then run the `xattr` command from [First launch](#first-launch) again. Your threads and settings are kept.

## How telemetry is turned off

All changes are made by [`scripts/apply-ghost-patches.mjs`](scripts/apply-ghost-patches.mjs) at build time:

1. `apps/server/src/telemetry/AnalyticsService.ts`: analytics default changed from "on unless running in CI" to **off**.
2. Same file: default analytics host changed from `https://ingest.t3.codes` to `http://127.0.0.1:9` (nothing listens there), so events have nowhere to go even if analytics were switched on.
3. `packages/shared/src/otelEnvironment.ts`: relay tracing default changed from "on unless CI" to **off**.
4. The welcome screen and Settings say telemetry is off.

These are **critical patches**: each one must match the upstream code exactly. If upstream rewrites any of those lines, the build **stops before compiling anything**, no release is published, and an issue is opened in this repo (see [Failures](#failures)). An app with telemetry silently back on can't be shipped.

You can still opt in yourself by setting `T3CODE_TELEMETRY_ENABLED=true` and `T3CODE_TELEMETRY_HOST=https://ingest.t3.codes`.

**Not covered** (these were never telemetry, but they do contact T3's servers if you use them):
- **Settings → Sharing & access → Publish agent activity** sends thread titles to the T3 Connect relay for mobile notifications. Turn it off if you don't use it.
- **T3 Connect** sign-in and the mobile app are T3's services. They may not work with Ghost Code, which doesn't bake in T3's account keys.

## How rebranding works

- **Icons:** one master design in [`branding/src/`](branding/src) is rendered to every size the app uses (Mac, Windows `.ico`, web favicons) by [`branding/generate-icons.py`](branding/generate-icons.py). The results in `branding/files/` are copied over upstream's icons at build time.
- **Logo:** upstream's T3 mark component is replaced with the ghost glyph; the Mac installer background is replaced too.
- **Name:** "T3 Code" becomes "Ghost Code" across the app's interface, window titles, installer and file names.
- **App ID:** `com.chiragkalsariya.ghostcode`, so Ghost Code installs alongside official T3 Code instead of over it.
- **Leftover checks:** after patching, the script scans the app's source for leftover "T3 Code" text, the T3 logo artwork, or any upstream icon without a Ghost Code replacement. After compiling, it scans the built app again. If either check finds anything, the build fails.

Internal code names (such as `@t3tools/*` packages and `T3CODE_*` settings) are left alone. They aren't visible branding, and renaming them would break the app.

## How the automation works

This repo **doesn't contain a copy of T3 Code**, so upstream changes never need merging. It holds only:

- `scripts/apply-ghost-patches.mjs`: the patches
- `branding/`: the icon source, generator and generated files
- `.github/workflows/build.yml`: the pipeline

The workflow runs **daily at 10:41 UTC**, whenever you push a change to the patches or branding, and on demand (**Actions → Build Ghost Code → Run workflow**). Each run:

1. Looks up the latest **stable** upstream release. If `v<version>` is already released here, it stops.
2. Checks out that exact upstream release and applies the patches.
3. Builds the Linux server package that Windows uses for its WSL backend (Linux runner), then the Mac `.dmg` (macOS runner) and Windows `.exe` (Windows runner, with that Linux server bundled in), with this repo baked in as the update feed.
4. Publishes them as release **Ghost Code <version>**, tagged `v<version>`.

Ghost Code's version number always matches the upstream release it was built from.

To build something other than the latest release, run the workflow by hand and enter an upstream tag or `main` as *ref*.

## Failures

If any step fails, the workflow:

- shows a red ❌ in Actions (GitHub also emails you about failed runs);
- opens an issue labelled `build-failure` that @mentions the repo owner, lists exactly which patch broke and links the run log;
- adds a comment instead of a duplicate issue if the same version fails again.

To fix a broken patch, edit `scripts/apply-ghost-patches.mjs` to match the new upstream code and push. The push triggers a rebuild. Close the issue once the release appears.

## Cost

Public repositories get standard GitHub-hosted runners **free**, so building costs nothing.

## Updating the icon

Edit `branding/src/icon-full.svg` and `branding/src/icon-macos.svg`, then regenerate (needs `rsvg-convert` and ImageMagick):

```bash
git clone --depth 1 https://github.com/pingdotgg/t3code /tmp/t3code
python3 branding/generate-icons.py /tmp/t3code
```

Commit the changed files in `branding/files/` and push.

## Licence

The upstream code is MIT-licensed © T3 Tools Inc. The scripts, workflow and Ghost Code artwork in this repo are released under the MIT licence too (see [LICENSE](LICENSE)). The MIT licence does not grant rights to T3 Tools' trademarks.
