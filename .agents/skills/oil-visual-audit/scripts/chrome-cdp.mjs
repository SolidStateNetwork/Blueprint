import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function findChrome() {
  const envPath = process.env.CHROME_PATH;
  if (envPath && fs.existsSync(envPath)) return envPath;
  const candidates = {
    darwin: [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    ],
    win32: [
      `${process.env.PROGRAMFILES}\\Google\\Chrome\\Application\\chrome.exe`,
      `${process.env['PROGRAMFILES(X86)']}\\Google\\Chrome\\Application\\chrome.exe`,
      `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`,
      `${process.env['PROGRAMFILES(X86)']}\\Microsoft\\Edge\\Application\\msedge.exe`,
      `${process.env.PROGRAMFILES}\\Microsoft\\Edge\\Application\\msedge.exe`,
    ],
  }[process.platform] || [];
  for (const c of candidates) if (c && fs.existsSync(c)) return c;
  const isWin = process.platform === 'win32';
  for (const bin of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge']) {
    const r = isWin
      ? spawnSync('where.exe', [bin], { encoding: 'utf8', windowsHide: true })
      : spawnSync('sh', ['-c', 'command -v "$1"', '_', bin], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout.trim()) return r.stdout.trim().split(/\r?\n/)[0];
  }
  throw new Error('No Chrome, Chromium, or Edge binary found. Install one or set CHROME_PATH.');
}

function killProfileProcesses(profileName) {
  if (process.platform === 'win32') {
    const ps = `Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -and $_.CommandLine.Contains('${profileName}') } | ForEach-Object { $_.ProcessId }`;
    const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { encoding: 'utf8', timeout: 10000, windowsHide: true });
    for (const pid of (r.stdout || '').split(/\s+/).map(Number).filter((p) => p && p !== process.pid)) {
      try { process.kill(pid, 'SIGKILL'); } catch {}
    }
    return;
  }
  let r = spawnSync('ps', ['-eo', 'pid=,args='], { encoding: 'utf8', timeout: 5000 });
  if (r.status !== 0) r = spawnSync('ps', ['-axww', '-o', 'pid=,command='], { encoding: 'utf8', timeout: 5000 });
  for (const line of (r.stdout || '').split('\n')) {
    if (!line.includes(profileName)) continue;
    const pid = Number(line.trim().split(/\s+/)[0]);
    if (pid && pid !== process.pid) { try { process.kill(pid, 'SIGKILL'); } catch {} }
  }
}

export async function openCdpSession(timeoutMs = 30000) {
  if (typeof WebSocket !== 'function') throw new Error('Node.js 22+ with built-in WebSocket is required.');
  const chromePath = findChrome();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'oil-audit-'));
  const chrome = spawn(chromePath, [
    '--headless=new', '--enable-unsafe-swiftshader', '--remote-debugging-port=0',
    `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--use-mock-keychain', '--password-store=basic', '--hide-scrollbars', '--mute-audio',
    '--disable-extensions', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });

  const portFile = path.join(profile, 'DevToolsActivePort');
  const readPort = () => {
    try {
      const [port, wsPath] = fs.readFileSync(portFile, 'utf8').split('\n').map((s) => s.trim());
      return /^\d+$/.test(port) && wsPath?.startsWith('/devtools/browser/') ? `ws://127.0.0.1:${port}${wsPath}` : null;
    } catch { return null; }
  };

  const wsUrl = await new Promise((resolve, reject) => {
    let stderr = '';
    const timer = setTimeout(() => done(new Error('Browser startup timed out.')), timeoutMs);
    const poll = setInterval(() => { const u = readPort(); if (u) done(null, u); }, 100);
    const onData = (d) => { stderr += d; const m = stderr.match(/DevTools listening on (ws:\/\/\S+)/); if (m) done(null, m[1]); };
    const onErr = (e) => done(e);
    const done = (err, url) => {
      clearTimeout(timer); clearInterval(poll);
      chrome.stderr.off('data', onData); chrome.off('error', onErr);
      err ? reject(err) : resolve(url);
    };
    chrome.stderr.on('data', onData);
    chrome.once('error', onErr);
  });

  const ws = new WebSocket(wsUrl);
  let seq = 0;
  const pending = new Map();
  const listeners = new Set();
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('WebSocket connect timed out.')), timeoutMs);
    ws.onopen = () => { clearTimeout(t); resolve(); };
    ws.onerror = () => { clearTimeout(t); reject(new Error('WebSocket connection failed.')); };
  });
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject, timer } = pending.get(msg.id);
      pending.delete(msg.id); clearTimeout(timer);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    } else if (msg.method) {
      listeners.forEach((fn) => fn(msg));
    }
  };

  const call = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    if (ws.readyState !== WebSocket.OPEN) return reject(new Error(`CDP socket closed before ${method}`));
    const id = ++seq;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP ${method} timed out`)); }, timeoutMs);
    pending.set(id, { resolve, reject, timer });
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });

  async function close() {
    for (const p of pending.values()) { clearTimeout(p.timer); p.reject(new Error('CDP session closed')); }
    pending.clear();
    let closedCleanly = false;
    if (ws.readyState === WebSocket.OPEN) {
      let closeTimer;
      try {
        await Promise.race([
          call('Browser.close').then(() => { closedCleanly = true; }),
          new Promise((r) => { closeTimer = setTimeout(r, 1500); }),
        ]);
      } catch {}
      clearTimeout(closeTimer);
      try { ws.close(); } catch {}
    }
    if (chrome.exitCode === null) {
      await new Promise((res) => {
        const t = setTimeout(() => { try { chrome.kill(); } catch {} res(); }, 800);
        chrome.once('close', () => { clearTimeout(t); res(); });
      });
    }
    if (!closedCleanly) killProfileProcesses(path.basename(profile));
    try {
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch {
      killProfileProcesses(path.basename(profile));
      try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch {}
    }
  }

  return {
    call,
    onEvent: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    close,
  };
}
