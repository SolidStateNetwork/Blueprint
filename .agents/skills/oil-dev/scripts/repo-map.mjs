#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  IGNORED_DIRS,
  collectCiRunSteps,
  countLines,
  loadDevProfile,
  runGit,
} from './shared.mjs';

const PRIORITY_HINTS = ['test', 'spec', 'e2e', 'lint', 'check', 'type', 'build', 'verify', 'ci'];
const MANIFESTS = [
  'package.json', 'pnpm-workspace.yaml', 'pyproject.toml', 'Cargo.toml',
  'go.mod', 'Makefile', 'justfile', 'verify-governance.mjs',
];
const DOC_CANDIDATES = [
  'AGENTS.md', 'README.md', 'DESIGN.md', 'UX.md',
  '.ai/01-architecture.md', '.ai/02-blackbox-rules.md',
  '.ai/03-roadmap.md', '.ai/04-decisions.md', '.ai/05-patterns.md',
];

function walkFallback(root, dir, out, maxFiles = 15000) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (out.length >= maxFiles) return;
    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name) && !entry.name.startsWith('.')) {
        walkFallback(root, path.join(dir, entry.name), out, maxFiles);
      }
      continue;
    }
    const rel = path.relative(root, path.join(dir, entry.name)).replace(/\\/g, '/');
    if (rel && !entry.name.startsWith('.DS_Store')) out.push(rel);
  }
}

function listFiles(root) {
  const res = runGit(root, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']);
  if (res.ok && res.stdout) {
    return [...new Set(res.stdout.split('\0').filter(Boolean))].filter((rel) => {
      const top = rel.split('/')[0];
      if (IGNORED_DIRS.has(top)) return false;
      const full = path.join(root, rel);
      return fs.existsSync(full) && fs.statSync(full).isFile();
    });
  }
  const files = [];
  walkFallback(root, root, files);
  return files.sort();
}

function prioritizedScripts(scripts, limit = 15) {
  const entries = Object.entries(scripts || {}).filter(([, v]) => typeof v === 'string');
  const first = entries.filter(([k]) => PRIORITY_HINTS.some((h) => k.toLowerCase().includes(h)));
  const rest = entries.filter((item) => !first.includes(item));
  return [...first, ...rest].slice(0, limit).map(([k, v]) => `${k}: ${v}`);
}

export function buildRepoMap(workspace = '.') {
  const root = path.resolve(workspace);
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    throw new Error(`Directory not found: ${workspace}`);
  }
  const files = listFiles(root);
  const dirs = new Map();
  for (const rel of files) {
    const parts = rel.split('/');
    const top = parts.length > 1 ? parts[0] : '(root)';
    const cur = dirs.get(top) || { dir: top, files: 0, lines: 0 };
    cur.files += 1;
    if (cur.files <= 400) cur.lines += countLines(path.join(root, rel));
    dirs.set(top, cur);
  }

  let pkgScripts = [];
  const pkgPath = path.join(root, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      pkgScripts = prioritizedScripts(pkg.scripts);
    } catch { /* ignore malformed package.json */ }
  }

  const branchRes = runGit(root, ['rev-parse', '--abbrev-ref', 'HEAD']);
  const statusRes = runGit(root, ['status', '--short']);
  const dirtyLines = statusRes.ok ? statusRes.stdout.split(/\r?\n/).filter(Boolean) : [];

  return {
    workspace: root.replace(/\\/g, '/'),
    total_files: files.length,
    git: {
      branch: branchRes.ok ? branchRes.stdout.trim() : null,
      dirty_count: dirtyLines.length,
    },
    manifests: MANIFESTS.filter((m) => fs.existsSync(path.join(root, m))),
    governance_docs: DOC_CANDIDATES
      .filter((d) => fs.existsSync(path.join(root, d)))
      .map((d) => ({ path: d, lines: countLines(path.join(root, d)) })),
    dev_profile: loadDevProfile(root),
    package_scripts: pkgScripts,
    ci_run_steps: collectCiRunSteps(root, 20),
    top_directories: [...dirs.values()].sort((a, b) => b.files - a.files).slice(0, 15),
  };
}

function printHuman(map) {
  console.log(`# Repo Map: ${map.workspace}`);
  console.log(`- Files: ${map.total_files} | Branch: ${map.git.branch || 'none'} | Dirty: ${map.git.dirty_count}`);
  if (map.manifests.length) console.log(`- Manifests: ${map.manifests.join(', ')}`);
  if (map.governance_docs.length) {
    console.log(`- Docs: ${map.governance_docs.map((d) => `${d.path} (${d.lines}L)`).join(', ')}`);
  }
  if (map.package_scripts.length) {
    console.log('- Package scripts:');
    for (const s of map.package_scripts) console.log(`  - ${s}`);
  }
  if (map.ci_run_steps.length) {
    console.log('- CI run steps:');
    for (const step of map.ci_run_steps) console.log(`  - ${step}`);
  }
  console.log('- Top directories:');
  for (const d of map.top_directories) console.log(`  - ${d.dir}: ${d.files} files (~${d.lines} lines)`);
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log('Usage: node repo-map.mjs [workspace] [--json]');
    process.exit(0);
  }
  const asJson = argv.includes('--json');
  const workspace = argv.find((a) => !a.startsWith('-')) || '.';
  const result = buildRepoMap(workspace);
  if (asJson) console.log(JSON.stringify(result, null, 2));
  else printHuman(result);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { main(); } catch (err) { console.error(err.message); process.exit(1); }
}
