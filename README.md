# Spelling Bee practice app

A phone app for practising spelling bee words. A picture appears, and the child spells the word by tapping letter tiles. It works fully offline once it has been opened one time, and it can be added to the home screen like a normal app.

**Live app:** https://vinayakj009.github.io/spelling-bee/

## How it works

- **Letter tiles.** One empty box per letter. Tap a tile to fill the next box (tiles can be tapped again, so DRESS shows D R E S and you tap S twice), tap a filled box to send the letter back, or use Undo and Clear. The answer is checked when every box is full.
- **Right:** green boxes and a little celebration. **Wrong:** wrong letters turn red, the right spelling is shown and read out, then one more try with the tiles shuffled. A second miss moves on.
- **50 levels** that get harder a little at a time. The level changes by itself: up after 8 of the last 10 words are right first time, down (gently) after 5 misses in 10. Levels 10, 20, 30, 40 and 50 get a special celebration with horns, and the level-up screen says what changed.

  | Levels | Longest word | Trick letters | Hidden word length | Time per word |
  |---|---|---|---|---|
  | 1–4 | 4 letters | none | none | 5:00 → 4:45 |
  | 5–12 | 5, then 6 letters (one more every 4 levels) | from level 7: 1, then 1 more every 2 levels | none | 4:45 → 4:00 |
  | 13–28 | 7, 8, 9, then 10 letters | 4 → 11 | from level 21: 4% → 32% of words | 4:00 → 2:45 |
  | 29–45 | all words | 12 → 20 | 36% → 100% of words | 2:45 → 1:30 |
  | 46–50 | all words | every letter A to Z | every word | 1:15 → 1:00 |

  Each level's settings come from one formula in `docs/app.js` (`levelSpec`). Examples:

  | Level | Longest word | Trick letters | Hidden length | Time per word |
  |---|---|---|---|---|
  | 1 | 4 letters | none | 0% | 5:00 |
  | 5 | 5 letters | none | 0% | 4:45 |
  | 10 | 6 letters | 2 | 0% | 4:15 |
  | 20 | 8 letters | 7 | 0% | 3:30 |
  | 30 | all words | 12 | 40% | 2:45 |
  | 40 | all words | 17 | 80% | 1:45 |
  | 50 | all words | A to Z | 100% | 1:00 |

  **A to Z levels unlock at 70%:** the automatic step from level 45 to 46 only happens when every word in the list has been tried and each one is right first time at least 70% of the time (per word, the same numbers as the stats table). Until then the child stays at 45, sees an "Almost there!" message (at most once per 10 words) with how many words are left, and about 3 in 4 words at level 45 come from the words still below 70%. Once at 46 or above there is no further check; dropping below 46 brings the check back. A grown-up can still set any level in settings, and the stats screen shows "A to Z levels: N of 129 words at 70% or higher".

  **Easier words mixed in:** from level 10, about 1 word in 5 is a short word (up to 5 letters) shown with the tiles of a level 15 lower and its letter boxes, for a quick win. It keeps the current level's timer and counts like any other word.

  When the word length is hidden, the child adds letters one by one and taps **✓ Done** to check.

  Progress saved with the old 5 levels is moved over once: 1 → 1, 2 → 5, 3 → 12, 4 → 30, 5 → 46.

- **Missed words come back more often.** Each word sits in one of 5 boxes. A right first try moves it up a box, a miss sends it back to box 1, and low boxes are picked more often. A word missed today comes back again after 2 to 4 other words. New words come in about 5 at a time.
- **Streak:** 🔥 shows how many words in a row were right first time. Horns play at 2, 4, 8, 16 and 32 in a row.
- **Practice time:** set it on the home screen (5 to 60 minutes, 20 by default). The clock runs only while the play screen is showing: it pauses on the home screen, behind any popup, and when the app is in the background. The practice is saved on the phone every second, so if the app is closed or reloaded, opening it again asks **Continue your practice?** (a practice older than 12 hours is dropped). A practice is only remembered once it has really started (at least one word answered or 15 seconds played), and choosing **Start a new practice** or finishing a practice forgets the old one. Coming back from the background shows a **Paused** popup first. When the time is up, the current word finishes, then a summary appears.
- **No accidental exits:** the 🏠 button and the phone's back button both ask **Stop practising?** first, with **Keep playing** as the big button. **Stop** goes home and keeps the practice (the button shows **Continue ▶** and the time left). Changing the practice time while a practice is under way also asks first.
- The word timer pauses when the app is in the background. Progress is saved on the phone.
- 🔊 says the word using the phone's own voice.

- **Home screen** shows today's practice ("Today: 23 min practised · 41 words") and the spelling bee date with a countdown ("Spelling bee: Sat 12 Dec · 14 days to go"), or "Practising for fun" when there is no date.
- **First-run setup:** the first time the app is opened it asks two things: is there a spelling bee coming up (pick the date, or "Just practising"), and how long each practice should be. "Run setup again" is at the bottom of grown-up settings.

**Grown-up settings:** on the home screen, tap the ⚙️ button in the top-right corner (or press and hold the bee for 1.5 seconds). You can set the level, turn on "say each new word", see the most-missed words, and reset progress.

**Spelling bee date:** set or clear it in grown-up settings ("Just practising (no date)").

**Practice history:** the Words & stats screen has a "Last 30 days" bar chart of minutes practised per day (tap a bar for that day's minutes and words), with the total for 30 days, the average on days played, and the daily streak. Time counts only while actually playing: not on the home screen, behind a popup, or in the background. Days older than 60 days are dropped.

**Words & stats:** in grown-up settings, tap **📊 Words, stats & practice time**. This screen shows:
- every word in the game, with how many times it was asked, how many times it was right first time, and the accuracy % (sort A–Z, by "needs practice", or by most asked);
- the practice time control;
- an **Install app** button (Chrome on Android or a computer; on iPhone it explains Share → Add to Home Screen);
- a **Reset stats** button (clears the word counts and streak, keeps the level and practice schedule);
- what each level changes.

## Install on a phone

1. Open the live app link in Chrome (Android) or Safari (iPhone) while online.
2. Android: menu ⋮ → **Add to Home screen** / **Install app**. iPhone: Share → **Add to Home Screen**.
3. Open it once from the home screen. It's now saved for offline use (grown-up settings → About shows "Ready to use offline").

## Changing the words

Words come from the Google Sheet "Somah dictation words", copied into `data/words.csv`.

1. Update `data/words.csv` (or run `node scripts/build.mjs --fetch` if the sheet is shared as "anyone with the link can view").
2. For each new word, add a picture at `docs/pics/<word>.svg` (lowercase). A word with no picture still works: the app shows 👂 and reads the word aloud.
3. Run `node scripts/build.mjs`. It rebuilds `docs/words.js` and the offline file list in `docs/sw.js`.
4. Commit and push. Phones pick up the new version the next time the app is opened online.

Always run the build script after changing anything in `docs/`, otherwise phones keep the old cached version.

## Hosting

GitHub Pages serves the `docs/` folder over HTTPS (Settings → Pages → Deploy from a branch → `main`, folder `/docs`).

To host it yourself instead, `docs/` is a plain static site: point any web server at it, or run `node server.js` (no dependencies; set `PORT`, `CERT` and `KEY` for HTTPS). Offline mode needs HTTPS with a certificate the phone trusts.

## Credits

Pictures: [OpenMoji](https://openmoji.org), the open-source emoji project, licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). A few pictures (tank, grass, bench, seahorse, eraser, duster, marker, table, sugar, jackfruit, biscuit, over, under, near, behind) were drawn for this app.
