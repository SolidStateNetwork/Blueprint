#!/usr/bin/env node
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const EXIT = { MERGED: 0, CLOSED: 2, BLOCKER: 3, CONFLICT: 4, BEHIND: 5, FAILED: 6, TIMEOUT: 7, INCOMPLETE: 8 };
const PASS = new Set(['SUCCESS', 'SKIPPED', 'NEUTRAL']);
const FAIL = new Set(['FAILURE', 'TIMED_OUT', 'CANCELLED', 'ACTION_REQUIRED', 'STARTUP_FAILURE', 'STALE']);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function runCli(bin, args, timeoutMs = 20000) {
  try {
    const stdout = execFileSync(bin, args, { encoding: 'utf8', timeout: timeoutMs, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    return { ok: true, stdout, stderr: '' };
  } catch (err) {
    return {
      ok: false,
      stdout: typeof err?.stdout === 'string' ? err.stdout : '',
      stderr: typeof err?.stderr === 'string' ? err.stderr : String(err?.message || err),
    };
  }
}

function resolveRepo(repo) {
  if (repo) return repo;
  const res = runCli('gh', ['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner'], 15000);
  if (!res.ok || !res.stdout.trim()) throw new Error(`Failed to resolve repository: ${(res.stderr || res.stdout).trim()}`);
  return res.stdout.trim();
}

function fetchPr(pr, repo) {
  const fields = 'number,state,url,isDraft,headRefName,headRefOid,headRepositoryOwner,baseRefName,mergeable,mergeStateStatus,reviewDecision,statusCheckRollup,mergedAt,mergeCommit';
  const res = runCli('gh', ['pr', 'view', String(pr), '--repo', repo, '--json', fields], 20000);
  if (!res.ok) throw new Error(`gh pr view failed: ${(res.stderr || res.stdout).trim()}`);
  return JSON.parse(res.stdout);
}

export function classifyChecks(rollup = []) {
  const passed = [], pending = [], failed = [];
  for (const item of rollup || []) {
    if (item.__typename === 'StatusContext' || ('context' in item && !('name' in item))) {
      const state = String(item.state || '').toUpperCase();
      const entry = { kind: 'StatusContext', name: item.context || 'status', state, url: item.targetUrl || '', startedAt: item.startedAt || item.createdAt };
      if (state === 'SUCCESS') passed.push(entry);
      else if (state === 'PENDING' || state === 'EXPECTED') pending.push(entry);
      else failed.push(entry);
    } else {
      const status = String(item.status || '').toUpperCase();
      const conclusion = String(item.conclusion || '').toUpperCase();
      const entry = { kind: 'CheckRun', name: item.name || 'check', status, conclusion, url: item.detailsUrl || item.url || '', startedAt: item.startedAt };
      if (status !== 'COMPLETED') pending.push(entry);
      else if (PASS.has(conclusion)) passed.push(entry);
      else if (FAIL.has(conclusion) || conclusion) failed.push(entry);
      else pending.push(entry);
    }
  }
  return { passed, pending, failed };
}

function probeVercel(url) {
  if (!url) return null;
  const m = url.trim().match(/^https?:\/\/vercel\.com\/[^/]+\/[^/]+\/([A-Za-z0-9_]+)(?:[/?#]|$)/i);
  const ref = m ? (m[1].startsWith('dpl_') ? m[1] : `dpl_${m[1]}`) : (/\.vercel\.app$/i.test(url) ? url : null);
  if (!ref || !/^[A-Za-z0-9._:/-]+$/.test(ref)) return null;
  const res = process.platform === 'win32'
    ? runCli('cmd.exe', ['/d', '/s', '/c', 'vercel.cmd', 'inspect', ref], 15000)
    : runCli('vercel', ['inspect', ref], 15000);
  if (!res.ok && !res.stdout) return null;
  const clean = `${res.stdout}\n${res.stderr}`.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '');
  const sm = clean.match(/^\s*status\s+(?:\S+\s+)?(Ready|Error|Canceled|Building|Queued|Initializing)\b/im);
  return sm ? sm[1][0].toUpperCase() + sm[1].slice(1).toLowerCase() : null;
}

function isVercelStatus(entry) {
  if (entry.kind !== 'StatusContext') return false;
  return entry.name.toLowerCase().includes('vercel') || entry.url.toLowerCase().includes('vercel');
}

export function encodeRefPath(ref) {
  return String(ref || '').split('/').map(encodeURIComponent).join('/');
}

function deleteSameRepoBranch(prData, repo) {
  const head = prData.headRefName || '';
  if (!head || head === prData.baseRefName) return false;
  const owner = repo.split('/')[0]?.toLowerCase();
  const headOwner = prData.headRepositoryOwner?.login?.toLowerCase();
  if (headOwner && owner && headOwner !== owner) return false;
  return runCli('gh', ['api', '-X', 'DELETE', `repos/${repo}/git/refs/heads/${encodeRefPath(head)}`], 15000).ok;
}

function emit(payload, code) {
  console.log(JSON.stringify(payload, null, 2));
  return code;
}

export async function waitAndMerge(opts) {
  const repo = resolveRepo(opts.repo);
  const start = Date.now();
  let markedReady = false;
  let bypassReason = null;
  let snapshot = {};

  while (true) {
    snapshot = fetchPr(opts.pr, repo);
    const state = String(snapshot.state || '').toUpperCase();
    const url = snapshot.url || '';
    if (state === 'MERGED') {
      deleteSameRepoBranch(snapshot, repo);
      return emit({ status: 'MERGED', repository: repo, number: snapshot.number, url, mergeCommit: snapshot.mergeCommit?.oid }, EXIT.MERGED);
    }
    if (state === 'CLOSED') return emit({ status: 'CLOSED', repository: repo, number: snapshot.number, url }, EXIT.CLOSED);
    if (snapshot.isDraft && !markedReady && !opts.noMerge && !opts.dryRun) {
      const r = runCli('gh', ['pr', 'ready', String(opts.pr), '--repo', repo], 15000);
      if (!r.ok) return emit({ status: 'EXTERNAL_BLOCKER', reason: 'draft_cannot_be_marked_ready', detail: (r.stderr || r.stdout).trim(), url }, EXIT.BLOCKER);
      markedReady = true;
      snapshot = fetchPr(opts.pr, repo);
    }

    const mergeable = String(snapshot.mergeable || '').toUpperCase();
    const mergeState = String(snapshot.mergeStateStatus || '').toUpperCase();
    const review = String(snapshot.reviewDecision || '').toUpperCase();
    if (mergeable === 'CONFLICTING' || mergeState === 'DIRTY') {
      return emit({ status: 'CONFLICT', repository: repo, number: snapshot.number, baseRefName: snapshot.baseRefName, headRefName: snapshot.headRefName, url }, EXIT.CONFLICT);
    }
    if (mergeState === 'BEHIND') return emit({ status: 'BEHIND', repository: repo, number: snapshot.number, url }, EXIT.BEHIND);
    if (review === 'CHANGES_REQUESTED' || (mergeState === 'BLOCKED' && review === 'REVIEW_REQUIRED')) {
      return emit({ status: 'EXTERNAL_BLOCKER', reason: review.toLowerCase(), repository: repo, number: snapshot.number, url }, EXIT.BLOCKER);
    }

    const { passed, pending, failed } = classifyChecks(snapshot.statusCheckRollup);
    if (failed.length) return emit({ status: 'CHECKS_FAILED', repository: repo, number: snapshot.number, url, failedChecks: failed }, EXIT.FAILED);

    const elapsed = (Date.now() - start) / 1000;
    if (!pending.length) {
      if (!passed.length && elapsed < 12 && fs.existsSync('.github/workflows')) { await sleep(3000); continue; }
      if (mergeable === 'UNKNOWN' && elapsed < opts.timeout) { await sleep(3000); continue; }
      if (mergeState === 'BLOCKED' && !opts.noMerge) {
        return emit({ status: 'EXTERNAL_BLOCKER', reason: 'branch_protection_blocked', mergeStateStatus: mergeState, reviewDecision: review, url }, EXIT.BLOCKER);
      }
      break;
    }

    if (mergeable === 'MERGEABLE' && mergeState !== 'BLOCKED' && pending.every(isVercelStatus)) {
      const oldestAge = Math.max(0, ...pending.map((p) => p.startedAt ? (Date.now() - Date.parse(p.startedAt)) / 1000 : 0));
      if (elapsed >= opts.staleGrace || oldestAge >= 60) {
        const states = pending.map((p) => probeVercel(p.url));
        const failedV = pending.filter((_, i) => states[i] === 'Error' || states[i] === 'Canceled');
        if (failedV.length) return emit({ status: 'CHECKS_FAILED', repository: repo, number: snapshot.number, url, failedChecks: failedV }, EXIT.FAILED);
        if (states.length && states.every((s) => s === 'Ready')) { bypassReason = 'vercel_ready_webhook_stale'; break; }
      }
    }

    if (elapsed >= opts.timeout) {
      return emit({ status: 'CHECKS_TIMEOUT', repository: repo, number: snapshot.number, url, elapsedSeconds: Math.round(elapsed), pendingChecks: pending, passedCount: passed.length }, EXIT.TIMEOUT);
    }
    await sleep(Math.min(opts.interval, Math.max(0.5, opts.timeout - elapsed)) * 1000);
  }

  if (opts.noMerge || opts.dryRun) {
    return emit({ status: opts.noMerge ? 'CHECKS_PASSED' : 'READY_TO_MERGE', repository: repo, number: snapshot.number, url: snapshot.url, bypassReason }, EXIT.MERGED);
  }

  const mergeRes = runCli('gh', ['pr', 'merge', String(opts.pr), '--repo', repo, `--${opts.strategy}`], 30000);
  if (!mergeRes.ok) {
    const detail = (mergeRes.stderr || mergeRes.stdout).trim();
    if (/conflict|not mergeable|behind/i.test(detail)) return emit({ status: 'CONFLICT', repository: repo, number: snapshot.number, detail, url: snapshot.url }, EXIT.CONFLICT);
    if (/protected|review|permission|authorized/i.test(detail)) return emit({ status: 'EXTERNAL_BLOCKER', reason: 'merge_rejected', detail, url: snapshot.url }, EXIT.BLOCKER);
    return emit({ status: 'MERGE_NOT_COMPLETED', repository: repo, number: snapshot.number, detail, url: snapshot.url }, EXIT.INCOMPLETE);
  }

  for (let i = 0; i < 15; i++) {
    const verified = fetchPr(opts.pr, repo);
    if (String(verified.state || '').toUpperCase() === 'MERGED') {
      const deleted = deleteSameRepoBranch(verified, repo);
      return emit({ status: 'MERGED', repository: repo, number: verified.number, url: verified.url, mergeCommit: verified.mergeCommit?.oid, remoteBranchDeleted: deleted, bypassReason }, EXIT.MERGED);
    }
    await sleep(2000);
  }
  return emit({ status: 'MERGE_NOT_COMPLETED', repository: repo, number: snapshot.number, detail: 'Merge did not settle to MERGED' }, EXIT.INCOMPLETE);
}

export function parseArgs(argv) {
  const opts = { strategy: 'squash', timeout: 900, interval: 15, staleGrace: 30, noMerge: false, dryRun: false };
  const readVal = (idx, flag) => {
    const val = argv[idx + 1];
    if (val === undefined || val.startsWith('--')) throw new Error(`${flag} requires a value`);
    return val;
  };
  const parseNum = (val, flag, allowZero = false) => {
    const n = Number(val);
    if (!Number.isFinite(n) || (allowZero ? n < 0 : n <= 0)) {
      throw new Error(`${flag} must be a ${allowZero ? 'non-negative' : 'positive'} finite number`);
    }
    return n;
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--pr') opts.pr = readVal(i++, a);
    else if (a === '--repo') opts.repo = readVal(i++, a);
    else if (a === '--strategy') {
      const s = readVal(i++, a);
      if (!['squash', 'merge', 'rebase'].includes(s)) throw new Error(`Invalid strategy "${s}". Use squash, merge, or rebase`);
      opts.strategy = s;
    } else if (a === '--timeout') opts.timeout = parseNum(readVal(i++, a), a);
    else if (a === '--interval') opts.interval = parseNum(readVal(i++, a), a);
    else if (a === '--stale-grace') opts.staleGrace = parseNum(readVal(i++, a), a, true);
    else if (a === '--no-merge') opts.noMerge = true;
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--json') continue;
    else if (a.startsWith('-')) throw new Error(`Unknown option: ${a}`);
    else if (!opts.pr) opts.pr = a;
  }
  return opts;
}

async function main() {
  const argv = process.argv.slice(2);
  if (!argv.length || argv.includes('--help') || argv.includes('-h')) {
    console.log('Usage: node wait-and-merge.mjs --pr <number|branch|url> [--repo owner/name] [--strategy squash|merge|rebase] [--timeout 900] [--interval 15] [--no-merge] [--dry-run] [--json]');
    process.exit(argv.length ? 0 : 2);
  }
  const opts = parseArgs(argv);
  if (!opts.pr) throw new Error('Missing PR number or branch (--pr <number>)');
  process.exit(await waitAndMerge(opts));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => { console.error(JSON.stringify({ status: 'ERROR', detail: err.message })); process.exit(1); });
}
