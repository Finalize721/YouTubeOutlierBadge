/* Offline progress checks. Fake only the WebExtension API, media ranges and
 * the parts of thumbnail DOM used by the content script. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");

function fixture(isPrivate = false) {
  const values = {}, bars = [], events = {}, changes = [];
  let tick, updated, writes = 0;
  const local = {
    async get(keys) {
      if (keys === null) return { ...values };
      if (typeof keys === "string") keys = [keys];
      return Object.fromEntries(keys.map(k => [k, values[k]]));
    },
    async set(patch) {
      writes++;
      Object.assign(values, patch);
      const diff = Object.fromEntries(Object.entries(patch).map(([k, newValue]) => [k, { newValue }]));
      for (const listener of changes) listener(diff, "local");
    },
    async remove(keys) { keys.forEach(k => delete values[k]); }
  };
  const dom = {
    querySelector: () => null,
    querySelectorAll: () => bars,
    addEventListener(name, fn) { events[name] = fn; },
    removeEventListener(name) { delete events[name]; }
  };
  const ctx = vm.createContext({
    browser: { storage: { local, onChanged: { addListener(fn) { changes.push(fn); } } },
      extension: { inIncognitoContext: isPrivate } },
    document: dom, window: dom,
    location: { pathname: "/watch", search: "?v=abcdefghijk" },
    MutationObserver: class {
      constructor(fn) { updated = fn; }
      observe() {}
      disconnect() { updated = null; }
    },
    setTimeout(fn) { tick = fn; return 1; },
    clearTimeout() { tick = null; }
  });
  for (const file of ["store", "progress"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "src", file + ".js"), "utf8"), ctx);
  }
  const { OBProgress: progress, OBStore: store } = ctx;
  const configure = settings => progress.configure(store.readSettings(settings));
  changes.push(diff => { if (diff.settings) configure(diff.settings.newValue); });
  return {
    store, progress, values, events, configure,
    get writes() { return writes; },
    add(id, width, collection = false) {
      const card = { obVideoId: id, collection };
      const bar = { closest: () => card, style: { width } };
      bars.push(bar);
      return percent => { bar.style.width = percent; updated([{ target: bar }]); };
    },
    scan() { progress.scan("card", card => card.obVideoId, card => card.collection); },
    flush() { return tick && tick(); }
  };
}

test("tracking is opt-in, respects private browsing and stops on disable", async () => {
  for (const settings of [{}, { dimWatched: true, enabled: false }, { dimWatched: true, showPanel: false }]) {
    const f = fixture();
    f.configure(settings);
    assert.equal(f.progress.enabled, false);
    assert.equal(f.progress.threshold, 90);
    f.add("one", "95%");
    f.scan();
    await f.flush();
    assert.equal(f.writes, 0);
    assert.equal(f.events.timeupdate, undefined);
  }
  const p = fixture(true);
  p.configure({ dimWatched: true });
  assert.equal(p.progress.available, false);
  assert.equal(p.progress.enabled, false);

  const f = fixture();
  f.configure({ dimWatched: true });
  f.add("one", "97%");
  f.scan();
  f.configure({ dimWatched: false });
  await f.flush();
  assert.equal(f.writes, 0);
  assert.deepEqual(f.events, {});
});

test("thumbnail estimates are batched and keep the highest valid percentage", async () => {
  const f = fixture();
  f.configure({ dimWatched: true, watchedPercent: 80 });
  const update = f.add("one", "89.99%");
  f.add("two", "90%");
  f.add("mix", "100%", true);
  for (const width of ["0%", "", "90px", "101%", "-10%", "100.1%"]) f.add("unknown", width);
  f.scan();
  await f.flush();
  assert.equal(f.writes, 1);
  assert.deepEqual(f.values, { "wp:one": 89, "wp:two": 90 });
  update("100%");
  await f.flush();
  update("12%");
  f.scan();
  await f.flush();
  assert.equal(f.writes, 2);
  assert.deepEqual(Object.fromEntries(await f.progress.read(["one", "unknown"])), { one: 100 });
  assert.equal(f.progress.threshold, 80);
  for (const n of [1, 100, -1, 0, 100.1, 99.5, "30"]) {
    assert.equal(f.store.readSettings({ watchedPercent: n }).watchedPercent, [1, 100].includes(n) ? n : 90);
  }
});

test("ads, live streams, stale players and seek gaps do not count as playback", async () => {
  const f = fixture();
  f.configure({ dimWatched: true });
  const video = {
    matches: () => true, closest: () => null, duration: 100, currentTime: 100, ended: true,
    played: { length: 2, start: i => [0, 95][i], end: i => [15, 100][i] }
  };
  for (const invalid of [
    { matches: () => false }, { duration: Infinity }, { duration: 0 },
    { closest: query => query.includes(".ad-showing") },
    { closest: query => query.includes("video-id") ? { getAttribute: () => "old" } : null }
  ]) f.events.timeupdate({ target: { ...video, ...invalid } });
  await f.flush();
  assert.equal(f.writes, 0);
  f.events.ended({ target: video });
  await f.flush();
  assert.equal(f.values["wp:abcdefghijk"], 20);
  video.played = { length: 1, start: () => 0.02, end: () => 100 };
  f.events.ended({ target: video });
  await f.flush();
  assert.equal(f.values["wp:abcdefghijk"], 100);
});

test("only progress keys update the chart or get cleared", async () => {
  const f = fixture();
  await f.store.saveSettings({ dimWatched: true, watchedPercent: 70 });
  f.values["wp:one"] = 95;
  f.values["bl:channel"] = "untouched";
  f.add("one", "15%");
  f.scan();
  await f.flush();
  assert.equal(f.values["wp:one"], 95);
  const diff = { "wp:one": { newValue: 95 }, "bl:channel": {}, "wp:two": {} };
  assert.deepEqual(Object.fromEntries(f.progress.changes(diff)), { one: 95, two: undefined });
  await f.progress.clear();
  assert.equal(f.progress.enabled, false);
  assert.equal(f.values.settings.watchedPercent, 70);
  assert.equal(f.values["wp:one"], undefined);
  assert.equal(f.values["bl:channel"], "untouched");
});
