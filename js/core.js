(function (global) {
  const VOCAB_KEY = 'wordplay-vocab';
  const GAMES_KEY = 'wordplay-games';
  const HEALER_KEY = 'wordplay-healer-ch1';
  const BJ_KEY = 'wordplay-blackjack';
  const BJ_LEGACY_KEY = 'wordplay-manga-ch1';
  const PC_KEY = 'wordplay-peppercarrot';
  const LAMES_KEY = 'wordplay-lames-de-mumbai';
  const BJ_BUBBLES = 1130;
  const LAMES_BUBBLES = 69;
  const DAILY_KEY = 'wordplay-daily';
  const LAST_KEY = 'wordplay-last';
  const DAILY_GOAL = 12;

  function loadJSON(key, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(key) || 'null');
      return v == null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }
  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }
  function escapeHTML(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }
  function speak(text, rate) {
    if (!text || !global.speechSynthesis) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(text));
    u.lang = 'fr-FR';
    u.rate = rate || 1;
    const voices = speechSynthesis.getVoices();
    const fr = voices.find(v => /^fr(-|_)/i.test(v.lang)) || voices.find(v => /french/i.test(v.name));
    if (fr) u.voice = fr;
    u.onstart = function(){ global.dispatchEvent(new CustomEvent('wordplay-speak', { detail: { speaking: true, rate: u.rate } })); };
    u.onend = u.onerror = function(){ global.dispatchEvent(new CustomEvent('wordplay-speak', { detail: { speaking: false } })); };
    speechSynthesis.speak(u);
  }
  function loadVocab() {
    const v = loadJSON(VOCAB_KEY, []);
    return Array.isArray(v) ? v : [];
  }
  function saveVocab(list) {
    saveJSON(VOCAB_KEY, list);
    global.dispatchEvent(new CustomEvent('wordplay-vocab'));
  }
  function hasWord(list, t, m) {
    return list.some(v => v.t === t && v.m === m);
  }
  function addWord(entry) {
    const list = loadVocab();
    if (hasWord(list, entry.t, entry.m)) return list;
    list.unshift(Object.assign({ at: Date.now() }, entry));
    saveVocab(list);
    return list;
  }
  function todayStamp() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function yesterdayStamp() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function loadDaily() {
    const today = todayStamp();
    const d = loadJSON(DAILY_KEY, {});
    if (d.date !== today) return { date: today, bubbles: 0, goal: DAILY_GOAL };
    return { date: today, bubbles: d.bubbles || 0, goal: d.goal || DAILY_GOAL };
  }
  function noteBubbleStudy() {
    const d = loadDaily();
    d.bubbles += 1;
    saveJSON(DAILY_KEY, d);
    return d;
  }
  function saveLast(info) {
    saveJSON(LAST_KEY, Object.assign({ at: Date.now() }, info || {}));
  }
  function loadLast() {
    return loadJSON(LAST_KEY, null);
  }
  function resumeHref() {
    const last = loadLast();
    if (last && last.series === 'peppercarrot') {
      const ep = /^ep\d{2}$/.test(last.ep || '') ? last.ep : 'ep01';
      return 'reader.html?series=peppercarrot&ep=' + ep;
    }
    if (last && last.series === 'blackjack') {
      const ep = /^ep0[1-7]$/.test(last.ep || '') ? last.ep : 'ep01';
      return 'reader.html?series=blackjack&ep=' + ep;
    }
    if (last && last.series === 'lames-de-mumbai') {
      const ep = /^ep0[1-4]$/.test(last.ep || '') ? last.ep : 'ep01';
      return 'reader.html?series=lames-de-mumbai&ep=' + ep;
    }
    if (last && last.series === 'healer') return 'reader.html?series=healer';
    const healer = loadJSON(HEALER_KEY, {});
    if (healer && healer.page) return 'reader.html?series=healer';
    return 'reader.html?series=healer';
  }
  function loadGames() {
    const g = loadJSON(GAMES_KEY, {});
    return {
      streak: g.streak || 0,
      lastPlay: g.lastPlay || '',
      rounds: g.rounds || 0,
      matchBest: g.matchBest || 0,
      builderBest: g.builderBest || 0
    };
  }
  function recordGameRound(kind, score, total) {
    const g = loadGames();
    const today = todayStamp();
    if (g.lastPlay !== today) {
      g.streak = g.lastPlay === yesterdayStamp() ? (g.streak || 0) + 1 : 1;
      g.lastPlay = today;
    }
    g.rounds = (g.rounds || 0) + 1;
    if (kind === 'match') g.matchBest = Math.max(g.matchBest || 0, score);
    if (kind === 'builder') g.builderBest = Math.max(g.builderBest || 0, score);
    g.lastScore = score;
    g.lastTotal = total;
    saveJSON(GAMES_KEY, g);
    return g;
  }
  function bubbleCount(progress) {
    if (!progress) return 0;
    if (Array.isArray(progress.bubbles)) return progress.bubbles.length;
    return 0;
  }
  function isChapterMap(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
    if (Array.isArray(raw.bubbles)) return false;
    return Object.keys(raw).some(k => /^ep\d{2}$/.test(k));
  }
  function chapterMapCount(raw) {
    if (!raw || typeof raw !== 'object') return 0;
    if (Array.isArray(raw.bubbles)) return raw.bubbles.length;
    let n = 0;
    Object.keys(raw).forEach(ep => {
      if (/^ep\d{2}$/.test(ep)) n += bubbleCount(raw[ep]);
    });
    return n;
  }
  function loadLamesProgress() {
    const raw = loadJSON(LAMES_KEY, {});
    const store = isChapterMap(raw) ? raw : {};
    if (!store.lastEp) {
      const last = loadLast();
      if (last && last.series === 'lames-de-mumbai' && /^ep0[1-4]$/.test(last.ep || '')) store.lastEp = last.ep;
    }
    return store;
  }
  function lamesBubbleCount() {
    return chapterMapCount(loadLamesProgress());
  }
  function loadBlackjackProgress() {
    const current = loadJSON(BJ_KEY, null);
    const legacy = loadJSON(BJ_LEGACY_KEY, null);
    let store = {};
    if (isChapterMap(current)) {
      store = current;
    } else if (current && Array.isArray(current.bubbles)) {
      store = { ep01: current, lastEp: 'ep01' };
    }
    if (legacy && Array.isArray(legacy.bubbles) && !store.ep01) {
      store.ep01 = {
        pages: Array.isArray(legacy.pages) ? legacy.pages : [],
        bubbles: [],
        page: legacy.page || 1,
        last: null
      };
      store.lastEp = store.lastEp || 'ep01';
    }
    if (!store.lastEp) {
      const last = loadLast();
      if (last && last.series === 'blackjack' && /^ep0[1-7]$/.test(last.ep || '')) store.lastEp = last.ep;
    }
    if ((legacy && Array.isArray(legacy.bubbles) && !isChapterMap(current)) || (current && Array.isArray(current.bubbles))) {
      saveJSON(BJ_KEY, store);
    }
    return store;
  }
  function blackjackBubbleCount() {
    const store = loadBlackjackProgress();
    const n = chapterMapCount(store);
    if (n) return n;
    return bubbleCount(loadJSON(BJ_LEGACY_KEY, {}));
  }
  function seriesProgress(kind) {
    if (kind === 'healer') {
      const n = bubbleCount(loadJSON(HEALER_KEY, {}));
      return Math.min(100, Math.round(100 * n / 24));
    }
    if (kind === 'blackjack') {
      const n = blackjackBubbleCount();
      return Math.min(100, Math.round(100 * n / BJ_BUBBLES));
    }
    if (kind === 'peppercarrot') {
      const pc = loadJSON(PC_KEY, {});
      let n = 0;
      Object.keys(pc || {}).forEach(ep => { n += bubbleCount(pc[ep]); });
      return Math.min(100, Math.round(100 * n / 2423));
    }
    if (kind === 'lames-de-mumbai') {
      const n = lamesBubbleCount();
      return Math.min(100, Math.round(100 * n / LAMES_BUBBLES));
    }
    return 0;
  }
  function studyStats() {
    const healer = loadJSON(HEALER_KEY, {});
    const pc = loadJSON(PC_KEY, {});
    const blackjack = blackjackBubbleCount();
    const lames = lamesBubbleCount();
    let bubbles = bubbleCount(healer) + blackjack + lames;
    Object.keys(pc || {}).forEach(ep => { bubbles += bubbleCount(pc[ep]); });
    const games = loadGames();
    const daily = loadDaily();
    return {
      bubbles,
      words: loadVocab().length,
      streak: games.streak || 0,
      healer: bubbleCount(healer),
      blackjack,
      lames,
      daily: daily.bubbles,
      goal: daily.goal
    };
  }

  function buildSpecials(vocab) {
    return Object.keys(vocab || {})
      .filter(k => k.indexOf("'") !== -1 || k.indexOf('-') !== -1)
      .sort((a, b) => b.length - a.length);
  }
  function lookupVocab(vocab, tok) {
    if (!vocab || !tok) return null;
    const k = String(tok).toLowerCase().replace(/’/g, "'");
    if (vocab[k]) return vocab[k];
    if (vocab[k + "'"]) return vocab[k + "'"];
    if (k.endsWith("'") && vocab[k.slice(0, -1)]) return vocab[k.slice(0, -1)];
    if (/^\d+$/.test(k)) return { m: k, n: 'num.' };
    if (k.indexOf('-') !== -1) {
      const parts = k.split('-');
      const hits = parts.map(p => lookupVocab(vocab, p));
      if (hits.every(Boolean)) {
        return { m: hits.map(h => h.m).join(' / '), n: 'compound' };
      }
    }
    return { m: 'Look at the English line for this bubble', n: 'word' };
  }
  function tokenizeFrench(text, vocab) {
    const s = String(text || '').replace(/’/g, "'");
    const specials = buildSpecials(vocab);
    const tokens = [];
    let i = 0;
    const low = s.toLowerCase();
    while (i < s.length) {
      let matched = false;
      for (let n = 0; n < specials.length; n++) {
        const sp = specials[n];
        if (!low.startsWith(sp, i)) continue;
        const end = i + sp.length;
        const prevOk = i === 0 || !/[A-Za-zÀ-ÖØ-öø-ÿœŒæÆ0-9]/.test(s[i - 1]);
        const nextOk = end === s.length || !/[A-Za-zÀ-ÖØ-öø-ÿœŒæÆ0-9'’-]/.test(s[end]);
        if (prevOk && nextOk) {
          tokens.push(s.slice(i, end));
          i = end;
          matched = true;
          break;
        }
      }
      if (matched) continue;
      const rest = s.slice(i);
      let m = rest.match(/^(?:[Qq]u|[LlDdCcJjNnSsTtMm])'/);
      if (m) { tokens.push(m[0]); i += m[0].length; continue; }
      m = rest.match(/^[A-Za-zÀ-ÖØ-öø-ÿœŒæÆ]+(?:-[A-Za-zÀ-ÖØ-öø-ÿœŒæÆ]+)*|^\d+/);
      if (m) { tokens.push(m[0]); i += m[0].length; continue; }
      i += 1;
    }
    return tokens;
  }
  function wordsFromFrench(text, vocab) {
    return tokenizeFrench(text, vocab).map(t => {
      const hit = lookupVocab(vocab, t) || { m: t, n: 'word' };
      return { t, m: hit.m, n: hit.n || 'word' };
    });
  }
  function wordCount(fr) {
    return tokenizeFrench(fr, {}).length;
  }
  function isSfx(fr) {
    const t = String(fr || '').trim();
    return t.length <= 6 && t === t.toUpperCase() && /[A-Z]/.test(t);
  }

  global.Wordplay = {
    VOCAB_KEY, GAMES_KEY, HEALER_KEY, BJ_KEY, BJ_LEGACY_KEY, PC_KEY, LAMES_KEY, DAILY_KEY, LAST_KEY,
    loadJSON, saveJSON, escapeHTML, speak,
    loadVocab, saveVocab, hasWord, addWord,
    loadGames, recordGameRound, studyStats, loadBlackjackProgress, loadLamesProgress,
    loadDaily, noteBubbleStudy, saveLast, loadLast, resumeHref, seriesProgress,
    tokenizeFrench, lookupVocab, wordsFromFrench, wordCount, isSfx
  };
})(window);
