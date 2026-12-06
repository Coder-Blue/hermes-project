import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const LIMIT = 500;
const OWNED_EXTENSIONS = new Set([".cs", ".ts", ".tsx", ".mjs", ".json", ".md"]);
const SKIPPED_DIRECTORIES = new Set([
  ".git",
  ".agents",
  ".claude",
  ".codex",
  ".opencode",
  ".vs",
  "bin",
  "coverage",
  "dist",
  "graphify-out",
  "node_modules",
  "obj",
  "tools",
]);

const walk = async (directory) => {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!SKIPPED_DIRECTORIES.has(entry.name)) {
        files.push(...(await walk(join(directory, entry.name))));
      }
      continue;
    }

    const extension = entry.name.slice(entry.name.lastIndexOf("."));
    if (OWNED_EXTENSIONS.has(extension)) {
      files.push(join(directory, entry.name));
    }
  }

  return files;
};

const files = await walk(ROOT);
const findings = [];

for (const file of files) {
  const content = await readFile(file, "utf8");
  const lines = content.split("\n").length;
  if (lines > LIMIT) {
    findings.push({ file: relative(ROOT, file), lines });
  }
}

if (findings.length > 0) {
  for (const finding of findings) {
    console.error(`${finding.file}: ${finding.lines} lines (limit ${LIMIT})`);
  }
  process.exit(1);
}

console.log(`Line budget: OK (${files.length} owned files at or below ${LIMIT} lines)`);
