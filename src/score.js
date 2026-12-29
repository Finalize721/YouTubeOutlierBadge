/* Outlier skoru: videonun izlenmesi, kendi kanalının normalinin kaç katı.
 *
 * Skor = video izlenmesi / kanalın son N videosunun izlenme MEDYANI.
 * Medyan bilerek seçildi: tek bir viral video ortalamayı yukarı çekip aynı
 * kanalın diğer videolarını "outlier değil" gösterirdi.
 *
 * Shorts ve normal videolar ayrı havuzlarda puanlanır, çünkü izlenme
 * dağılımları birbirine hiç benzemez. Canlı yayınlar hiçbir havuza girmez.
 *
 * BİLİNEN SINIRLAR (arayüzde de yazar):
 * - Kanal izlenmeleri YouTube tarafından yuvarlanmış gelir ("125K views"),
 *   skor yaklaşık bir orandır.
 * - Çok yeni videolar henüz izlenme toplamamıştır, skorları düşük çıkar.
 * - Baseline kanalın son N videosudur, tüm geçmişi değil.
 * - Havuzda 3'ten az video varsa skor hesaplanmaz.
 */
var OBScore = (function () {
  "use strict";

  var P = OBParse;
  var MIN_SAMPLE = 3;
  var MAX_PARALLEL = 4;

  var inflight = {};   /* kanal kimliği -> devam eden istek */
  var running = 0;
  var queue = [];

  function schedule(task) {
    return new Promise(function (resolve, reject) {
      queue.push({ task: task, resolve: resolve, reject: reject });
      pump();
    });
  }

  function pump() {
    while (running < MAX_PARALLEL && queue.length) {
      var job = queue.shift();
      running++;
      job.task().then(job.resolve, job.reject).then(function () {
        running--;
        pump();
      });
    }
  }

  function comparisonItems(items, isShort) {
    var out = [];
    for (var i = 0; i < items.length; i++) {
      var v = items[i];
      /* Üyelere özel videoların izlenmesi dışarıya hiç verilmiyor: ne
       * baseline'a girerler ne de puanlanabilirler. */
      if (v.membersOnly || !v.views || v.wasLive || v.isLive) continue;
      if (!isShort && v.isShort) continue;
      out.push({
        id: v.videoId,
        views: v.views,
        age: v.ageDays == null ? null : Math.round(v.ageDays * 10) / 10,
        /* Başlık sadece paneldeki dağılım grafiğinin ipucu balonu için; skorun
         * kendisi kullanmaz. Kanal başına 30 başlık önbelleğe birkaç kilobayt
         * ekliyor, karşılığında çubuklar hangi video olduklarını söylüyor. */
        title: (v.title || "").slice(0, 70)
      });
    }
    return out;
  }

  // The target may be among the newest uploads. Its own count supplies
  // the numerator, so only other eligible uploads fill comparison slots.
  function enough(items, size, videoId) {
    return items.length > size || (items.length === size && videoId != null &&
      !items.some(function (item) { return item.id === videoId; }));
  }

  async function fetchPool(channelId, size, isShort, videoId, previous) {
    var next = OBTube.channelPages(channelId, isShort ? "shorts" : "videos", null, previous);
    var items = previous ? previous.items.slice() : [];
    var scanned = previous ? previous.scanned : 0;
    var page, emptyPages = 0;
    // Continue while the channel is supplying peers, even on small pages.
    // Bound a run of unavailable uploads so a feed card cannot scan forever.
    for (var i = 0; i < 24 && emptyPages < 8; i++) {
      try {
        page = await next();
      } catch (err) {
        // A saved continuation can expire before a long-lived baseline.
        if (previous && !page) return fetchPool(channelId, size, isShort, videoId, null);
        if (!items.length) throw err;
        return { items: items, scanned: scanned, token: page.token, failed: true };
      }
      scanned += page.items.length;
      var eligible = comparisonItems(page.items, isShort);
      emptyPages = eligible.length ? 0 : emptyPages + 1;
      items = items.concat(eligible);
      if (!page.more || enough(items, size, videoId)) break;
    }
    var stopped = page.more && !enough(items, size, videoId);
    return { items: items, scanned: scanned, token: page.token, stopped: stopped };
  }

  // Cache whole pages per channel. Each individual badge gets a slice, so
  // spare uploads can fill another badge's sample or extend the chart.
  function forVideo(blob, kind, videoId) {
    var page = blob[kind + "Page"];
    if (!page) return blob;
    var items = blob[kind];
    var count = blob.size;
    if (videoId == null || items.slice(0, count + 1).some(function (v) { return v.id === videoId; })) count++;
    var result = Object.assign({}, blob);
    result[kind] = items.slice(0, count);
    result.history = { items: items, scanned: page.scanned, token: page.token };
    return result;
  }

  // Keep the full, unfiltered list for the current watch page in this tab.
  // A larger popup limit can reuse it without adopting a chart's date range.
  var watchPages = null;
  function rememberHistory(data, items, scanned, token) {
    watchPages = {
      channelId: data.channelId, videoId: data.videoId, isShort: !!data.isShort,
      fetchedAt: data.blob.fetchedAt, items: items, scanned: scanned, token: token
    };
  }

  function leaveHistory(videoId) {
    if (watchPages && watchPages.videoId !== videoId) watchPages = null;
  }

  async function baseline(channelId, isShort, videoId) {
    var s = await OBStore.settings();
    var kind = isShort ? "short" : "video";
    var key = [channelId, s.baselineSize, s.ttlHours].join(":");
    // Requests sharing a channel can have different targets. Recheck after
    // a shared read in case this target needs one more eligible upload.
    while (inflight[key]) {
      var job = inflight[key];
      var pending = await job.promise;
      var state = pending[kind + "Page"];
      if (job.kind === kind && (job.videoId === videoId || !state || state.failed || state.stopped ||
          !state.token || enough(pending[kind], s.baselineSize, videoId))) {
        return forVideo(pending, kind, videoId);
      }
    }

    async function load() {
      var cached = await OBStore.readBaseline(channelId, s.baselineSize, s.ttlHours);
      var page = cached && cached[kind + "Page"];
      if (page && watchPages && watchPages.channelId === channelId && watchPages.isShort === isShort &&
          watchPages.fetchedAt === cached.fetchedAt && watchPages.scanned > page.scanned &&
          !enough(cached[kind], s.baselineSize, videoId)) {
        cached = Object.assign({}, cached);
        cached[kind] = watchPages.items;
        page = cached[kind + "Page"] = { scanned: watchPages.scanned, token: watchPages.token };
      }
      if (page && (page.stopped || !page.token || enough(cached[kind], s.baselineSize, videoId))) return cached;
      var previous = page && { items: cached[kind], scanned: page.scanned, token: page.token };
      var blob = Object.assign({
        v: OBStore.CACHE_VERSION, fetchedAt: Date.now(), size: s.baselineSize,
        video: [], short: null
      }, cached);
      var pool;
      try {
        pool = await schedule(function () {
          return fetchPool(channelId, s.baselineSize, isShort, videoId, previous);
        });
      } catch (err) {
        return blob;
      }
      blob[kind] = pool.items;
      blob[kind + "Page"] = {
        scanned: pool.scanned, token: pool.token, failed: pool.failed, stopped: pool.stopped
      };
      if (!pool.failed) await OBStore.writeBaseline(channelId, blob).catch(function () {});
      return blob;
    }

    var request = inflight[key] = { kind: kind, videoId: videoId, promise: load() };
    try {
      return forVideo(await request.promise, kind, videoId);
    } finally {
      delete inflight[key];
    }
  }

  /* Videoyu kendi türündeki havuza göre puanlar, kendisini havuzdan çıkararak:
   * bir video kendi medyanını yukarı çekerse skoru olduğundan düşük çıkardı. */
  function score(videoId, views, isShort, blob) {
    var pool = (isShort ? blob.short : blob.video) || [];
    var others = [];
    var own = null;
    for (var i = 0; i < pool.length; i++) {
      if (pool[i].id === videoId) { own = pool[i]; continue; }
      if (pool[i].views && (!blob.size || others.length < blob.size)) others.push(pool[i].views);
    }
    if (!own && blob.history) own = lookupViews(videoId, blob);
    if (views == null && own) views = own.views;
    if (others.length < MIN_SAMPLE || !views) {
      return { score: null, median: null, sample: others.length, views: views };
    }
    var med = P.median(others);
    if (!med) return { score: null, median: null, sample: others.length, views: views };
    return {
      score: views / med,
      median: med,
      sample: others.length,
      views: views,
      ageDays: own ? own.age : null,
      /* Kanalın son N videosunun kaçından daha çok izlenmiş. */
      percentile: others.filter(function (v) { return v < views; }).length / others.length
    };
  }

  function lookupViews(videoId, blob) {
    var pools = [blob.video || [], blob.short || []];
    if (blob.history) pools.push(blob.history.items);
    for (var p = 0; p < pools.length; p++) {
      for (var i = 0; i < pools[p].length; i++) {
        if (pools[p][i].id === videoId) return pools[p][i];
      }
    }
    return null;
  }

  return {
    MIN_SAMPLE: MIN_SAMPLE,
    baseline: baseline,
    rememberHistory: rememberHistory,
    leaveHistory: leaveHistory,
    comparisonItems: comparisonItems,
    score: score,
    lookupViews: lookupViews
  };
})();
