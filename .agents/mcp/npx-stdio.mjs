#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const args = process.argv.slice(2);
if (!args.length || args[0] === '--help' || args[0] === '-h') {
  console.log('Usage: node .agents/mcp/npx-stdio.mjs <npx-args...>');
  process.exit(0);
}

const nodeDir = path.dirname(process.execPath);
const npxCliCandidates = [
  path.join(nodeDir, 'node_modules', 'npm', 'bin', 'npx-cli.js'),
  path.join(nodeDir, '..', 'lib', 'node_modules', 'npm', 'bin', 'npx-cli.js'),
];
const npxCli = npxCliCandidates.find((candidate) => fs.existsSync(candidate));
const SAFE_ARG_RE = /^[A-Za-z0-9@._/:=-]+$/;

let cmd;
let cmdArgs;
if (npxCli) {
  cmd = process.execPath;
  cmdArgs = [npxCli, ...args];
} else if (process.platform === 'win32') {
  const unsafe = args.find((arg) => !SAFE_ARG_RE.test(arg));
  if (unsafe) {
    console.error(`Refusing unsafe Windows fallback argument: ${unsafe}`);
    process.exit(1);
  }
  cmd = 'cmd.exe';
  cmdArgs = ['/d', '/s', '/c', 'npx.cmd', ...args];
} else {
  cmd = 'npx';
  cmdArgs = args;
}

const child = spawn(cmd, cmdArgs, { stdio: 'inherit', windowsHide: true });

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    if (child.exitCode === null) child.kill(signal);
  });
}

child.on('error', (err) => {
  console.error(`Failed to launch npx stdio command: ${err.message}`);
  process.exit(1);
});

child.on('exit', (code, signal) => {
  process.exit(code ?? (signal ? 1 : 0));
});
