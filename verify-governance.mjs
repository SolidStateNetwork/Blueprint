#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const REQUIRED_FILES = [
  'AGENTS.md',
  'CLAUDE.md',
  'GEMINI.md',
  'opencode.json',
  '.mcp.json',
  '.github/copilot-instructions.md',
  '.cursor/rules/core-governance.mdc',
  '.cursor/rules/antislop.mdc',
  '.ai/01-architecture.md',
  '.ai/02-blackbox-rules.md',
  '.ai/03-roadmap.md',
  '.ai/04-decisions.md',
  '.ai/05-patterns.md',
];

const BUNDLED_SKILLS = ['oil-dev', 'git-ship', 'oil-motion-effect', 'oil-visual-audit'];

const IGNORED_DIRS = new Set([
  '.git', 'node_modules', 'dist', 'build', '.venv', '__pycache__',
  '_bmad', '_bmad-output', '.taskmaster', 'anti-slop', '.antislop-pixel',
  '.agents', '.claude', '.cursor', '.gemini', '.opencode', '.codex', '.cline', '.qoder',
]);

const SKILL_SKIP_DIRS = new Set(['.git', 'node_modules', '__pycache__']);

const CODE_EXTENSIONS = new Set([
  '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx',
  '.py', '.go', '.rs', '.java', '.cs', '.cpp', '.c', '.h',
  '.rb', '.php', '.swift', '.kt',
]);

const SECRET_PATTERNS = [
  { name: 'Private Key Block', regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/ },
  { name: 'OpenAI API Key', regex: /\bsk-(?:proj-)?[A-Za-z0-9]{32,}\b/ },
  { name: 'GitHub PAT', regex: /\bgh[pousr]_[A-Za-z0-9]{36,}\b/ },
  { name: 'Google API Key', regex: /\bAIza[0-9A-Za-z\-_]{35}\b/ },
  { name: 'Anthropic API Key', regex: /\bsk-ant-[A-Za-z0-9\-_]{32,}\b/ },
];

const FORBIDDEN_STUB_REGEX = /\/\/\s*TODO:\s*implement later|#\s*TODO:\s*implement later/i;
const MERGE_CONFLICT_REGEX = /^(?:<<<<<<<|=======|>>>>>>>)\s/m;
const CJK_REGEX = /[\u3400-\u9FFF\uF900-\uFAFF]/;
const MD_LINK_REGEX = /\[[^\]]*\]\(([^)]+)\)/g;
const MAX_RECOMMENDED_LINES = 300;

let errors = 0;
let warnings = 0;

console.log('🔍 Running AI Governance & Integrity Checks...\n');

for (const relPath of REQUIRED_FILES) {
  const fullPath = path.join(process.cwd(), relPath);
  if (!fs.existsSync(fullPath)) {
    console.error(`❌ Missing mandatory governance file: ${relPath}`);
    errors++;
  } else if (relPath.startsWith('.ai/')) {
    const lines = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/).length;
    if (lines > 200) {
      console.warn(`⚠️  Memory bank file "${relPath}" has ${lines} lines (>200). Consider moving old entries to .ai/archive/.`);
      warnings++;
    }
  }
}

const uxFilePath = path.join(process.cwd(), 'UX.md');
if (fs.existsSync(uxFilePath)) {
  const uxValidatorPath = path.join(process.cwd(), '.agents', 'skills', 'ux-md-generator', 'scripts', 'validate-ux.mjs');
  if (fs.existsSync(uxValidatorPath)) {
    try {
      execSync(`node "${uxValidatorPath}" "${uxFilePath}"`, { stdio: 'inherit' });
    } catch {
      console.error('❌ UX.md validation failed.');
      errors++;
    }
  } else {
    const uxContent = fs.readFileSync(uxFilePath, 'utf8');
    const hasFrontmatter = /^---\r?\n[\s\S]+?\r?\n---/.test(uxContent);
    const sectionMatches = uxContent.match(/^##\s+(?:1[0-2]|[0-9])\.\s+/gm) || [];
    if (!hasFrontmatter || sectionMatches.length < 12) {
      console.error(`❌ UX.md is missing YAML frontmatter or all 12 numbered sections (found ${sectionMatches.length}/12).`);
      errors++;
    }
  }
}

try {
  const trackedFiles = execSync('git ls-files', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    .split(/\r?\n/)
    .filter(Boolean);
  for (const file of trackedFiles) {
    const base = path.basename(file);
    if ((base === '.env' || base.startsWith('.env.')) && base !== '.env.example') {
      console.error(`❌ Secret leak risk: Environment file "${file}" is tracked by Git!`);
      errors++;
    }
  }
} catch {
  // Git might not be initialized in all environments; skip git-specific check gracefully
}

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
      try {
        clean = decodeURIComponent(rawTarget.split('#')[0].split('?')[0]);
      } catch { continue; }
      if (!clean || /[*{}<>$]/.test(clean)) continue;
      const resolved = path.resolve(path.dirname(fullPath), clean);
      if (!fs.existsSync(resolved)) {
        console.error(`❌ Broken relative link in ${relPath}:${i + 1} -> ${clean}`);
        errors++;
      }
    }
  }
}

function checkFileContent(fullPath, relPath, ext) {
  let content;
  try {
    content = fs.readFileSync(fullPath, 'utf8');
  } catch {
    return;
  }

  for (const pattern of SECRET_PATTERNS) {
    if (pattern.regex.test(content)) {
      console.error(`❌ Potential hardcoded secret (${pattern.name}) in: ${relPath}`);
      errors++;
    }
  }
  if (MERGE_CONFLICT_REGEX.test(content)) {
    console.error(`❌ Unresolved Git merge conflict marker in: ${relPath}`);
    errors++;
  }
  if (CJK_REGEX.test(content)) {
    console.error(`❌ Non-English (CJK) characters found in: ${relPath}`);
    errors++;
  }
  if (ext === '.md' || ext === '.mdx') {
    checkRelativeMarkdownLinks(fullPath, relPath, content);
  }
  if (CODE_EXTENSIONS.has(ext)) {
    if (FORBIDDEN_STUB_REGEX.test(content)) {
      console.error(`❌ Forbidden production stub ("TODO: implement later") in: ${relPath}`);
      errors++;
    }
    const lineCount = content.split(/\r?\n/).length;
    if (lineCount > MAX_RECOMMENDED_LINES) {
      console.warn(`⚠️  File exceeds ${MAX_RECOMMENDED_LINES} lines (${lineCount} lines): ${relPath} (see .ai/05-patterns.md)`);
      warnings++;
    }
  }
}

function walkDirectory(dirPath, skipSet = IGNORED_DIRS) {
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (skipSet.has(entry.name)) continue;
    const fullPath = path.join(dirPath, entry.name);
    const relPath = path.relative(process.cwd(), fullPath).split(path.sep).join('/');
    if (entry.isDirectory()) {
      walkDirectory(fullPath, skipSet);
      continue;
    }
    if (relPath === 'verify-governance.mjs' || relPath === '.env' || relPath === '.env.example') continue;
    checkFileContent(fullPath, relPath, path.extname(entry.name).toLowerCase());
  }
}

function verifyBundledSkills() {
  for (const skill of BUNDLED_SKILLS) {
    const skillDir = path.join(process.cwd(), '.agents', 'skills', skill);
    const skillMd = path.join(skillDir, 'SKILL.md');
    const licenseFile = path.join(skillDir, 'LICENSE');
    if (!fs.existsSync(skillMd)) {
      console.error(`❌ Missing bundled skill entrypoint: .agents/skills/${skill}/SKILL.md`);
      errors++;
      continue;
    }
    if (!fs.existsSync(licenseFile)) {
      console.error(`❌ Missing bundled skill LICENSE: .agents/skills/${skill}/LICENSE`);
      errors++;
    }
    const raw = fs.readFileSync(skillMd, 'utf8');
    const fm = raw.match(/^---\r?\n([\s\S]+?)\r?\n---/);
    if (!fm || !/^name:\s*\S+/m.test(fm[1]) || !/^description:\s*\S+/m.test(fm[1]) || !/^license:\s*\S+/m.test(fm[1])) {
      console.error(`❌ Invalid YAML frontmatter (requires name, description, license) in: .agents/skills/${skill}/SKILL.md`);
      errors++;
    }
    walkDirectory(skillDir, SKILL_SKIP_DIRS);
  }
}

walkDirectory(process.cwd());
verifyBundledSkills();

if (errors > 0) {
  console.error(`\n💥 Governance check failed with ${errors} error(s) and ${warnings} warning(s).`);
  process.exit(1);
}

console.log(`✅ All governance checks passed (${warnings} warning(s)).`);
