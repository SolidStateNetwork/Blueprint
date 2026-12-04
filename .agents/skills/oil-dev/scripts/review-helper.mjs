#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  DATA_OR_DOC_EXTS,
  countLines,
  loadDevProfile,
  matchesAny,
  runGit,
} from './shared.mjs';

const DIFF_COMMON = ['--no-color', '--no-ext-diff', '--find-renames'];
const STATUS_NAMES = { A: 'added', M: 'modified', D: 'deleted', R: 'renamed', C: 'copied' };

function parseNumstatZ(raw) {
  const stats = {};
  const tokens = raw.split('\0');
  for (let i = 0; i < tokens.length; ) {
    const tok = tokens[i];
    if (!tok) { i++; continue; }
    const parts = tok.split('\t');
    if (parts.length < 3) { i++; continue; }
    let filePath = parts[2];
    if (filePath === '' && i + 2 < tokens.length) {
      filePath = tokens[i + 2];
      i += 3;
    } else {
      i += 1;
    }
    const binary = parts[0] === '-' || parts[1] === '-';
    stats[filePath] = {
      added: binary ? 0 : Number(parts[0] || 0),
      deleted: binary ? 0 : Number(parts[1] || 0),
      binary,
    };
  }
  return stats;
}

function parseNameStatusZ(raw) {
  const statuses = {};
  const tokens = raw.split('\0');
  for (let i = 0; i < tokens.length; ) {
    const code = tokens[i];
    if (!code) { i++; continue; }
    const letter = code[0];
    if ((letter === 'R' || letter === 'C') && i + 2 < tokens.length) {
      statuses[tokens[i + 2]] = { status: STATUS_NAMES[letter], old_path: tokens[i + 1] };
      i += 3;
    } else if (i + 1 < tokens.length) {
      statuses[tokens[i + 1]] = { status: STATUS_NAMES[letter] || 'modified' };
      i += 2;
    } else {
      i += 1;
    }
  }
  return statuses;
}

function parseHunks(patch) {
  const hunks = {};
  let current = null;
  for (const line of patch.split(/\r?\n/)) {
    if (line.startsWith('+++ ')) {
      const target = line.slice(4).trim();
      current = target === '/dev/null' ? null : target.replace(/^b\//, '');
    } else if (current && line.startsWith('@@ ')) {
      const m = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/);
      if (m) {
        const start = Number(m[1]);
        const count = Number(m[2] ?? 1);
        hunks[current] = [...(hunks[current] || []), `${start}-${start + Math.max(0, count - 1)}`];
      }
    }
  }
  return hunks;
}

function collectDiff(root, rangeArgs) {
  const num = runGit(root, ['diff', ...DIFF_COMMON, '--numstat', '-z', ...rangeArgs]);
  const st = runGit(root, ['diff', ...DIFF_COMMON, '--name-status', '-z', ...rangeArgs]);
  const pt = runGit(root, ['diff', ...DIFF_COMMON, '--src-prefix=a/', '--dst-prefix=b/', '-U0', ...rangeArgs]);
  const stats = parseNumstatZ(num.stdout);
  const statuses = parseNameStatusZ(st.stdout);
  const hunks = parseHunks(pt.stdout);
  const files = {};
  for (const p of [...new Set([...Object.keys(stats), ...Object.keys(statuses)])].sort()) {
    files[p] = { added: 0, deleted: 0, hunks: hunks[p] || [], ...stats[p], ...(statuses[p] || { status: 'modified' }) };
  }
  return files;
}

export function collectReviewContext({ workspace = '.', base = null, staged = false, includeUntracked = true, allow = [], fileLimit = 300 } = {}) {
  const root = path.resolve(workspace);
  if (!runGit(root, ['rev-parse', '--is-inside-work-tree']).ok) {
    throw new Error(`Not a Git repository: ${root}`);
  }
  let rangeArgs = ['HEAD'];
  let scope = 'working-tree';
  let withUntracked = includeUntracked;
  if (staged) {
    rangeArgs = ['--cached'];
    scope = 'staged';
    withUntracked = false;
  } else if (base) {
    rangeArgs = base.includes('..') ? [base] : [`${base}...HEAD`];
    scope = rangeArgs[0];
    withUntracked = false;
  } else if (!runGit(root, ['rev-parse', '--verify', '--quiet', 'HEAD']).ok) {
    rangeArgs = ['--cached'];
  }

  let parsed = collectDiff(root, rangeArgs);
  if (withUntracked) {
    const un = runGit(root, ['ls-files', '-z', '--others', '--exclude-standard']);
    for (const rel of un.stdout.split('\0').filter(Boolean)) {
      const full = path.join(root, rel);
      if (fs.existsSync(full) && fs.statSync(full).isFile() && !parsed[rel]) {
        const n = countLines(full);
        parsed[rel] = { added: n, deleted: 0, hunks: n ? [`1-${n}`] : [], status: 'untracked', untracked: true };
      }
    }
  }
  if (!Object.keys(parsed).length && !staged && !base && runGit(root, ['rev-parse', '--verify', '--quiet', 'HEAD~1']).ok) {
    parsed = collectDiff(root, ['HEAD~1..HEAD']);
    if (Object.keys(parsed).length) scope = 'auto:HEAD~1..HEAD';
  }

  const profile = loadDevProfile(root);
  const limit = Number(profile?.fileLimit?.[0]?.match(/\d+/)?.[0]) || fileLimit;
  const files = Object.keys(parsed).sort().map((rel) => ({
    path: rel,
    ...parsed[rel],
    hunk_count: parsed[rel].hunks.length,
    hunks_truncated: parsed[rel].hunks.length > 15,
    hunks: parsed[rel].hunks.slice(0, 15),
    total_lines: fs.existsSync(path.join(root, rel)) ? countLines(path.join(root, rel)) : 0,
  }));

  const hit = (patterns) => !patterns?.length ? [] : files
    .filter((f) => matchesAny(f.path, patterns) || (f.old_path && matchesAny(f.old_path, patterns)))
    .map((f) => f.path);

  const doNotEdit = hit(profile?.doNotEdit);
  const doNotEditSet = new Set(doNotEdit);
  const oversized = files.filter((f) => {
    if (f.status === 'deleted' || f.binary || doNotEditSet.has(f.path)) return false;
    const ext = path.extname(f.path).toLowerCase();
    if (!ext || DATA_OR_DOC_EXTS.has(ext)) return false;
    const net = f.added - f.deleted;
    return ((f.status === 'added' || f.status === 'untracked') && f.total_lines > limit)
      || (f.total_lines > limit && net > 30);
  }).map((f) => ({ path: f.path, total_lines: f.total_lines, net_added: f.added - f.deleted, limit }));

  return {
    scope,
    summary: {
      changed_files: files.length,
      total_added: files.reduce((s, f) => s + f.added, 0),
      total_deleted: files.reduce((s, f) => s + f.deleted, 0),
    },
    file_line_limit: limit,
    high_risk_files: hit(profile?.highRisk),
    do_not_edit_files: doNotEdit,
    out_of_scope_files: allow.length ? files.filter((f) => !matchesAny(f.path, allow)).map((f) => f.path) : [],
    oversized_growth_files: oversized,
    files,
  };
}

export function parseArgs(argv) {
  const opts = { workspace: '.', allow: [], staged: false, includeUntracked: true, asJson: false, strict: false, fileLimit: 300 };
  const readVal = (idx, flag) => {
    const val = argv[idx + 1];
    if (val === undefined || val.startsWith('--')) throw new Error(`${flag} requires a value`);
    return val;
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--base') opts.base = readVal(i++, a);
    else if (a === '--workspace') opts.workspace = readVal(i++, a);
    else if (a === '--staged') opts.staged = true;
    else if (a === '--no-untracked') opts.includeUntracked = false;
    else if (a === '--allow') opts.allow.push(...readVal(i++, a).split(',').map((s) => s.trim()).filter(Boolean));
    else if (a === '--file-limit') {
      const n = Number(readVal(i++, a));
      if (!Number.isFinite(n) || n <= 0) throw new Error('--file-limit must be a positive number');
      opts.fileLimit = n;
    } else if (a === '--json') opts.asJson = true;
    else if (a === '--strict') opts.strict = true;
    else if (a.startsWith('-')) throw new Error(`Unknown option: ${a}`);
  }
  return opts;
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log('Usage: node review-helper.mjs [--workspace .] [--base ref] [--staged] [--allow globs] [--file-limit 300] [--strict] [--json]');
    process.exit(0);
  }
  const opts = parseArgs(argv);
  const report = collectReviewContext(opts);
  if (opts.asJson) console.log(JSON.stringify(report, null, 2));
  else {
    console.log(`# Diff Review Context (${report.scope}): ${report.summary.changed_files} files (+${report.summary.total_added}/-${report.summary.total_deleted})`);
    if (report.do_not_edit_files.length) console.log(`- [DO NOT EDIT HIT] ${report.do_not_edit_files.join(', ')}`);
    if (report.out_of_scope_files.length) console.log(`- [OUT OF SCOPE] ${report.out_of_scope_files.join(', ')}`);
    if (report.oversized_growth_files.length) console.log(`- [OVERSIZED >${report.file_line_limit}L] ${report.oversized_growth_files.map((x) => `${x.path} (${x.total_lines}L)`).join(', ')}`);
    for (const f of report.files.slice(0, 50)) console.log(`- ${f.path} [${f.status}] (+${f.added}/-${f.deleted}, ${f.total_lines}L)`);
  }
  const hasViolation = report.do_not_edit_files.length || report.out_of_scope_files.length || report.oversized_growth_files.length;
  if (opts.strict && hasViolation) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { main(); } catch (err) { console.error(err.message); process.exit(1); }
}
