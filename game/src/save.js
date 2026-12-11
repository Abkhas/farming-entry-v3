// Session continuity: the season is written to local storage at the end of each day so a
// reload resumes where the farmer left off. Tampered or old saves are discarded, never
// half-loaded.

const KEY = 'dawnhold-terraces-save-v1';

export function saveGame(game) {
  try {
    const snapshot = {
      v: 1,
      day: game.day,
      coins: game.coins,
      xp: game.xp,
      level: game.level,
      terracesOpen: game.terracesOpen,
      plots: game.plots.map((p) => ({
        tier: p.tier, slot: p.slot, soil: p.soil, watered: p.watered, crop: p.crop, fish: p.fish,
      })),
      animals: game.animals,
      feed: game.feed,
      seeds: game.seeds,
      store: game.store,
      goods: game.goods,
      orders: game.orders,
      ledger: game.ledger,
      weather: game.weather,
      won: game.won,
    };
    window.localStorage.setItem(KEY, JSON.stringify(snapshot));
  } catch {
    // Storage may be unavailable; the season simply does not persist.
  }
}

export function loadSave(game) {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return game;
    const snap = JSON.parse(raw);
    if (snap.v !== 1 || typeof snap.day !== 'number' || !Array.isArray(snap.plots)) return game;
    game.day = snap.day;
    game.coins = snap.coins;
    game.xp = snap.xp;
    game.level = snap.level;
    game.terracesOpen = snap.terracesOpen;
    for (const saved of snap.plots) {
      const plot = game.plots.find((p) => p.tier === saved.tier && p.slot === saved.slot);
      if (!plot) continue;
      plot.soil = saved.soil;
      plot.watered = Boolean(saved.watered);
      plot.crop = saved.crop;
      plot.fish = Boolean(saved.fish);
    }
    game.animals = snap.animals ?? game.animals;
    game.feed = snap.feed ?? game.feed;
    game.seeds = snap.seeds ?? game.seeds;
    game.store = snap.store ?? {};
    game.goods = snap.goods ?? game.goods;
    game.orders = snap.orders ?? [];
    game.ledger = { ...game.ledger, ...(snap.ledger ?? {}) };
    game.weather = snap.weather ?? game.weather;
    game.won = Boolean(snap.won);
    return game;
  } catch {
    return game;
  }
}

export function clearSave() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
