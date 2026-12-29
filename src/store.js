/* Kalıcı depo: ayarlar, kanal baseline önbelleği ve handle -> kanal kimliği
 * eşleşmesi.
 *
 * Baseline önbelleği olmadan ana sayfada aşağı her kaydırmada onlarca kanal
 * için yeniden istek atılırdı. Sayfa ömrü boyunca ayrıca bellekte tutulur,
 * aynı kanal için aynı oturumda depoya bir kez gidilir.
 */
var OBStore = (function () {
  "use strict";

  var api = (typeof browser !== "undefined" ? browser : chrome);
  var local = api.storage.local;

  // Older caches stopped at a raw upload count and lack a continuation.
  var CACHE_VERSION = 5;
  var MAX_CHANNELS = 400;   /* aşılınca en eski baseline'lar silinir */
  var MIN_SIZE = 4;
  var MAX_SIZE = 180;

  var DEFAULTS = {
    enabled: true,
    baselineSize: 30,       /* kanalın son kaç videosu medyanı oluşturur */
    ttlHours: 24,          // Zero disables time-based expiry.
    minScore: 0,            /* altındaki skorlar rozet basmaz (0 = hepsi) */
    scoreShorts: true,
    showPanel: true,
    openChart: false,
    dimWatched: false,
    watchedPercent: 90,
    titleLanguage: "auto",
    language: "auto"        /* auto | tr | en */
  };

  var mem = {};             /* anahtar -> değer, sayfa ömrü boyunca */
  var settingsCache = null;

  function get(keys) {
    return local.get(keys);
  }

  function set(obj) {
    return local.set(obj);
  }

  function readSettings(value) {
    var s = Object.assign({}, DEFAULTS, value || {});
    if (!Number.isInteger(s.baselineSize) || s.baselineSize < MIN_SIZE || s.baselineSize > MAX_SIZE) {
      s.baselineSize = DEFAULTS.baselineSize;
    }
    if (!Number.isInteger(s.watchedPercent) || s.watchedPercent < 1 || s.watchedPercent > 100) {
      s.watchedPercent = DEFAULTS.watchedPercent;
    }
    if (!Number.isInteger(s.ttlHours) || s.ttlHours < 0) s.ttlHours = DEFAULTS.ttlHours;
    return s;
  }

  // The popup, library and each open YouTube tab have separate memory caches.
  api.storage.onChanged.addListener(function (changes, area) {
    if (area !== "local") return;
    if (changes.settings) settingsCache = readSettings(changes.settings.newValue);
    // Clearing or replacing a baseline in another tab must also invalidate
    // the in-memory copy, especially when it has no expiry date.
    for (var key in changes) {
      if (key.startsWith("bl:") && mem[key] !== undefined) mem[key] = changes[key].newValue;
    }
  });

  function settings() {
    if (settingsCache) return Promise.resolve(settingsCache);
    return get("settings").then(function (r) {
      if (!settingsCache) settingsCache = readSettings(r.settings);
      return settingsCache;
    });
  }

  function saveSettings(patch) {
    return settings().then(function (s) {
      settingsCache = readSettings(Object.assign({}, s, patch));
      return set({ settings: settingsCache });
    });
  }

  /* --- Kanal baseline'ı ------------------------------------------------ */

  function baselineKey(channelId) { return "bl:" + channelId; }

  function expired(timestamp, ttlHours) {
    if (!Number.isFinite(timestamp) || timestamp <= 0) return true;
    return ttlHours !== 0 && Date.now() - timestamp >= ttlHours * 3600000;
  }

  function readBaseline(channelId, size, ttlHours) {
    var key = baselineKey(channelId);
    var fresh = function (blob) {
      if (!blob || blob.v !== CACHE_VERSION) return null;
      if (expired(blob.fetchedAt, ttlHours)) return null;
      // The stored pages are independent of the current comparison limit.
      // Never change a snapshot already being used by another comparison.
      return blob.size === size ? blob : Object.assign({}, blob, { size: size });
    };
    if (mem[key] !== undefined) return Promise.resolve(fresh(mem[key]));
    return get(key).then(function (r) {
      mem[key] = r[key] || null;
      return fresh(mem[key]);
    });
  }

  function writeBaseline(channelId, blob) {
    if (settingsCache && settingsCache.baselineSize !== blob.size) return Promise.resolve();
    var key = baselineKey(channelId);
    mem[key] = blob;
    var payload = {};
    payload[key] = blob;
    return set(payload).then(function () { return touchIndex(channelId); });
  }

  // Several channel requests can finish together in one tab. Merge their
  // timestamps into one index update so they don't overwrite each other.
  var pendingIndex = new Map(), indexWrite = null;
  function touchIndex(channelId) {
    pendingIndex.set(channelId, Date.now());
    if (!indexWrite) indexWrite = flushIndex();
    return indexWrite;
  }

  async function flushIndex() {
    try {
      while (pendingIndex.size) {
        var index = (await get("blIndex")).blIndex || {};
        pendingIndex.forEach(function (time, id) { index[id] = time; });
        pendingIndex.clear();
        var ids = Object.keys(index);
        if (ids.length > MAX_CHANNELS) {
          ids.sort(function (a, b) { return index[a] - index[b]; });
          var drop = ids.slice(0, ids.length - MAX_CHANNELS + 40);
          drop.forEach(function (id) { delete index[id]; });
          await local.remove(drop.map(baselineKey));
        }
        await set({ blIndex: index });
      }
    } finally {
      indexWrite = null;
    }
  }

  /* --- handle -> kanal kimliği ----------------------------------------- */

  function readChannelId(handle) {
    var key = "ch:" + handle.toLowerCase();
    if (mem[key] !== undefined) return Promise.resolve(mem[key]);
    return get(key).then(function (r) {
      mem[key] = r[key] || null;
      return mem[key];
    });
  }

  function writeChannelId(handle, channelId) {
    var key = "ch:" + handle.toLowerCase();
    mem[key] = channelId;
    var payload = {};
    payload[key] = channelId;
    return set(payload);
  }

  /* --- Kütüphane ------------------------------------------------------- */

  /* Kütüphane bellekte önbelleklenmez: kütüphane sayfası ile açık YouTube
   * sekmeleri aynı veriyi düzenliyor, bayat kopya yanlış "ekli/değil" gösterir.
   * Erişim seyrek (menü açılışı, kayıt), her seferinde depodan okumak ucuz. */
  var LIBRARY_KEY = "library";

  function readLibrary() {
    return get(LIBRARY_KEY).then(function (r) {
      var lib = r[LIBRARY_KEY] || {};
      return {
        v: 1,
        projects: Array.isArray(lib.projects) ? lib.projects : [],
        items: Array.isArray(lib.items) ? lib.items : []
      };
    });
  }

  function writeLibrary(lib) {
    var payload = {};
    payload[LIBRARY_KEY] = lib;
    return set(payload);
  }

  /* Aynı video ikinci kez eklenirse eski kaydın yerine geçer (tek girdi,
   * proje bilgisi korunur), listenin başına alınır. */
  function libraryAdd(item) {
    return readLibrary().then(function (lib) {
      var old = null;
      lib.items = lib.items.filter(function (it) {
        if (it.videoId === item.videoId) { old = it; return false; }
        return true;
      });
      if (old && item.projectId == null) item.projectId = old.projectId;
      lib.items.unshift(item);
      return writeLibrary(lib).then(function () { return lib; });
    });
  }

  function libraryRemove(videoId) {
    return readLibrary().then(function (lib) {
      lib.items = lib.items.filter(function (it) { return it.videoId !== videoId; });
      return writeLibrary(lib);
    });
  }

  function libraryHas(videoId) {
    return readLibrary().then(function (lib) {
      return lib.items.some(function (it) { return it.videoId === videoId; });
    });
  }

  // Measure and clear the same keys. Include baselines written concurrently
  // that may not have made it into the eviction index.
  async function cacheKeys() {
    if (local.getKeys) {
      var keys = await local.getKeys();
      return keys.filter(function (key) { return key === "blIndex" || key.startsWith("bl:"); });
    }
    var index = (await get("blIndex")).blIndex;
    return index ? Object.keys(index).map(baselineKey).concat("blIndex") : [];
  }

  async function clearBaselines() {
    if (indexWrite) await indexWrite;
    var keys = await cacheKeys();
    if (keys.length) await local.remove(keys);
    mem = {};
  }

  async function stats() {
    var keys = await cacheKeys();
    var channels = keys.length - (keys.includes("blIndex") ? 1 : 0);
    if (!keys.length) return { channels: 0, bytes: 0 };
    if (local.getBytesInUse) {
      try {
        return { channels: channels, bytes: await local.getBytesInUse(keys) };
      } catch (err) { /* Fall back to the serialized size below. */ }
    }
    // Bound peak memory on older browsers with large comparison samples.
    var encoder = new TextEncoder(), bytes = 0;
    for (var i = 0; i < keys.length; i += 25) {
      var batch = await get(keys.slice(i, i + 25));
      for (var key in batch) {
        bytes += encoder.encode(key).length + encoder.encode(JSON.stringify(batch[key])).length;
      }
    }
    return { channels: channels, bytes: bytes, estimated: true };
  }

  return {
    MIN_SIZE: MIN_SIZE,
    MAX_SIZE: MAX_SIZE,
    MAX_CHANNELS: MAX_CHANNELS,
    DEFAULTS: DEFAULTS,
    CACHE_VERSION: CACHE_VERSION,
    readSettings: readSettings,
    settings: settings,
    saveSettings: saveSettings,
    expired: expired,
    readBaseline: readBaseline,
    writeBaseline: writeBaseline,
    readChannelId: readChannelId,
    writeChannelId: writeChannelId,
    readLibrary: readLibrary,
    writeLibrary: writeLibrary,
    libraryAdd: libraryAdd,
    libraryRemove: libraryRemove,
    libraryHas: libraryHas,
    clearBaselines: clearBaselines,
    stats: stats
  };
})();
