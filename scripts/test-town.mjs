import { spawnSync } from "node:child_process";
import { readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const testsDir = fileURLToPath(new URL("./town-tests/", import.meta.url));
const entries = (await readdir(testsDir, { withFileTypes: true }))
  .filter((entry) => entry.isFile() && entry.name.endsWith(".mjs"))
  .map((entry) => entry.name)
  .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

if (entries.length === 0) {
  console.error("No town test files found in scripts/town-tests/");
  process.exit(1);
}

for (const file of entries) {
  const fullPath = resolve(testsDir, file);
  const result = spawnSync(process.execPath, [fullPath], { stdio: "inherit" });
  if (result.status !== 0) {
    console.error(`Town test failed: scripts/town-tests/${file} (exit ${result.status ?? 1})`);
    process.exit(result.status ?? 1);
  }
  console.log(`PASS scripts/town-tests/${file}`);
}

console.log(`Town tests passed: ${entries.length} file(s).`);
