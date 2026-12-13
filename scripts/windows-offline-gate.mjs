// Windows-only runtime gate: no Internet, no real Herdr home, no skipped checks.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { loadMod, fakeRelease, offline, sha256, tmpdir, treeFiles, treeVersion, ROOT } from "../tests/harness.mjs";

assert.equal(process.platform, "win32", "run this gate on windows-latest");
const home = tmpdir("Windows Herdr home with spaces");
const scratch = tmpdir("Windows offline gate");
// Windows PowerShell 5.1 must build its own default module path: a PSModulePath
// inherited from the pwsh 7 runner hides built-in modules (Get-FileHash and
// friends stop resolving). Drop the key in every casing before spawning.
const env = Object.fromEntries(Object.entries({ ...process.env, HERDR_APP_HOME: home, HERDR_MAGPIE_NO_SWITCH: "1" })
  .filter(([key]) => key.toLowerCase() !== "psmodulepath"));
const quote = (value) => "'" + String(value).replace(/'/g, "''") + "'";
function powershell(command) {
  const r = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", command],
    { env, encoding: "utf8", timeout: 120000, maxBuffer: 8 << 20 });
  assert.ifError(r.error);
  process.stdout.write(r.stdout || "");
  process.stderr.write(r.stderr || "");
  assert.equal(r.status, 0, "PowerShell command succeeds");
}
function parse(file) {
  powershell("$ErrorActionPreference = 'Stop'; $tokens = $null; $errors = $null; " +
    "[void][System.Management.Automation.Language.Parser]::ParseFile(" + quote(file) +
    ", [ref]$tokens, [ref]$errors); if ($errors.Count) { throw ($errors -join [Environment]::NewLine) }");
}
const installedFiles = treeFiles().filter((f) => /^(layouts\/|mods\/(routing|tabs-routing)\/)/.test(f) && f !== "mods/routing/config.json");
assert.ok(installedFiles.includes("mods/routing/main.js") && installedFiles.includes("mods/tabs-routing/main.js"));
const installer = path.join(ROOT, "install.ps1");
parse(installer);
powershell("$ErrorActionPreference = 'Stop'; & " + quote(installer) + " --no-switch; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }");
for (const file of installedFiles) {
  const target = path.join(home, file);
  assert.ok(fs.existsSync(target), file + " installed");
  assert.equal(sha256(target), sha256(path.join(ROOT, file)), file + " installed byte-for-byte");
}
assert.equal(fs.readFileSync(path.join(home, "mods/routing/VERSION"), "utf8").trim(), treeVersion());
console.log("PASS: install.ps1 installs the complete local source into a spaced HERDR_APP_HOME");

// Seed personal files, obsolete modules and visibly old entry points before update.
const config = '{"mine":true,"remote":"synthetic-box"}';
fs.writeFileSync(path.join(home, "mods/routing/config.json"), config);
fs.writeFileSync(path.join(home, "mods/routing/notes.local"), "personal");
for (const mod of ["routing", "tabs-routing"]) {
  fs.writeFileSync(path.join(home, "mods", mod, "main.js"), "// old entry point\n");
  fs.writeFileSync(path.join(home, "mods", mod, "obsolete.js"), "// obsolete\n");
}
const version = "99.0.1";
const files = Object.fromEntries(installedFiles.map((f) => [f, fs.readFileSync(path.join(ROOT, f))]));
files["mods/routing/main.js"] = "// offline updated routing\n" + files["mods/routing/main.js"];
files["mods/tabs-routing/main.js"] = "// offline updated tabs\n" + files["mods/tabs-routing/main.js"];
files["mods/routing/VERSION"] = version + "\n";
files["mods/routing/config.json"] = '{"rogue":true}';
const release = fakeRelease(version, files);
const m = await loadMod({ home });
try {
  // Only replace the release transport, exactly as the existing Unix harness
  // does. Checksums, unpacking, config exclusion and atomic replacements run
  // from the product's generated Windows updater, not a hand-written copy.
  const rawScript = m.make().updateScriptWindows(version);
  assert.ok(rawScript.includes("--proto =https"), "the pre-offline updater pins https transport");
  const script = offline(rawScript, release);
  assert.ok(script.includes("--proto =file") && !/https?:\/\//i.test(script), "the offline updater names no http(s) host at all");
  const updater = path.join(scratch, "generated updater.ps1");
  fs.writeFileSync(updater, script);
  parse(updater);
  powershell("$ErrorActionPreference = 'Stop'; & " + quote(updater) + "; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }");
  for (const file of installedFiles) {
    assert.deepEqual(fs.readFileSync(path.join(home, file)), Buffer.from(files[file]), file + " updated byte-for-byte");
  }
  assert.equal(fs.readFileSync(path.join(home, "mods/routing/VERSION"), "utf8").trim(), version);
  assert.equal(fs.readFileSync(path.join(home, "mods/routing/config.json"), "utf8"), config);
  assert.equal(fs.readFileSync(path.join(home, "mods/routing/notes.local"), "utf8"), "personal");
  for (const mod of ["routing", "tabs-routing"]) {
    assert.ok(!fs.existsSync(path.join(home, "mods", mod, "obsolete.js")), "obsolete module pruned");
    assert.ok(!fs.existsSync(path.join(home, "mods", mod, ".main.js.new")), "no staged entry left");
  }
  assert.ok(!fs.existsSync(path.join(home, "mods/routing/.VERSION.new")));
  console.log("PASS: generated Windows updater installs a local checksummed release, replaces both entries and VERSION, preserves personal files and cleans staging");
} finally {
  m.dispose();
  // All fixture directories also have the harness's process-exit cleanup.
  fs.rmSync(home, { recursive: true, force: true });
  fs.rmSync(scratch, { recursive: true, force: true });
}
