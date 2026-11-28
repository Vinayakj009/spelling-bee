/* Spelling Bee practice app. Plain JavaScript, no build step, works offline. */
(() => {
  'use strict';

  // ---------- Config ----------
  // 50 levels. Each level's settings come from levelSpec(n); nothing is hand-written per level.
  const MAX_LEVEL = 50;
  const ALL_WORDS = 99;
  const EASY_FROM = 10;     // from this level, about 1 word in 5 is an easier one
  const EASY_SHARE = 0.2;
  const EASY_MAX_LEN = 5;   // easier words have up to 5 letters...
  const EASY_DROP = 15;     // ...and use the tiles and boxes of a level this much lower
  // The A-to-Z levels (46+) unlock by themselves only when every word is at 70% or higher.
  const GATE_LEVEL = 46;
  const GATE_ACC = 0.7;
  const GATE_BIAS = 0.75; // at level 45, about 3 in 4 words come from the words still below 70%
  const GATE_POPUP_GAP = 10; // the "Almost there" popup shows at most once per 10 words
  function gateBlockers() {
    return WORDS.filter((o) => {
      const st = S.stats[o.w];
      const tries = st ? st.right + st.miss : 0;
      return !tries || st.right / tries < GATE_ACC;
    });
  }
  function levelSpec(n) {
    n = Math.min(MAX_LEVEL, Math.max(1, Math.round(n) || 1));
    // Longest word: 4 letters for levels 1-4, then one more letter every 4 levels; all words from level 29.
    const maxLen = n >= 29 ? ALL_WORDS : 4 + Math.floor((n - 1) / 4);
    // Trick letters: none up to level 6, then floor((n - 5) / 2); the full A-Z from level 46.
    const traps = n >= 46 ? 'az' : n <= 6 ? 0 : Math.floor((n - 5) / 2);
    // Time per word: 5:00 at level 1 down to 1:00 at level 50, rounded to 15 seconds.
    const secs = Math.round((300 - ((n - 1) * 240) / (MAX_LEVEL - 1)) / 15) * 15;
    // Share of words that hide their length: 0 up to level 20, rising to all words at 45.
    const hideLen = n <= 20 ? 0 : n >= 45 ? 1 : (n - 20) / 25;
    const easyMix = n >= EASY_FROM ? EASY_SHARE : 0;
    return { n, maxLen, traps, secs, hideLen, easyMix };
  }
  const MAX_FREE = 14; // most letters allowed when the length is hidden
  const WINDOW = 10, UP_AT = 8, DOWN_AT = 5;
  const BOX_WEIGHT = [0, 5, 4, 3, 2, 1];
  const NEW_BATCH = 5;
  const OLD_BEE_DATE = '2026-12-12'; // the date the app used to have built in; kept for existing users
  const HISTORY_DAYS = 60;           // daily practice history older than this is dropped
  const STORE = 'spellingbee.v1';
  const LOOKALIKE = {
    A: 'EO', B: 'DP', C: 'KS', D: 'BP', E: 'AI', F: 'TV', G: 'JQ', H: 'NM', I: 'LJ', J: 'GI', K: 'CX', L: 'IT', M: 'NW',
    N: 'MH', O: 'UQ', P: 'BQ', Q: 'GO', R: 'NP', S: 'CZ', T: 'FL', U: 'OV', V: 'WU', W: 'VM', X: 'KZ', Y: 'IV', Z: 'SX',
  };
  const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

  const WORDS = (window.WORDS || []).map((o) => ({ ...o, up: o.w.toUpperCase() }));
  const byWord = Object.fromEntries(WORDS.map((o) => [o.w, o]));

  // ---------- Saved progress ----------
  const SCHEMA = 2; // 2 = 50 levels
  const OLD_LEVEL_MAP = { 1: 1, 2: 5, 3: 12, 4: 30, 5: 46 }; // from the old 5 levels
  const defaults = () => ({ v: SCHEMA, level: 1, recent: [], boxes: {}, stats: {}, streak: 0, bestStreak: 0, settings: { autoSpeak: false, sound: true, sessionMin: 20, beeDate: null }, today: { date: '', words: 0 }, dailySecs: {}, dailyWords: {}, onboarded: false });
  let S = load();
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE));
      if (s && typeof s === 'object') {
        // Old saves (no schema version) used 5 levels: move them onto the 50-level scale once.
        if (!s.v) {
          s.level = OLD_LEVEL_MAP[s.level] || 1; s.recent = []; s.v = SCHEMA;
          try { localStorage.setItem(STORE, JSON.stringify(s)); } catch (e) { /* ignore */ }
        }
        // Saves from before the first-run setup existed: skip the setup and keep the old bee date.
        if (s.onboarded === undefined) {
          s.onboarded = true;
          s.settings = s.settings || {};
          if (s.settings.beeDate === undefined) s.settings.beeDate = OLD_BEE_DATE;
          try { localStorage.setItem(STORE, JSON.stringify(s)); } catch (e) { /* ignore */ }
        }
        return { ...defaults(), ...s, settings: { ...defaults().settings, ...(s.settings || {}) } };
      }
    } catch (e) { /* ignore */ }
    return defaults();
  }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) { /* ignore */ } }

  // ---------- Helpers ----------
  const $ = (id) => document.getElementById(id);
  const rand = (n) => Math.floor(Math.random() * n);
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // Local calendar date as YYYY-MM-DD (not UTC, so a day starts at local midnight).
  const dayKey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const todayKey = () => dayKey(new Date());
  const keyToDate = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const shortDate = (d) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const mins = (secs) => Math.round(secs / 60);
  const fmt = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // The phone's back button: the app keeps one extra "guard" history entry, so "back" lands on our
  // popstate handler instead of closing the app. We never call history.back() ourselves (it is
  // asynchronous and could race with taps); the guard is only removed by the back button itself.
  var navPushed = false;
  function pushNav() { if (!navPushed) { history.pushState({ sb: 1 }, ''); navPushed = true; } }
  function show(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
    if (id !== 'home') pushNav();
  }

  // ---------- Sound (generated, no files) ----------
  let actx = null;
  function tone(freq, start, dur, type = 'sine', vol = 0.18) {
    if (!S.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const t = actx.currentTime + start;
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(actx.destination);
      o.start(t); o.stop(t + dur + 0.05);
    } catch (e) { /* no audio */ }
  }
  // Brass-like note for the streak horns.
  function horn(freq, start, dur) {
    if (!S.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const t = actx.currentTime + start;
      const f = actx.createBiquadFilter(), g = actx.createGain();
      f.type = 'lowpass'; f.frequency.setValueAtTime(600, t); f.frequency.linearRampToValueAtTime(2600, t + 0.08);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.05);
      g.gain.setValueAtTime(0.16, t + dur - 0.08); g.gain.linearRampToValueAtTime(0, t + dur);
      f.connect(g).connect(actx.destination);
      [1, 1.005, 0.5].forEach((m) => {
        const o = actx.createOscillator();
        o.type = 'sawtooth'; o.frequency.value = freq * m;
        o.connect(f); o.start(t); o.stop(t + dur + 0.05);
      });
    } catch (e) { /* no audio */ }
  }
  const sfx = {
    horns: () => [[392, 0, 0.18], [392, 0.2, 0.18], [523, 0.4, 0.3], [659, 0.72, 0.3], [784, 1.04, 0.7]].forEach(([f, st, d]) => horn(f, st, d)),
    tap: () => tone(660, 0, 0.08, 'triangle', 0.12),
    back: () => tone(420, 0, 0.08, 'triangle', 0.1),
    right: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.25)),
    wrong: () => { tone(300, 0, 0.25, 'sine', 0.15); tone(240, 0.18, 0.35, 'sine', 0.15); },
    level: () => [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.3, 'triangle')),
    tick: () => tone(880, 0, 0.05, 'square', 0.04),
  };

  // ---------- Speech (phone's built-in voice) ----------
  let voice = null;
  function pickVoice() {
    if (!('speechSynthesis' in window)) return;
    const vs = speechSynthesis.getVoices();
    voice = vs.find((v) => /en[-_]IN/i.test(v.lang)) || vs.find((v) => /en[-_]GB/i.test(v.lang)) || vs.find((v) => /^en/i.test(v.lang)) || null;
  }
  if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function say(text, rate = 0.8) {
    if (!('speechSynthesis' in window)) return Promise.resolve();
    return new Promise((resolve) => {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      if (voice) u.voice = voice;
      u.lang = voice ? voice.lang : 'en-IN';
      u.rate = rate;
      u.onend = u.onerror = () => resolve();
      speechSynthesis.speak(u);
      setTimeout(resolve, 6000);
    });
  }

  // ---------- Choosing the next word (Leitner boxes) ----------
  const session = { count: 0, last: null, again: [] };
  const poolFor = (maxLen) => WORDS.filter((o) => o.up.length <= maxLen);

  // Returns { o, easy }. easy = one of the easier words mixed in from level 10.
  function nextWord() {
    session.count++;
    // A word missed in this session comes back after 2 to 4 other words.
    const due = session.again.findIndex((a) => a.at <= session.count && a.w !== session.last);
    if (due >= 0) return { o: byWord[session.again.splice(due, 1)[0].w], easy: false };

    const spec = levelSpec(S.level);
    // Just below the A-to-Z levels, mostly practise the words that are holding the gate.
    if (S.level === GATE_LEVEL - 1 && Math.random() < GATE_BIAS) {
      const blockers = gateBlockers().filter((o) => o.up.length <= spec.maxLen);
      if (blockers.length && blockers.some((o) => o.w !== session.last)) return { o: pickFrom(blockers), easy: false, gate: true };
    }
    const easy = Math.random() < spec.easyMix;
    return { o: pickFrom(poolFor(easy ? Math.min(EASY_MAX_LEN, spec.maxLen) : spec.maxLen)), easy };
  }

  // Leitner pick from a pool of words.
  function pickFrom(pool) {
    // Bring in new words a few at a time, while fewer than NEW_BATCH are still being learned.
    const learning = pool.filter((o) => S.boxes[o.w] === 1).length;
    const unseen = shuffle(pool.filter((o) => !S.boxes[o.w]));
    for (let i = 0; i < NEW_BATCH - learning && i < unseen.length; i++) S.boxes[unseen[i].w] = 1;

    let cands = pool.filter((o) => S.boxes[o.w] && o.w !== session.last);
    if (!cands.length) cands = pool.filter((o) => o.w !== session.last);
    const total = cands.reduce((t, o) => t + BOX_WEIGHT[S.boxes[o.w] || 1], 0);
    let r = Math.random() * total;
    for (const o of cands) { r -= BOX_WEIGHT[S.boxes[o.w] || 1]; if (r <= 0) return o; }
    return cands[cands.length - 1];
  }

  // Called once per word, with the result of the first try.
  function record(w, firstTryRight) {
    const st = (S.stats[w] = S.stats[w] || { right: 0, miss: 0 });
    if (firstTryRight) {
      st.right++; S.boxes[w] = Math.min(5, (S.boxes[w] || 1) + 1);
      S.streak++;
      S.bestStreak = Math.max(S.bestStreak, S.streak);
      if (P) P.best = Math.max(P.best, S.streak);
    } else {
      S.streak = 0;
      st.miss++; S.boxes[w] = 1;
      session.again = session.again.filter((a) => a.w !== w);
      session.again.push({ w, at: session.count + 3 + rand(3) });
    }
    if (S.today.date !== todayKey()) S.today = { date: todayKey(), words: 0 };
    S.today.words++;
    S.dailyWords[todayKey()] = (S.dailyWords[todayKey()] || 0) + 1;
    if (P) P.words++;
    renderStreak();
    S.recent.push(!!firstTryRight);
    if (S.recent.length > WINDOW) S.recent.shift();
    save();
  }

  function levelChange() {
    const rights = S.recent.filter(Boolean).length;
    const misses = S.recent.length - rights;
    if (rights >= UP_AT && S.level < MAX_LEVEL) return S.level === GATE_LEVEL - 1 && gateBlockers().length ? 'gate' : +1;
    if (misses >= DOWN_AT && S.level > 1) return -1;
    return 0;
  }

  // ---------- Tiles ----------
  // One tile per distinct letter; tiles never run out, so DRESS shows D R E S and S is tapped twice.
  function buildTiles(up, lvl) {
    const traps = levelSpec(lvl).traps;
    if (traps === 'az') return ALPHABET.map((l) => ({ l }));
    const letters = [...new Set(up.split(''))];
    const extra = [];
    if (traps) {
      const inWord = new Set(letters);
      const like = shuffle([...new Set(letters.flatMap((l) => (LOOKALIKE[l] || '').split('')))].filter((l) => !inWord.has(l)));
      const other = shuffle(ALPHABET.filter((l) => !inWord.has(l) && !like.includes(l)));
      extra.push(...[...like, ...other].slice(0, traps));
    }
    const inOrder = letters.join('');
    let tiles;
    let guard = 0;
    do { tiles = shuffle([...letters, ...extra]); } while (tiles.join('').startsWith(inOrder) && ++guard < 20);
    return tiles.map((l) => ({ l }));
  }

  // ---------- Round state ----------
  let R = null; // current round

  function startRound() {
    const { o, easy } = nextWord();
    session.last = o.w;
    const spec = levelSpec(S.level);
    // An easier word uses the tiles and boxes of a lower level, but this level's timer.
    const tileLvl = easy ? Math.max(1, S.level - EASY_DROP) : S.level;
    R = {
      o, up: o.up, lvl: S.level, tileLvl, easy, attempt: 1, locked: false, recorded: false,
      hidden: !easy && Math.random() < spec.hideLen, // easier words always show their boxes
      tiles: buildTiles(o.up, tileLvl), slots: [], history: [],
      limit: spec.secs * 1000, elapsed: 0, lastTick: performance.now(), lastSec: null,
    };
    R.slots = emptySlots();
    renderPicture();
    renderAll();
    setMessage(R.hidden ? 'Tap ✓ Done when ready' : '');
    $('levelBadge').textContent = 'L' + S.level;
    if (S.settings.autoSpeak || !o.pic) setTimeout(() => say(o.w), 300);
  }

  function renderPicture() {
    const pic = $('picture');
    pic.innerHTML = '';
    if (R.o.pic) {
      const img = new Image();
      img.src = R.o.pic; img.alt = '';
      pic.appendChild(img);
    } else {
      pic.innerHTML = '<div class="no-pic">👂</div>';
    }
  }

  const emptySlots = () => (R.hidden ? [] : Array(R.up.length).fill(null));
  function renderAll() {
    renderSlots(); renderTiles();
    const done = $('doneBtn');
    done.hidden = !R.hidden;
    done.disabled = !R.slots.length || R.locked;
  }

  function renderSlots(marks) {
    const el = $('slots');
    el.innerHTML = '';
    el.classList.toggle('free', R.hidden);
    R.slots.forEach((s, i) => {
      const d = document.createElement('button');
      d.className = 'slot' + (s ? ' filled' : '') + (marks ? ' ' + marks[i] : '');
      d.textContent = s ? s.l : '';
      d.setAttribute('aria-label', s ? 'Letter ' + s.l : 'Empty');
      d.onclick = () => tapSlot(i);
      el.appendChild(d);
    });
    // Length hidden: show one open box for the next letter.
    if (R.hidden && !marks && R.slots.length < MAX_FREE) {
      const d = document.createElement('div');
      d.className = 'slot next';
      el.appendChild(d);
    }
  }

  function renderTiles() {
    const el = $('tiles');
    const n = R.tiles.length;
    const cols = n > 16 ? 6 : n > 12 ? 5 : n > 8 ? Math.ceil(n / 3) : Math.min(4, n) || 4;
    const gap = 8;
    const avail = Math.min(document.documentElement.clientWidth - 32, 480);
    const size = Math.floor(Math.min(76, (avail - gap * (cols - 1)) / cols));
    el.style.gridTemplateColumns = `repeat(${cols}, ${size}px)`;
    el.innerHTML = '';
    R.tiles.forEach((t, i) => {
      const b = document.createElement('button');
      b.className = 'tile';
      b.textContent = t.l;
      b.setAttribute('aria-label', 'Letter ' + t.l);
      b.onclick = () => tapTile(i);
      el.appendChild(b);
    });
  }

  function setMessage(text, cls = '') {
    const m = $('message');
    m.textContent = text;
    m.className = 'message ' + cls;
  }

  // ---------- Interaction ----------
  function tapTile(i) {
    if (!R || R.locked) return;
    const t = R.tiles[i];
    if (R.hidden) {
      if (R.slots.length >= MAX_FREE) return;
      R.slots.push({ l: t.l, tile: i });
      sfx.tap();
      renderAll();
      return;
    }
    const slot = R.slots.findIndex((s) => !s);
    if (slot < 0) return;
    R.slots[slot] = { l: t.l, tile: i };
    R.history.push(slot);
    sfx.tap();
    renderAll();
    if (R.slots.every(Boolean)) check();
  }

  function freeSlot(i) {
    const s = R.slots[i];
    if (!s) return;
    if (R.hidden) { R.slots.splice(i, 1); return; }
    R.slots[i] = null;
    R.history = R.history.filter((h) => h !== i);
  }

  function tapSlot(i) {
    if (!R || R.locked || !R.slots[i]) return;
    freeSlot(i); sfx.back(); renderAll();
  }
  function undo() {
    if (!R || R.locked) return;
    if (R.hidden) { if (!R.slots.length) return; R.slots.pop(); }
    else { if (!R.history.length) return; freeSlot(R.history[R.history.length - 1]); }
    sfx.back(); renderAll();
  }
  function clearAll() {
    if (!R || R.locked) return;
    R.slots = emptySlots(); R.history = []; sfx.back(); renderAll();
  }

  function done() {
    if (!R || R.locked || !R.hidden || !R.slots.length) return;
    check();
  }

  async function check() {
    R.locked = true;
    $('doneBtn').disabled = true;
    const answer = R.slots.map((s) => s.l).join('');
    const round = R;
    if (answer === R.up) {
      if (!R.recorded) { record(R.o.w, R.attempt === 1); R.recorded = true; }
      renderSlots(R.slots.map(() => 'right'));
      // Streak of 2, 4, 8, 16 ... in a row: horns!
      const st = S.streak;
      const doubled = R.attempt === 1 && st >= 2 && (st & (st - 1)) === 0;
      if (doubled) { sfx.horns(); celebrate(true); $('streak').classList.add('boom'); setTimeout(() => $('streak').classList.remove('boom'), 1500); }
      else { sfx.right(); celebrate(); }
      setMessage(doubled ? `🎺 ${st} in a row! 🎺` : R.attempt === 1 ? pick(['Great job!', 'Super!', 'You got it!', 'Well done!', 'Amazing!']) : 'Yes! Well done!', 'good');
      await sleep(doubled ? 2200 : 1600);
      if (round === R) finishWord();
      return;
    }
    // Wrong
    // Too few letters: show the missing boxes in red too.
    const shown = R.slots;
    if (R.hidden && R.slots.length < R.up.length) R.slots = R.slots.concat(Array(R.up.length - R.slots.length).fill({ l: '', tile: -1 }));
    renderSlots(R.slots.map((s, i) => (s.l && s.l === R.up[i] ? 'right' : 'wrong')));
    R.slots = shown;
    sfx.wrong();
    setMessage('Not quite…', 'oops');
    if (!R.recorded) { record(R.o.w, false); R.recorded = true; }
    await sleep(1200);
    if (round !== R) return;
    await reveal();
    if (round !== R) return;
    if (R.attempt === 1) {
      R.attempt = 2;
      R.tiles = buildTiles(R.up, R.tileLvl);
      R.slots = emptySlots();
      R.history = [];
      R.locked = false;
      R.lastTick = performance.now();
      setMessage(R.hidden ? 'Try again! Then tap ✓ Done' : 'Try again!', '');
      renderAll();
    } else {
      finishWord();
    }
  }

  // Show the right spelling for about 3 seconds, and spell it aloud.
  async function reveal() {
    R.paused = true;
    const old = R.slots;
    R.slots = R.up.split('').map((l) => ({ l, tile: -1 }));
    renderSlots(R.slots.map(() => 'reveal'));
    setMessage('It is spelled like this:', '');
    const spoken = say(R.o.w + '. ' + R.up.split('').join(', ') + '.', 0.75);
    await Promise.all([sleep(3200), spoken]);
    R.slots = old;
    R.paused = false;
    R.lastTick = performance.now();
  }

  async function timeUp() {
    if (R.locked) return;
    R.locked = true;
    setMessage("Time's up!", 'oops');
    sfx.wrong();
    if (!R.recorded) { record(R.o.w, false); R.recorded = true; }
    const round = R;
    await sleep(900);
    if (round !== R) return;
    await reveal();
    if (round === R) finishWord();
  }

  function finishWord() {
    if (P && P.left <= 0) { sessionDone(); return; }
    const change = levelChange();
    if (change === 'gate') {
      // Ready for level 46 but not every word is at 70% yet: stay, start a fresh 10-word window.
      S.recent = [];
      save();
      if (session.count - (session.gateShownAt ?? -Infinity) >= GATE_POPUP_GAP) { session.gateShownAt = session.count; showGate(); }
      else startRound();
      return;
    }
    if (change) {
      S.level += change;
      S.recent = [];
      save();
      showLevelChange(change);
    } else {
      startRound();
    }
  }

  const mmss = (secs) => Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0');
  const trapText = (t) => (t === 'az' ? 'all 26 letters A to Z' : t ? `${t} trick letter${t > 1 ? 's' : ''}` : 'no trick letters');

  // What got harder going from level a to level b (b = a + 1).
  function levelNews(a, b) {
    const A = levelSpec(a), B = levelSpec(b), news = [];
    if (B.maxLen !== A.maxLen) news.push(B.maxLen >= ALL_WORDS ? 'All the words now' : `Words up to ${B.maxLen} letters now`);
    if (B.traps !== A.traps) {
      if (B.traps === 'az') news.push('Every letter A to Z now');
      else if (!A.traps) news.push(`${B.traps} trick letter${B.traps > 1 ? 's' : ''} now`);
      else { const d = B.traps - A.traps; news.push(`${d} more trick letter${d > 1 ? 's' : ''}`); }
    }
    if (B.hideLen !== A.hideLen) {
      news.push(!A.hideLen ? 'Some words hide how long they are'
        : B.hideLen >= 1 ? 'No word shows how long it is now'
        : `${Math.round(B.hideLen * 100)}% of words hide how long they are`);
    }
    if (B.easyMix && !A.easyMix) news.push('Some easier words mixed in');
    if (B.secs !== A.secs) news.push(`${mmss(B.secs)} per word`);
    return news.length ? news.join('. ') + '.' : 'Keep going!';
  }

  function showGate() {
    R = null;
    overlayMode = 'level';
    const n = gateBlockers().length;
    $('levelOverlay').classList.remove('big');
    $('lvlEmoji').textContent = '🔒';
    $('lvlTitle').textContent = 'Almost there!';
    $('lvlText').textContent = `To unlock the A to Z levels, get every word to 70%. ${n} word${n === 1 ? '' : 's'} to go.`;
    $('levelOverlay').classList.add('active');
    sfx.level();
  }

  function showLevelChange(change) {
    R = null;
    overlayMode = 'level';
    const up = change > 0;
    const big = up && S.level % 10 === 0; // Level 10, 20, 30, 40, 50
    $('lvlEmoji').textContent = big ? '🎺🏆🎺' : up ? '🏆' : '🌈';
    $('lvlTitle').textContent = big ? `Level ${S.level}!` : up ? 'Level up!' : "Let's practise!";
    $('lvlText').textContent = up
      ? `You are now on Level ${S.level} of ${MAX_LEVEL}. ${levelNews(S.level - 1, S.level)}`
      : `Let's do some Level ${S.level} words for a while. You're doing great!`;
    $('levelOverlay').classList.toggle('big', big);
    $('levelOverlay').classList.add('active');
    if (big) { sfx.horns(); say(`Level ${S.level}! Amazing!`); }
    else if (up) { sfx.level(); say('Level up!'); }
  }

  const pick = (a) => a[rand(a.length)];
  function celebrate(big) {
    const b = $('burst');
    b.innerHTML = '';
    const bits = big ? ['🎺', '🎉', '🔥', '⭐', '🏆'] : ['⭐', '🌟', '✨', '🎉', '🐝', '💛'];
    const n = big ? 24 : 14;
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span');
      const ang = (Math.PI * 2 * i) / n;
      const dist = 110 + rand(60);
      s.textContent = pick(bits);
      s.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
      s.style.setProperty('--dy', Math.sin(ang) * dist + 'px');
      s.style.setProperty('--rot', rand(360) - 180 + 'deg');
      b.appendChild(s);
    }
    setTimeout(() => (b.innerHTML = ''), 1200);
  }

  // ---------- Timer (pauses when the app is hidden) ----------
  let lastFrame = performance.now();
  let activeMs = 0, unsavedSecs = 0;
  function pruneHistory() {
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - HISTORY_DAYS);
    const c = dayKey(cutoff);
    for (const m of [S.dailySecs, S.dailyWords]) for (const k of Object.keys(m)) if (k < c) delete m[k];
  }
  function tick() {
    requestAnimationFrame(tick);
    const now = performance.now();
    const dt = now - lastFrame;
    lastFrame = now;
    // Daily practice time: counts only while actually playing (play screen showing, app visible, no popup).
    if ($('play').classList.contains('active') && !document.hidden && !$('levelOverlay').classList.contains('active') && !askOpen()) {
      activeMs += Math.min(dt, 1000);
      if (activeMs >= 1000) {
        const whole = Math.floor(activeMs / 1000);
        activeMs -= whole * 1000;
        const k = todayKey();
        S.dailySecs[k] = (S.dailySecs[k] || 0) + whole;
        if ((unsavedSecs += whole) >= 5) { unsavedSecs = 0; save(); }
      }
    }
    // Practice session clock: runs while on the play screen and the app is visible.
    if (P && P.left > 0 && $('play').classList.contains('active') && !document.hidden && !$('levelOverlay').classList.contains('active') && !askOpen()) {
      P.left -= Math.min(dt, 1000);
      const t = fmt(P.left);
      if (t !== P.shown) { $('sessionText').textContent = t; P.shown = t; }
      if (P.left <= 0) { P.left = 0; $('sessionText').textContent = '0:00'; if (!R) sessionDone(); }
    }
    if (!R || !$('play').classList.contains('active')) return;
    if (!R.locked && !R.paused && !askOpen() && !document.hidden) R.elapsed += now - R.lastTick;
    R.lastTick = now;
    const left = R.limit - R.elapsed;
    const frac = Math.max(0, left / R.limit);
    const bar = $('timerBar');
    bar.style.width = frac * 100 + '%';
    bar.classList.toggle('low', frac < 0.3 && frac >= 0.1);
    bar.classList.toggle('critical', frac < 0.1);
    const txt = fmt(left);
    if (txt !== R.lastSec) {
      $('timerText').textContent = txt;
      if (left < 10500 && left > 0 && !R.locked) sfx.tick();
      R.lastSec = txt;
    }
    if (left <= 0 && !R.locked) timeUp();
  }
  document.addEventListener('visibilitychange', () => {
    if (R) R.lastTick = performance.now();
    if (document.hidden) {
      if ('speechSynthesis' in window) speechSynthesis.cancel();
      savePractice();
      save();
    } else if ($('play').classList.contains('active') && R && !askOpen() && !$('levelOverlay').classList.contains('active')) {
      // Back from the background in the middle of a game: wait until the child is ready.
      ask({ emoji: '⏸️', title: 'Paused', text: P && P.left > 0 ? `${fmt(P.left)} left in this practice.` : 'Ready when you are.', yes: 'Continue ▶' });
    }
  });
  window.addEventListener('pagehide', () => savePractice());

  // ---------- Home ----------
  function renderHome() {
    $('homeLevel').textContent = S.level;
    // One star per 10 levels.
    const stars = Math.ceil(S.level / 10);
    $('homeStars').textContent = '★'.repeat(stars) + '☆'.repeat(5 - stars);
    $('statLearned').textContent = WORDS.filter((o) => (S.boxes[o.w] || 0) >= 3).length;
    $('statTotal').textContent = WORDS.length;
    const k = todayKey();
    const w = S.dailyWords[k] || 0;
    $('statToday').textContent = `Today: ${mins(S.dailySecs[k] || 0)} min practised · ${w} word${w === 1 ? '' : 's'}`;
    $('statCountdown').textContent = beeLine();
  }

  // "Spelling bee: Sat 12 Dec · 14 days to go", or "Practising for fun" when there is no date (or it has passed).
  function beeLine() {
    const b = S.settings.beeDate;
    if (!b) return 'Practising for fun 🐝';
    const d = keyToDate(b);
    const days = Math.round((d - keyToDate(todayKey())) / 86400000);
    if (days < 0) return 'Practising for fun 🐝';
    if (days === 0) return 'Spelling bee is today! Good luck! 🍀';
    if (days === 1) return `Spelling bee: ${shortDate(d)} · tomorrow! 🐝`;
    return `Spelling bee: ${shortDate(d)} · ${days} days to go 🐝`;
  }

  // ---------- Practice session (e.g. 20 minutes) ----------
  let P = null; // { left, total, words, best, startedAt }
  let overlayMode = 'level';

  // The practice is saved every second (and when the app is hidden or closed), so closing the app,
  // the phone's back button or a reload never loses it. localStorage, not sessionStorage: the
  // phone clears sessionStorage when the app is swiped away, which is exactly when it is needed.
  const PRACTICE_KEY = 'spellingbee.practice';
  const PRACTICE_MAX_AGE = 12 * 3600 * 1000; // older saved practices are dropped quietly
  const PRACTICE_MIN_PLAY = 15000;           // a practice counts as started after 1 word or 15 s of play
  // Real progress: at least one word answered, or at least 15 seconds of the clock used.
  function hasProgress(p) {
    if (!p || !(p.left > 0)) return false;
    const total = p.total || S.settings.sessionMin * 60000; // older saves have no total
    return p.words >= 1 || total - p.left >= PRACTICE_MIN_PLAY;
  }
  // The only place the saved copy is written. A practice without real progress is never stored
  // (and any older copy is deleted), so the 1-second ticker and the hide/close handlers can never
  // bring back a practice that was ended or replaced.
  function savePractice() {
    try {
      if (hasProgress(P)) {
        localStorage.setItem(PRACTICE_KEY, JSON.stringify({ left: Math.round(P.left), total: P.total, words: P.words, best: P.best, startedAt: P.startedAt, savedAt: Date.now() }));
      } else localStorage.removeItem(PRACTICE_KEY);
    } catch (e) { /* ignore */ }
  }
  function clearPractice() { P = null; savePractice(); }
  function loadPractice() {
    try {
      const p = JSON.parse(localStorage.getItem(PRACTICE_KEY) || 'null');
      if (!hasProgress(p) || !(Date.now() - p.savedAt < PRACTICE_MAX_AGE)) { localStorage.removeItem(PRACTICE_KEY); return null; }
      return p;
    } catch (e) { return null; }
  }
  setInterval(() => { if (P) savePractice(); }, 1000);

  function renderStreak() {
    $('streakNum').textContent = S.streak;
  }

  function renderSessionPick() {
    $('sessionMin').textContent = S.settings.sessionMin;
    $('startBtn').textContent = P && P.left > 0 ? 'Continue ▶' : 'Play ▶';
    $('sessionLeft').textContent = P && P.left > 0 ? `${fmt(P.left)} left in this practice` : '';
  }

  function startPlay() {
    if (!P || P.left <= 0) {
      const total = S.settings.sessionMin * 60000;
      P = { left: total, total, words: 0, best: S.streak, startedAt: Date.now(), shown: '' };
    }
    savePractice(); // a brand-new practice is not stored yet (no progress); this also deletes any old copy
    $('sessionText').textContent = fmt(P.left);
    renderStreak();
    show('play');
    startRound();
  }

  function sessionDone() {
    R = null;
    overlayMode = 'done';
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    $('lvlEmoji').textContent = '🎉';
    $('lvlTitle').textContent = 'Practice done!';
    $('lvlText').textContent = `${P.words} words in ${S.settings.sessionMin} minutes. Best streak: ${P.best} in a row. Time for a break!`;
    $('levelOverlay').classList.add('active');
    sfx.level();
    say('Practice done! Well done!');
    clearPractice();
  }

  function goHome() {
    R = null;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    renderHome();
    renderSessionPick();
    show('home');
    if (updateReady) applyUpdate();
  }

  // ---------- Settings (hold the bee for 1.5 s) ----------
  function renderSettings() {
    $('pickLevel').textContent = S.level;
    $('pickLevelInfo').textContent = levelSummary(S.level);
    $('gateNote').textContent = `Levels ${GATE_LEVEL} to ${MAX_LEVEL} unlock by themselves when every word is at 70% or higher (${WORDS.length - gateBlockers().length} of ${WORDS.length} now). You can still set any level here.`;
    $('beeDate').value = S.settings.beeDate || '';
    $('beeDateInfo').textContent = S.settings.beeDate ? beeLine() : 'No date set: just practising.';
    $('optSpeak').checked = S.settings.autoSpeak;
    $('optSound').checked = S.settings.sound;
    const hard = Object.entries(S.stats).filter(([, s]) => s.miss > 0)
      .sort((a, b) => b[1].miss - b[1].right / 2 - (a[1].miss - a[1].right / 2)).slice(0, 20);
    $('hardWords').innerHTML = hard.length
      ? hard.map(([w, s]) => `<span>${w} <b>✗${s.miss}</b> ✓${s.right}</span>`).join('')
      : '<p class="hint">No missed words yet.</p>';
    const counts = [0, 0, 0, 0, 0, 0];
    WORDS.forEach((o) => counts[S.boxes[o.w] || 0]++);
    $('boxSummary').textContent = `Not started: ${counts[0]} · Box 1: ${counts[1]} · Box 2: ${counts[2]} · Box 3: ${counts[3]} · Box 4: ${counts[4]} · Box 5 (known well): ${counts[5]}`;
    offlineStatus();
  }

  // ---------- Words & stats screen ----------
  let statsSort = 'az';
  const pct = (st) => (st && st.right + st.miss ? Math.round((100 * st.right) / (st.right + st.miss)) : null);

  // One line with the exact settings of level n.
  function levelSummary(n) {
    const L = levelSpec(n);
    const words = L.maxLen >= ALL_WORDS ? 'all words' : `words up to ${L.maxLen} letters`;
    return `Level ${L.n}: ${words}, ${trapText(L.traps)}, ${mmss(L.secs)} per word, ` +
      `${Math.round(L.hideLen * 100)}% of words hide how long they are` +
      (L.easyMix ? `, about 1 word in ${Math.round(1 / L.easyMix)} is an easier one.` : '.');
  }

  const LEVEL_RANGES = [
    ['1 to 4', "Short words of 4 letters. Only the word's letters as tiles, and boxes show how long the word is. Lots of time: 5:00 per word, then 4:45."],
    ['5 to 12', 'Words get one letter longer every 4 levels (5, then 6 letters). Trick letters start at level 7 (1 at level 7, 2 at level 9, and so on).'],
    ['13 to 28', 'Words grow to 7, 8, 9 and 10 letters. More trick letters every 2 levels. From level 21, some words hide how long they are.'],
    ['29 to 45', 'All the words. Up to 20 trick letters. More and more words hide how long they are, until every word does at level 45.'],
    ['46 to 50', 'Every letter A to Z as tiles, no word shows how long it is, and the time per word comes down to 1 minute at level 50. These levels unlock only when every word is at 70% or higher; until then, level 45 mostly practises the words still below 70%.'],
  ];

  function renderStats() {
    $('statsMin').textContent = S.settings.sessionMin;
    // Word table
    const rows = WORDS.map((o) => {
      const st = S.stats[o.w];
      return { w: o.w, asked: st ? st.right + st.miss : 0, right: st ? st.right : 0, acc: pct(st) };
    });
    const by = {
      az: (a, b) => a.w.localeCompare(b.w),
      weak: (a, b) => (a.acc === null) - (b.acc === null) || (a.acc ?? 0) - (b.acc ?? 0) || b.asked - a.asked || a.w.localeCompare(b.w),
      asked: (a, b) => b.asked - a.asked || a.w.localeCompare(b.w),
    };
    rows.sort(by[statsSort]);
    $('wordRows').innerHTML = rows.map((r) => {
      const cls = r.acc === null ? 'none' : r.acc >= 80 ? 'good' : r.acc >= 50 ? 'ok' : 'bad';
      return `<tr><td>${r.w}</td><td>${r.asked}</td><td>${r.right}</td><td class="${cls}">${r.acc === null ? '—' : r.acc + '%'}</td></tr>`;
    }).join('');
    document.querySelectorAll('#statsSort button').forEach((b) => b.classList.toggle('on', b.dataset.sort === statsSort));
    const tried = rows.filter((r) => r.asked);
    const asked = tried.reduce((n, r) => n + r.asked, 0);
    const right = tried.reduce((n, r) => n + r.right, 0);
    $('statsSummary').textContent = `${WORDS.length} words in the game. ${tried.length} tried so far` +
      (asked ? `, ${right} of ${asked} right first time (${Math.round((100 * right) / asked)}%).` : '.') +
      ` Best streak: ${S.bestStreak || 0} in a row.`;
    renderHistory();
    $('gateLine').textContent = `A to Z levels: ${WORDS.length - gateBlockers().length} of ${WORDS.length} words at 70% or higher.`;
    // Levels
    $('levelInfo').innerHTML =
      `<div class="on"><b>Now:</b> ${levelSummary(S.level)}</div>` +
      LEVEL_RANGES.map(([r, t]) => `<div><b>Levels ${r}</b>: ${t}</div>`).join('') +
      `<div><b>Easier words</b>: from level ${EASY_FROM}, about 1 word in ${Math.round(1 / EASY_SHARE)} is a short word (up to ${EASY_MAX_LEN} letters) with the tiles and boxes of a level ${EASY_DROP} lower, for a quick win. Time per word stays the same.</div>` +
      `<div><b>Time per word</b> goes from 5:00 at level 1 down to 1:00 at level 50. Levels 10, 20, 30, 40 and 50 get a special celebration.</div>` +
      `<p class="hint">The level changes by itself: up after ${UP_AT} of the last ${WINDOW} words are right first time, down after ${DOWN_AT} misses in ${WINDOW}. You can also pick a level in grown-up settings.</p>`;
    renderInstall();
  }

  // "Last 30 days": a bar per day (oldest on the left, today on the right), plus totals.
  function renderHistory() {
    const today = new Date();
    const days = [];
    for (let i = 29; i >= 0; i--) { const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i); const k = dayKey(d); days.push({ k, d, s: S.dailySecs[k] || 0, w: S.dailyWords[k] || 0, i }); }
    const max = Math.max(60, ...days.map((x) => x.s));
    const chart = $('historyChart');
    chart.innerHTML = days.map((x, idx) => {
      const h = x.s ? Math.max(4, Math.round((x.s / max) * 100)) : 0;
      const label = x.i % 7 === 0 ? (x.i === 0 ? 'Today' : x.d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })) : '';
      return `<button class="hbar${x.i === 0 ? ' today' : ''}" data-idx="${idx}" aria-label="${shortDate(x.d)}: ${mins(x.s)} minutes">` +
        `<span class="hfill" style="height:${h}%"></span><span class="hlabel">${label}</span></button>`;
    }).join('');
    const showDay = (x) => { $('historyDetail').textContent = `${shortDate(x.d)}: ${mins(x.s)} min · ${x.w} word${x.w === 1 ? '' : 's'}`; };
    chart.onclick = (e) => {
      const b = e.target.closest('.hbar'); if (!b) return;
      chart.querySelectorAll('.hbar.sel').forEach((el) => el.classList.remove('sel'));
      b.classList.add('sel'); showDay(days[+b.dataset.idx]);
    };
    showDay(days[29]);
    const played = days.filter((x) => x.s > 0);
    const total = days.reduce((t, x) => t + x.s, 0);
    // Daily streak: days in a row with any practice, counting back from today (or from yesterday if today has none yet).
    let streak = 0, d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (!S.dailySecs[dayKey(d)]) d.setDate(d.getDate() - 1);
    while (S.dailySecs[dayKey(d)]) { streak++; d.setDate(d.getDate() - 1); }
    $('historyTotals').textContent = `Total: ${mins(total)} min in 30 days · Average: ${played.length ? mins(total / played.length) : 0} min on days played (${played.length}) · Daily streak: ${streak} day${streak === 1 ? '' : 's'}`;
  }

  // Install as an app (PWA)
  let installPrompt = null;
  let justInstalled = false;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; if ($('stats').classList.contains('active')) renderInstall(); });
  window.addEventListener('appinstalled', () => { installPrompt = null; justInstalled = true; renderInstall(); });
  const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  function renderInstall() {
    const b = $('installBtn'), h = $('installHint');
    if (isInstalled()) { b.disabled = true; b.textContent = '✓ Installed'; h.textContent = 'You are using the installed app.'; return; }
    if (justInstalled) { b.disabled = true; b.textContent = '✓ Installed'; h.textContent = 'Open Spelling Bee from the home screen.'; return; }
    b.textContent = '📲 Install app';
    if (installPrompt) { b.disabled = false; h.textContent = 'Adds Spelling Bee to the home screen, and it works without internet.'; return; }
    b.disabled = true;
    h.textContent = isIOS()
      ? 'On iPhone or iPad: tap the Share button in Safari, then "Add to Home Screen".'
      : 'Install is not offered here. Open the app in Chrome on Android (or Chrome/Edge on a computer), then try again, or use the browser menu: "Add to Home screen" / "Install app".';
  }

  async function installApp() {
    if (!installPrompt) return;
    installPrompt.prompt();
    try { await installPrompt.userChoice; } catch (e) { /* ignore */ }
    installPrompt = null;
    renderInstall();
  }

  // Ask the service worker that is running this page which version it is.
  function runningVersion() {
    const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
    if (!sw) return Promise.resolve(null);
    return new Promise((res) => {
      const ch = new MessageChannel();
      const done = (v) => { clearTimeout(t); res(v); };
      const t = setTimeout(() => done(null), 1500);
      ch.port1.onmessage = (e) => done(e.data && e.data.version);
      sw.postMessage('version', [ch.port2]);
    });
  }

  async function offlineStatus() {
    const el = $('offlineState');
    if (!('serviceWorker' in navigator)) { el.textContent = 'This browser cannot save the app for offline use.'; return; }
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg || !reg.active) { el.textContent = 'Not saved for offline use yet. Open the app once with internet (over https).'; return; }
    const v = await runningVersion();
    const keys = await caches.keys();
    const key = keys.find((k) => k.startsWith('spelling-bee-'));
    const ver = v || (key && key.replace('spelling-bee-', ''));
    el.textContent = ver ? `Ready to use offline. Version ${ver}.` : 'Saving for offline use…';
    if (updateReady || (reg.waiting || reg.installing)) el.textContent += ' A new version is downloading and will open on the home screen.';
  }

  function holdToOpen(el, ms, fn) {
    let t = null;
    const start = (e) => { e.preventDefault(); t = setTimeout(() => { t = null; fn(); }, ms); };
    const cancel = () => { if (t) { clearTimeout(t); t = null; } };
    el.addEventListener('touchstart', start, { passive: false });
    el.addEventListener('mousedown', start);
    ['touchend', 'touchcancel', 'mouseup', 'mouseleave'].forEach((ev) => el.addEventListener(ev, cancel));
  }

  // ---------- First-run setup ----------
  function openSetup() {
    $('setupDate').value = S.settings.beeDate || '';
    $('setupMin').textContent = S.settings.sessionMin;
    setupStep(1);
    show('setup');
  }
  function setupStep(n) {
    $('setupStep1').hidden = n !== 1;
    $('setupStep2').hidden = n !== 2;
    $('setupNext').disabled = !$('setupDate').value;
  }
  function finishSetup() {
    S.onboarded = true; save();
    goHome();
  }

  // ---------- Popup (Yes / No) ----------
  let askCb = null;
  function askOpen() { return $('askOverlay').classList.contains('active'); }
  function ask({ emoji, title, text, yes, no }, cb) {
    $('askEmoji').textContent = emoji || '';
    $('askTitle').textContent = title;
    $('askText').textContent = text || '';
    $('askYes').textContent = yes;
    $('askNo').textContent = no || '';
    $('askNo').hidden = !no;
    askCb = cb || null;
    $('askOverlay').classList.add('active');
  }
  function answer(yes) {
    $('askOverlay').classList.remove('active');
    if (R) R.lastTick = performance.now();
    const cb = askCb; askCb = null;
    if (cb) cb(yes);
    if (updateReady) applyUpdate();
  }

  // Leaving a game always asks first ("Keep playing" is the big green default).
  function confirmLeave() {
    if (askOpen()) return;
    if (!$('play').classList.contains('active')) { goHome(); return; }
    ask({
      emoji: '🛑', title: 'Stop practising?',
      text: P && P.left > 0 ? `The practice is paused. ${fmt(P.left)} left.` : 'The game is paused.',
      yes: 'Keep playing', no: 'Stop',
    }, (keep) => { if (!keep) goHome(); });
  }

  window.addEventListener('popstate', () => {
    navPushed = false; // the back button just removed our guard entry
    const screen = document.querySelector('.screen.active').id;
    if (screen === 'play') { pushNav(); confirmLeave(); } // one back press never leaves the game
    else if (screen === 'stats') { renderSettings(); show('settings'); }
    else if (screen === 'settings') goHome();
    else if (screen === 'setup') pushNav(); // finish the setup first
  });

  // ---------- Wire up ----------
  $('setupDate').oninput = $('setupDate').onchange = () => { $('setupNext').disabled = !$('setupDate').value; };
  $('setupNext').onclick = () => { S.settings.beeDate = $('setupDate').value || null; save(); setupStep(2); };
  $('setupNoDate').onclick = () => { S.settings.beeDate = null; save(); setupStep(2); };
  $('setupMinLess').onclick = () => { setMin(-5); $('setupMin').textContent = S.settings.sessionMin; };
  $('setupMinMore').onclick = () => { setMin(5); $('setupMin').textContent = S.settings.sessionMin; };
  $('setupBack').onclick = () => setupStep(1);
  $('setupGo').onclick = finishSetup;
  $('rerunSetup').onclick = openSetup;
  $('beeDate').onchange = () => { S.settings.beeDate = $('beeDate').value || null; save(); renderSettings(); };
  $('beeNoDate').onclick = () => { S.settings.beeDate = null; save(); renderSettings(); };
  $('startBtn').onclick = startPlay;
  const setMin = (d) => { S.settings.sessionMin = Math.min(60, Math.max(5, S.settings.sessionMin + d)); save(); renderSessionPick(); $('statsMin').textContent = S.settings.sessionMin; };
  const stepMin = (d) => {
    if (!(P && P.left > 0)) { setMin(d); return; }
    // Changing the time ends the practice that is under way, so ask first.
    ask({ emoji: '⏱', title: 'Change the practice time?', text: `This ends the practice that is under way (${fmt(P.left)} left).`, yes: 'Keep the practice', no: 'Change it' },
      (keep) => { if (!keep) { clearPractice(); setMin(d); } });
  };
  $('minLess').onclick = () => stepMin(-5);
  $('minMore').onclick = () => stepMin(5);
  $('homeBtn').onclick = confirmLeave;
  $('askYes').onclick = () => answer(true);
  $('askNo').onclick = () => answer(false);
  $('speakBtn').onclick = () => R && say(R.o.w);
  $('undoBtn').onclick = undo;
  $('clearBtn').onclick = clearAll;
  $('doneBtn').onclick = done;
  $('lvlBtn').onclick = () => {
    $('levelOverlay').classList.remove('active');
    if (overlayMode === 'done') goHome(); else startRound();
  };
  const openSettings = () => { renderSettings(); show('settings'); };
  holdToOpen($('logo'), 1500, openSettings);
  $('gearBtn').onclick = openSettings;
  $('settingsBack').onclick = goHome;
  const stepLevel = (d) => { S.level = Math.min(MAX_LEVEL, Math.max(1, S.level + d)); S.recent = []; save(); renderSettings(); };
  $('levelLess').onclick = () => stepLevel(-1);
  $('levelMore').onclick = () => stepLevel(1);
  $('openStats').onclick = () => { renderStats(); show('stats'); $('stats').querySelector('.settings-body').scrollTop = 0; };
  $('statsBack').onclick = () => { renderSettings(); show('settings'); };
  $('statsMinLess').onclick = () => stepMin(-5);
  $('statsMinMore').onclick = () => stepMin(5);
  $('statsSort').onclick = (e) => { const s = e.target.dataset && e.target.dataset.sort; if (s) { statsSort = s; renderStats(); } };
  $('installBtn').onclick = installApp;
  $('resetStatsBtn').onclick = () => {
    if (!confirm('Reset the word stats and streak? The level and practice schedule are kept.')) return;
    S.stats = {}; S.streak = 0; S.bestStreak = 0; S.today = { date: '', words: 0 };
    save(); renderStats();
  };
  $('optSpeak').onchange = (e) => { S.settings.autoSpeak = e.target.checked; save(); };
  $('optSound').onchange = (e) => { S.settings.sound = e.target.checked; save(); };
  $('resetBtn').onclick = () => {
    if (confirm('Reset all progress? Levels and word history will be cleared.')) { S = defaults(); save(); renderSettings(); }
  };
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('resize', () => R && renderTiles());

  pruneHistory();
  renderHome();
  renderSessionPick();
  requestAnimationFrame(tick);
  if (!S.onboarded) openSetup();

  // ---------- Updates ----------
  // A new version takes over in the background (sw.js: skipWaiting + clients.claim). When it does,
  // reload straight away if the child is on the home screen, otherwise on the next visit to home.
  // A practice that is under way is kept across the reload.
  var updateReady = false;
  function canReloadNow() {
    return $('home').classList.contains('active') && !R && !$('levelOverlay').classList.contains('active') && !askOpen();
  }
  function applyUpdate() {
    if (!canReloadNow()) { updateReady = true; return; }
    // Loop guard: at most 3 update reloads in any minute.
    let recent = [];
    try { recent = JSON.parse(sessionStorage.getItem('sb-update-reloads') || '[]').filter((t) => Date.now() - t < 60000); } catch (e) { /* ignore */ }
    if (recent.length >= 3) { updateReady = false; return; }
    sessionStorage.setItem('sb-update-reloads', JSON.stringify([...recent, Date.now()]));
    savePractice();
    sessionStorage.setItem('sb-update-reload', '1'); // the practice comes back without asking
    location.reload();
  }

  // ---------- Saved practice on opening ----------
  {
    const saved = loadPractice();
    const afterUpdate = sessionStorage.getItem('sb-update-reload');
    sessionStorage.removeItem('sb-update-reload');
    if (saved) {
      P = { left: saved.left, total: saved.total || S.settings.sessionMin * 60000, words: saved.words, best: saved.best, startedAt: saved.startedAt, shown: '' };
      renderSessionPick();
      if (!afterUpdate) {
        ask({ emoji: '⏱', title: 'Continue your practice?', text: `${fmt(P.left)} left`, yes: 'Continue ▶', no: 'Start a new practice' },
          (yes) => { if (yes) startPlay(); else { clearPractice(); renderSessionPick(); } });
      }
    }
  }

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    const hadController = !!navigator.serviceWorker.controller; // false on the very first install
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) applyUpdate(); });
    let lastCheck = Date.now();
    navigator.serviceWorker.register('sw.js').then((reg) => {
      // An app left open in the background still looks for new versions (at most every 10 minutes).
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && Date.now() - lastCheck > 10 * 60000) {
          lastCheck = Date.now();
          reg.update().catch(() => {});
        }
      });
    }).catch(() => {});
  }

  // For automated tests only.
  window.__sb = { get state() { return S; }, get round() { return R; }, get practice() { return P; }, get updateReady() { return updateReady; }, get asking() { return askOpen(); }, gateBlockers, session, levelSpec, levelNews, MAX_LEVEL };
})();
