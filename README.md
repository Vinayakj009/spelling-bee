# Spelling Bee practice app

A phone app for practising spelling bee words. A picture appears, and the child spells the word by tapping letter tiles. It works fully offline once it has been opened one time, and it can be added to the home screen like a normal app.

**Live app:** https://vinayakj009.github.io/spelling-bee/

## How it works

- **Letter tiles.** One empty box per letter. Tap a tile to fill the next box (tiles can be tapped again, so DRESS shows D R E S and you tap S twice), tap a filled box to send the letter back, or use Undo and Clear. The answer is checked when every box is full.
- **Right:** green boxes and a little celebration. **Wrong:** wrong letters turn red, the right spelling is shown and read out, then one more try with the tiles shuffled. A second miss moves on.
- **Levels** change by themselves: up after 8 of the last 10 words are right first time, down (gently) after 5 misses in 10.

  | Level | Words | Tiles | Time per word |
  |---|---|---|---|
  | 1 | 4 letters | only the word's letters, once each | 5 min |
  | 2 | up to 5 letters | only the word's letters, once each | 4 min |
  | 3 | up to 6 letters | + 2 trick letters | 3 min |
  | 4 | all words | + 4 trick letters | 2 min |
  | 5 | all words | every letter A to Z | 1 min |

  From Level 4, some words don't show how many letters they have (half the words at Level 4, all at Level 5). He adds letters one by one and taps **✓ Done** to check.

- **Missed words come back more often.** Each word sits in one of 5 boxes. A right first try moves it up a box, a miss sends it back to box 1, and low boxes are picked more often. A word missed today comes back again after 2 to 4 other words. New words come in about 5 at a time.
- **Streak:** 🔥 shows how many words in a row were right first time. Horns play at 2, 4, 8, 16 and 32 in a row.
- **Practice time:** set it on the home screen (5 to 60 minutes, 20 by default). The clock runs while he plays, pauses on the home screen or when the phone is locked, and ends the practice after the current word with a summary.
- The word timer pauses when the app is in the background. Progress is saved on the phone.
- 🔊 says the word using the phone's own voice.

**Grown-up settings:** on the home screen, tap the ⚙️ button in the top-right corner (or press and hold the bee for 1.5 seconds). You can set the level, turn on "say each new word", see the most-missed words, and reset progress.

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
