import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadDevProfile, matchesAny } from '../.agents/skills/oil-dev/scripts/shared.mjs';
import { auditRepo, checkMarkdownLinks } from '../.agents/skills/oil-dev/scripts/audit-repo.mjs';
import { parseArgs as parseReviewArgs } from '../.agents/skills/oil-dev/scripts/review-helper.mjs';
import { classifyChecks, encodeRefPath, parseArgs as parseMergeArgs } from '../.agents/skills/git-ship/scripts/wait-and-merge.mjs';
import { PRESETS, formatSpring, fromPhysics, spring } from '../.agents/skills/oil-motion-effect/scripts/spring.mjs';
import { renderShowcaseHtml, sanitizeCardId } from '../.agents/skills/oil-visual-audit/scripts/visual-audit.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('shared.mjs globToRegex handles nested and zero-segment globstars plus Dev profile', () => {
  assert.equal(matchesAny('src/index.ts', ['src/**/*.ts']), true);
  assert.equal(matchesAny('src/a/b/index.ts', ['src/**/*.ts']), true);
  assert.equal(matchesAny('init-project.mjs', ['**/*.mjs']), true);
  assert.equal(matchesAny('.github/workflows/governance.yml', ['.github/workflows/**']), true);
  assert.equal(matchesAny('lib/index.ts', ['src/**/*.ts']), false);

  const profile = loadDevProfile(ROOT);
  assert.ok(profile);
  assert.deepEqual(profile.mergeGate, ['node verify-governance.mjs']);
  assert.deepEqual(profile.fileLimit, ['300']);
});

test('audit-repo.mjs handles literal % in Markdown links and passes cleanly on Blueprint', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-audit-test-'));
  try {
    fs.writeFileSync(path.join(tmp, 'doc.md'), '[discount](100%off.md)\n', 'utf8');
    const broken = checkMarkdownLinks(tmp, ['doc.md']);
    assert.equal(broken.length, 1);
    assert.equal(broken[0].target, '100%off.md');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  const report = auditRepo(ROOT);
  assert.equal(report.broken_links.length, 0);
  assert.equal(report.orphan_test_dirs.length, 0);
  assert.equal(report.agents_md.budget_warning, false);
});

test('review-helper.mjs parseArgs validates flags and rejects missing values', () => {
  const ok = parseReviewArgs(['--base', 'main', '--allow', 'src/**,tests/**', '--file-limit', '250', '--strict', '--json']);
  assert.equal(ok.base, 'main');
  assert.deepEqual(ok.allow, ['src/**', 'tests/**']);
  assert.equal(ok.fileLimit, 250);
  assert.equal(ok.strict, true);
  assert.equal(ok.asJson, true);

  assert.throws(() => parseReviewArgs(['--allow']), /requires a value/);
  assert.throws(() => parseReviewArgs(['--base']), /requires a value/);
  assert.throws(() => parseReviewArgs(['--file-limit', '0']), /positive number/);
});

test('wait-and-merge.mjs classifies checks, preserves ref slashes, and validates numeric flags', () => {
  const { passed, pending, failed } = classifyChecks([
    { name: 'governance', status: 'COMPLETED', conclusion: 'SUCCESS' },
    { name: 'unit-tests', status: 'IN_PROGRESS', conclusion: '' },
    { __typename: 'StatusContext', context: 'Vercel', state: 'FAILURE', targetUrl: 'https://vercel.com/x/y/abc' },
  ]);
  assert.equal(passed.length, 1);
  assert.equal(pending.length, 1);
  assert.equal(failed.length, 1);

  assert.equal(encodeRefPath('feat/clean-v2'), 'feat/clean-v2');
  assert.equal(encodeRefPath('feat/a b'), 'feat/a%20b');

  assert.throws(() => parseMergeArgs(['--pr', '42', '--timeout', 'abc']), /positive finite number/);
  assert.throws(() => parseMergeArgs(['--pr', '42', '--interval', '0']), /positive finite number/);
  assert.throws(() => parseMergeArgs(['--pr', '42', '--strategy', 'bogus']), /Invalid strategy/);
});

test('spring.mjs solves presets, validates physics bounds, and handles empty name safely', () => {
  const solved = spring(PRESETS.snap);
  assert.ok(solved.stiffness > 0);
  assert.ok(solved.durationMs > 0);
  assert.match(solved.linear, /^linear\(/);

  assert.throws(() => fromPhysics({ stiffness: 0, damping: 10 }), /stiffness/);
  assert.throws(() => fromPhysics({ stiffness: 100, damping: -1 }), /damping/);
  assert.throws(() => fromPhysics({ stiffness: 100, damping: 10, mass: 0 }), /mass/);

  const formatted = formatSpring(spring(PRESETS.glide), 'gsap', '');
  assert.match(formatted.code, /springCustomPoints/);
});

test('visual-audit.mjs sanitizes showcase card IDs, escapes HTML, and supports --dry-run', () => {
  assert.equal(sanitizeCardId('../../escape', 'card-1'), 'escape');
  assert.equal(sanitizeCardId('../..', 'card-1'), 'card-1');

  const html = renderShowcaseHtml({
    title: '<script>alert(1)</script>',
    subtitle: 'Safe & clean',
    bullets: ['<b>One</b>'],
  }, ROOT);
  assert.equal(html.includes('<script>alert(1)</script>'), false);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /Safe &amp; clean/);

  const dryOut = execFileSync(
    process.execPath,
    [path.join(ROOT, '.agents', 'skills', 'oil-visual-audit', 'scripts', 'visual-audit.mjs'), '--dry-run', 'index.html'],
    { cwd: ROOT, encoding: 'utf8', windowsHide: true }
  );
  const parsed = JSON.parse(dryOut);
  assert.equal(parsed.mode, 'audit');
  assert.equal(parsed.opts.target, 'index.html');
});
