// Smoke probe: loads the game in headless Chrome, waits, and prints every console error,
// page exception and failed request. Run: node tools/probe.mjs [url]

import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const url = process.argv[2] ?? 'http://localhost:8080/';
const port = 9223;
const profile = mkdtempSync(join(tmpdir(), 'dawn-probe-'));

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars',
  '--window-size=1280,720', 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function targets() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = await res.json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page;
    } catch { /* not up yet */ }
    await sleep(150);
  }
  throw new Error('chrome did not start');
}

const page = await targets();
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const logs = [];

ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
    return;
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    logs.push(`EXCEPTION ${msg.params.exceptionDetails.text} ${msg.params.exceptionDetails.exception?.description ?? ''}`);
  }
  if (msg.method === 'Runtime.consoleAPICalled') {
    const text = msg.params.args.map((a) => a.value ?? a.description ?? a.type).join(' ');
    logs.push(`console.${msg.params.type}: ${text}`);
  }
  if (msg.method === 'Log.entryAdded') {
    logs.push(`log ${msg.params.entry.level}: ${msg.params.entry.text}`);
  }
});

function send(method, params = {}) {
  id += 1;
  const myId = id;
  return new Promise((resolve) => {
    pending.set(myId, resolve);
    ws.send(JSON.stringify({ id: myId, method, params }));
  });
}

await new Promise((r) => ws.addEventListener('open', r));
await send('Runtime.enable');
await send('Log.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
await sleep(2500);

// Written beside the temp profile, never into the entry: screenshots/ holds exactly the
// four frames the dossier ships.
const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
const { writeFileSync } = await import('node:fs');
writeFileSync(join(tmpdir(), 'dawnhold-probe.jpg'), Buffer.from(shot.result.data, 'base64'));

const rect = await send('Runtime.evaluate', {
  expression: 'JSON.stringify({ w: document.getElementById("stage").width, h: document.getElementById("stage").height, status: document.getElementById("status").textContent })',
  returnByValue: true,
});
console.log('stage:', rect.result?.result?.value);
console.log(logs.length ? logs.join('\n') : 'no console errors or exceptions');
ws.close();
chrome.kill();
process.exit(0);
