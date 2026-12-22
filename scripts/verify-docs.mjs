#!/usr/bin/env node
/**
 * Cadence Documentation Integrity Gate.
 * Verifies internal relative links and 100% IPC command coverage in docs/reference/ipc-commands.md.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const errors = [];

function walkMd(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkMd(full, out);
    } else if (entry.name.endsWith('.md')) {
      out.push(full);
    }
  }
  return out;
}

// 1. Check relative Markdown links in README.md and docs/ (excluding legacy docs/spec/)
const mdFiles = [
  path.join(ROOT, 'README.md'),
  ...walkMd(path.join(ROOT, 'docs')).filter(
    (f) => !f.replace(/\\/g, '/').includes('/docs/spec/'),
  ),
];

const linkRe = /\[[^\]]+\]\(([^)]+)\)/g;
for (const file of mdFiles) {
  const content = fs.readFileSync(file, 'utf8');
  const relFile = path.relative(ROOT, file).replace(/\\/g, '/');
  for (const match of content.matchAll(linkRe)) {
    const rawTarget = match[1].trim();
    if (
      rawTarget.startsWith('http://') ||
      rawTarget.startsWith('https://') ||
      rawTarget.startsWith('mailto:') ||
      rawTarget.startsWith('#')
    ) {
      continue;
    }
    const cleanTarget = rawTarget.split('#')[0];
    if (!cleanTarget) continue;
    const resolved = path.resolve(path.dirname(file), cleanTarget);
    if (!fs.existsSync(resolved)) {
      errors.push(`[Broken Link] ${relFile} -> ${rawTarget}`);
    }
  }
}

// 2. Verify every Tauri IPC command in lib.rs is documented in docs/reference/ipc-commands.md
const ipcDocPath = path.join(ROOT, 'docs', 'reference', 'ipc-commands.md');
if (!fs.existsSync(ipcDocPath)) {
  errors.push('[Missing Reference] docs/reference/ipc-commands.md does not exist');
} else {
  const libRs = fs.readFileSync(path.join(ROOT, 'src-tauri', 'src', 'lib.rs'), 'utf8');
  const handlerMatch = libRs.match(/tauri::generate_handler!\[([\s\S]*?)\]/);
  const libCommands = handlerMatch
    ? handlerMatch[1]
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const ipcDoc = fs.readFileSync(ipcDocPath, 'utf8');
  const missing = libCommands.filter((cmd) => !ipcDoc.includes(`\`${cmd}\``));
  if (missing.length > 0) {
    errors.push(
      `[Undocumented IPC] Missing in docs/reference/ipc-commands.md: ${missing.join(', ')}`,
    );
  }
}

if (errors.length > 0) {
  console.error('Documentation Verification FAILED:');
  for (const err of errors) console.error(' -', err);
  process.exit(1);
}

console.log(`Docs Verification OK: ${mdFiles.length} markdown files checked, 0 broken links, 100% IPC coverage.`);
