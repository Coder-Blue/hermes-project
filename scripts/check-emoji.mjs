import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const TEXT_EXTENSIONS = new Set([
  ".cs",
  ".csproj",
  ".editorconfig",
  ".gitattributes",
  ".gitignore",
  ".json",
  ".md",
  ".mjs",
  ".slnx",
  ".ts",
  ".tsx",
  ".yaml",
  ".yml",
]);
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
const EMOJI = /\p{Extended_Pictographic}/u;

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

    const dot = entry.name.lastIndexOf(".");
    const extension = dot === -1 ? entry.name : entry.name.slice(dot);
    if (TEXT_EXTENSIONS.has(extension)) {
      files.push(join(directory, entry.name));
    }
  }

  return files;
};

const files = await walk(ROOT);
const findings = [];

for (const file of files) {
  const content = await readFile(file, "utf8");
  const lines = content.split("\n");
  lines.forEach((line, index) => {
    if (EMOJI.test(line)) {
      findings.push(`${relative(ROOT, file)}:${index + 1}`);
    }
  });
}

if (findings.length > 0) {
  console.error(`Emoji found in ${findings.length} location(s):`);
  for (const finding of findings) {
    console.error(`  ${finding}`);
  }
  process.exit(1);
}

console.log(`Emoji audit: OK (${files.length} text files scanned)`);
