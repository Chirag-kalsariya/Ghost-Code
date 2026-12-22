#!/usr/bin/env node
// Turns a checkout of pingdotgg/t3code into Ghost Code.
//
// Usage: node scripts/apply-ghost-patches.mjs <path-to-t3code-checkout>
//
// Order of work:
//   1. Critical patches (telemetry off, update feed): an exact line must match
//      or the build fails. These must never silently stop working.
//   2. Branding patches: exact edits for a few special cases.
//   3. Icons and logo files copied from branding/files over upstream's.
//   4. "T3 Code" -> "Ghost Code" across the shipped app source.
//   5. Leftover check: fails if any T3 name, logo or icon is still shipped.
//
// On failure it writes a summary to $GHOST_PATCH_REPORT (if set), which the
// workflow puts in the GitHub issue it opens.

import { appendFileSync, copyFileSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = process.argv[2];
if (!root) {
  console.error("Usage: node scripts/apply-ghost-patches.mjs <path-to-t3code-checkout>");
  process.exit(2);
}

const report = (line) => {
  if (process.env.GHOST_PATCH_REPORT) appendFileSync(process.env.GHOST_PATCH_REPORT, `${line}\n`);
};
const here = dirname(fileURLToPath(import.meta.url));
const T3_LOGO_SIGNATURE = "33.4509 93V47.56";
const ATTRIBUTION = "based on the T3 Code source code";

// --check-built: after compiling, scan the bundles that ship in the app.
if (process.argv.includes("--check-built")) {
  const builtDirs = ["apps/server/dist", "apps/web/dist", "apps/desktop/dist-electron"];
  const found = [];
  const scan = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) {
        if (name !== "node_modules") scan(p);
      } else if (/\.(js|mjs|cjs|html|css|json|svg|webmanifest)$/.test(name)) {
        const text = readFileSync(p, "utf8").split(ATTRIBUTION).join("");
        if (text.includes("T3 Code")) found.push(`"T3 Code" text in ${relative(root, p)}`);
        if (text.includes(T3_LOGO_SIGNATURE)) found.push(`T3 logo artwork in ${relative(root, p)}`);
      }
    }
  };
  for (const d of builtDirs) if (existsSync(join(root, d))) scan(join(root, d));
  for (const f of found) console.log(`FAILED  leftover branding in built app: ${f}`);
  if (found.length > 0) {
    report("### Leftover T3 branding in the built app\n");
    for (const f of found) report(`- ${f}`);
    process.exit(1);
  }
  console.log("ok      Built app has no T3 Code name or logo");
  process.exit(0);
}
const brandingDir = join(here, "..", "branding", "files");
const APP_NAME = "Ghost Code";
const APP_ID = "com.chiragkalsariya.ghostcode";
const UPDATE_REPO = process.env.GHOST_UPDATE_REPOSITORY || "Chirag-kalsariya/ghost-code";
const RELEASES_URL = `https://github.com/${UPDATE_REPO}/releases/latest`;

const failures = [];
const warnings = [];

function edit(kind, why, file, from, to) {
  const path = join(root, file);
  if (!existsSync(path)) {
    (kind === "critical" ? failures : warnings).push(`${why}: ${file} no longer exists`);
    console.log(`${kind === "critical" ? "FAILED" : "warn  "}  ${why} (${file} missing)`);
    return;
  }
  const text = readFileSync(path, "utf8");
  const count = text.split(from).length - 1;
  if (count !== 1) {
    (kind === "critical" ? failures : warnings).push(
      `${why}: expected the original code once in ${file}, found it ${count} times`,
    );
    console.log(`${kind === "critical" ? "FAILED" : "warn  "}  ${why}`);
    return;
  }
  writeFileSync(path, text.replace(from, to));
  console.log(`ok      ${why}`);
}

// ---------------------------------------------------------------- 1. critical

edit(
  "critical",
  "Product usage analytics (ingest.t3.codes) off by default",
  "apps/server/src/telemetry/AnalyticsService.ts",
  "const enabledByDefault = !isCiEnvironment(hostEnvironment);",
  "void isCiEnvironment; // Ghost Code: telemetry is opt-in\n  const enabledByDefault: boolean = false;",
);
edit(
  "critical",
  "Analytics ingest host points nowhere unless T3CODE_TELEMETRY_HOST is set",
  "apps/server/src/telemetry/AnalyticsService.ts",
  'Config.withDefault("https://ingest.t3.codes"),',
  'Config.withDefault("http://127.0.0.1:9"), // Ghost Code: no default ingest',
);
edit(
  "critical",
  "T3 Connect relay tracing (Axiom) off by default",
  "packages/shared/src/otelEnvironment.ts",
  "(telemetry.value ?? !isCiEnvironment(env)) &&",
  "(telemetry.value ?? false) && // Ghost Code: relay tracing is opt-in",
);
edit(
  "critical",
  "Mac: open the Ghost Code releases page instead of self-installing (unsigned apps can't)",
  "apps/desktop/src/updates/DesktopUpdates.ts",
  "    const admission = yield* Effect.scoped(\n      admitAfterCheck(",
  `    if (process.platform === "darwin") {
      // Ghost Code: Squirrel.Mac only installs signed apps, so send the user to the download page.
      ghostOpenExternal(${JSON.stringify(RELEASES_URL)});
      return { accepted: false, completed: false };
    }
    const admission = yield* Effect.scoped(
      admitAfterCheck(`,
);
edit(
  "critical",
  "Mac: helper to open the releases page",
  "apps/desktop/src/updates/DesktopUpdates.ts",
  "export const make = Effect.gen(function* () {",
  `function ghostOpenExternal(url: string): void {
  import("node:child_process")
    .then(({ spawn }) => spawn("open", [url], { detached: true, stdio: "ignore" }).unref())
    .catch(() => undefined);
}

export const make = Effect.gen(function* () {`,
);

// ---------------------------------------------------------------- 2. branding

edit("brand", "App name", "apps/desktop/package.json", '"productName": "T3 Code (Beta)"', `"productName": "${APP_NAME}"`);
edit("brand", "App ID (build)", "scripts/build-desktop-artifact.ts", 'const DESKTOP_APP_ID = "com.t3tools.t3code";', `const DESKTOP_APP_ID = "${APP_ID}";`);
edit(
  "brand",
  "App ID (runtime)",
  "apps/desktop/src/app/DesktopEnvironment.ts",
  'isDevelopment ? "com.t3tools.t3code.dev" : "com.t3tools.t3code",',
  `isDevelopment ? "${APP_ID}.dev" : "${APP_ID}",`,
);
edit(
  "brand",
  "Welcome screen: say telemetry is off",
  "apps/web/src/components/onboarding/WelcomePage.tsx",
  'T3 Code collects pseudonymous product usage data to improve the app. To opt out, see the{" "}',
  'Telemetry is off in Ghost Code, so no product usage data is sent. Upstream\'s{" "}',
);
edit(
  "brand",
  "Settings: say telemetry is off",
  "apps/web/src/components/settings/SettingsPanels.tsx",
  "gt`How we handle your data, including the pseudonymous product usage data T3 Code collects.`",
  "gt`Telemetry is off in Ghost Code, so no product usage data is sent.`",
);
edit("brand", "Sidebar logo label", "apps/web/src/components/sidebar/SidebarChrome.tsx", '<T3Wordmark aria-label="T3"', '<T3Wordmark aria-label="Ghost"');

edit(
  "brand",
  "Publisher / company name shown by Windows (was T3 Tools)",
  "scripts/build-desktop-artifact.ts",
  '    author: "T3 Tools",',
  '    author: "Chirag Kalsariya",',
);

// Built natively on Windows, the app also ships a V8 compile cache for the server
// (~240 small files, faster startup) that upstream's Linux-hosted cross build
// can't generate, so upstream's 80-file bloat guard is too tight. The runtime
// check still runs.
edit(
  "brand",
  "Windows build: allow the extra native modules of a native Windows build",
  "scripts/build-desktop-artifact.ts",
  "export const WINDOWS_PACKAGED_PAYLOAD_FILE_LIMIT = 80;",
  "export const WINDOWS_PACKAGED_PAYLOAD_FILE_LIMIT = 1000;",
);

// ---------------------------------------------------------------- 3. icons and logo files

let copied = 0;
const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
for (const file of walk(brandingDir)) {
  const rel = relative(brandingDir, file);
  if (!existsSync(join(root, rel))) warnings.push(`branding file ${rel} has no upstream counterpart any more`);
  copyFileSync(file, join(root, rel));
  copied++;
}
console.log(`ok      Copied ${copied} Ghost Code icon and logo files`);

// ---------------------------------------------------------------- 4. rename across the app

const SCOPE = [
  "apps/web/src",
  "apps/web/vite.config.ts",
  "apps/desktop/vite.config.ts",
  "apps/server/vite.config.ts",
  "apps/web/index.html",
  "apps/web/public",
  "apps/desktop/src",
  "apps/desktop/resources",
  "apps/desktop/package.json",
  "apps/server/src",
  "packages",
  "scripts/build-desktop-artifact.ts",
];
const TEXT_EXT = /\.(ts|tsx|mts|js|mjs|cjs|json|html|nsh|svg|webmanifest|css|xml)$/;
const SKIP = /(\.test\.|\.spec\.|\.bench\.|__tests__|\/test\/|\/tests\/|\/fixtures\/|TestHarness|testHarness|\/node_modules\/|\/dist\/)/;
const scopeFiles = SCOPE.flatMap((s) => {
  const p = join(root, s);
  if (!existsSync(p)) return [];
  return statSync(p).isDirectory() ? walk(p) : [p];
}).filter((p) => TEXT_EXT.test(p) && !SKIP.test(p.replaceAll("\\", "/")));

let renamedFiles = 0;
for (const file of scopeFiles) {
  const text = readFileSync(file, "utf8");
  if (!text.includes("T3 Code") && !text.includes("T3-Code")) continue;
  const next = text
    .split(ATTRIBUTION).map((part) => part.replaceAll("T3 Code", APP_NAME).replaceAll("T3-Code", "Ghost-Code")).join(ATTRIBUTION);
  if (next !== text) {
    writeFileSync(file, next);
    renamedFiles++;
  }
}
console.log(`ok      Renamed "T3 Code" to "${APP_NAME}" in ${renamedFiles} files`);

// The Windows installer closes running copies by executable name before upgrading.
edit("brand", "Windows installer: recognise running Ghost Code (list)", "apps/desktop/resources/installer.nsh", "'Ghost Code (Alpha)'", "'Ghost Code'");
edit("brand", "Windows installer: recognise running Ghost Code (check)", "apps/desktop/resources/installer.nsh", '$1 == "Ghost Code (Alpha)"', '$1 == "Ghost Code"');

// ---------------------------------------------------------------- 5. leftover check

const leftovers = [];
for (const file of scopeFiles) {
  const text = readFileSync(file, "utf8");
  const rel = relative(root, file);
  if (text.split(ATTRIBUTION).join("").includes("T3 Code")) leftovers.push(`"T3 Code" text in ${rel}`);
  if (/author:\s*"T3 Tools"|"author":\s*"T3 Tools"/.test(text)) leftovers.push(`"T3 Tools" set as author/publisher in ${rel}`);
  if (text.includes(T3_LOGO_SIGNATURE)) leftovers.push(`T3 logo artwork in ${rel}`);
}
for (const dir of ["assets/prod", "assets/nightly", "apps/web/public"]) {
  const p = join(root, dir);
  if (!existsSync(p)) continue;
  for (const name of readdirSync(p)) {
    if (!/\.(png|ico|icns|svg)$/.test(name)) continue;
    if (!existsSync(join(brandingDir, dir, name))) leftovers.push(`upstream icon with no Ghost Code replacement: ${dir}/${name}`);
  }
}
for (const l of leftovers) console.log(`FAILED  leftover branding: ${l}`);
if (leftovers.length > 0) failures.push(...leftovers.map((l) => `leftover branding: ${l}`));

// ---------------------------------------------------------------- summary

for (const w of warnings) console.log(`warning: ${w}`);
if (failures.length > 0) {
  report("### Patches that failed\n");
  for (const f of failures) report(`- ${f}`);
  if (warnings.length > 0) {
    report("\n### Warnings\n");
    for (const w of warnings) report(`- ${w}`);
  }
  console.error(`\n${failures.length} problem(s). Upstream changed this code, so scripts/apply-ghost-patches.mjs needs an update.`);
  process.exit(1);
}
console.log("\nAll Ghost Code patches applied.");
