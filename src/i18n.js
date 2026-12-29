/* Arayüz metinleri. Dil tarayıcıdan gelir, ayarlardan elle de seçilebilir:
 * Firefox'un dili İngilizce olup YouTube'u Türkçe kullanmak yaygın, ikisi
 * çakıştığında karar kullanıcının olsun.
 *
 * Sayı biçimi de dile bağlı: Türkçede ondalık ayırıcı virgül ve kısaltmalar
 * B/Mn/Mr, İngilizcede nokta ve K/M/B.
 */
var OBI18n = (function () {
  "use strict";

  var STRINGS = {
    tr: {
      badgeScore: "Outlier skoru $1",
      badgeViews: "İzlenme: $1",
      badgeMedian: "Kanal medyanı: $1 (son $2 $3)",
      badgeRank: "Kanalın son videolarının %$1'inden yüksek",
      badgeYoung: "Video 7 günden yeni: skor olduğundan düşük çıkar",
      badgeRounded: "Kanal izlenmeleri yuvarlanmış gelir, skor yaklaşıktır",
      badgeFailed: "Skor hesaplanamadı",

      unitVideos: "video",
      unitShorts: "Shorts",

      menuCopyImage: "Görseli kopyala",
      menuCopyText: "Başlık + linki kopyala",
      menuCopied: "Kopyalandı ✓",
      menuDownload: "Kapak + başlığı indir",
      menuDownloaded: "İndirildi ✓",
      menuSave: "Kütüphaneye ekle",
      menuSaved: "Eklendi ✓",
      menuUnsave: "Kütüphaneden çıkar",
      menuRemoved: "Çıkarıldı ✓",
      menuFailed: "Olmadı, tekrar dene",

      libTitle: "Kütüphane",
      libAll: "Tümü",
      libInbox: "Gelen kutusu",
      libNewProject: "+ Yeni proje",
      libProjectName: "Proje adı",
      libRenameProject: "Yeniden adlandır",
      libDeleteProject: "Projeyi sil",
      libDeleteProjectHint: "Silinen projenin videoları gelen kutusuna taşınır",
      libSearch: "Başlık veya kanal ara",
      libRefresh: "Skorları güncelle",
      libRefreshing: "Skorlar güncelleniyor ($1 video)…",
      libRefreshed: "$1 videonun skoru güncellendi.",
      libExport: "Dışa aktar",
      libImport: "İçe aktar",
      libImported: "$1 video, $2 proje içe aktarıldı.",
      libImportFailed: "Dosya okunamadı: $1",
      libEmpty: "Burada henüz video yok. YouTube'da bir rozete tıklayıp \"Kütüphaneye ekle\" de.",
      libCount: "$1 video",
      libCopyImage: "Görsel",
      libCopyText: "Metin",
      libDownload: "İndir",
      libDelete: "Sil",
      libConfirmDelete: "Silinsin?",
      libDone: "✓",

      panelLoading: "Outlier hesaplanıyor",
      panelTitle: "Outlier",
      panelHead: "kanal medyanının katı",
      panelViews: "İzlenme",
      panelMedian: "Kanal medyanı",
      panelMedianValue: "$1 ($2 diğer $3)",
      panelRank: "Sıralama",
      panelRankValue: "karşılaştırılan videoların %$1'inden yüksek",
      panelDaily: "Günlük ortalama",
      panelDailyValue: "$1 izlenme",
      explore: "Geçmişi incele",
      collapse: "Grafiği gizle",
      historyTitle: "Kanal geçmişi (eskiden yeniye)",
      dimWatched: "İzlenenleri soluk göster",
      watchedThreshold: "En az",
      progressCount: "$1 soluk · $3 videodan $2 tanesinin ilerlemesi biliniyor",
      progressAbout: "İzleme bilgileri",
      progressHelp: "Açıkken YouTube küçük resimlerindeki kırmızı çubuklardan ve bu tarayıcıdaki oynatmadan elde edilen en yüksek yüzde, video kimliğiyle birlikte bu cihazda saklanır. Bilinmeyenler soluklaştırılmaz. Önceden izlediklerinizi bulmak için kanalın yüklemelerine göz atın.",
      progressChannel: "Kanalın yüklemelerini aç",
      progressClear: "Kapat ve kayıtlı ilerlemeyi sil",
      progressError: "İzleme bilgilerine erişilemedi.",
      tipWatched: "İzlendi (%$1)",
      tipProgress: "İlerleme %$1",
      badgeSample: "Rozet örneklemi",
      selectionHead: "seçilen videoların medyanının katı",
      loaded: "Yüklenenler",
      lastDays: "Son $1 gün",
      customRange: "Tarih seç",
      fromDate: "Başlangıç",
      toDate: "Bitiş",
      continueRange: "Aramaya devam et",
      loadOlder: "Daha eski videoları yükle",
      historyMedian: "$2 diğer videonun medyanı $1",
      historyOnly: "Bu sayfada geçici karşılaştırma",
      historySmall: "$1 karşılaştırma videosu var. Skor için en az $2 gerekiyor.",
      historyPartial: "Tarih aralığının bir kısmı tarandı. Daha eski videoları aramaya devam edebilirsiniz.",
      historyEnd: "YouTube başka yükleme döndürmedi.",
      historyLoading: "Kanal geçmişi taranıyor…",
      historyFailed: "Geçmiş veya tarihler alınamadı. Mevcut grafik korundu. Tekrar deneyin.",
      historyEmpty: "Yüklenenler arasında bu seçime uygun video yok.",
      chartMedianLegend: "Kırmızı çizgi: medyan",
      chartSelfLegend: "Turuncu: bu video",
      chartNotInPool: "Bu video seçimin dışında",
      tipViews: "$1 izlenme",
      agoDays: "$1 gün önce",
      agoMonths: "$1 ay önce",
      agoYears: "$1 yıl önce",
      tipThisVideo: "bu video",
      panelNoScore: "Skor hesaplanamadı: kanalın bu havuzunda en az $1 video gerekiyor.",
      panelError: "Skor alınamadı: $1",

      popupPermission: "Eklentinin YouTube'a istek atma izni yok, rozet çıkmaz.",
      popupGrant: "İzin ver",
      popupEnabled: "Rozetler açık",
      popupScoreShorts: "Shorts da puanlansın",
      popupShowPanel: "Video sayfasında panel",
      popupOpenChart: "Grafiği varsayılan olarak aç",
      popupTitleLanguage: "Grafik başlıkları",
      optYouTubeLanguage: "YouTube dili",
      popupBaselineSize: "Karşılaştırma sınırı",
      baselineHint: "Rozet medyanı için $1–$2 diğer video seçin. Atlananlar sayılmaz. Küçük kanallarda sayı daha az olabilir. Büyük örneklemler daha çok istek gerektirebilir.",
      apply: "Uygula",
      popupMinScore: "Şu skorun altını gizle",
      popupTtl: "Önbellek ömrü",
      popupLanguage: "Arayüz dili",
      popupLibrary: "Kütüphaneyi aç",
      popupClear: "Önbelleği temizle",
      popupCleared: "Önbellek temizlendi.",
      popupNote: "Skor = videonun izlenmesi / kanalın diğer son videolarının izlenme medyanı. " +
        "Shorts kendi havuzunda puanlanır, canlı yayınlar hiçbir havuza girmez. " +
        "İzlenmeler YouTube tarafından yuvarlanmış geldiği için skor yaklaşıktır, " +
        "7 günden yeni videolarınki olduğundan düşük çıkar.",
      popupStatsChannels: "Önbellekte $1 / $2 kanal",
      popupUnlimitedHint: "Veriler zamanla yenilenmez. Güncel skorlar için önbelleği temizleyin.",
      popupSizeUnavailable: "Boyut bilinmiyor",
      popupStatsTab: "Bu sekmede $1 kart tarandı, $2 skorlandı",
      popupStatsSkipped: ", $1 veri yetersiz",
      popupStatsFailed: ", $1 hata",
      popupLastError: "Son hata: $1",

      optAuto: "Otomatik",
      optShowAll: "hepsini göster",
      optHours: "$1 saat",
      optDays: "$1 gün",
      optWeek: "1 hafta",
      optMonth: "1 ay",
      optMonths: "$1 ay",
      optYear: "1 yıl",
      optUnlimited: "Sınırsız"
    },

    en: {
      badgeScore: "Outlier score $1",
      badgeViews: "Views: $1",
      badgeMedian: "Channel median: $1 (last $2 $3)",
      badgeRank: "Higher than $1% of the channel's recent videos",
      badgeYoung: "Video is under 7 days old: the score reads lower than it should",
      badgeRounded: "Channel view counts come rounded, so the score is approximate",
      badgeFailed: "Score unavailable",

      unitVideos: "videos",
      unitShorts: "Shorts",

      menuCopyImage: "Copy image",
      menuCopyText: "Copy title + link",
      menuCopied: "Copied ✓",
      menuDownload: "Download thumbnail + title",
      menuDownloaded: "Downloaded ✓",
      menuSave: "Add to library",
      menuSaved: "Added ✓",
      menuUnsave: "Remove from library",
      menuRemoved: "Removed ✓",
      menuFailed: "Failed, try again",

      libTitle: "Library",
      libAll: "All",
      libInbox: "Inbox",
      libNewProject: "+ New project",
      libProjectName: "Project name",
      libRenameProject: "Rename",
      libDeleteProject: "Delete project",
      libDeleteProjectHint: "A deleted project's videos move to the inbox",
      libSearch: "Search title or channel",
      libRefresh: "Refresh scores",
      libRefreshing: "Updating scores ($1 videos)…",
      libRefreshed: "Updated scores for $1 videos.",
      libExport: "Export",
      libImport: "Import",
      libImported: "Imported $1 videos and $2 projects.",
      libImportFailed: "Could not read the file: $1",
      libEmpty: "Nothing here yet. Click a badge on YouTube and pick \"Add to library\".",
      libCount: "$1 videos",
      libCopyImage: "Image",
      libCopyText: "Text",
      libDownload: "Download",
      libDelete: "Delete",
      libConfirmDelete: "Delete?",
      libDone: "✓",

      panelLoading: "Calculating outlier score",
      panelTitle: "Outlier",
      panelHead: "of the channel median",
      panelViews: "Views",
      panelMedian: "Channel median",
      panelMedianValue: "$1 ($2 other $3)",
      panelRank: "Rank",
      panelRankValue: "higher than $1% of comparison videos",
      panelDaily: "Daily average",
      panelDailyValue: "$1 views",
      explore: "Explore history",
      collapse: "Hide chart",
      historyTitle: "Channel history (oldest to newest)",
      dimWatched: "Dim watched videos",
      watchedThreshold: "At least",
      progressCount: "$1 dimmed · Progress known for $2 of $3",
      progressAbout: "How it works",
      progressHelp: "While enabled, this saves video IDs and the highest progress seen on YouTube thumbnails or during playback in this browser. Data stays on this device. Unknown videos stay bright. For older watches, browse the channel’s uploads to pick up more red progress bars.",
      progressChannel: "Open channel uploads",
      progressClear: "Turn off and clear saved progress",
      progressError: "Couldn’t access saved progress.",
      tipWatched: "Watched ($1%)",
      tipProgress: "$1% progress",
      badgeSample: "Badge sample",
      selectionHead: "of the selected median",
      loaded: "All loaded",
      lastDays: "Last $1 days",
      customRange: "Custom dates",
      fromDate: "From",
      toDate: "To",
      continueRange: "Continue search",
      loadOlder: "Load older",
      historyMedian: "Median $1 across $2 other videos",
      historyOnly: "Temporary watch-page comparison",
      historySmall: "Comparison videos · $1 of $2 required",
      historyPartial: "Partial range. Continue searching to include older uploads.",
      historyEnd: "YouTube returned no more uploads.",
      historyLoading: "Checking channel history…",
      historyFailed: "Couldn’t load uploads or verify dates. The previous chart is still shown. Try again.",
      historyEmpty: "No matching videos in the uploads loaded so far.",
      chartMedianLegend: "Red line: median",
      chartSelfLegend: "Orange: this video",
      chartNotInPool: "This video is outside the selection",
      tipViews: "$1 views",
      agoDays: "$1 days ago",
      agoMonths: "$1 months ago",
      agoYears: "$1 years ago",
      tipThisVideo: "this video",
      panelNoScore: "No score: this channel pool needs at least $1 videos.",
      panelError: "Score unavailable: $1",

      popupPermission: "The extension is not allowed to call YouTube, so no badges appear.",
      popupGrant: "Grant access",
      popupEnabled: "Badges on",
      popupScoreShorts: "Score Shorts too",
      popupShowPanel: "Panel on the watch page",
      popupOpenChart: "Open chart by default",
      popupTitleLanguage: "Chart titles",
      optYouTubeLanguage: "Match YouTube",
      popupBaselineSize: "Max videos to compare",
      baselineHint: "Choose $1–$2 other videos for the badge median. Skipped uploads don’t count. Smaller channels may have fewer. Larger samples can require more requests.",
      apply: "Apply",
      popupMinScore: "Hide scores below",
      popupTtl: "Cache lifetime",
      popupLanguage: "Interface language",
      popupLibrary: "Open library",
      popupClear: "Clear cache",
      popupCleared: "Cache cleared.",
      popupNote: "Score = the video's views divided by the median views of the channel's other recent " +
        "videos. Shorts are scored in their own pool, live streams in none. View counts come " +
        "rounded from YouTube so the score is approximate, and videos under a week old read low.",
      popupStatsChannels: "$1 / $2 channels cached",
      popupUnlimitedHint: "No automatic expiry. Clear the cache to refresh outdated channel data.",
      popupSizeUnavailable: "Size unavailable",
      popupStatsTab: "This tab: $1 cards scanned, $2 scored",
      popupStatsSkipped: ", $1 lacked data",
      popupStatsFailed: ", $1 failed",
      popupLastError: "Last error: $1",

      optAuto: "Automatic",
      optShowAll: "show all",
      optHours: "$1 hours",
      optDays: "$1 days",
      optWeek: "1 week",
      optMonth: "1 month",
      optMonths: "$1 months",
      optYear: "1 year",
      optUnlimited: "Unlimited"
    }
  };

  var current = null;

  function detect() {
    var nav = (navigator.language || "en").toLowerCase();
    return nav.indexOf("tr") === 0 ? "tr" : "en";
  }

  /* setting: "auto" | "tr" | "en" */
  function init(setting) {
    current = (setting === "tr" || setting === "en") ? setting : detect();
    return current;
  }

  function lang() {
    if (!current) current = detect();
    return current;
  }

  function t(key) {
    var table = STRINGS[lang()] || STRINGS.en;
    var text = table[key] != null ? table[key] : (STRINGS.en[key] != null ? STRINGS.en[key] : key);
    for (var i = 1; i < arguments.length; i++) {
      text = text.split("$" + i).join(String(arguments[i]));
    }
    return text;
  }

  /* Ondalık ayırıcı dile göre: 2,4x / 2.4x */
  function num(value, digits) {
    var text = value.toFixed(digits == null ? 1 : digits);
    return lang() === "tr" ? text.replace(".", ",") : text;
  }

  return { init: init, lang: lang, t: t, num: num };
})();
