/* A watch-page comparison has its own cursor. Nothing here is written to
 * storage or used by the feed, even when both show the same channel. */
var OBHistory = (function () {
  "use strict";

  var MAX_PAGES = 8; // Per click, including the first page.
  var STEP = 60;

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
    var next = OBTube.channelPages(data.channelId, data.isShort ? "shorts" : "videos");
    var items = [], scanned = 0, more = true;
    var dates = new Map();
    var ownDay = publishedDay(data.publishedText);
    if (ownDay) dates.set(data.videoId, ownDay);

    function loaded() {
      return { items: items.slice(), more: more };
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

      var target = Math.max(data.blob.size, scanned) + STEP;
      var pages = 0;
      while (more && pages < MAX_PAGES) {
        if (range && items.length && await day(items.length - 1) < range.from) break;
        if (!range && scanned >= target) break;
        check();
        var page = await next();
        scanned += page.items.length;
        items = items.concat(OBScore.comparisonItems(page.items, data.isShort));
        more = page.more;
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

    return { load: load, loaded: loaded };
  }

  return { create: create, recentDays: recentDays };
})();
