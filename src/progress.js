/* Progress is separate from the anonymous channel samples. Only YouTube's
 * own thumbnail indicators and the local player can supply a percentage. */
var OBProgress = (function () {
  "use strict";

  var api = typeof browser !== "undefined" ? browser : chrome;
  var local = api.storage.local;
  var available = !(api.extension && api.extension.inIncognitoContext);
  var bars = [
    ".ytThumbnailOverlayProgressBarHostWatchedProgressBarSegment",
    "ytd-thumbnail-overlay-resume-playback-renderer #progress",
    "#progress.ytd-thumbnail-overlay-resume-playback-renderer"
  ].join(",");
  var enabled = false;
  var threshold = 90;
  var seen = new Map(), pending = new Map();
  var markers = new WeakMap(), observer = null;
  var timer = null;

  function key(id) { return "wp:" + id; }

  // Keep the largest estimate. Replaying a video or encountering a stale
  // thumbnail should not turn a finished video back into an unseen one.
  function record(id, percent) {
    if (!enabled || !id || !Number.isInteger(percent) || percent < 1 || percent > 100) return;
    if ((seen.get(id) || 0) >= percent) return;
    seen.set(id, percent);
    pending.set(key(id), percent);
    if (!timer) timer = setTimeout(flush, 1000);
  }

  async function flush() {
    clearTimeout(timer);
    timer = null;
    if (!pending.size) return;
    var batch = pending;
    pending = new Map();
    try {
      // Separate keys let tabs update different videos without overwriting
      // one another. Only IDs with positive progress are saved.
      var saved = await local.get(Array.from(batch.keys()));
      if (!enabled) return;
      var patch = {};
      batch.forEach(function (percent, name) {
        if (percent > (saved[name] || 0)) patch[name] = percent;
      });
      if (Object.keys(patch).length) await local.set(patch);
    } catch (err) {
      // Allow the next scan to retry if storage was temporarily unavailable.
      batch.forEach(function (_, name) { seen.delete(name.slice(3)); });
    }
  }

  function scan(selector, videoIdOf, isCollectionCard) {
    if (!enabled) return;
    function measure(bar) {
      var width = /^(\d+(?:\.\d+)?)%$/.exec(bar.style.width);
      if (!width || +width[1] > 100) return;
      var card = bar.closest(selector);
      if (!card || isCollectionCard(card)) return;
      var id = videoIdOf(card);
      if (id) markers.set(bar, id);
      record(id, Math.floor(+width[1]));
    }
    // YouTube sometimes sets the width after mounting a thumbnail. Watch
    // only these indicators, never style changes across the whole page.
    if (!observer) observer = new MutationObserver(function (changes) {
      changes.forEach(function (change) { measure(change.target); });
    });
    document.querySelectorAll(bars).forEach(function (bar) {
      if (!markers.has(bar)) {
        observer.observe(bar, { attributes: true, attributeFilter: ["style"] });
        markers.set(bar, null);
      }
      var card = bar.closest(selector);
      if (!markers.get(bar) || (card && card.obVideoId && card.obVideoId !== markers.get(bar))) measure(bar);
    });
  }

  function playback(event) {
    var video = event.target;
    if (!video.matches || !video.matches("#movie_player video, #shorts-player video")) return;
    if (video.closest(".ad-showing, .ad-interrupting, .ytp-live") ||
        !Number.isFinite(video.duration) || video.duration <= 0) return;
    var match = location.pathname === "/watch" ? /[?&]v=([\w-]{11})/.exec(location.search)
      : /^\/shorts\/([\w-]{11})/.exec(location.pathname);
    if (!match) return;
    var watch = video.closest("ytd-watch-flexy[video-id]");
    if (watch && watch.getAttribute("video-id") !== match[1]) return;

    // Count distinct played intervals. A seek to the end alone isn't a watch.
    var ranges = video.played, seconds = 0;
    for (var i = 0; i < ranges.length; i++) seconds += ranges.end(i) - ranges.start(i);
    var complete = video.ended && seconds >= video.duration - Math.min(0.5, video.duration * 0.01);
    record(match[1], complete ? 100 : Math.floor(100 * seconds / video.duration));
  }

  function configure(settings) {
    threshold = settings.watchedPercent;
    var active = available && settings.enabled && settings.showPanel && settings.dimWatched === true;
    if (active === enabled) return;
    enabled = active;
    if (enabled) {
      document.addEventListener("timeupdate", playback, true);
      document.addEventListener("ended", playback, true);
      window.addEventListener("pagehide", flush);
      var current = document.querySelector("#movie_player video, #shorts-player video");
      if (current) playback({ target: current });
    } else {
      document.removeEventListener("timeupdate", playback, true);
      document.removeEventListener("ended", playback, true);
      window.removeEventListener("pagehide", flush);
      clearTimeout(timer);
      timer = null;
      pending.clear();
      seen.clear();
      if (observer) observer.disconnect();
      observer = null;
      markers = new WeakMap();
    }
  }

  async function read(ids) {
    var result = new Map();
    if (!enabled) return result;
    var values = await local.get(ids.map(key));
    ids.forEach(function (id) {
      var percent = values[key(id)];
      if (percent) result.set(id, percent);
    });
    return result;
  }

  async function clear() {
    await OBStore.saveSettings({ dimWatched: false });
    // Older Firefox releases lack getKeys. This fallback runs only on reset.
    var keys = local.getKeys ? await local.getKeys() : Object.keys(await local.get(null));
    await local.remove(keys.filter(function (name) { return name.indexOf("wp:") === 0; }));
  }

  return {
    available: available,
    get enabled() { return enabled; },
    get threshold() { return threshold; },
    configure: configure,
    scan: scan,
    read: read,
    clear: clear,
    changes: function (changes) {
      var result = new Map();
      Object.keys(changes).forEach(function (name) {
        if (name.indexOf("wp:") === 0) result.set(name.slice(3), changes[name].newValue);
      });
      return result;
    }
  };
})();
