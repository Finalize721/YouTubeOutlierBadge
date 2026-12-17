# Outlier Badge

[Türkçe](README.tr.md)

A Firefox extension that puts an outlier score on the corner of every YouTube
thumbnail. Score = the video's views divided by the **median** views of its
channel's last N videos. The median is a deliberate choice: a single viral video
would drag a mean upward and make everything else on that channel look like it
never outperformed. Shorts are scored against the channel's Shorts, regular
videos against regular videos, and live streams enter no pool at all. The watch
page also gets a panel with the score's details and the channel's recent view
distribution. Clicking a badge opens a small menu to copy the thumbnail and
title, download the thumbnail, or save the video into the extension's own
library, where entries live in projects, can be exported and imported as JSON,
and get their scores refreshed when the page opens. The video you are watching
can also be saved from the watch panel or the toolbar popup.

No server, no API key, no account: the extension calls YouTube's own internal
(InnerTube) endpoints from inside youtube.com without session credentials.
Channel results are cached in `storage.local` for 24 hours by default. Larger
samples can require several pages per channel. Cards are processed as they
approach the viewport.

![Outlier scores on the YouTube home page](screenshots/home.webp)

![The watch page panel](screenshots/watch-panel.webp)

![The badge menu](screenshots/badge-menu.webp)

![The library page](screenshots/library.webp)

## Installing

[Get it from addons.mozilla.org](https://addons.mozilla.org/en-US/firefox/addon/youtube-outlier-badge/).
To run this checkout instead: `about:debugging#/runtime/this-firefox` → **Load
Temporary Add-on** → the `manifest.json` here, which disappears when Firefox
closes.

## Using it

The toolbar icon opens the settings. Turn badges off, skip Shorts, choose the
comparison limit, hide scores below a threshold, set the
cache lifetime, choose the interface language, and clear the cache. The same
popup reports how many cards were scanned and scored in that tab, which is where
you look first when a badge fails to appear. The interface is available in
English and Turkish, following the browser's language by default.

### Choose how long to keep channel data

**Cache lifetime** defaults to 24 hours. Longer choices include 1, 3 or 6
months (30, 90 or 180 days), 1 year (365 days) and **Unlimited**. The popup
shows the stored channel count and cache size. An ≈ marks an estimate.

**Unlimited** stops automatic expiry of channel comparisons and saved
library scores. The cache still has a 400-channel limit. Changing the
comparison size can also replace a channel's data. Older view counts and
missing recent uploads can affect scores. To get fresh data, choose **Clear
cache** and reload YouTube. Saved videos, settings and watch progress stay
intact. You can refresh saved scores manually in the library.

### Choose the feed comparison

Open **Max videos to compare** in the toolbar popup. Click 15, 30, 60, 90,
120 or 180, or enter any whole number from 4 to 180 and click **Apply**.
The default is 30. Changes apply to open YouTube tabs.

The limit counts recent uploads on the channel's Videos or Shorts tab before
filtering. Each eligible upload contributes one view count. The extension skips
live streams, members-only uploads and missing or zero counts, then excludes
the video being scored. With 30 usable uploads, a video in that set has 29
peers. A video outside it has 30. The watch panel shows the actual peer count.
The watched video's own views come from YouTube's video details when available.
Thumbnail scores use the larger of the on-card and cached counts when both
are available.

### Try a different comparison for one video

Click **Explore history** next to the watch-page score to build the chart.
It starts closed unless you enable **Open chart by default** in the popup.
The score still uses the normal channel sample while the chart is closed.

**Load older** scans about 60 more uploads per click, in whole pages.
For a time window, choose the last 30, 90 or 365 days or select
**Custom dates**. Both dates are included. The chart shows its own score,
peer count and median. The main score, saved scores and feed settings stay
unchanged. **Hide chart** removes the bars and keeps your selection until
you leave the video.

The first search starts a fresh channel list. Each action reads up to eight
pages and reuses them on this watch page. When a range is partial, use
**Continue search**. Publication dates come from video details at the
boundaries, assuming YouTube lists uploads newest first. If a date cannot be
verified, the previous chart stays visible. Bars represent current view counts
of uploads published in that window. They cannot show how many views arrived
during it.

### Find videos you haven't watched

In **Explore history**, enable **Dim watched videos** and set the slider
from 1% to 100%. The default threshold is 90%. Videos at or above it turn
gray and remain clickable. Hover over a bar or focus it to see known progress.
The filter leaves bar heights, scores and the comparison sample unchanged.

The chart shows how many videos have known progress. The extension sees the
red progress bars YouTube displays on thumbnails and measures the portions
played in the current player. It cannot retrieve your full watch history.
Use **Open channel uploads** and scroll through older videos to pick up more
thumbnail indicators. The chart updates across tabs. Videos with unknown
progress stay bright.

The filter starts off. While enabled, it saves video IDs and the highest
observed percentage in local extension storage, shared across YouTube accounts
in the same browser profile. It skips private windows and makes no extra
requests. Unchecking the box pauses tracking. To erase these records, open
**How it works** and choose **Turn off and clear saved progress**.

### Choose the language of chart titles

The popup's **Chart titles** setting defaults to **Match YouTube**. It uses
the YouTube page language, then your browser language if the page has none.
You can also select a language such as **German**. **Interface language**
controls the extension's menus separately.

The chart initially shows titles from the English scoring data. While open,
it requests localized channel pages from YouTube as needed and matches titles
by video ID. Missing titles keep the original label. Recent results are cached
in the current tab. Choosing English skips these extra requests. The title
language never changes view counts, publication dates or scores.

Run `node test/history.js` and `node test/progress.js` for offline checks and
`node test/check.js` for parsing, scoring and live YouTube checks.

## Known limits

- YouTube hands out rounded view counts ("1.2M views"), so the score is an
  approximate ratio rather than an exact one.
- Videos under 7 days old have not gathered their views yet and score lower than
  they deserve. The dot next to the badge marks them.
- The baseline is the channel's last N videos, not its whole history. On a
  growing channel an old video scores higher than it should.
- Members-only videos never expose their view counts, so they neither join a
  baseline nor get a score.
- With fewer than 3 videos left in the pool no score is computed and no badge
  appears.
- InnerTube is an unofficial interface. If YouTube renames its fields the badges
  disappear; the page itself keeps working.

## License

GPL-3.0-only. See [LICENSE](LICENSE).
