/* Offline coverage using the same scripts as the extension, with only
 * extension storage and YouTube's HTTP responses supplied by this test. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function fixture(handler) {
  const values = {};
  const listeners = [];
  const local = {
    async get(key) {
      const keys = Array.isArray(key) ? key : [key];
      return Object.fromEntries(keys.filter(k => k in values).map(k => [k, structuredClone(values[k])]));
    },
    async remove(keys) {
      for (const key of keys) {
        delete values[key];
        for (const callback of listeners) callback({ [key]: {} }, "local");
      }
    },
    async set(patch) {
      Object.assign(values, patch);
      for (const key in patch) {
        for (const callback of listeners) callback({ [key]: { newValue: patch[key] } }, "local");
      }
    }
  };
  const ctx = vm.createContext({
    TextEncoder,
    browser: { storage: { local, onChanged: { addListener(fn) { listeners.push(fn); } } } },
    navigator: { language: "en" },
    document: { documentElement: { lang: "en" }, querySelectorAll: () => [] },
    async fetch(url, init) {
      assert.equal(init.credentials, "omit");
      const data = await handler(JSON.parse(init.body));
      return { ok: true, json: async () => data };
    }
  });
  for (const file of ["i18n", "parse", "innertube", "store", "score", "history"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "src", file + ".js"), "utf8"), ctx);
  }
  return { ...ctx, values, local };
}

function video(id, published = "1 month ago", views = "100 views") {
  return { videoRenderer: {
    videoId: String(id), title: String(id), publishedTimeText: published, viewCountText: views
  } };
}
const token = value => ({ continuationCommand: { token: value } });
const date = value => ({ videoPrimaryInfoRenderer: { dateText: { simpleText: value } } });
const active = () => true;
const data = { channelId: "channel", videoId: "0", publishedText: "Mar 3, 2024", blob: { size: 4 } };
const ids = result => Array.from(result.items, item => item.id);

async function baseline() {
  let release;
  const waiting = new Promise(resolve => { release = resolve; });
  let calls = 0;
  const ctx = fixture(async () => {
    if (++calls === 1) await waiting;
    return Array.from({ length: 200 }, (_, i) => video(i));
  });
  assert.equal((await ctx.OBStore.settings()).baselineSize, 30);
  assert.equal((await ctx.OBStore.settings()).openChart, false);
  const old = ctx.OBScore.baseline("channel", false);
  await new Promise(resolve => setImmediate(resolve));
  await ctx.local.set({ settings: { baselineSize: 47, openChart: true } });
  assert.equal((await ctx.OBStore.settings()).openChart, true);
  const result = await ctx.OBScore.baseline("channel", false);
  assert.equal(result.video.length, 47);
  release();
  assert.equal((await old).video.length, 30);
  assert.equal(ctx.values["bl:channel"].size, 47);
  assert.equal(ctx.OBScore.score("0", 400, false, result).sample, 46);
  assert.equal(ctx.OBScore.score("outside", 400, false, result).sample, 47);
  for (const n of [4, 180, 3, 181, 30.5]) {
    await ctx.local.set({ settings: { baselineSize: n } });
    assert.equal((await ctx.OBStore.settings()).baselineSize, n === 4 || n === 180 ? n : 30);
  }
  assert.equal(ctx.OBParse.scoreLabel(0.018), "0.02x");
  ctx.OBI18n.init("tr");
  assert.equal(ctx.OBParse.scoreLabel(0.004), "<0,01x");
}

async function cacheLifetime() {
  const { OBStore: store } = fixture();
  assert.equal((await store.settings()).ttlHours, 24);
  const now = Date.now();
  for (const hours of [6, 24, 72, 168, 720, 2160, 4320, 8760]) {
    const start = now - hours * 3600000;
    assert.equal(store.expired(start + 60000, hours), false);
    assert.equal(store.expired(start, hours), true);
  }
  await store.saveSettings({ ttlHours: 0 });
  assert.equal((await store.settings()).ttlHours, 0);
  assert.equal(store.expired(null, 0), true);
  for (const invalid of [-1, null, "0", NaN]) assert.equal(store.readSettings({ ttlHours: invalid }).ttlHours, 24);
  const old = { size: 30, v: store.CACHE_VERSION, fetchedAt: now - 400 * 86400000, video: [] };
  await store.writeBaseline("channel", old);
  assert.equal(await store.readBaseline("channel", 30, 8760), null);
  assert.ok(await store.readBaseline("channel", 30, 0));
  assert.equal(await store.readBaseline("channel", 60, 0), null);
  await store.writeBaseline("channel", { ...old, v: old.v - 1 });
  assert.equal(await store.readBaseline("channel", 30, 0), null);
}

async function cacheSize() {
  const { OBStore: store, values, local } = fixture();
  const blob = { size: 30, v: store.CACHE_VERSION, fetchedAt: Date.now(), video: [{ title: "İzle 🍿" }] };
  assert.equal((await store.stats()).bytes, 0);
  await Promise.all(Array.from({ length: 32 }, (_, i) => store.writeBaseline(i, blob)));
  assert.equal(Object.keys(values.blIndex).length, 32);
  const keys = Object.keys(values);
  const bytes = keys.reduce((n, k) => n + Buffer.byteLength(k + JSON.stringify(values[k])), 0);
  await local.set({ "wp:video": 94, "ch:author": "channel", library: {}, settings: { ttlHours: 0 } });
  const estimate = await store.stats();
  assert.equal(estimate.channels, 32);
  assert.equal(estimate.bytes, bytes);
  assert.equal(estimate.estimated, true);

  // An unindexed channel from an older release counts toward size and clears too.
  await local.set({ "bl:extra": blob });
  local.getKeys = async () => Object.keys(values);
  local.getBytesInUse = async names => {
    assert.deepEqual([...names].sort(), [...keys, "bl:extra"].sort());
    return 12345;
  };
  const native = await store.stats();
  assert.equal(native.channels, 33);
  assert.equal(native.bytes, 12345);
  await store.clearBaselines();
  assert.deepEqual(Object.keys(values).sort(), ["ch:author", "library", "settings", "wp:video"]);
  assert.equal((await store.stats()).bytes, 0);
  await local.set({ "bl:other": blob });
  assert.ok(await store.readBaseline("other", 30, 0));
  await local.remove(["bl:other"]);
  assert.equal(await store.readBaseline("other", 30, 0), null);

  // Unlimited removes the age limit only. Old entries still make room.
  await Promise.all(Array.from({ length: store.MAX_CHANNELS + 1 }, (_, i) => store.writeBaseline(i, blob)));
  assert.equal(Object.keys(values.blIndex).length, store.MAX_CHANNELS - 40);
  assert.equal(await store.readBaseline(0, 30, 0), null);
  assert.ok(await store.readBaseline(store.MAX_CHANNELS, 30, 0));
}

async function cacheRetries() {
  let calls = 0;
  const ctx = fixture(() => {
    if (++calls === 1 || calls === 3) throw new Error("offline");
    return [video(1), video(2)];
  });
  await ctx.OBStore.saveSettings({ ttlHours: 0 });
  assert.equal((await ctx.OBScore.baseline("channel", false)).video.length, 0);
  assert.equal((await ctx.OBScore.baseline("channel", false)).video.length, 2);
  assert.equal((await ctx.OBScore.baseline("channel", true)).short, null);
  assert.equal((await ctx.OBScore.baseline("channel", true)).short.length, 2);
  assert.equal(calls, 4);
}

async function datesAndScoring() {
  let calls = 0;
  const days = ["Mar 3", "Mar 2", "Mar 2", "Mar 1", "Feb 29", "Feb 29", "Feb 28"];
  const ctx = fixture(body => {
    calls++;
    if (body.videoId) return date("Premiered " + days[body.videoId] + ", 2024");
    if (body.continuation) return [video(3), video(4), video(5), video(6)];
    return [video(0), video(1), video(2), video(3), video("live", "Streamed 4 days ago"),
      video("hidden", "1 month ago", "No views"), token("more")];
  });
  const history = ctx.OBHistory.create(data);
  assert.equal(calls, 0);
  const range = { from: "2024-02-29", to: "2024-03-02" };
  const result = await history.load(range, active);
  assert.deepEqual(ids(result), ["1", "2", "3", "4", "5"]);
  assert.equal(result.more, false);
  const count = calls;
  await history.load(range, active);
  assert.equal(calls, count);
  assert.deepEqual(ids(await history.load({ from: range.to, to: range.to }, active)), ["1", "2"]);
  assert.deepEqual(ids(await history.load({ from: "2024-01-01", to: "2024-01-31" }, active)), []);
  const all = await history.load(null, active);
  assert.deepEqual(ids(all), ["0", "1", "2", "3", "4", "5", "6"]);
  const score = ctx.OBScore.score("0", 500, false, { video: all.items });
  assert.equal(score.score, 5);
  assert.equal(score.sample, 6);
  assert.deepEqual(ctx.values, {});
}

async function paging() {
  let pages = 0;
  const ctx = fixture(body => {
    if (body.videoId) return date("Jan 1, 2024");
    pages++;
    const rows = Array.from({ length: 30 }, (_, i) => video(30 * (pages - 1) + i));
    if (pages < 10) rows.push(token(String(pages)));
    return rows;
  });
  const history = ctx.OBHistory.create({ ...data, blob: { size: 30 } });
  assert.equal((await history.load(null, active)).items.length, 90);
  assert.equal((await history.load(null, active)).items.length, 150);
  assert.equal(pages, 5);
  pages = 0;
  const filtered = ctx.OBHistory.create(data);
  const range = { from: "2023-01-01", to: "2024-12-31" };
  assert.equal((await filtered.load(range, active)).more, true);
  assert.equal(pages, 8);
  const complete = await filtered.load(range, active);
  assert.equal(complete.more, false);
  assert.equal(complete.items.length, 300);
  assert.equal(pages, 10);
  assert.deepEqual(ctx.values, {});
}

async function failuresAndShorts() {
  let calls = 0;
  const ctx = fixture(body => {
    if (body.videoId) return date("2 months ago");
    if (++calls === 1) throw Error("offline");
    if (body.continuation) return [video("4"), token("same")];
    return [video("1"), video("2"), video("3"), token("same")];
  });
  const history = ctx.OBHistory.create(data);
  await assert.rejects(history.load(null, () => false), /closed/);
  assert.equal(calls, 0);
  await assert.rejects(history.load(null, active), /offline/);
  assert.deepEqual(ids(await history.load(null, active)), ["1", "2", "3", "4"]);
  assert.equal(calls, 3);
  await assert.rejects(history.load({ from: "2022-01-01", to: "2024-04-04" }, active), /date/);
  const shorts = fixture(body => {
    assert.equal(body.params, "EgZzaG9ydHPyBgUKA5oBAA");
    return [
      { shortsLockupViewModel: { entityId: "shorts-shelf-item-a", overlayMetadata: {
        secondRow: { metadataParts: [{ text: { content: "53K views" } }] }
      } } },
      { shortsLockupViewModel: { entityId: "shorts-shelf-item-b", overlayMetadata: {
        secondaryText: { content: "104 views" }
      } } }
    ];
  });
  const result = await shorts.OBHistory.create({ ...data, isShort: true }).load(null, active);
  assert.deepEqual(Array.from(result.items, i => i.views), [53000, 104]);
}

async function chartTitles() {
  const requests = [];
  const ctx = fixture(body => {
    const lang = body.context.client.hl;
    requests.push(lang);
    if (lang === "en") return [video(0), video(1), video(2), video(3)];
    if (lang === "tr") return [{ videoRenderer: { videoId: "1", title: "Bir" } }];
    assert.equal(lang, "de");
    if (body.continuation) return [{ videoRenderer: { videoId: "0", title: "Null" } }];
    return [
      { tabRenderer: { selected: true, title: "Lokalisierter Tab" } },
      { lockupViewModel: { contentId: "1", contentType: "LOCKUP_CONTENT_TYPE_VIDEO",
        metadata: { lockupMetadataViewModel: { title: { content: "Eins" } } } } },
      { videoRenderer: { videoId: "2", title: "Zwei", viewCountText: "140 Mio. Aufrufe" } },
      token("de-page-two")
    ];
  });
  ctx.document.documentElement.lang = "de-DE";
  const blob = await ctx.OBScore.baseline("channel", false);
  const original = JSON.stringify(blob);
  const panel = { ...data, blob, titleLanguage: "auto" };
  const history = ctx.OBHistory.create(panel);
  const titles = new Map();
  const update = page => page.forEach((value, id) => titles.set(id, value));
  await history.loadTitles(blob.video, () => false, update);
  assert.deepEqual(requests, ["en"]);
  await Promise.all([history.loadTitles(blob.video, active, update),
    history.loadTitles(blob.video, active, update)]);
  assert.deepEqual(requests, ["en", "de", "de"]);
  assert.deepEqual(Array.from(blob.video, v => titles.get(v.id) || v.title), ["Null", "Eins", "Zwei", "3"]);
  assert.equal(JSON.stringify(blob), original);
  assert.equal(ctx.OBScore.score("0", 400, false, blob).score, 4);
  await ctx.OBHistory.create(panel).loadTitles(blob.video, active, update);
  panel.titleLanguage = "en";
  await history.loadTitles(blob.video, active, update);
  assert.equal(requests.length, 3);
  panel.titleLanguage = "tr";
  await history.loadTitles(blob.video, active, update);
  assert.equal(titles.get("1"), "Bir");
  assert.deepEqual(requests, ["en", "de", "de", "tr"]);
}

async function titleFallback() {
  let calls = 0;
  const ctx = fixture(body => {
    assert.equal(body.context.client.hl, "de");
    assert.equal(body.params, "EgZzaG9ydHPyBgUKA5oBAA");
    if (++calls === 1) throw Error("offline");
    return [{ shortsLockupViewModel: { entityId: "shorts-shelf-item-42",
      overlayMetadata: { primaryText: { content: "Titel" } } } }];
  });
  ctx.document.documentElement.lang = "";
  ctx.navigator.language = "de-AT";
  const history = ctx.OBHistory.create({ ...data, isShort: true });
  const sample = [{ id: "42", title: "Title" }];
  let label = sample[0].title;
  const update = page => { label = page.get("42"); };
  await history.loadTitles(sample, active, update);
  assert.equal(label, "Title");
  await history.loadTitles(sample, active, update);
  assert.equal(label, "Titel");
  assert.equal(calls, 2);
}

(async () => {
  for (const check of [baseline, cacheLifetime, cacheSize, cacheRetries, datesAndScoring,
    paging, failuresAndShorts, chartTitles, titleFallback]) {
    await check();
    console.log("ok", check.name);
  }
})().catch(err => { console.error(err); process.exitCode = 1; });
