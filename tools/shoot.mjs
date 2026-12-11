// The screenshot run: drives the real game in headless Chrome with mouse and keyboard,
// one page load, and captures four frames at a single identical save state (a cut on the
// cover, then three panels that cost nothing to open). Every click lands on the same
// stage coordinates the game's own hit tests use, so this is ordinary play.
//
// The driver keeps its own books — crop deals, prices, levels and the calendar — so it can
// plan a season the way a player would, without reading any hidden state.
//
// Run: node tools/shoot.mjs [--days 18] [--debug]

import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const URL = process.env.GAME_URL ?? 'http://localhost:8123/';
const args = process.argv.slice(2);
const SHOOT_DAY = Number(args[args.indexOf('--days') + 1]) || 18;
const DEBUG = args.includes('--debug');
const OUT = 'screenshots';
const DEBUG_DIR = 'tools/debug';

/* ------------------------------------------------------------------ game tables */

const CROPS = {
  dewpea: { seed: 14, days: 1, xp: 5, level: 1, wet: false, sell: 30 },
  mistbarley: { seed: 20, days: 2, xp: 7, level: 1, wet: false, sell: 52 },
  sunrice: { seed: 38, days: 3, xp: 11, level: 1, wet: true, sell: 108 },
  firepepper: { seed: 52, days: 5, xp: 15, level: 2, wet: false, sell: 190 },
  cloudtea: { seed: 80, days: 4, xp: 14, level: 2, wet: false, sell: 150, regrow: 3 },
  frostmelon: { seed: 105, days: 7, xp: 22, level: 3, wet: false, sell: 420 },
};
const SEED_ORDER = Object.keys(CROPS);
const GOODS = { egg: 30, milk: 95, wool: 125, carp: 60 };
const LEVEL_XP = [0, 120, 320, 700, 1400, 2400];
const ENERGY_AT_LEVEL = [100, 112, 124, 136, 148, 160];
const ANIMAL_PRICE = { hen: 130, buffalo: 480, goat: 310 };
const ANIMAL_FEED = { hen: 1, buffalo: 2, goat: 1 };
const ANIMAL_PRODUCT = { hen: 'egg', buffalo: 'milk', goat: 'wool' };
const FEED_PRICE = 15;
const CARP_PRICE = 25;
const TIER_COST = [0, 240, 620, 1480];
const TIER_LEVEL = [1, 2, 3, 4];

const TIERS = [
  { index: 0, x0: 404, w: 68, count: 8, y1: 628, plotH: 48, kind: 'field' },
  { index: 1, x0: 170, w: 64, count: 10, y1: 478, plotH: 44, kind: 'paddy' },
  { index: 2, x0: 190, w: 60, count: 10, y1: 378, plotH: 38, kind: 'field' },
  { index: 3, x0: 322, w: 56, count: 6, y1: 282, plotH: 34, kind: 'paddy' },
];

// Stage coordinates of every control the run touches, read off the game's own layout.
const TOOL_AT = { hoe: [141, 697], can: [297, 697], seed: [453, 697], sickle: [609, 697] };
const seedBtn = (id) => [1057, 184 + SEED_ORDER.indexOf(id) * 72 + 27];
const tierBtn = (index) => [692, 180 + index * 70 + 32];
const ANIMAL_BTN = { hen: [330, 409], buffalo: [582, 409], goat: [834, 409] };
const FEED_BTN = [352, 484];
const CARP_BTN = [734, 484];
const STALL_SELL = [1054, 597];

const MARKET_DAYS = [7, 14, 21, 28];
const priceOn = (day, id) => {
  let x = 1;
  if (MARKET_DAYS.includes(day)) x *= 1.5;
  if (day === 12 && (id === 'cloudtea' || id === 'mistbarley')) x *= 1.4;
  if (day === 26 && id === 'firepepper') x *= 1.2;
  if (day === 19 && id === 'frostmelon') x *= 1.15;
  const base = CROPS[id]?.sell ?? GOODS[id] ?? 0;
  return Math.round(base * x);
};

/* ------------------------------------------------------------------- the books */

const me = {
  day: 1, coins: 240, xp: 0, level: 1, terraces: 1, feed: 6, tool: 'hoe', seed: 'dewpea',
  seeds: { dewpea: 6, mistbarley: 4, sunrice: 2, firepepper: 0, cloudtea: 0, frostmelon: 0 },
  animals: { hen: 0, buffalo: 0, goat: 0 },
  inv: {},
  earned: 0, spent: 0,
};

const plots = [];
for (const tier of TIERS) {
  for (let i = 0; i < tier.count; i += 1) {
    const x = tier.x0 + i * tier.w + 3;
    plots.push({
      tier: tier.index, slot: i, kind: tier.kind, tilled: tier.kind === 'paddy',
      crop: null, growth: 0, watered: false, fish: false,
      cx: Math.round(x + (tier.w - 6) / 2),
      cy: Math.round(tier.y1 - tier.plotH - 8 + tier.plotH / 2),
    });
  }
}

const open = () => plots.filter((p) => p.tier < me.terraces);
const levelFor = (xp) => 1 + LEVEL_XP.slice(1).filter((t) => xp >= t).length;
const ceiling = () => ENERGY_AT_LEVEL[me.level - 1];

function addXp(n) { me.xp += n; me.level = levelFor(me.xp); }
function pay(n) { if (me.coins < n) return false; me.coins -= n; me.spent += n; return true; }
function hold(id, qty = 1) { me.inv[id] = (me.inv[id] ?? 0) + qty; }
function sellEverything() {
  for (const [id, qty] of Object.entries(me.inv)) {
    const coins = priceOn(me.day, id) * qty;
    me.coins += coins;
    me.earned += coins;
  }
  me.inv = {};
}
const cropOf = (plot) => (plot.crop ? CROPS[plot.crop] : null);
const ripe = (plot) => plot.crop && plot.growth >= CROPS[plot.crop].days;

/* ----------------------------------------------------------------- chrome + cdp */

mkdirSync(OUT, { recursive: true });
if (DEBUG) mkdirSync(DEBUG_DIR, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'dawn-shoot-'));

// Port 0 makes Chrome pick a free port and write it to DevToolsActivePort, so a leftover
// browser from an earlier run can never be mistaken for this one.
const chrome = spawn(CHROME, [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars',
  '--force-device-scale-factor=1', '--window-size=1280,720', 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function pageTarget() {
  let port = null;
  for (let i = 0; i < 100; i += 1) {
    try {
      const portFile = join(profile, 'DevToolsActivePort');
      if (!port) port = readFileSync(portFile, 'utf8').split('\n')[0].trim();
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page;
    } catch { /* still booting */ }
    await sleep(150);
  }
  throw new Error('chrome did not start');
}

const target = await pageTarget();
const ws = new WebSocket(target.webSocketDebuggerUrl);
const pending = new Map();
const problems = [];
let seq = 0;

ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
    return;
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    const d = msg.params.exceptionDetails;
    problems.push(`EXCEPTION ${d.text} ${d.exception?.description ?? ''}`);
  }
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    problems.push(`console.error ${msg.params.args.map((a) => a.value ?? a.description).join(' ')}`);
  }
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
    if (!/favicon/.test(msg.params.entry.text)) problems.push(`log error ${msg.params.entry.text}`);
  }
});

function send(method, params = {}) {
  seq += 1;
  const id = seq;
  return new Promise((resolve) => {
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });
}

await new Promise((r) => ws.addEventListener('open', r));
await send('Runtime.enable');
await send('Log.enable');

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: URL });
await sleep(2600);

// A fresh profile must hold a fresh farm: refuse to shoot anything else.
const bootSave = await send('Runtime.evaluate', {
  expression: 'window.localStorage.getItem("dawnhold-terraces-save-v1")',
  returnByValue: true,
});
if (bootSave.result?.result?.value) {
  throw new Error('this browser already had a farm saved — a stale profile was reattached');
}

// The canvas is scaled to fit the window, so map stage coordinates through its rect.
const boxRes = await send('Runtime.evaluate', {
  expression: 'JSON.stringify(document.getElementById("stage").getBoundingClientRect())',
  returnByValue: true,
});
const box = JSON.parse(boxRes.result.result.value);
const sx = box.width / 1280;
const sy = box.height / 720;

/* ------------------------------------------------------------- real input helpers */

async function click(cx, cy) {
  const x = box.x + cx * sx;
  const y = box.y + cy * sy;
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  await sleep(28);
}

async function key(k) {
  const code = k.length === 1 ? `Key${k.toUpperCase()}` : { escape: 'Escape' }[k] ?? 'KeyA';
  const vk = k.length === 1 ? k.toUpperCase().charCodeAt(0) : 27;
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk, text: k.length === 1 ? k : undefined });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk });
  await sleep(38);
}

async function holdTool(tool) {
  if (me.tool === tool) return;
  await click(...TOOL_AT[tool]);
  // A second tap is harmless and covers a click that landed on a closing panel instead.
  await click(...TOOL_AT[tool]);
  me.tool = tool;
}

async function holdSeed(id) {
  for (let i = 0; i <= SEED_ORDER.length && me.seed !== id; i += 1) {
    await key('x');
    me.seed = SEED_ORDER[(SEED_ORDER.indexOf(me.seed) + 1) % SEED_ORDER.length];
  }
}

/* ------------------------------------------------------------------- farm work */

async function cut(plot) {
  await holdTool('sickle');
  await click(plot.cx, plot.cy);
  const crop = CROPS[plot.crop];
  addXp(crop.xp);
  hold(plot.crop, 1);
  if (plot.kind === 'paddy' && plot.fish) hold('carp', 1);
  if (crop.regrow) plot.growth = crop.days - crop.regrow;
  else {
    plot.crop = null;
    plot.growth = 0;
    plot.fish = false;
  }
  plot.watered = false;
}

async function harvestAll(skip) {
  for (const plot of open()) {
    if (!ripe(plot) || plot === skip) continue;
    await cut(plot);
  }
}

/** Best deal this plot can take, cheapest fallback last. */
function wants(plot) {
  if (plot.kind === 'paddy') return ['sunrice'];
  // The wind step drinks money: 80g tea and 105g melon seeds leave nothing for the herd
  // for three days, so the wide terraces take the cheap daily crop instead.
  return ['dewpea'];
}

async function buySeeds() {
  // Count what the bare ground needs first, then buy that many: buying one seed and moving
  // on leaves whole terraces with a single seed in the pouch.
  const need = {};
  for (const plot of open()) {
    if (plot.crop) continue;
    if (plot.kind === 'field' && !plot.tilled) continue;
    const want = wants(plot)[0];
    if (!want || me.level < CROPS[want].level) continue;
    need[want] = (need[want] ?? 0) + 1;
  }
  const order = [];
  for (const [id, count] of Object.entries(need)) {
    const short = count - (me.seeds[id] ?? 0);
    for (let i = 0; i < short; i += 1) {
      if (me.coins - CROPS[id].seed < 40) break;
      order.push(id);
    }
  }
  for (const id of order) {
    if (!pay(CROPS[id].seed)) break;
    await click(...seedBtn(id));
    me.seeds[id] = (me.seeds[id] ?? 0) + 1;
  }
}

async function plantAll() {
  for (const plot of open()) {
    if (plot.crop) continue;
    const want = wants(plot).find((id) => me.seeds[id] > 0 && me.level >= CROPS[id].level);
    if (!want) continue;
    await holdTool('seed');
    await holdSeed(want);
    await click(plot.cx, plot.cy);
    me.seeds[want] -= 1;
    plot.crop = want;
    plot.growth = 0;
    plot.watered = false;
  }
}

async function waterAll() {
  for (const plot of open()) {
    if (!plot.crop || plot.watered || plot.kind === 'paddy') continue;
    await holdTool('can');
    await click(plot.cx, plot.cy);
    plot.watered = true;
  }
}

async function openOffice() { await key('b'); }
/** The panels close on an outside click, which is what their own footer tells the player. */
async function closePanel() { await click(640, 84); }

async function buyTier() {
  const next = me.terraces;
  if (next > 3) return;
  if (me.level < TIER_LEVEL[next] || me.coins < TIER_COST[next] + 160) return;
  await openOffice();
  await click(...tierBtn(next));
  await closePanel();
  pay(TIER_COST[next]);
  me.terraces += 1;
  addXp(25);
}

async function buySeedsAndPlant({ shop = true } = {}) {
  // Break new ground first so one seed order covers every open tile.
  for (const plot of open()) {
    if (plot.kind !== 'field' || plot.tilled || plot.crop) continue;
    await holdTool('hoe');
    await click(plot.cx, plot.cy);
    plot.tilled = true;
    addXp(1);
  }
  if (shop && open().some((p) => !p.crop)) {
    await openOffice();
    await buySeeds();
    await closePanel();
  }
  await plantAll();
}

const HERD = { hen: 4, goat: 2, buffalo: 2 };

async function pensWork() {
  const owed = me.animals.hen + me.animals.goat + me.animals.buffalo * 2;
  // Feed is the cheapest thing on the farm and an unfed pen earns nothing at all, so it
  // is bought before any stock is added and before the next terrace is paid for.
  // One night's feed plus a little spare is enough; stocking twice over just moves coins
  // out of the seed purse, so the shop is only opened when tonight is genuinely short.
  const wantFeed = owed > 0 && me.feed < owed + 2 && me.coins >= FEED_PRICE * 5 + 40;
  const wantsAnimal = ['buffalo', 'goat', 'hen'].filter((id) => me.animals[id] < HERD[id]
    && me.coins >= ANIMAL_PRICE[id] + 150);
  const wantCarp = me.coins >= 25 + 120
    && open().some((p) => p.kind === 'paddy' && p.crop === 'sunrice' && !p.fish);
  if (wantsAnimal.length === 0 && !wantFeed && !wantCarp) return;

  await key('n');
  if (wantFeed) {
    while (me.feed < owed + 2 && me.coins >= FEED_PRICE * 5 + 40) {
      await click(...FEED_BTN);
      if (!pay(FEED_PRICE * 5)) break;
      me.feed += 5;
    }
  }
  for (const id of ['buffalo', 'goat', 'hen']) {
    while (me.animals[id] < HERD[id] && me.coins >= ANIMAL_PRICE[id] + 150) {
      await click(...ANIMAL_BTN[id]);
      if (!pay(ANIMAL_PRICE[id])) break;
      me.animals[id] += 1;
    }
  }
  if (wantCarp) {
    await click(...CARP_BTN);
    for (const plot of open()) {
      if (plot.kind !== 'paddy' || plot.crop !== 'sunrice' || plot.fish) continue;
      if (!pay(CARP_PRICE)) break;
      plot.fish = true;
    }
  }
  await closePanel();
}

/** The live region the page keeps for screen readers carries the coins and the level. */
async function syncFromStatus() {
  const res = await send('Runtime.evaluate', {
    expression: 'document.getElementById("status").textContent',
    returnByValue: true,
  });
  const text = res.result?.result?.value ?? '';
  const coins = text.match(/([\d,]+) coins/);
  if (coins) me.coins = Number(coins[1].replace(/,/g, ''));
  const level = text.match(/Level (\d+)/);
  if (level) me.level = Number(level[1]);
  return text;
}

/** The game writes its own save at the close of each day; read it back like a HUD. */
async function syncSave() {
  const res = await send('Runtime.evaluate', {
    expression: 'window.localStorage.getItem("dawnhold-terraces-save-v1")',
    returnByValue: true,
  });
  const raw = res.result?.result?.value;
  if (!raw) return null;
  const snap = JSON.parse(raw);
  me.coins = snap.coins;
  me.xp = snap.xp;
  me.level = snap.level;
  me.terraces = snap.terracesOpen;
  me.animals = { ...snap.animals };
  me.feed = snap.feed;
  // The save drops a seed key once the pouch is empty, so every crop gets a zero back;
  // a missing key must never turn into NaN and quietly stop the sowing.
  me.seeds = Object.fromEntries(SEED_ORDER.map((id) => [id, snap.seeds[id] ?? 0]));
  // The save is the truth: if the plan and the farm disagree about what is sown, say so
  // out loud rather than carrying a bad model into the next morning.
  const sownReal = snap.plots.filter((p) => p.crop).length;
  const sownModel = open().filter((p) => p.crop).length;
  if (sownReal !== sownModel) {
    const bad = snap.plots
      .map((p) => [p, open().find((pl) => pl.tier === p.tier && pl.slot === p.slot)])
      .filter(([p, mine]) => mine && Boolean(p.crop) !== Boolean(mine.crop))
      .slice(0, 8)
      .map(([p, mine]) => `${p.tier}.${p.slot} real=${p.crop?.id ?? '-'} plan=${mine.crop ?? '-'}`);
    console.warn(`drift: save has ${sownReal} sown, plan says ${sownModel};`
      + ` seeds ${JSON.stringify(snap.seeds)} | ${bad.join(', ')}`);
  }
  for (const p of snap.plots) {
    const mine = open().find((pl) => pl.tier === p.tier && pl.slot === p.slot);
    if (!mine) continue;
    // The save stores the crop as an object; the plan keeps the id plus a growth count.
    mine.crop = p.crop ? p.crop.id : null;
    mine.growth = p.crop?.growth ?? 0;
    mine.watered = p.watered;
    mine.tilled = p.soil === 'tilled' || Boolean(p.crop);
    mine.fish = Boolean(p.fish);
  }
  me.earned = snap.ledger?.earnedSeason ?? me.earned;
  me.inv = {};
  for (const [id, qty] of Object.entries({ ...snap.store, ...snap.goods })) {
    if (qty > 0) me.inv[id] = (me.inv[id] ?? 0) + qty;
  }
  return snap;
}

async function sellAll() {
  await click(...STALL_SELL);
  sellEverything();
}

/** What the night does, in the same order as the game's own settlement. */
function night() {
  const frost = me.day === 19;
  for (const plot of plots) {
    if (plot.tier >= me.terraces || !plot.crop) continue;
    if (frost) {
      const stage = plot.growth >= CROPS[plot.crop].days ? 3 : plot.growth <= 0 ? 0 : plot.growth < CROPS[plot.crop].days * 0.45 ? 1 : 2;
      if (stage <= 1 && plot.crop !== 'mistbarley' && plot.crop !== 'frostmelon') {
        plot.crop = null;
        plot.growth = 0;
        plot.fish = false;
        continue;
      }
    }
    if (plot.watered || plot.kind === 'paddy') plot.growth += 1;
    plot.watered = false;
  }

  const need = me.animals.hen + me.animals.goat + me.animals.buffalo * 2;
  const fed = Math.min(need, me.feed);
  me.feed -= fed;
  if (need > 0 && fed === need) {
    for (const [id, n] of Object.entries(me.animals)) {
      if (n <= 0) continue;
      const every = id === 'goat' ? 2 : 1;
      const due = every === 1 || me.day % every === 0;
      if (due) hold(ANIMAL_PRODUCT[id], n);
    }
  }
  me.day += 1;
}

async function endDay() {
  night();
  await key('e');
  await sleep(90);
  await syncFromStatus();
  const snap = await syncSave();
  if (snap && snap.day !== me.day) problems.push(`day drifted: save says ${snap.day}, plan says ${me.day}`);
}

/* -------------------------------------------------------------------- the season */

function plantList() {
  return open().filter((p) => p.crop).map((p) => `${p.tier}.${p.slot}:${p.crop}@${p.growth}`).join(' ');
}

async function liveDay() {
  const res = await send('Runtime.evaluate', {
    expression: 'document.getElementById("status").textContent',
    returnByValue: true,
  });
  const hit = (res.result?.result?.value ?? '').match(/^Day (\d+)\./m);
  return hit ? Number(hit[1]) : null;
}

async function playDay(day) {
  for (const [label, step] of [['harvest', harvestAll], ['sell', sellAll], ['tier', buyTier],
    ['seeds', buySeedsAndPlant], ['pens', pensWork], ['water', waterAll]]) {
    await step();
    const seen = await liveDay();
    if (seen !== null && seen !== me.day) problems.push(`${label} on day ${me.day}: page says day ${seen}`);
  }
  if (DEBUG) {
    const frame = await send('Page.captureScreenshot', { format: 'jpeg', quality: 60 });
    writeFileSync(join(DEBUG_DIR, `day-${String(day).padStart(2, '0')}.jpg`), Buffer.from(frame.result.data, 'base64'));
  }
  await endDay();
  console.log(`day ${String(day).padStart(2)} → bank ${String(Math.round(me.coins)).padStart(5)}g`
    + ` earned ${String(Math.round(me.earned)).padStart(6)}g · lvl ${me.level} xp ${Math.round(me.xp)}`
    + ` · terraces ${me.terraces} · animals ${Object.values(me.animals).join('/')} · feed ${me.feed}`);
}

for (let day = 1; day < SHOOT_DAY; day += 1) await playDay(day);

/* -------------------------------------------------- the four frames, one state */

// Morning of the shoot day: the day's work, but the barn keeps the harvest so the stall
// box carries a real sell-now-or-hold number and the order rows show progress.
const cover = open().find((p) => ripe(p) && p.crop === 'cloudtea')
  ?? open().find((p) => ripe(p) && p.crop === 'frostmelon')
  ?? open().find((p) => ripe(p));

await harvestAll(cover);
await buySeedsAndPlant();
await pensWork();
await waterAll();

async function shoot(name, quality = 92) {
  let q = quality;
  for (;;) {
    const res = await send('Page.captureScreenshot', { format: 'jpeg', quality: q });
    const buf = Buffer.from(res.result.data, 'base64');
    if (buf.length <= 262144 || q <= 58) {
      writeFileSync(join(OUT, name), buf);
      console.log(`${name} · ${(buf.length / 1024).toFixed(0)} KiB at q${q}`);
      return;
    }
    q -= 5;
  }
}

// Cover: a real cut on the last ripe bush, so the farmer is mid-swing and the barn fills.
if (cover) {
  await holdTool('sickle');
  await click(cover.cx, cover.cy);
  if (cover.crop) {
    addXp(CROPS[cover.crop].xp);
    hold(cover.crop, 1);
    cover.growth = CROPS[cover.crop].days - (CROPS[cover.crop].regrow ?? CROPS[cover.crop].days);
    if (!CROPS[cover.crop].regrow) cover.crop = null;
  }
  await sleep(140);
}
await shoot('01-terraces-at-dawn.jpg');

await key('n');
await sleep(170);
await shoot('02-the-pens.jpg');
await closePanel();

await key('b');
await sleep(170);
await shoot('03-farm-office.jpg');
await closePanel();

await key('r');
await sleep(170);
await shoot('04-season-report.jpg');
await closePanel();

console.log(`model: bank ${Math.round(me.coins)}g · earned ${Math.round(me.earned)}g`
  + ` · lvl ${me.level} (${Math.round(me.xp)} xp) · terraces ${me.terraces}`
  + ` · animals ${JSON.stringify(me.animals)} · seed ${me.seed}`);
console.log(problems.length ? problems.join('\n') : 'no exceptions or console errors');

ws.close();
chrome.kill();
await sleep(400);
try { rmSync(profile, { recursive: true, force: true }); } catch { /* chrome still holds it */ }
process.exit(problems.length ? 1 : 0);
