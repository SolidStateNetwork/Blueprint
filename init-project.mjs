#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';

const skipTools = process.argv.includes('--skip-tools');
const isUpdate = process.argv.includes('--update');
const isWindows = os.platform() === 'win32';
const npxCmd = isWindows ? 'npx.cmd' : 'npx';
const projectName = path.basename(process.cwd());

const BUNDLED_SKILLS = ['oil-dev', 'git-ship', 'oil-motion-effect', 'oil-visual-audit'];
const DMDG_ROOTS = ['.agents', '.cursor', '.claude', '.gemini', '.opencode', '.codex'];
const DMDG_UNWANTED = ['AGENTS.md', 'CLAUDE.md', 'GEMINI.md', '.cursorrules', '.windsurfrules', '.github', 'examples'];

console.log(`🚀 ${isUpdate ? 'Updating' : 'Initializing'} AI Project Blueprint (${projectName}) on ${os.platform()} (${os.arch()})...`);

const archFile = path.join(process.cwd(), '.ai', '01-architecture.md');
if (
  !isUpdate &&
  projectName.toLowerCase() !== 'blueprint' &&
  projectName !== 'agentic-project-template' &&
  fs.existsSync(archFile)
) {
  const archContent = fs.readFileSync(archFile, 'utf8');
  if (archContent.includes('`[PROJECT_NAME]`')) {
    fs.writeFileSync(archFile, archContent.replace('`[PROJECT_NAME]`', `\`${projectName}\``), 'utf8');
    console.log(`✅ Set project name to "${projectName}" in .ai/01-architecture.md`);
  }
}

const envExample = `# Local environment secrets (never commit .env)
# Configure the provider(s) you use with Task Master / Agents:
OPENAI_API_KEY=
GOOGLE_API_KEY=
ANTHROPIC_API_KEY=
PERPLEXITY_API_KEY=
`;

if (!fs.existsSync('.env.example')) {
  fs.writeFileSync('.env.example', envExample, 'utf8');
  console.log('✅ Created .env.example');
}

if (!fs.existsSync('.env')) {
  fs.writeFileSync('.env', envExample, 'utf8');
  console.log('✅ Created local .env file');
} else {
  console.log('ℹ️  .env already exists (skipped)');
}

const gitHooksDir = path.join(process.cwd(), '.git', 'hooks');
if (fs.existsSync(gitHooksDir)) {
  const preCommitPath = path.join(gitHooksDir, 'pre-commit');
  fs.writeFileSync(preCommitPath, '#!/bin/sh\nnode verify-governance.mjs\n', { encoding: 'utf8', mode: 0o755 });
  try {
    fs.chmodSync(preCommitPath, 0o755);
  } catch {
    // chmod is a no-op on Windows NTFS
  }
  console.log('✅ Activated Git pre-commit hook (.git/hooks/pre-commit -> node verify-governance.mjs)');
}

function mirrorBundledSkills() {
  for (const hostRoot of ['.cursor/skills', '.claude/skills']) {
    const destBase = path.join(process.cwd(), hostRoot);
    if (!fs.existsSync(destBase)) continue;
    for (const skill of BUNDLED_SKILLS) {
      const src = path.join(process.cwd(), '.agents', 'skills', skill);
      const dst = path.join(destBase, skill);
      if (fs.existsSync(src)) fs.cpSync(src, dst, { recursive: true, force: true });
    }
    console.log(`✅ Mirrored bundled skills into ${hostRoot}/`);
  }
}

function cleanupDesignMdRootCopies() {
  for (const rootDir of DMDG_ROOTS) {
    const skillDir = path.join(process.cwd(), rootDir, 'skills', 'design-md-generator');
    if (!fs.existsSync(skillDir)) continue;
    for (const item of DMDG_UNWANTED) {
      const target = path.join(skillDir, item);
      if (fs.existsSync(target)) fs.rmSync(target, { recursive: true, force: true });
    }
  }
}

if (!skipTools) {
  console.log('\n📦 Installing/updating local AI workflow tools (use --skip-tools to bypass, --update to refresh)...');

  try {
    console.log('⏳ [1/6] Installing Anti-Slop (7 skills) & setting default mode ("during")...');
    execSync(`${npxCmd} -y skills add miqdadbadjuber/anti-slop --skill "*" --copy -y`, { stdio: 'inherit' });
    execSync(`${npxCmd} -y antislop-ai --mode during`, { stdio: 'inherit' });
    console.log('✅ Anti-Slop skills installed and configured to "during" mode.');
  } catch {
    console.warn('⚠️  Anti-Slop auto-install skipped/failed. Run manually: npx skills add miqdadbadjuber/anti-slop --skill "*" --copy -y && npx antislop-ai --mode during');
  }

  try {
    console.log('\n⏳ [2/6] Installing Superpowers engineering skills (debugging, TDD, verification)...');
    execSync(
      `${npxCmd} -y skills add obra/superpowers --skill systematic-debugging --skill verification-before-completion --skill test-driven-development --copy -y`,
      { stdio: 'inherit' }
    );
    console.log('✅ Superpowers engineering skills installed.');
  } catch {
    console.warn('⚠️  Superpowers auto-install skipped/failed. Run manually: npx skills add obra/superpowers --skill systematic-debugging --skill verification-before-completion --skill test-driven-development --copy -y');
  }

  try {
    console.log('\n⏳ [3/6] Installing Trail of Bits security skills (sharp-edges, differential-review, supply-chain-risk-auditor)...');
    execSync(
      `${npxCmd} -y skills add trailofbits/skills --skill sharp-edges --skill differential-review --skill supply-chain-risk-auditor --copy -y`,
      { stdio: 'inherit' }
    );
    console.log('✅ Trail of Bits security skills installed.');
  } catch {
    console.warn('⚠️  Trail of Bits security skills skipped/failed. Run manually: npx skills add trailofbits/skills --skill sharp-edges --skill differential-review --skill supply-chain-risk-auditor --copy -y');
  }

  try {
    console.log('\n⏳ [4/6] Installing Beautify-GitHub-README & Anthropic Frontend-Design skills...');
    execSync(`${npxCmd} -y skills add oil-oil/beautify-github-readme --skill beautify-github-readme --copy -y`, { stdio: 'inherit' });
    execSync(`${npxCmd} -y skills add anthropics/skills --skill frontend-design --copy -y`, { stdio: 'inherit' });
    console.log('✅ Beautify-GitHub-README & Anthropic Frontend-Design skills installed.');
  } catch {
    console.warn('⚠️  README / Frontend-Design skills skipped/failed. Run manually: npx skills add oil-oil/beautify-github-readme --skill beautify-github-readme --copy -y && npx skills add anthropics/skills --skill frontend-design --copy -y');
  }

  try {
    console.log('\n⏳ [5/6] Installing Design-MD-Generator v2 & UX-MD-Generator v1 skills (DESIGN.md & UX.md)...');
    execSync(`${npxCmd} -y skills add jasonhnd/design-md-generator --skill design-md-generator --copy -y`, { stdio: 'inherit' });
    cleanupDesignMdRootCopies();
    execSync(`${npxCmd} -y skills add SolidStateNetwork/ux.md --skill ux-md-generator --copy -y`, { stdio: 'inherit' });
    console.log('✅ Design-MD-Generator v2 & UX-MD-Generator v1 skills installed.');
  } catch {
    console.warn('⚠️  Design/UX skill auto-install skipped/failed. Run manually: npx skills add jasonhnd/design-md-generator --skill design-md-generator --copy -y && npx skills add SolidStateNetwork/ux.md --skill ux-md-generator --copy -y');
  }

  if (!isUpdate) {
    try {
      console.log('\n⏳ [6/6] Initializing Claude Task Master locally...');
      execSync(`${npxCmd} -y task-master-ai init -y`, { stdio: 'inherit' });
      console.log('✅ Claude Task Master initialized.');
    } catch {
      console.warn('⚠️  Task Master auto-init skipped/failed. Run manually: npx -y task-master-ai init');
    }
  }
} else {
  console.log('\n⏭️  Skipped external tools installation (--skip-tools).');
}

mirrorBundledSkills();

console.log(`
✨ Blueprint ready! Multi-Agent entrypoints active:
   • OpenCode                 -> opencode.json + AGENTS.md + .ai/*.md
   • Gemini CLI / Antigravity -> GEMINI.md (@AGENTS.md)
   • ChatGPT / OpenAI Codex   -> AGENTS.md
   • Claude Code              -> CLAUDE.md
   • Cursor                   -> .cursor/rules/core-governance.mdc & antislop.mdc
   • GitHub Copilot           -> .github/copilot-instructions.md
   • Bundled English Skills   -> .agents/skills/{oil-dev,git-ship,oil-motion-effect,oil-visual-audit}
   • Anti-Slop Filter (7)     -> .agents/skills/antislop* (mode: "during")
   • Design & UX Stack        -> design-md-generator v2 (DESIGN.md) + ux-md-generator v1 (UX.md) + frontend-design
   • Security Guardrails      -> Trail of Bits (sharp-edges, differential-review, supply-chain-risk-auditor)
   • Superpowers Discipline   -> systematic-debugging, TDD & verification-before-completion
   • README Auto-Skill        -> .agents/skills/beautify-github-readme (auto-loaded on README edits)
   • MCP Servers              -> .mcp.json & opencode.json (Context7 & Task Master)

Next Steps:
   1. Add your API key(s) in .env (if needed for Task Master; Context7 works without keys).
   2. Open .ai/01-architecture.md (or type "init" in chat) to define your stack, boundaries, DESIGN.md & UX.md.
   3. Run "node verify-governance.mjs" anytime to verify repository & blackbox integrity.
`);
