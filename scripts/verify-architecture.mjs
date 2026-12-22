#!/usr/bin/env node
/**
 * Cadence Architectural Fitness Functions Gate.
 * Exits with code 1 if any mandatory architecture or security boundary is violated.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const errors = [];

function walk(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, exts, out);
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

// 1. Pure Domain Gate: zero forbidden imports in src-tauri/src/domain/**
const domainDir = path.join(ROOT, 'src-tauri', 'src', 'domain');
const forbiddenDomain = /\b(tauri|rusqlite|reqwest|keyring|tokio)\b/;
for (const file of walk(domainDir, ['.rs'])) {
  if (path.basename(file) === 'tests.rs') continue;
  const content = fs.readFileSync(file, 'utf8');
  const lines = content.split(/\r?\n/);
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('///')) return;
    if (forbiddenDomain.test(trimmed)) {
      errors.push(
        `[Domain Purity] ${path.relative(ROOT, file)}:${idx + 1} references forbidden dependency: ${trimmed}`,
      );
    }
  });
}

// 2. Single IPC Seam & Security Gate: zero @tauri-apps/api, setInterval, dangerouslySetInnerHTML outside src/api/
const srcDir = path.join(ROOT, 'src');
const forbiddenFrontend = /(@tauri-apps\/api|\bsetInterval\b|dangerouslySetInnerHTML)/;
for (const file of walk(srcDir, ['.ts', '.tsx'])) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  if (rel.startsWith('src/api/')) continue;
  const content = fs.readFileSync(file, 'utf8');
  const lines = content.split(/\r?\n/);
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*')) return;
    if (forbiddenFrontend.test(trimmed)) {
      errors.push(`[IPC/Security Seam] ${rel}:${idx + 1} violates single-seam rule: ${trimmed}`);
    }
  });
}

// 3. 1:1 IPC Command Parity Gate across lib.rs, commands.rs, and cadenceClient.ts
const libRs = fs.readFileSync(path.join(ROOT, 'src-tauri', 'src', 'lib.rs'), 'utf8');
const handlerMatch = libRs.match(/tauri::generate_handler!\[([\s\S]*?)\]/);
const libCommands = handlerMatch
  ? handlerMatch[1]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .sort()
  : [];

const commandsRs = fs.readFileSync(
  path.join(ROOT, 'src-tauri', 'src', 'presentation', 'commands.rs'),
  'utf8',
);
const cmdMatches = [...commandsRs.matchAll(/#\[tauri::command\]\s*pub (?:async )?fn (\w+)/g)]
  .map((m) => m[1])
  .sort();

const clientTs = fs.readFileSync(path.join(ROOT, 'src', 'api', 'cadenceClient.ts'), 'utf8');
const invokeMatches = [...clientTs.matchAll(/invoke(?:<[^>]+>)?\(\s*'([a-z0-9_]+)'/g)]
  .map((m) => m[1])
  .filter((v, i, a) => a.indexOf(v) === i)
  .sort();

if (JSON.stringify(libCommands) !== JSON.stringify(cmdMatches)) {
  errors.push(
    `[IPC Parity] lib.rs (${libCommands.length}) != commands.rs (${cmdMatches.length})`,
  );
}
if (JSON.stringify(libCommands) !== JSON.stringify(invokeMatches)) {
  const missingInClient = libCommands.filter((c) => !invokeMatches.includes(c));
  const extraInClient = invokeMatches.filter((c) => !libCommands.includes(c));
  errors.push(
    `[IPC Parity] lib.rs (${libCommands.length}) != cadenceClient.ts (${invokeMatches.length}). Missing: [${missingInClient.join(', ')}], Extra: [${extraInClient.join(', ')}]`,
  );
}

if (errors.length > 0) {
  console.error('Architecture Fitness Check FAILED:');
  for (const err of errors) console.error(' -', err);
  process.exit(1);
}

console.log(
  `Architecture Fitness OK: pure domain, single IPC seam, ${libCommands.length}/${libCommands.length} IPC commands in 1:1 parity.`,
);
