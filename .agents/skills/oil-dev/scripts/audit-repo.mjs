#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { IGNORED_DIRS, collectCiRunSteps, countLines, loadDevProfile, runGit } from './shared.mjs';

const LINK_RE = /\[[^\]]*\]\(([^)]+)\)/g;

function collectMarkdownFiles(root) {
  const docs = [];
  for (const name of fs.readdirSync(root)) {
    if (/\.mdx?$/i.test(name) && fs.statSync(path.join(root, name)).isFile()) docs.push(name);
  }
  for (const sub of ['.ai', 'docs', '.agents/skills']) {
    const base = path.join(root, sub);
    if (!fs.existsSync(base)) continue;
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          const skipSub = sub === '.agents/skills' ? new Set(['node_modules', '__pycache__', '.git']) : IGNORED_DIRS;
          if (!skipSub.has(entry.name)) walk(path.join(dir, entry.name));
        } else if (/\.mdx?$/i.test(entry.name)) {
          docs.push(path.relative(root, path.join(dir, entry.name)).replace(/\\/g, '/'));
        }
      }
    };
    walk(base);
  }
  return [...new Set(docs)].sort();
}

export function checkMarkdownLinks(root, relDocs) {
  const broken = [];
  for (const rel of relDocs) {
    const full = path.join(root, rel);
    const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
    let inFence = false;
    for (let i = 0; i < lines.length; i++) {
      if (/^\s*(?:```|~~~)/.test(lines[i])) { inFence = !inFence; continue; }
      if (inFence) continue;
      const scrubbed = lines[i].replace(/`[^`]*`/g, '');
      for (const m of scrubbed.matchAll(LINK_RE)) {
        const raw = m[1].trim().split(/\s+/)[0].replace(/^<|>$/g, '');
        if (!raw || /^(?:#|https?:|mailto:|tel:|file:|sidecar:|conversation:|data:)/i.test(raw)) continue;
        const stripped = raw.split('#')[0].split('?')[0];
        let clean = stripped;
        try { clean = decodeURIComponent(stripped); } catch { /* leave malformed % sequences un-decoded */ }
        if (!clean || /[*{}<>$]/.test(clean)) continue;
        const target = path.resolve(path.dirname(full), clean);
        if (!fs.existsSync(target)) broken.push({ path: rel, line: i + 1, target: clean });
      }
    }
  }
  return broken;
}

function findTestDirs(root) {
  const found = [];
  for (const name of ['test', 'tests', '__tests__', 'e2e']) {
    if (fs.existsSync(path.join(root, name)) && fs.statSync(path.join(root, name)).isDirectory()) found.push(name);
  }
  return found;
}

function getLastCommitTs(root, targetPath) {
  const res = runGit(root, ['log', '-n', '1', '--format=%ct', '--', targetPath]);
  const ts = Number(res.stdout.trim());
  return res.ok && Number.isFinite(ts) && ts > 0 ? ts : null;
}

function patchIdsForDefaultBranch(root, branch) {
  try {
    const patch = execFileSync('git', ['log', '-p', '--no-merges', '--format=commit %H', '-n', '200', branch], {
      cwd: root, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 16 * 1024 * 1024, windowsHide: true,
    });
    if (!patch.length) return new Set();
    const ids = execFileSync('git', ['patch-id', '--stable'], {
      cwd: root, input: patch, encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true,
    });
    return new Set(ids.split(/\r?\n/).map((l) => l.split(/\s+/)[0]).filter(Boolean));
  } catch { return new Set(); }
}

function collectBranchBoard(root) {
  const branchesRes = runGit(root, ['for-each-ref', '--format=%(refname:short)', 'refs/heads']);
  if (!branchesRes.ok) return { default_branch: null, worktrees: [], branches: [] };
  const branchNames = branchesRes.stdout.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const defaultBranch = ['main', 'master'].find((b) => branchNames.includes(b)) || branchNames[0] || null;

  const wtRes = runGit(root, ['worktree', 'list', '--porcelain']);
  const worktrees = [];
  let cur = {};
  for (const line of wtRes.stdout.split(/\r?\n/)) {
    if (!line.trim()) { if (cur.worktree) worktrees.push(cur); cur = {}; continue; }
    const [k, ...rest] = line.split(' ');
    cur[k] = rest.join(' ');
  }
  if (cur.worktree) worktrees.push(cur);

  const defaultPatchIds = defaultBranch ? patchIdsForDefaultBranch(root, defaultBranch) : new Set();
  const branches = branchNames.map((name) => {
    if (!defaultBranch || name === defaultBranch) return { branch: name, state: 'base', ahead: 0, behind: 0 };
    const counts = runGit(root, ['rev-list', '--left-right', '--count', `${defaultBranch}...${name}`]);
    const [behind = 0, ahead = 0] = counts.ok ? counts.stdout.trim().split(/\s+/).map(Number) : [0, 0];
    let state = 'unmerged';
    if (ahead === 0) state = 'merged_or_clean';
    else {
      const cherry = runGit(root, ['cherry', defaultBranch, name]);
      const cLines = cherry.stdout.split(/\r?\n/).filter((l) => l.trim());
      if (cLines.length && cLines.every((l) => l.startsWith('-'))) state = 'rebase_merged';
      else if (defaultPatchIds.size) {
        const mb = runGit(root, ['merge-base', defaultBranch, name]).stdout.trim();
        if (mb) {
          try {
            const diff = execFileSync('git', ['diff', mb, name], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
            const pid = execFileSync('git', ['patch-id', '--stable'], { cwd: root, input: diff, encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
            const id = pid.split(/\s+/)[0]?.trim();
            if (id && defaultPatchIds.has(id)) state = 'squash_merged';
          } catch { /* ignore patch-id fallback */ }
        }
      }
    }
    return { branch: name, state, ahead, behind };
  });
  return { default_branch: defaultBranch, worktrees, branches };
}

export function auditRepo(workspace = '.', { includeBoard = false } = {}) {
  const root = path.resolve(workspace);
  const agentsPath = path.join(root, 'AGENTS.md');
  const agentsBytes = fs.existsSync(agentsPath) ? fs.statSync(agentsPath).size : 0;
  const docs = collectMarkdownFiles(root);
  const brokenLinks = checkMarkdownLinks(root, docs);
  const ciSteps = collectCiRunSteps(root, 30);
  const testDirs = findTestDirs(root);
  const orphanTestDirs = testDirs.filter((dir) => !ciSteps.some((step) => step.toLowerCase().includes(dir.toLowerCase()) || /\b(test|vitest|pytest|jest|mocha|playwright|cypress)\b/i.test(step)));

  const srcTs = fs.existsSync(path.join(root, 'src')) ? getLastCommitTs(root, 'src') : null;
  const readmeTs = getLastCommitTs(root, 'README.md');
  const staleDocs = srcTs && readmeTs && (srcTs - readmeTs) > 30 * 86400 ? ['README.md'] : [];

  const result = {
    workspace: root.replace(/\\/g, '/'),
    agents_md: { exists: agentsBytes > 0, bytes: agentsBytes, lines: agentsBytes ? countLines(agentsPath) : 0, budget_warning: agentsBytes > 10240 },
    dev_profile: loadDevProfile(root),
    markdown_docs_checked: docs.length,
    broken_links: brokenLinks,
    ci_run_steps: ciSteps,
    test_dirs: testDirs,
    orphan_test_dirs: orphanTestDirs,
    stale_docs: staleDocs,
  };
  if (includeBoard) result.branch_board = collectBranchBoard(root);
  return result;
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log('Usage: node audit-repo.mjs [workspace] [--board] [--strict] [--json]');
    process.exit(0);
  }
  const workspace = argv.find((a) => !a.startsWith('-')) || '.';
  const asJson = argv.includes('--json');
  const includeBoard = argv.includes('--board');
  const strict = argv.includes('--strict');
  const report = auditRepo(workspace, { includeBoard });
  if (asJson) console.log(JSON.stringify(report, null, 2));
  else {
    console.log(`# Repo Governance Audit: ${report.workspace}`);
    console.log(`- AGENTS.md: ${report.agents_md.bytes} bytes (${report.agents_md.lines}L)${report.agents_md.budget_warning ? ' [OVER 10KB]' : ''}`);
    console.log(`- Markdown links checked (${report.markdown_docs_checked} docs): ${report.broken_links.length} broken`);
    for (const b of report.broken_links) console.log(`  - ${b.path}:${b.line} -> ${b.target}`);
    if (report.orphan_test_dirs.length) console.log(`- Orphan test dirs (not referenced in CI): ${report.orphan_test_dirs.join(', ')}`);
    if (report.branch_board) {
      console.log(`- Branch Board (base: ${report.branch_board.default_branch}):`);
      for (const b of report.branch_board.branches) console.log(`  - ${b.branch}: ${b.state} (+${b.ahead}/-${b.behind})`);
    }
  }
  if (strict && (report.broken_links.length || report.agents_md.budget_warning)) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { main(); } catch (err) { console.error(err.message); process.exit(1); }
}
