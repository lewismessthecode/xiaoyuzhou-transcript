import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const root = process.cwd();
const skippedDirs = new Set([".git", "node_modules", "dist", "coverage", ".vite"]);
const skippedFiles = new Set(["package-lock.json", ".env"]);
const patterns = [
  /x-jike-(?:access|refresh)-token["']?\s*[:=]\s*["'][^"']{16,}["']/i,
  /["'](?:access_token|refresh_token)["']\s*:\s*["'][^"']{16,}["']/i,
  /XIAOYUZHOU_(?:ACCESS|REFRESH)_TOKEN=[^\s]{16,}/
];

const findings = [];

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!skippedDirs.has(entry.name)) await walk(join(dir, entry.name));
      continue;
    }
    if (!entry.isFile() || skippedFiles.has(entry.name) || entry.name.startsWith(".env.")) continue;

    const path = join(dir, entry.name);
    const text = await readFile(path, "utf-8").catch(() => "");
    for (const pattern of patterns) {
      if (pattern.test(text)) findings.push(path.replace(`${root}/`, ""));
    }
  }
}

await walk(root);

if (findings.length > 0) {
  console.error(`Potential secrets found:\n${[...new Set(findings)].join("\n")}`);
  process.exit(1);
}

console.log("No obvious Xiaoyuzhou secrets found.");
