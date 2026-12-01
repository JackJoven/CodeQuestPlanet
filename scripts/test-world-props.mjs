import assert from "node:assert/strict";
import { readdir, readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";
import vm from "node:vm";

const repoRoot = new URL("..", import.meta.url);
const signalRunnerDir = new URL("../signal-runner-node/", import.meta.url);
const worldPropsDir = new URL("../signal-runner-node/world-props/", import.meta.url);

/**
 * Strip JS line/block comments while preserving strings, template literals, and regex literals.
 */
function stripJsComments(source) {
  let out = "";
  let i = 0;
  let prevToken = "";
  const regexBefore = new Set(["", "(", "[", "{", ",", ";", "=", ":", "?", "!", "&", "|", "^", "~", "+", "-", "*", "%", "<", ">", "return", "throw", "case", "typeof", "void", "delete", "in", "of", "else"]);

  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];

    if (ch === "/" && next === "/") {
      i += 2;
      while (i < source.length && source[i] !== "\n") i += 1;
      continue;
    }

    if (ch === "/" && next === "*") {
      i += 2;
      while (i < source.length && !(source[i] === "*" && source[i + 1] === "/")) {
        if (source[i] === "\n") out += "\n";
        i += 1;
      }
      i += 2;
      out += " ";
      continue;
    }

    if (ch === "'" || ch === '"' || ch === "`") {
      const quote = ch;
      out += ch;
      i += 1;
      while (i < source.length) {
        const cur = source[i];
        out += cur;
        if (cur === "\\") {
          i += 1;
          if (i < source.length) out += source[i];
          i += 1;
          continue;
        }
        i += 1;
        if (cur === quote) break;
      }
      prevToken = quote;
      continue;
    }

    if (ch === "/" && regexBefore.has(prevToken)) {
      out += ch;
      i += 1;
      let inClass = false;
      while (i < source.length) {
        const cur = source[i];
        out += cur;
        if (cur === "\\") {
          i += 1;
          if (i < source.length) out += source[i];
          i += 1;
          continue;
        }
        if (cur === "[") inClass = true;
        else if (cur === "]") inClass = false;
        else if (cur === "/" && !inClass) {
          i += 1;
          break;
        } else if (cur === "\n") {
          i += 1;
          break;
        }
        i += 1;
      }
      prevToken = "/";
      continue;
    }

    if (/[A-Za-z_$]/.test(ch)) {
      let word = ch;
      let j = i + 1;
      while (j < source.length && /[A-Za-z0-9_$]/.test(source[j])) {
        word += source[j];
        j += 1;
      }
      out += word;
      prevToken = word;
      i = j;
      continue;
    }

    out += ch;
    if (!/\s/.test(ch)) prevToken = ch;
    i += 1;
  }

  return out;
}

function findWorldPropsReads(source) {
  const stripped = stripJsComments(source);
  const patterns = [
    /(?:\?\.|\.)\s*worldProps\b(?!\s*=(?!=))/g,
    /\[\s*["'`]worldProps["'`]\s*\](?!\s*=(?!=))/g,
    /\{[^}]*\bworldProps\b[^}]*\}\s*=(?!=)/g
  ];
  const matches = [];
  for (const pattern of patterns) {
    for (const hit of stripped.matchAll(pattern)) {
      matches.push(hit[0]);
    }
  }
  return matches;
}

async function listJsRecursive(dirUrl) {
  const entries = await readdir(dirUrl, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.isDirectory()) {
      files.push(...await listJsRecursive(new URL(`${entry.name}/`, dirUrl)));
    } else if (entry.isFile() && entry.name.endsWith(".js")) {
      files.push(new URL(entry.name, dirUrl));
    }
  }
  return files;
}

async function collectGuardTargets() {
  const entries = await readdir(signalRunnerDir, { withFileTypes: true });
  const explicit = new Set([
    "python-runtime-core.js",
    "world-rules.js",
    "learning-evidence.js",
    "early-lessons.js",
    "structured-lessons.js"
  ]);
  const targets = [];

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".js")) continue;
    if (
      explicit.has(entry.name)
      || entry.name.endsWith("-lessons.js")
      || entry.name.endsWith("-lesson.js")
    ) {
      targets.push(new URL(entry.name, signalRunnerDir));
    }
  }

  for (const dirName of ["town-lessons/", "town-lessons-v23/"]) {
    const townLessonsDir = new URL(dirName, signalRunnerDir);
    try {
      const townStat = await stat(townLessonsDir);
      if (townStat.isDirectory()) {
        targets.push(...await listJsRecursive(townLessonsDir));
      }
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
  }

  return targets.sort((a, b) => a.pathname.localeCompare(b.pathname));
}

// 1. Verify registry.js contract (duplicate throws, unknown warns once & returns null).
const registrySource = await readFile(new URL("registry.js", worldPropsDir), "utf8");
{
  const warnings = [];
  const scratchContext = {
    console: { warn: (...args) => warnings.push(args.join(" ")), error: console.error, log: console.log }
  };
  scratchContext.window = scratchContext;
  scratchContext.globalThis = scratchContext;
  vm.createContext(scratchContext);
  vm.runInContext(registrySource, scratchContext, { filename: "world-props/registry.js" });

  const Props = scratchContext.CodeQuestWorldProps;
  assert.equal(typeof Props?.register, "function");
  assert.equal(typeof Props?.build, "function");
  assert.equal(typeof Props?.kinds, "function");

  Props.register("sample-prop", () => ({ ok: true }));
  assert.throws(() => Props.register("sample-prop", () => null), /already registered/i);
  assert.equal(Props.build("missing-prop", {}, {}, {}), null);
  assert.equal(Props.build("missing-prop", {}, {}, {}), null);
  assert.equal(warnings.length, 1, "unknown kind should warn only once");
  assert.deepEqual([...Props.kinds()], ["sample-prop"]);
}

// 2. Load registry.js and every world-props/*.js module in a clean VM context.
const propEntries = (await readdir(worldPropsDir, { withFileTypes: true }))
  .filter((entry) => entry.isFile() && entry.name.endsWith(".js") && entry.name !== "registry.js")
  .map((entry) => entry.name)
  .sort((a, b) => a.localeCompare(b));

assert.ok(propEntries.length > 0, "expected world-props/*.js files");

const vmContext = { console };
vmContext.window = vmContext;
vmContext.globalThis = vmContext;
vm.createContext(vmContext);
vm.runInContext(registrySource, vmContext, { filename: "world-props/registry.js" });

for (const file of propEntries) {
  const source = await readFile(new URL(file, worldPropsDir), "utf8");
  const stripped = stripJsComments(source);
  assert.match(stripped, /\bregister\s*\(/, `world-props/${file} must call register(...)`);

  const beforeCount = vmContext.CodeQuestWorldProps.kinds().length;
  vm.runInContext(source, vmContext, { filename: `world-props/${file}` });
  const afterKinds = vmContext.CodeQuestWorldProps.kinds();
  assert.ok(afterKinds.length > beforeCount, `world-props/${file} did not register any kind`);
  assert.equal(new Set(afterKinds).size, afterKinds.length, "duplicate world prop kind detected");
}

const registeredKinds = vmContext.CodeQuestWorldProps.kinds();

// 3. Self-check guard rules and scan all evaluation/runtime/evidence source files.
assert.equal(findWorldPropsReads("const m = { worldProps: [] }; const worldProps = []; m.worldProps = []; // m.worldProps").length, 0);
assert.ok(findWorldPropsReads("if (m.worldProps.length) {}").length > 0);
assert.ok(findWorldPropsReads("const x = m?.worldProps;").length > 0);
assert.ok(findWorldPropsReads('const x = m["worldProps"];').length > 0);
assert.ok(findWorldPropsReads("const { worldProps } = m;").length > 0);

const guardTargets = await collectGuardTargets();
assert.ok(guardTargets.length > 0, "expected guard target source files");

for (const targetUrl of guardTargets) {
  const source = await readFile(targetUrl, "utf8");
  const hits = findWorldPropsReads(source);
  const rel = targetUrl.pathname.replace(resolve(repoRoot.pathname) + "/", "");
  assert.equal(
    hits.length,
    0,
    `${rel} must not read worldProps (${hits.join(", ")})`
  );
}

console.log(`world props: ${registeredKinds.length} kinds registered, guard passed.`);
