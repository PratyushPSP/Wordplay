(function (global) {
  const VOCAB_KEY = 'wordplay-vocab';
  const GAMES_KEY = 'wordplay-games';
  const HEALER_KEY = 'wordplay-healer-ch1';
  const BJ_KEY = 'wordplay-manga-ch1';
  const PC_KEY = 'wordplay-peppercarrot';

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
  function studyStats() {
    const healer = loadJSON(HEALER_KEY, {});
    const bj = loadJSON(BJ_KEY, {});
    const pc = loadJSON(PC_KEY, {});
    let bubbles = bubbleCount(healer) + bubbleCount(bj);
    Object.keys(pc || {}).forEach(ep => { bubbles += bubbleCount(pc[ep]); });
    const games = loadGames();
    return {
      bubbles,
      words: loadVocab().length,
      streak: games.streak || 0,
      healer: bubbleCount(healer),
      blackjack: bubbleCount(bj)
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
    VOCAB_KEY, GAMES_KEY, HEALER_KEY, BJ_KEY, PC_KEY,
    loadJSON, saveJSON, escapeHTML, speak,
    loadVocab, saveVocab, hasWord, addWord,
    loadGames, recordGameRound, studyStats,
    tokenizeFrench, lookupVocab, wordsFromFrench, wordCount, isSfx
  };
})(window);
