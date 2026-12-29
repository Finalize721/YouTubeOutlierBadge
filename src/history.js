/* Start with the pages already used by the badge. Only this watch page
 * follows the additional cursor or applies the date filter. */
var OBHistory = (function () {
  "use strict";

  var MAX_PAGES = 8; // Per click, including the first page.
  var STEP = 60;
  var titleCache = new Map(); // Recent channel / format / language combinations in this tab.

  function titleLanguage(choice) {
    var tag = choice && choice !== "auto" ? choice
      : document.documentElement.lang || navigator.language || "en";
    tag = tag.replace(/_/g, "-").toLowerCase();
    if (/^zh-(tw|hant)/.test(tag)) return "zh-TW";
    if (/^zh-(hk|mo)/.test(tag)) return "zh-HK";
    if (/^zh\b/.test(tag)) return "zh-CN";
    if (tag === "pt-pt") return "pt-PT";
    if (tag === "es-419") return tag;
    return /^[a-z]{2,3}(-|$)/.test(tag) ? tag.split("-")[0] : "en";
  }

  function titlePages(data, language) {
    var tab = data.isShort ? "shorts" : "videos";
    var key = [data.channelId, tab, language].join(":");
    var entry = titleCache.get(key);
    if (!entry || entry.fetchedAt !== data.blob.fetchedAt) {
      entry = {
        fetchedAt: data.blob.fetchedAt,
        next: OBTube.channelPages(data.channelId, tab, language),
        titles: new Map(), count: 0, more: true, pending: null
      };
    }
    titleCache.delete(key);
    titleCache.set(key, entry);
    if (titleCache.size > 8) titleCache.delete(titleCache.keys().next().value);
    return entry;
  }

  function nextTitles(entry) {
    if (!entry.pending) {
      entry.pending = entry.next().then(function (page) {
        page.items.forEach(function (item) {
          if (item.title.trim()) entry.titles.set(item.videoId, item.title);
        });
        entry.count += page.items.length;
        entry.more = page.more;
      }).finally(function () { entry.pending = null; });
    }
    return entry.pending;
  }

  // Use calendar days, including both endpoints. Keep the date on YouTube's
  // English (hl=en) label without converting midnight across time zones.
  function publishedDay(text) {
    var match = /\b([A-Z][a-z]{2}) (\d{1,2}), (\d{4})\b/.exec(text || "");
    if (!match) return null;
    var month = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ").indexOf(match[1]);
    if (month < 0) return null;
    var date = new Date(Date.UTC(+match[3], month, +match[2]));
    return date.getUTCMonth() === month ? date.toISOString().slice(0, 10) : null;
  }

  function recentDays(days) {
    var now = new Date();
    var date = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    var to = date.toISOString().slice(0, 10);
    date.setUTCDate(date.getUTCDate() - days + 1);
    return { from: date.toISOString().slice(0, 10), to: to };
  }

  function create(data) {
    var seed = data.blob.history;
    var tab = data.isShort ? "shorts" : "videos";
    var next = OBTube.channelPages(data.channelId, tab, null, seed);
    var items = seed ? seed.items.slice() : [];
    var scanned = seed ? seed.scanned : 0, more = !seed || !!seed.token;
    var resuming = !!(seed && seed.token);
    var dates = new Map();
    var ownDay = publishedDay(data.publishedText);
    if (ownDay) dates.set(data.videoId, ownDay);

    function loaded() {
      return { items: items.slice(), more: more };
    }

    // The title overlay never writes to the score pool. Limit pagination to
    // the uploads already requested, even if a translation is missing.
    async function loadTitles(selection, active, update) {
      var language = titleLanguage(data.titleLanguage);
      if (language === "en" || !selection.length || !active()) return;
      var entry = titlePages(data, language);
      var limit = Math.max(data.blob.size, scanned);
      if (entry.titles.size) update(entry.titles);
      while (active() && entry.more && entry.count < limit &&
             selection.some(function (item) { return !entry.titles.has(item.id); })) {
        try {
          await nextTitles(entry);
        } catch (err) {
          // Keep the English fallback and allow a retry on the next open.
          return;
        }
        if (active()) update(entry.titles);
      }
    }

    async function load(range, active) {
      function check() {
        if (!active()) throw new Error("Comparison closed");
      }

      async function day(i) {
        var id = items[i].id;
        if (!dates.has(id)) {
          check();
          var details = await OBTube.videoDetails(id);
          var value = publishedDay(details.publishedText);
          if (!value) throw new Error("Missing publication date");
          dates.set(id, value);
        }
        return dates.get(id);
      }

      // Channel tabs arrive newest first. Locate the two cuts with binary
      // search instead of requesting details for every upload. The rounded
      // ages on the list cannot distinguish two days in the same month.
      async function boundary(date, inclusive, low) {
        var high = items.length;
        while (low < high) {
          var mid = Math.floor((low + high) / 2);
          var value = await day(mid);
          if (value < date || (inclusive && value === date)) high = mid;
          else low = mid + 1;
        }
        return low;
      }

      var target = Math.max(data.blob.size, items.length) + STEP;
      var pages = 0;
      while (more && pages < MAX_PAGES) {
        if (range && items.length && await day(items.length - 1) < range.from) break;
        if (!range && items.length >= target) break;
        check();
        var page;
        try {
          page = await next();
        } catch (err) {
          // Restart an expired saved cursor without mixing two snapshots.
          if (!resuming) throw err;
          check();
          var restart = OBTube.channelPages(data.channelId, tab);
          page = await restart();
          next = restart;
          items = [];
          scanned = 0;
        }
        resuming = false;
        scanned += page.items.length;
        items = items.concat(OBScore.comparisonItems(page.items, data.isShort));
        more = page.more;
        if (seed && active()) OBScore.rememberHistory(data, items, scanned, page.token);
        pages++;
      }
      check();
      if (!range) return loaded();
      var partial = more && (!items.length || await day(items.length - 1) >= range.from);
      var start = items.length && await day(0) > range.to
        ? await boundary(range.to, true, 0) : 0;
      var end = partial ? items.length : await boundary(range.from, false, start);
      return { items: items.slice(start, end), more: partial };
    }

    return { load: load, loaded: loaded, loadTitles: loadTitles };
  }

  return { create: create, recentDays: recentDays };
})();
