#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { findChrome } from './.agents/skills/oil-visual-audit/scripts/chrome-cdp.mjs';
import { BUNDLED_SKILLS } from './verify-governance.mjs';

export { BUNDLED_SKILLS };

const JSON_CONFIGS = ['.mcp.json', '.vscode/mcp.json', '.cursor/mcp.json', 'opencode.json', 'skills-lock.json'];
const TOB_SKILLS = [
  'sharp-edges', 'differential-review', 'supply-chain-risk-auditor',
  'property-based-testing', 'fp-check', 'variant-analysis', 'agentic-actions-auditor',
];

const ENV_TEMPLATE = `# Local environment secrets (never commit .env)
# Optional Context7 API key for higher rate limits:
CONTEXT7_API_KEY=
`;

const USAGE = `Usage: node init-project.mjs [options]

Options:
  --skip-tools   Create .env, install pre-commit hook, and mirror bundled skills offline
  --update       Refresh the 4 curated external skill sources and update skills-lock.json
  --clean        Remove provisioned external skills and per-agent mirrors (keeps bundled skills)
  --doctor       Check Node >=22, Git, gh, Chrome/Edge, JSON configs, and Claude skill parity
  --strict       Exit non-zero if external skill provisioning fails (default in CI)
  --help, -h     Show this help message`;

function copyDirContents(src, dst) {
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.cpSync(src, dst, { recursive: true, force: true });
}

function runCommandQuiet(bin, args, cwd) {
  try {
    const stdout = execFileSync(bin, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    return { ok: true, stdout: stdout.trim() };
  } catch (err) {
    return { ok: false, stdout: '', error: err.message };
  }
}

export function mirrorSkillsForClaude(root = process.cwd()) {
  const agentsSkillsDir = path.join(root, '.agents', 'skills');
  const claudeSkillsDir = path.join(root, '.claude', 'skills');
  fs.mkdirSync(claudeSkillsDir, { recursive: true });

  const candidates = new Set(BUNDLED_SKILLS);
  if (fs.existsSync(agentsSkillsDir)) {
    for (const entry of fs.readdirSync(agentsSkillsDir, { withFileTypes: true })) {
      if (entry.isDirectory()) candidates.add(entry.name);
    }
  }

  let mirrored = 0;
  for (const skill of candidates) {
    const src = path.join(agentsSkillsDir, skill);
    if (!fs.existsSync(src)) continue;
    copyDirContents(src, path.join(claudeSkillsDir, skill));
    mirrored++;
  }
  return mirrored;
}

export function cleanProvisionedSkills(root = process.cwd()) {
  const bundled = new Set(BUNDLED_SKILLS);
  const removed = [];
  const agentsSkillsDir = path.join(root, '.agents', 'skills');
  if (fs.existsSync(agentsSkillsDir)) {
    for (const entry of fs.readdirSync(agentsSkillsDir, { withFileTypes: true })) {
      if (entry.isDirectory() && !bundled.has(entry.name)) {
        fs.rmSync(path.join(agentsSkillsDir, entry.name), { recursive: true, force: true });
        removed.push(`.agents/skills/${entry.name}`);
      }
    }
  }
  for (const mirrorDir of ['.claude/skills', '.cursor/skills']) {
    const full = path.join(root, mirrorDir);
    if (fs.existsSync(full)) {
      fs.rmSync(full, { recursive: true, force: true });
      removed.push(mirrorDir);
    }
  }
  return removed;
}

function installPreCommitHook(root) {
  const hooksRes = runCommandQuiet('git', ['rev-parse', '--git-path', 'hooks'], root);
  if (!hooksRes.ok || !hooksRes.stdout) return false;
  const hooksDir = path.resolve(root, hooksRes.stdout);
  fs.mkdirSync(hooksDir, { recursive: true });
  const preCommitPath = path.join(hooksDir, 'pre-commit');
  if (!fs.existsSync(preCommitPath)) {
    fs.writeFileSync(preCommitPath, '#!/bin/sh\nnode verify-governance.mjs\n', { encoding: 'utf8', mode: 0o755 });
  } else {
    const existing = fs.readFileSync(preCommitPath, 'utf8');
    if (!/\bverify-governance\.mjs\b/.test(existing)) {
      const sep = existing.endsWith('\n') || existing.length === 0 ? '' : '\n';
      fs.writeFileSync(preCommitPath, `${existing}${sep}node verify-governance.mjs\n`, 'utf8');
    }
  }
  try {
    fs.chmodSync(preCommitPath, 0o755);
  } catch { /* chmod is a no-op on Windows NTFS */ }
  return true;
}

function ensureEnvFiles(root) {
  const envExample = path.join(root, '.env.example');
  const envFile = path.join(root, '.env');
  const created = [];
  if (!fs.existsSync(envExample)) {
    fs.writeFileSync(envExample, ENV_TEMPLATE, 'utf8');
    created.push('.env.example');
  }
  if (!fs.existsSync(envFile)) {
    fs.writeFileSync(envFile, ENV_TEMPLATE, 'utf8');
    created.push('.env');
  }
  return created;
}

function invokeSkillsCli(root, cliArgs) {
  const npxStdio = path.join(root, '.agents', 'mcp', 'npx-stdio.mjs');
  execFileSync(process.execPath, [npxStdio, '-y', 'skills@1.10.1', ...cliArgs], { cwd: root, stdio: 'inherit', windowsHide: true });
}

function provisionExternalSkills(root, { update, strict }) {
  fs.mkdirSync(path.join(root, '.claude', 'skills'), { recursive: true });
  const sources = [
    ['miqdadbadjuber/anti-slop', '--skill', '*'],
    ['trailofbits/skills', ...TOB_SKILLS.flatMap((s) => ['--skill', s])],
    ['anthropics/skills', '--skill', 'frontend-design', '--skill', 'mcp-builder'],
    ['SolidStateNetwork/ux.md', '--skill', 'ux-md-generator'],
  ];

  try {
    if (update) {
      for (const [repo, ...skillArgs] of sources) {
        invokeSkillsCli(root, ['add', repo, ...skillArgs, '--copy', '-y', '-a', 'universal', '-a', 'claude-code']);
      }
    } else {
      invokeSkillsCli(root, ['install', '--frozen-lockfile', '-a', 'universal', '-a', 'claude-code']);
    }
    return true;
  } catch (err) {
    if (strict) throw err;
    console.warn(`⚠️  External skill provisioning failed: ${err.message}`);
    return false;
  }
}

export function runDoctor(root = process.cwd()) {
  const nodeMajor = Number(process.versions.node.split('.')[0]);
  const git = runCommandQuiet('git', ['--version'], root);
  const gh = runCommandQuiet('gh', ['--version'], root);
  let browserPath = null;
  try { browserPath = findChrome(); } catch { browserPath = null; }

  const invalidJson = [];
  for (const rel of JSON_CONFIGS) {
    const full = path.join(root, rel);
    if (!fs.existsSync(full)) { invalidJson.push(`${rel} (missing)`); continue; }
    try { JSON.parse(fs.readFileSync(full, 'utf8')); } catch (err) { invalidJson.push(`${rel} (${err.message})`); }
  }

  const claudeDir = path.join(root, '.claude', 'skills');
  const claudeParity = fs.existsSync(claudeDir) && BUNDLED_SKILLS.every((s) => fs.existsSync(path.join(claudeDir, s, 'SKILL.md')));
  return {
    ok: nodeMajor >= 22 && git.ok && invalidJson.length === 0,
    nodeVersion: process.versions.node,
    git: git.ok ? git.stdout : 'missing',
    gh: gh.ok ? gh.stdout.split(/\r?\n/)[0] : 'not installed',
    browser: browserPath || 'not detected',
    invalidJson,
    claudeParity,
  };
}

export function runInit(opts = {}) {
  const root = path.resolve(opts.root || process.cwd());
  if (opts.clean) {
    const removed = cleanProvisionedSkills(root);
    return { mode: 'clean', removed };
  }
  if (opts.doctor) return { mode: 'doctor', report: runDoctor(root) };

  const createdEnv = ensureEnvFiles(root);
  const hookInstalled = installPreCommitHook(root);
  let provisioned = false;
  if (!opts.skipTools) {
    provisioned = provisionExternalSkills(root, { update: Boolean(opts.update), strict: Boolean(opts.strict) });
  }
  const mirrored = mirrorSkillsForClaude(root);
  return { mode: 'init', createdEnv, hookInstalled, provisioned, mirrored };
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(USAGE);
    return;
  }
  const opts = {
    root: process.cwd(),
    skipTools: argv.includes('--skip-tools'),
    update: argv.includes('--update'),
    clean: argv.includes('--clean'),
    doctor: argv.includes('--doctor'),
    strict: argv.includes('--strict') || process.env.CI === 'true',
  };
  const projectName = path.basename(opts.root);
  console.log(`🚀 AI Project Blueprint (${projectName}) on ${os.platform()} (${os.arch()})`);
  const res = runInit(opts);
  if (res.mode === 'doctor') {
    console.log(JSON.stringify(res.report, null, 2));
    if (!res.report.ok) process.exit(1);
    return;
  }
  if (res.mode === 'clean') {
    console.log(`🧹 Cleaned ${res.removed.length} provisioned item(s): ${res.removed.join(', ') || 'none'}`);
    return;
  }
  console.log(`✅ Ready (env: ${res.createdEnv.join(', ') || 'kept'}, hook: ${res.hookInstalled}, external: ${res.provisioned}, claude mirror: ${res.mirrored} skills)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { main(); } catch (err) { console.error(`❌ ${err.message}`); process.exit(1); }
}
