import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runGovernanceChecks } from '../verify-governance.mjs';
import { BUNDLED_SKILLS, runDoctor, runInit } from '../init-project.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const COPY_ITEMS = [
  'AGENTS.md',
  'CLAUDE.md',
  'GEMINI.md',
  'opencode.json',
  '.mcp.json',
  '.gitignore',
  'skills-lock.json',
  'verify-governance.mjs',
  'init-project.mjs',
  '.ai',
  '.cursor',
  '.github',
  '.vscode',
  '.agents',
];

function createTempFixture() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-gov-test-'));
  for (const rel of COPY_ITEMS) {
    fs.cpSync(path.join(ROOT, rel), path.join(tmp, rel), { recursive: true });
  }
  execFileSync('git', ['init'], { cwd: tmp, stdio: 'ignore', windowsHide: true });
  return tmp;
}

test('runGovernanceChecks passes on Blueprint root with 0 errors and 0 warnings', () => {
  const res = runGovernanceChecks(ROOT, { quiet: true });
  assert.equal(res.ok, true);
  assert.equal(res.errors, 0);
  assert.equal(res.warnings, 0);
});

test('runGovernanceChecks allows Setext headings and binary images containing high bytes', () => {
  const tmp = createTempFixture();
  try {
    fs.writeFileSync(path.join(tmp, 'notes.md'), 'Heading Title\n=======\n\nBody text.\n', 'utf8');
    const binaryWithUtf8Bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x00, 0xe4, 0xb8, 0xad, 0xe6, 0x96, 0x87]);
    fs.writeFileSync(path.join(tmp, 'preview.png'), binaryWithUtf8Bytes);

    const res = runGovernanceChecks(tmp, { quiet: true });
    assert.equal(res.ok, true);
    assert.equal(res.errors, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('runGovernanceChecks rejects merge conflicts, CJK text, secrets, broken links, and invalid JSON', () => {
  const scenarios = [
    ['merge conflict', (d) => fs.writeFileSync(path.join(d, 'bad.md'), ['<<<<<<< HEAD', 'a', '=======', 'b', '>>>>>>> main'].join('\n'), 'utf8')],
    ['CJK text', (d) => fs.writeFileSync(path.join(d, 'bad.md'), `# Title\n${String.fromCodePoint(0x4e2d)}\n`, 'utf8')],
    ['hardcoded secret', (d) => fs.writeFileSync(path.join(d, 'leak.js'), `const tok = "${'ghp_' + 'x'.repeat(36)}";\n`, 'utf8')],
    ['broken link', (d) => fs.writeFileSync(path.join(d, 'broken.md'), '[missing](missing-target.md)\n', 'utf8')],
    ['malformed JSON', (d) => fs.writeFileSync(path.join(d, '.mcp.json'), '{ invalid json', 'utf8')],
  ];

  for (const [label, mutate] of scenarios) {
    const tmp = createTempFixture();
    try {
      mutate(tmp);
      const res = runGovernanceChecks(tmp, { quiet: true });
      assert.equal(res.ok, false, `Expected failure for ${label}`);
      assert.ok(res.errors >= 1, `Expected errors >= 1 for ${label}`);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
});

test('init-project --skip-tools, --doctor, and --clean preserve hooks, bundled skills, and worktrees', () => {
  const tmp = createTempFixture();
  try {
    const preCommit = path.join(tmp, '.git', 'hooks', 'pre-commit');
    fs.mkdirSync(path.dirname(preCommit), { recursive: true });
    fs.writeFileSync(preCommit, '#!/bin/sh\necho existing-check\n', 'utf8');

    const initRes = runInit({ root: tmp, skipTools: true });
    assert.equal(initRes.hookInstalled, true);
    assert.equal(initRes.mirrored, BUNDLED_SKILLS.length);
    assert.equal(fs.existsSync(path.join(tmp, '.env')), true);
    assert.equal(fs.existsSync(path.join(tmp, '.env.example')), true);
    assert.equal(fs.readFileSync(path.join(tmp, '.env.example'), 'utf8').includes('ANTHROPIC_API_KEY'), false);

    const hookBody = fs.readFileSync(preCommit, 'utf8');
    assert.match(hookBody, /echo existing-check/);
    assert.match(hookBody, /node verify-governance\.mjs/);

    for (const skill of BUNDLED_SKILLS) {
      assert.equal(fs.existsSync(path.join(tmp, '.claude', 'skills', skill, 'SKILL.md')), true);
    }

    const doc = runDoctor(tmp);
    assert.equal(doc.ok, true);
    assert.equal(doc.claudeParity, true);

    execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: tmp, stdio: 'ignore', windowsHide: true });
    execFileSync('git', ['config', 'user.name', 'Blueprint Test'], { cwd: tmp, stdio: 'ignore', windowsHide: true });
    execFileSync('git', ['add', 'AGENTS.md'], { cwd: tmp, stdio: 'ignore', windowsHide: true });
    execFileSync('git', ['commit', '-m', 'init'], { cwd: tmp, stdio: 'ignore', windowsHide: true });
    const wtDir = path.join(tmp, 'wt-branch');
    execFileSync('git', ['worktree', 'add', wtDir, '-b', 'wt-test'], { cwd: tmp, stdio: 'ignore', windowsHide: true });
    const wtRes = runInit({ root: wtDir, skipTools: true });
    assert.equal(wtRes.hookInstalled, true);
    execFileSync('git', ['worktree', 'remove', '--force', wtDir], { cwd: tmp, stdio: 'ignore', windowsHide: true });

    fs.mkdirSync(path.join(tmp, '.agents', 'skills', 'fake-external'), { recursive: true });
    fs.writeFileSync(path.join(tmp, '.agents', 'skills', 'fake-external', 'SKILL.md'), 'temp\n', 'utf8');
    fs.mkdirSync(path.join(tmp, '.cursor', 'skills', 'fake-external'), { recursive: true });

    const cleanRes = runInit({ root: tmp, clean: true });
    assert.ok(cleanRes.removed.includes('.agents/skills/fake-external'));
    assert.equal(fs.existsSync(path.join(tmp, '.agents', 'skills', 'fake-external')), false);
    assert.equal(fs.existsSync(path.join(tmp, '.claude', 'skills')), false);
    assert.equal(fs.existsSync(path.join(tmp, '.cursor', 'skills')), false);
    for (const skill of BUNDLED_SKILLS) {
      assert.equal(fs.existsSync(path.join(tmp, '.agents', 'skills', skill, 'SKILL.md')), true);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
