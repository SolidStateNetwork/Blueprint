#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const REQUIRED_FILES = [
  'AGENTS.md',
  'CLAUDE.md',
  'GEMINI.md',
  'opencode.json',
  '.mcp.json',
  '.vscode/mcp.json',
  '.cursor/mcp.json',
  'skills-lock.json',
  '.agents/mcp/npx-stdio.mjs',
  '.github/copilot-instructions.md',
  '.cursor/rules/core-governance.mdc',
  '.cursor/rules/antislop.mdc',
  '.ai/01-architecture.md',
  '.ai/02-blackbox-rules.md',
  '.ai/03-roadmap.md',
  '.ai/04-decisions.md',
  '.ai/05-patterns.md',
];

export const BUNDLED_SKILLS = [
  'oil-dev',
  'git-ship',
  'oil-motion-effect',
  'oil-visual-audit',
  'design-md',
  'readme-craft',
];

const JSON_CONFIG_FILES = [
  '.mcp.json',
  '.vscode/mcp.json',
  '.cursor/mcp.json',
  'opencode.json',
  'skills-lock.json',
];

const IGNORED_DIRS = new Set([
  '.git', 'node_modules', 'dist', 'build', '.venv', '__pycache__', 'shots',
  'anti-slop', '.antislop-pixel', '.agents', '.claude', '.cursor', '.gemini',
  '.opencode', '.codex', '.cline', '.qoder',
]);

const SKILL_SKIP_DIRS = new Set(['.git', 'node_modules', '__pycache__']);
const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico',
  '.woff', '.woff2', '.ttf', '.otf', '.pdf', '.zip', '.wasm', '.sqlite',
]);
const CODE_EXTENSIONS = new Set([
  '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx',
  '.py', '.go', '.rs', '.java', '.cs', '.cpp', '.c', '.h', '.rb', '.php', '.swift', '.kt',
]);

const SECRET_PATTERNS = [
  { name: 'Private Key Block', regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/ },
  { name: 'OpenAI API Key', regex: /\bsk-(?:proj-)?[A-Za-z0-9]{32,}\b/ },
  { name: 'GitHub PAT', regex: /\bgh[pousr]_[A-Za-z0-9]{36,}\b/ },
  { name: 'Google API Key', regex: /\bAIza[0-9A-Za-z\-_]{35}\b/ },
  { name: 'Anthropic API Key', regex: /\bsk-ant-[A-Za-z0-9\-_]{32,}\b/ },
  { name: 'AWS Access Key', regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'Stripe Live Key', regex: /\bsk_live_[0-9a-zA-Z]{24,}\b/ },
  { name: 'Slack Token', regex: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/ },
  { name: 'npm Token', regex: /\bnpm_[A-Za-z0-9]{36}\b/ },
];

const FORBIDDEN_STUB_REGEX = /\/\/\s*TODO:\s*implement later|#\s*TODO:\s*implement later/i;
const CJK_REGEX = /[\u3400-\u9FFF\uF900-\uFAFF]/;
const MD_LINK_REGEX = /\[[^\]]*\]\(([^)]+)\)/g;
const MAX_RECOMMENDED_LINES = 300;

function stripMarkdownFences(text) {
  let inFence = false;
  return text.split(/\r?\n/).filter((line) => {
    if (/^\s*(?:```|~~~)/.test(line)) { inFence = !inFence; return false; }
    return !inFence;
  }).join('\n');
}

function hasMergeConflict(text, isMarkdown) {
  const sample = isMarkdown ? stripMarkdownFences(text) : text;
  if (/^(?:<<<<<<<|>>>>>>>)\s+\S/m.test(sample)) return true;
  return /^=======\r?$/m.test(sample) && /^<<<<<<<\s+\S/m.test(sample);
}

export function runGovernanceChecks(rootDir = process.cwd(), { quiet = false } = {}) {
  const root = path.resolve(rootDir);
  let errors = 0;
  let warnings = 0;
  const messages = [];

  const fail = (msg) => { errors++; messages.push(`❌ ${msg}`); if (!quiet) console.error(`❌ ${msg}`); };
  const warn = (msg) => { warnings++; messages.push(`⚠️  ${msg}`); if (!quiet) console.warn(`⚠️  ${msg}`); };

  if (!quiet) console.log('🔍 Running AI Governance & Integrity Checks...\n');

  for (const relPath of REQUIRED_FILES) {
    const fullPath = path.join(root, relPath);
    if (!fs.existsSync(fullPath)) fail(`Missing mandatory governance file: ${relPath}`);
    else if (relPath.startsWith('.ai/')) {
      const lines = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/).length;
      if (lines > 200) warn(`Memory bank file "${relPath}" has ${lines} lines (>200). Consider archiving old entries.`);
    }
  }

  for (const relPath of JSON_CONFIG_FILES) {
    const fullPath = path.join(root, relPath);
    if (!fs.existsSync(fullPath)) continue;
    try { JSON.parse(fs.readFileSync(fullPath, 'utf8')); } catch (err) {
      fail(`Invalid JSON in ${relPath}: ${err.message}`);
    }
  }

  const gitignorePath = path.join(root, '.gitignore');
  if (fs.existsSync(gitignorePath)) {
    const giLines = new Set(fs.readFileSync(gitignorePath, 'utf8').split(/\r?\n/).map((l) => l.trim()));
    if (!giLines.has('.env') || !giLines.has('.env.*')) {
      fail('.gitignore must exclude both ".env" and ".env.*"');
    }
  }

  const workflowsDir = path.join(root, '.github', 'workflows');
  if (fs.existsSync(workflowsDir)) {
    for (const file of fs.readdirSync(workflowsDir)) {
      if (!/\.ya?ml$/i.test(file)) continue;
      const wfText = fs.readFileSync(path.join(workflowsDir, file), 'utf8');
      for (const m of wfText.matchAll(/^\s*-?\s*uses:\s*([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)@([^\s#]+)/gm)) {
        if (!/^[0-9a-f]{40}$/i.test(m[2])) warn(`Unpinned GitHub Action in .github/workflows/${file}: ${m[1]}@${m[2]}`);
      }
    }
  }

  const uxFilePath = path.join(root, 'UX.md');
  if (fs.existsSync(uxFilePath)) {
    const uxValidatorPath = path.join(root, '.agents', 'skills', 'ux-md-generator', 'scripts', 'validate-ux.mjs');
    if (fs.existsSync(uxValidatorPath)) {
      try {
        execFileSync(process.execPath, [uxValidatorPath, uxFilePath], { cwd: root, stdio: quiet ? 'ignore' : 'inherit', windowsHide: true });
      } catch { fail('UX.md validation failed.'); }
    } else {
      const uxContent = fs.readFileSync(uxFilePath, 'utf8');
      const hasFrontmatter = /^---\r?\n[\s\S]+?\r?\n---/.test(uxContent);
      const sectionMatches = uxContent.match(/^##\s+(?:1[0-2]|[0-9])\.\s+/gm) || [];
      if (!hasFrontmatter || sectionMatches.length < 12) {
        fail(`UX.md is missing YAML frontmatter or all 12 numbered sections (found ${sectionMatches.length}/12).`);
      }
    }
  }

  try {
    const trackedFiles = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true })
      .split(/\r?\n/).filter(Boolean);
    for (const file of trackedFiles) {
      const base = path.basename(file);
      if ((base === '.env' || base.startsWith('.env.')) && base !== '.env.example') {
        fail(`Secret leak risk: Environment file "${file}" is tracked by Git!`);
      }
    }
  } catch { /* Git might not be initialized in all environments */ }

  function checkRelativeMarkdownLinks(fullPath, relPath, content) {
    const lines = content.split(/\r?\n/);
    let inFence = false;
    for (let i = 0; i < lines.length; i++) {
      if (/^\s*(?:```|~~~)/.test(lines[i])) { inFence = !inFence; continue; }
      if (inFence) continue;
      const lineNoCode = lines[i].replace(/`[^`]*`/g, '');
      for (const match of lineNoCode.matchAll(MD_LINK_REGEX)) {
        const rawTarget = match[1].trim().split(/\s+/)[0].replace(/^<|>$/g, '');
        if (!rawTarget || /^(?:#|https?:|mailto:|tel:|file:|sidecar:|conversation:|data:)/i.test(rawTarget)) continue;
        let clean;
        try { clean = decodeURIComponent(rawTarget.split('#')[0].split('?')[0]); } catch { continue; }
        if (!clean || /[*{}<>$]/.test(clean)) continue;
        if (!fs.existsSync(path.resolve(path.dirname(fullPath), clean))) {
          fail(`Broken relative link in ${relPath}:${i + 1} -> ${clean}`);
        }
      }
    }
  }

  function checkFileContent(fullPath, relPath, ext) {
    if (BINARY_EXTENSIONS.has(ext)) return;
    let buf;
    try { buf = fs.readFileSync(fullPath); } catch { return; }
    if (buf.subarray(0, 8192).includes(0)) return;
    const content = buf.toString('utf8');

    for (const pattern of SECRET_PATTERNS) {
      if (pattern.regex.test(content)) fail(`Potential hardcoded secret (${pattern.name}) in: ${relPath}`);
    }
    const isMd = ext === '.md' || ext === '.mdx';
    if (hasMergeConflict(content, isMd)) fail(`Unresolved Git merge conflict marker in: ${relPath}`);
    if (CJK_REGEX.test(content)) fail(`Non-English (CJK) characters found in: ${relPath}`);
    if (isMd) checkRelativeMarkdownLinks(fullPath, relPath, content);
    if (CODE_EXTENSIONS.has(ext)) {
      if (FORBIDDEN_STUB_REGEX.test(content)) fail(`Forbidden production stub ("TODO: implement later") in: ${relPath}`);
      const lineCount = content.split(/\r?\n/).length;
      if (lineCount > MAX_RECOMMENDED_LINES) warn(`File exceeds ${MAX_RECOMMENDED_LINES} lines (${lineCount} lines): ${relPath} (see AGENTS.md)`);
    }
  }

  function walkDirectory(dirPath, skipSet = IGNORED_DIRS) {
    if (!fs.existsSync(dirPath)) return;
    for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
      if (skipSet.has(entry.name)) continue;
      const fullPath = path.join(dirPath, entry.name);
      const relPath = path.relative(root, fullPath).split(path.sep).join('/');
      if (entry.isDirectory()) { walkDirectory(fullPath, skipSet); continue; }
      if (relPath === 'verify-governance.mjs' || relPath === '.env' || relPath === '.env.example') continue;
      checkFileContent(fullPath, relPath, path.extname(entry.name).toLowerCase());
    }
  }

  function verifyBundledSkills() {
    for (const skill of BUNDLED_SKILLS) {
      const skillDir = path.join(root, '.agents', 'skills', skill);
      const skillMd = path.join(skillDir, 'SKILL.md');
      if (!fs.existsSync(skillMd)) { fail(`Missing bundled skill entrypoint: .agents/skills/${skill}/SKILL.md`); continue; }
      if (!fs.existsSync(path.join(skillDir, 'LICENSE'))) fail(`Missing bundled skill LICENSE: .agents/skills/${skill}/LICENSE`);
      const raw = fs.readFileSync(skillMd, 'utf8');
      const fm = raw.match(/^---\r?\n([\s\S]+?)\r?\n---/);
      if (!fm || !/^name:\s*\S+/m.test(fm[1]) || !/^description:\s*\S+/m.test(fm[1]) || !/^license:\s*\S+/m.test(fm[1])) {
        fail(`Invalid YAML frontmatter (requires name, description, license) in: .agents/skills/${skill}/SKILL.md`);
      }
      walkDirectory(skillDir, SKILL_SKIP_DIRS);
    }
  }

  walkDirectory(root);
  verifyBundledSkills();
  const mcpLauncher = path.join(root, '.agents', 'mcp', 'npx-stdio.mjs');
  if (fs.existsSync(mcpLauncher)) checkFileContent(mcpLauncher, '.agents/mcp/npx-stdio.mjs', '.mjs');

  return { ok: errors === 0, errors, warnings, messages };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const res = runGovernanceChecks(process.cwd());
  if (!res.ok) {
    console.error(`\n💥 Governance check failed with ${res.errors} error(s) and ${res.warnings} warning(s).`);
    process.exit(1);
  }
  console.log(`✅ All governance checks passed (${res.warnings} warning(s)).`);
}
