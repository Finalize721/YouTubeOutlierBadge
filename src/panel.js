/* İzleme sayfasındaki panel.
 *
 * Zaman içinde izlenme grafiği bilerek yok: YouTube hiçbir video için geçmiş
 * izlenme eğrisi vermiyor, ne public API'de ne dahili uçlarda. vidIQ ve Social
 * Blade dahil herkes o eğriyi kendi topladığı anlık ölçümlerden üretiyor, yani
 * tek kullanıcılık bir eklentide eğri ancak aylar sonra ve sadece senin açtığın
 * videolar için oluşurdu. Onun yerine burada beklemeden işe yarayan şey var:
 * videonun kanal dağılımındaki yeri ve günlük izlenme hızı.
 */
var OBPanel = (function () {
  "use strict";

  var P = OBParse;
  var T = OBI18n;

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function agoText(days) {
    if (days == null) return "";
    if (days < 60) return T.t("agoDays", Math.round(days));
    if (days < 730) return T.t("agoMonths", Math.round(days / 30.44));
    return T.t("agoYears", Math.round(days / 365.25));
  }

  /* Kanalın son videolarının izlenme dağılımı, eskiden yeniye.
   *
   * Çubuklar SVG değil düz HTML: SVG <title> ipucu balonu Firefox'ta ancak
   * uzun beklemeyle çıkıyor ve ince çubuklarda fareyi yakalamak zor. Burada
   * her çubuğun arkasında tam yükseklikte görünmez bir isabet alanı var ve
   * balonu kendimiz çiziyoruz. */
  function distribution(pool, videoId, median) {
    var items = pool.slice().reverse();
    var wrap = el("div", "ob-chart-wrap");
    var viewport = el("div", "ob-viewport");
    var chart = el("div", "ob-chart");
    chart.style.minWidth = (items.length * 7) + "px";
    var max = 0;
    for (var i = 0; i < items.length; i++) max = Math.max(max, items[i].views || 0);

    if (median) {
      var line = el("div", "ob-median");
      line.style.bottom = ((median / max) * 100).toFixed(2) + "%";
      chart.appendChild(line);
    }

    var tip = el("div", "ob-tip");
    tip.hidden = true;
    var slots = [];
    var titles = items.map(function (item) { return item.title; });
    var progressLabels = [];
    var hovered = null;

    function description(index) {
      var item = items[index];
      var meta = [T.t("tipViews", P.humanCount(item.views))];
      if (item.age != null) meta.push(agoText(item.age));
      if (item.id === videoId) meta.push(T.t("tipThisVideo"));
      if (progressLabels[index]) meta.push(progressLabels[index]);
      return meta.join(" · ");
    }

    function updateLabel(index) {
      var slot = slots[index];
      slot.setAttribute("aria-label", [titles[index], description(index)].join(" · "));
      if (slot === hovered && !tip.hidden) renderTip(slot);
    }

    items.forEach(function (item, index) {
      var slot = el("a", "ob-slot" + (item.id === videoId ? " ob-current" : ""));
      slot.href = "https://www.youtube.com/watch?v=" + encodeURIComponent(item.id);
      slot.target = "_blank";
      slot.rel = "noopener";
      slot.tabIndex = index === items.length - 1 ? 0 : -1;
      slot.dataset.index = index;
      slots.push(slot);
      updateLabel(index);
      var bar = el("div", "ob-bar" + (item.id === videoId ? " ob-bar-self" : ""));
      bar.style.height = Math.max(1, (item.views / max) * 100).toFixed(2) + "%";
      slot.appendChild(bar);

      chart.appendChild(slot);
    });

    // Large comparisons share one set of pointer and keyboard handlers.
    function showTip(event) {
      var slot = event.target.closest(".ob-slot");
      if (!slot || (event.type === "mouseover" && slot.contains(event.relatedTarget))) return;
      renderTip(slot);
    }

    function renderTip(slot) {
      hovered = slot;
      var title = titles[slot.dataset.index];
      tip.textContent = "";
      if (title) tip.appendChild(el("div", "ob-tip-title", title));
      tip.appendChild(el("div", "ob-tip-meta", description(slot.dataset.index)));
      tip.hidden = false;
      /* Balon grafiğin içinde kalmalı. Genişliği içeriğe göre değiştiği için
       * sabit bir paya göre değil, görünür hale geldikten sonra ölçülen
       * gerçek genişliğe göre sıkıştırılıyor: kenardaki çubuklarda balon
       * ortalanmak yerine grafiğin kenarına yaslanır. */
      var center = slot.offsetLeft + slot.offsetWidth / 2 - viewport.scrollLeft;
      /* Ölçümden önce sola yaslanıyor: absolute kutunun genişliği kalan
       * alana göre daraldığı için, önceki hover'dan kalan left değeriyle
       * ölçmek balonu olduğundan dar gösterirdi. */
      tip.style.left = "0px";
      var width = tip.offsetWidth;
      var maxLeft = Math.max(0, viewport.clientWidth - width);
      tip.style.left = Math.min(Math.max(center - width / 2, 0), maxLeft) + "px";
    }
    chart.addEventListener("mouseover", showTip);
    chart.addEventListener("focusin", showTip);
    chart.addEventListener("focusout", function () { tip.hidden = true; });
    chart.addEventListener("keydown", function (event) {
      var slot = event.target.closest(".ob-slot");
      if (!slot) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      event.stopPropagation();
      var next = event.key === "ArrowLeft" ? slot.previousElementSibling : slot.nextElementSibling;
      if (!next || !next.classList.contains("ob-slot")) return;
      slot.tabIndex = -1;
      next.tabIndex = 0;
      next.focus();
    });
    chart.addEventListener("mouseleave", function () { tip.hidden = true; });
    viewport.addEventListener("scroll", function () {
      if (!chart.contains(document.activeElement)) tip.hidden = true;
    });
    viewport.appendChild(chart);
    wrap.append(viewport, tip);

    var legend = el("div", "ob-legend");
    if (median) legend.appendChild(el("span", "ob-legend-median", T.t("chartMedianLegend")));
    if (items.some(function (v) { return v.id === videoId; })) {
      legend.appendChild(el("span", "ob-legend-self", T.t("chartSelfLegend")));
    } else {
      legend.appendChild(el("span", null, T.t("chartNotInPool")));
    }
    wrap.appendChild(legend);
    return {
      element: wrap,
      setProgress: function (values, threshold) {
        if (!values && !chart.classList.contains("ob-filtering")) return 0;
        var dimmed = 0;
        chart.classList.toggle("ob-filtering", !!values);
        items.forEach(function (item, i) {
          var percent = values && values.get(item.id);
          var watched = percent >= threshold;
          if (watched) dimmed++;
          var label = percent ? T.t(watched ? "tipWatched" : "tipProgress", percent) : "";
          if ((progressLabels[i] || "") === label) return;
          progressLabels[i] = label;
          slots[i].classList.toggle("ob-watched", watched);
          updateLabel(i);
        });
        return dimmed;
      },
      setTitles: function (localized) {
        items.forEach(function (item, i) {
          var title = localized.get(item.id) || item.title;
          if (titles[i] === title) return;
          titles[i] = title;
          updateLabel(i);
        });
      }
    };
  }

  function watchFilter(data) {
    var row = el("div", "ob-filter");
    row.hidden = !OBProgress.available;
    var label = el("label");
    var toggle = el("input");
    toggle.type = "checkbox";
    label.append(toggle, T.t("dimWatched"));
    var level = el("label", "ob-level", T.t("watchedThreshold"));
    var slider = el("input");
    slider.type = "range";
    slider.min = 1;
    slider.max = 100;
    var value = el("span");
    level.append(slider, value);
    var count = el("span", "ob-coverage");
    var help = el("details");
    var channel = el("a", null, T.t("progressChannel"));
    channel.href = "https://www.youtube.com/channel/" + encodeURIComponent(data.channelId) +
      (data.isShort ? "/shorts" : "/videos");
    channel.target = "_blank";
    channel.rel = "noopener";
    var clear = el("button", "ob-action", T.t("progressClear"));
    clear.type = "button";
    help.append(el("summary", null, T.t("progressAbout")), el("span", null, T.t("progressHelp")), " ", clear);
    row.append(label, level, count, channel, help);

    var chart = null, ids = new Set(), values = null;
    function paint() {
      var percent = Number(slider.value);
      value.textContent = percent + "%";
      slider.setAttribute("aria-valuetext", value.textContent);
      if (!chart) return;
      var dimmed = chart.setProgress(values, percent);
      count.textContent = values ? T.t("progressCount", dimmed, values.size, ids.size) : "";
      channel.hidden = !values || values.size === ids.size;
    }

    function refresh() {
      toggle.checked = OBProgress.enabled;
      level.hidden = count.hidden = !toggle.checked;
      slider.value = OBProgress.threshold;
      if (!toggle.checked) values = null;
      if (toggle.checked && chart && !values) {
        // A new selection, collapse or switch-off invalidates this read.
        var current = values = new Map();
        OBProgress.read(Array.from(ids)).then(function (saved) {
          if (values !== current) return;
          saved.forEach(function (percent, id) {
            if (!values.has(id)) values.set(id, percent);
          });
          paint();
        }).catch(function () {
          if (values === current) count.textContent = T.t("progressError");
        });
      }
      paint();
    }

    toggle.addEventListener("change", function () {
      OBStore.saveSettings({ dimWatched: toggle.checked });
    });
    slider.addEventListener("input", paint);
    slider.addEventListener("change", function () {
      OBStore.saveSettings({ watchedPercent: Number(slider.value) });
    });
    clear.addEventListener("click", async function () {
      clear.disabled = true;
      try {
        await OBProgress.clear();
        help.open = false;
        toggle.focus();
      } catch (err) {
        clear.textContent = T.t("progressError");
      } finally {
        clear.disabled = false;
      }
    });

    return {
      element: row,
      attach: function (next, items) {
        chart = next;
        ids = new Set(items.map(function (item) { return item.id; }));
        values = null;
        if (chart) refresh();
      },
      refresh: refresh,
      update: function (changes) {
        if (!values) return;
        var changed = false;
        OBProgress.changes(changes).forEach(function (percent, id) {
          if (!ids.has(id)) return;
          if (percent) values.set(id, percent);
          else values.delete(id);
          changed = true;
        });
        if (changed) paint();
      }
    };
  }

  function historySection(data, pool) {
    var section = el("div", "ob-history");
    var heading = el("div", "ob-section-title", T.t("historyTitle"));
    var controls = el("div", "ob-controls");
    var presets = el("div", "ob-presets");
    var form = el("form", "ob-dates");
    form.hidden = true;
    var summary = el("div", "ob-summary");
    var status = el("div", "ob-status");
    status.setAttribute("role", "status");
    var plot = el("div");
    var filter = watchFilter(data);
    controls.append(presets, form, summary, status);
    section.append(heading, controls, filter.element, plot);

    var history = OBHistory.create(data);
    var initialSample = { items: pool };
    var selection = initialSample;
    var range = null, selected = "base", busy = false;
    var showScore, currentScore = data;
    var buttons = {};
    var chart = null;
    var titleRequest = 0;

    function refreshTitles() {
      if (!chart) return;
      var request = ++titleRequest;
      chart.setTitles(new Map());
      history.loadTitles(selection.items, function () {
        return request === titleRequest && section.isConnected && !!chart;
      }, chart.setTitles);
    }

    function button(key, label, action) {
      var btn = el("button", "ob-action", label);
      btn.type = "button";
      btn.addEventListener("click", action);
      buttons[key] = btn;
      presets.appendChild(btn);
      return btn;
    }

    button("base", T.t("badgeSample"), function () {
      select("base", null, initialSample);
    });
    button("loaded", T.t("loaded"), function () {
      var all = history.loaded();
      select("loaded", null, all.items.length ? all : { items: pool, more: true });
    });
    [30, 90, 365].forEach(function (days) {
      button(days, T.t("lastDays", days), function () {
        load(String(days), OBHistory.recentDays(days));
      });
    });
    var custom = button("custom", T.t("customRange"), function () {
      form.hidden = !form.hidden;
      custom.setAttribute("aria-expanded", String(!form.hidden));
      if (!form.hidden) from.focus();
    });
    custom.setAttribute("aria-expanded", "false");
    var older = button("older", "", function () { load(range ? selected : "loaded", range); });

    var initial = OBHistory.recentDays(90);
    function dateField(key, value) {
      var label = el("label", null, T.t(key));
      var input = el("input");
      input.type = "date";
      input.required = true;
      input.value = value;
      input.min = "2005-01-01";
      input.max = initial.to;
      label.appendChild(input);
      form.appendChild(label);
      return input;
    }
    var from = dateField("fromDate", initial.from);
    var to = dateField("toDate", initial.to);
    from.addEventListener("input", function () { to.min = from.value || "2005-01-01"; });
    var apply = el("button", "ob-action", T.t("apply"));
    apply.type = "submit";
    form.appendChild(apply);
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (from.value > to.value) {
        to.min = from.value;
        to.reportValidity();
        return;
      }
      load("custom", { from: from.value, to: to.value });
    });

    function select(key, dates, result) {
      selected = key;
      range = dates;
      selection = result;
      form.hidden = true;
      custom.setAttribute("aria-expanded", "false");
      draw();
    }

    async function load(key, dates) {
      if (busy) return;
      busy = true;
      status.textContent = T.t("historyLoading");
      var fields = controls.querySelectorAll("button, input");
      fields.forEach(function (node) { node.disabled = true; });
      function active() { return section.isConnected; }
      try {
        var result = await history.load(dates, active);
        if (active()) select(key, dates, result);
      } catch (err) {
        if (active()) status.textContent = T.t("historyFailed");
      } finally {
        busy = false;
        fields.forEach(function (node) { node.disabled = false; });
      }
    }

    function draw() {
      var items = selection.items;
      var result = OBScore.score(data.videoId, data.views, data.isShort,
        data.isShort ? { short: items } : { video: items });
      currentScore = selected === "base" ? data : result;
      showScore(currentScore);

      Object.keys(buttons).forEach(function (key) {
        if (key !== "older") buttons[key].setAttribute("aria-pressed", String(key === selected));
      });
      older.hidden = selected === "base" ? !history.loaded().more : !selection.more;
      older.textContent = T.t(range ? "continueRange" : "loadOlder");
      summary.textContent = "";
      if (result.score != null) {
        summary.appendChild(el("span", "ob-chip " + P.scoreTone(result.score), P.scoreLabel(result.score)));
        summary.appendChild(el("strong", null, T.t("historyMedian", P.humanCount(result.median), result.sample)));
      } else {
        summary.appendChild(el("strong", null, T.t("historySmall", result.sample, OBScore.MIN_SAMPLE)));
      }
      if (range) summary.appendChild(el("span", null, range.from + " – " + range.to));
      if (selected !== "base") summary.appendChild(el("span", null, T.t("historyOnly")));
      status.textContent = selected === "base" ? "" : range && selection.more ? T.t("historyPartial")
        : !range && !selection.more ? T.t("historyEnd") : "";
      plot.textContent = "";
      chart = null;
      if (!items.length) {
        filter.attach(null, []);
        filter.element.hidden = true;
        plot.appendChild(el("div", "ob-note", T.t("historyEmpty")));
        return;
      }
      chart = distribution(items, data.videoId, result.median);
      filter.element.hidden = !OBProgress.available;
      filter.attach(chart, items);
      plot.appendChild(chart.element);
      var viewport = plot.querySelector(".ob-viewport");
      viewport.scrollLeft = viewport.scrollWidth;
      refreshTitles();
    }

    return {
      refreshTitles: refreshTitles,
      refreshFilter: filter.refresh,
      updateProgress: filter.update,
      show: function (panel, updateScore) {
        showScore = updateScore;
        panel.appendChild(section);
        if (!plot.firstChild) draw();
        else showScore(currentScore);
      },
      hide: function () {
        section.remove();
        showScore = null;
        // Keep the selection for this video but release the bars and tooltip.
        chart = null;
        filter.attach(null, []);
        plot.textContent = "";
      }
    };
  }

  function row(label, value) {
    var r = el("div", "ob-row");
    r.appendChild(el("span", "ob-row-label", label));
    r.appendChild(el("span", "ob-row-value", value));
    return r;
  }

  /* Add/remove toggle for the video being watched, the panel's counterpart of
   * the badge menu's library item. The panel is redrawn whenever YouTube
   * rebuilds the metadata block, so the saved state is read from storage on
   * every render instead of being kept here. */
  function saveButton(data) {
    var btn = el("button", "ob-panel-save", T.t("menuSave"));
    btn.type = "button";
    var saved = false;
    var show = function (key) { btn.textContent = T.t(key); };

    OBStore.libraryHas(data.videoId).then(function (has) {
      if (has && !btn.disabled) { saved = true; show("menuUnsave"); }
    });

    btn.addEventListener("click", function () {
      if (btn.disabled) return;
      btn.disabled = true;
      btn.textContent = "…";
      var job = saved
        ? OBStore.libraryRemove(data.videoId).then(function () { saved = false; return "menuRemoved"; })
        : OBActions.save({
            videoId: data.videoId,
            title: data.title,
            channel: data.channel,
            isShort: data.isShort,
            score: data.score,
            views: data.views
          }).then(function () { saved = true; return "menuSaved"; });
      job.then(function (doneKey) {
        show(doneKey);
        setTimeout(function () {
          btn.disabled = false;
          show(saved ? "menuUnsave" : "menuSave");
        }, 1200);
      }, function () {
        btn.disabled = false;
        show("menuFailed");
      });
    });
    return btn;
  }

  function anchor() {
    return document.querySelector("ytd-watch-metadata #above-the-fold")
      || document.querySelector("ytd-watch-metadata")
      || document.querySelector("#secondary-inner");
  }

  /* Panel var ve şu an mümkün olan en iyi yerde mi. Arka plan sekmesinde
   * önce yedek yere düşen panel, asıl yer çizilince buna göre taşınır. */
  function placed() {
    var existing = document.getElementById("ob-panel");
    return !!existing && existing.parentElement === anchor();
  }

  function mount() {
    var anchor_ = anchor();
    if (!anchor_) return null;
    var existing = document.getElementById("ob-panel");
    if (existing && existing.parentElement === anchor_) return existing;
    if (existing) existing.remove();
    var panel = el("div", "ob-panel");
    panel.id = "ob-panel";
    anchor_.appendChild(panel);
    return panel;
  }

  function remove() {
    var existing = document.getElementById("ob-panel");
    if (existing) existing.remove();
  }

  function renderLoading() {
    var panel = mount();
    if (!panel) return;
    panel.textContent = "";
    panel.appendChild(el("div", "ob-panel-head", T.t("panelLoading")));
  }

  function renderError(message) {
    var panel = mount();
    if (!panel) return;
    panel.textContent = "";
    panel.appendChild(el("div", "ob-panel-head", T.t("panelTitle")));
    panel.appendChild(el("div", "ob-note", message));
  }

  function render(data) {
    var panel = mount();
    if (!panel) return;
    panel.textContent = "";

    var head = el("div", "ob-panel-head");
    var caption = el("span", "ob-head-text");
    head.appendChild(caption);
    var toggle = el("button", "ob-action ob-history-toggle");
    toggle.type = "button";
    toggle.addEventListener("click", function () {
      data.openChart = !data.openChart;
      updateChart();
    });
    head.append(toggle, saveButton(data));
    panel.appendChild(head);

    var unit = T.t(data.isShort ? "unitShorts" : "unitVideos");
    var body = el("div", "ob-panel-body");
    panel.appendChild(body);

    function showScore(result) {
      var previous = head.querySelector(".ob-chip");
      if (previous) previous.remove();
      if (result.score == null) {
        caption.textContent = T.t("panelNoScore", OBScore.MIN_SAMPLE);
      } else {
        head.prepend(el("span", "ob-chip " + P.scoreTone(result.score), P.scoreLabel(result.score)));
        caption.textContent = T.t(result === data ? "panelHead" : "selectionHead");
      }
      body.textContent = "";
      body.appendChild(row(T.t("panelViews"), P.humanCount(data.views)));
      if (result.median) body.appendChild(row(T.t("panelMedian"),
        T.t("panelMedianValue", P.humanCount(result.median), result.sample, unit)));
      if (result.percentile != null) {
        body.appendChild(row(T.t("panelRank"),
          T.t("panelRankValue", Math.round(result.percentile * 100))));
      }
      if (data.ageDays) {
        body.appendChild(row(T.t("panelDaily"),
          T.t("panelDailyValue", P.humanCount(Math.round(data.views / Math.max(1, data.ageDays))))));
      }
    }

    // Only the toggle exists until the chart is opened. YouTube can replace
    // the metadata block, so keep the open state on this video's panel data.
    function updateChart() {
      toggle.setAttribute("aria-expanded", String(!!data.openChart));
      toggle.textContent = T.t(data.openChart ? "collapse" : "explore");
      if (data.openChart) {
        if (!data.historySection) {
          var pool = (data.isShort ? data.blob.short : data.blob.video) || [];
          data.historySection = historySection(data, pool);
        }
        data.historySection.show(panel, showScore);
      } else {
        if (data.historySection) data.historySection.hide();
        showScore(data);
      }
    }
    updateChart();
  }

  return { render: render, renderLoading: renderLoading, renderError: renderError, remove: remove, placed: placed };
})();
