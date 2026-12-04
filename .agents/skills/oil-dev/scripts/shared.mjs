import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const IGNORED_DIRS = new Set([
  '.git',
  'node_modules',
  'vendor',
  'dist',
  'build',
  'target',
  'out',
  '.venv',
  '__pycache__',
  'coverage',
  'shots',
  '.agents',
  '.claude',
  '.cursor',
  '.gemini',
  '.opencode',
  '.codex',
  '.antislop-pixel',
]);

export const DATA_OR_DOC_EXTS = new Set([
  '.md', '.mdx', '.json', '.lock', '.yaml', '.yml', '.toml',
  '.svg', '.txt', '.csv', '.png', '.jpg', '.jpeg', '.webp', '.woff2',
]);

const PROFILE_KEYS = new Map([
  ['quick-test', 'quickTest'],
  ['full-test', 'fullTest'],
  ['merge-gate', 'mergeGate'],
  ['high-risk', 'highRisk'],
  ['do-not-edit', 'doNotEdit'],
  ['heavy-build', 'heavyBuild'],
  ['file-limit', 'fileLimit'],
]);

const GLOB_KEYS = new Set(['highRisk', 'doNotEdit', 'heavyBuild']);

/** Run git with fixed path quoting disabled; never throws. */
export function runGit(root, args) {
  try {
    const stdout = execFileSync('git', ['-c', 'core.quotePath=false', ...args], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    return { ok: true, stdout, stderr: '' };
  } catch (err) {
    return {
      ok: false,
      stdout: typeof err?.stdout === 'string' ? err.stdout : '',
      stderr: typeof err?.stderr === 'string' ? err.stderr : String(err?.message || err),
    };
  }
}

/** Convert a glob pattern to a normalized forward-slash RegExp. */
export function globToRegex(pattern) {
  let norm = pattern.trim().replace(/^\.\//, '').replace(/\\/g, '/');
  if (norm.endsWith('/')) norm += '**';
  const tokens = [];
  for (let i = 0; i < norm.length; ) {
    if (norm.startsWith('**/', i)) {
      tokens.push('(?:.*/)?');
      i += 3;
    } else if (norm.startsWith('**', i)) {
      tokens.push('.*');
      i += 2;
    } else if (norm[i] === '*') {
      tokens.push('[^/]*');
      i += 1;
    } else if (norm[i] === '?') {
      tokens.push('[^/]');
      i += 1;
    } else {
      tokens.push(norm[i].replace(/[.+^${}()|[\]\\]/g, '\\$&'));
      i += 1;
    }
  }
  return new RegExp(`^${tokens.join('')}$`);
}

/** Check whether a relative forward-slash path matches any glob pattern. */
export function matchesAny(relPath, patterns) {
  const normPath = relPath.replace(/\\/g, '/');
  return (patterns || []).some((pattern) => {
    const clean = pattern.trim();
    if (!clean) return false;
    return globToRegex(clean).test(normPath) || normPath === clean.replace(/^\.\//, '');
  });
}

/** Read optional `## Dev profile` (or `oil-dev`) keys from AGENTS.md. */
export function loadDevProfile(root) {
  const agentsPath = path.join(root, 'AGENTS.md');
  if (!fs.existsSync(agentsPath)) return null;
  const lines = fs.readFileSync(agentsPath, 'utf8').split(/\r?\n/);
  let sectionLevel = 0;
  let startLine = 0;
  let inFence = false;
  const values = {};

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*(?:```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const heading = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (heading) {
      const depth = heading[1].length;
      if (startLine && depth <= sectionLevel) break;
      const title = heading[2].toLowerCase();
      if (!startLine && (title.includes('dev profile') || title.includes('oil-dev'))) {
        sectionLevel = depth;
        startLine = i + 1;
      }
      continue;
    }
    if (!startLine) continue;
    const item = line.match(/^\s*[-*+]\s+([^:]+?)\s*:\s*(.*)$/);
    if (!item) continue;
    const key = PROFILE_KEYS.get(item[1].replace(/[*`_]/g, '').trim().toLowerCase());
    if (!key) continue;
    const raw = item[2].trim();
    const codeTokens = [...raw.matchAll(/`([^`]+)`/g)].map((m) => m[1].trim()).filter(Boolean);
    const parsed = codeTokens.length
      ? codeTokens
      : GLOB_KEYS.has(key)
        ? raw.split(',').map((v) => v.trim()).filter(Boolean)
        : raw ? [raw] : [];
    values[key] = [...(values[key] || []), ...parsed];
  }
  return startLine ? { source: `AGENTS.md:${startLine}`, ...values } : null;
}

/** Count lines safely for a text file (returns 0 on binary or read failure). */
export function countLines(filePath) {
  try {
    const buf = fs.readFileSync(filePath);
    if (buf.subarray(0, 8192).includes(0)) return 0;
    return buf.toString('utf8').split(/\r?\n/).length;
  } catch {
    return 0;
  }
}

/** Extract `run:` commands from .github/workflows/*.yml files. */
export function collectCiRunSteps(root, limit = 30) {
  const wfDir = path.join(root, '.github', 'workflows');
  if (!fs.existsSync(wfDir)) return [];
  const steps = [];
  for (const name of fs.readdirSync(wfDir).sort()) {
    if (!/\.ya?ml$/i.test(name)) continue;
    const lines = fs.readFileSync(path.join(wfDir, name), 'utf8').split(/\r?\n/);
    for (let i = 0; i < lines.length && steps.length < limit; i++) {
      const m = lines[i].match(/^(\s*)(?:-\s+)?run:\s*(.*)$/);
      if (!m) continue;
      const indent = m[1].length;
      let val = m[2].trim();
      if (val.startsWith('|') || val.startsWith('>')) {
        while (i + 1 < lines.length) {
          const next = lines[i + 1];
          if (next.trim() && next.length - next.trimStart().length <= indent) break;
          i++;
          const cmd = next.trim();
          if (cmd && !cmd.startsWith('#')) steps.push(`${name}: ${cmd}`);
        }
      } else if (val) {
        val = val.replace(/^['"]|['"]$/g, '');
        steps.push(`${name}: ${val}`);
      }
    }
  }
  return steps.slice(0, limit);
}
