(function(){
  const WP = window.Wordplay;
  const $ = (id) => document.getElementById(id);
  const ROUND = 5;
  const STOP = new Set(["le","la","les","un","une","des","de","du","et","à","a","en","je","tu","il","elle","on","nous","vous","ils","ce","c'","l'","d'","y","est"]);

  const state = {
    mode: 'match',
    category: 'All',
    cards: [],
    bubbles: [],
    questions: [],
    i: 0,
    score: 0,
    streak: 0,
    locked: false,
    current: null
  };

  function shuffle(arr){
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function pick(arr, n){ return shuffle(arr).slice(0, n); }
  function modeFromHash(){
    return location.hash === '#builder' ? 'builder' : 'match';
  }
  function setTabs(){
    $('tabMatch').setAttribute('aria-current', state.mode === 'match' ? 'true' : 'false');
    $('tabBuilder').setAttribute('aria-current', state.mode === 'builder' ? 'true' : 'false');
  }

  function filteredCards(){
    return state.category === 'All' ? state.cards : state.cards.filter(c => c.category === state.category);
  }

  function makeMatchRound(){
    const pool = filteredCards();
    const source = pool.length >= 4 ? pool : state.cards;
    state.questions = pick(source, Math.min(ROUND, source.length)).map(card => {
      const others = shuffle(state.cards.filter(c => c.fr !== card.fr)).slice(0, 3);
      const askFr = Math.random() < 0.5;
      return {
        card,
        askFr,
        choices: shuffle([card].concat(others))
      };
    });
    state.i = 0; state.score = 0; state.locked = false;
    renderMatch();
  }

  function meaningful(words){
    const list = (words || []).filter(w => {
      const t = String(w.t || '').toLowerCase();
      return t.length > 1 && !STOP.has(t) && !/^\d+$/.test(t);
    });
    return list.length ? list : (words || []);
  }

  function makeBuilderRound(){
    const pool = state.bubbles.filter(b => {
      const n = WP.wordCount(b.fr);
      return n >= 3 && n <= 10 && !WP.isSfx(b.fr);
    });
    state.questions = pick(pool, Math.min(ROUND, pool.length)).map(b => {
      const words = b.words && b.words.length ? b.words : WP.wordsFromFrench(b.fr, state.vocab);
      const target = pick(meaningful(words), 1)[0] || words[0];
      const distractors = [];
      const bag = shuffle(pool);
      for (const other of bag) {
        const ow = other.words && other.words.length ? other.words : WP.wordsFromFrench(other.fr, state.vocab);
        for (const w of meaningful(ow)) {
          if (w.t.toLowerCase() !== target.t.toLowerCase() && !distractors.some(d => d.toLowerCase() === w.t.toLowerCase())) {
            distractors.push(w.t);
          }
          if (distractors.length >= 3) break;
        }
        if (distractors.length >= 3) break;
      }
      while (distractors.length < 3) distractors.push(['oui','merci','porte','nuit'][distractors.length]);
      return {
        bubble: Object.assign({}, b, { words }),
        target,
        choices: shuffle([target.t].concat(distractors.slice(0, 3)))
      };
    });
    state.i = 0; state.score = 0; state.locked = false;
    renderBuilder();
  }

  function headerBits(){
    const pips = Array.from({length: ROUND}, (_, n) => {
      const cls = n < state.i ? 'ok' : n === state.i ? 'on' : '';
      return `<i class="${cls}"></i>`;
    }).join('');
    return `<div class="boardHead">
      <div class="scoreline">
        <span class="pill">Question ${Math.min(state.i+1, ROUND)} / ${ROUND}</span>
        <span class="pill">Score ${state.score}</span>
        <span class="pill">Streak ${state.streak}</span>
      </div>
    </div>
    <div class="pips" aria-hidden="true">${pips}</div>`;
  }

  function renderMatch(){
    if (state.i >= state.questions.length) return finish('match');
    const q = state.questions[state.i];
    state.current = q;
    state.locked = false;
    const cats = ['All','Medical','Action','Fantasy','Everyday'];
    $('board').innerHTML = headerBits() +
      `<div class="filters" role="group" aria-label="Word category">${cats.map(c =>
        `<button type="button" data-cat="${c}" aria-pressed="${state.category===c}">${c}</button>`).join('')}</div>
      <div class="scene"><img src="${WP.escapeHTML(q.card.image)}" alt="Scene from L'Éveil du Guérisseur"></div>
      <p class="prompt" lang="${q.askFr?'fr':'en'}">${WP.escapeHTML(q.askFr ? q.card.fr : q.card.en)}
        <small>${q.askFr ? 'What does this French word mean?' : 'Which French word matches this picture prompt?'}</small></p>
      <div class="choices">${q.choices.map(c =>
        `<button type="button" data-choice="${WP.escapeHTML(q.askFr ? c.en : c.fr)}">${WP.escapeHTML(q.askFr ? c.en : c.fr)}</button>`
      ).join('')}</div>
      <div class="feedback" id="feedback" hidden></div>`;
    WP.speak(q.card.fr, 1);
  }

  function blanked(fr, word){
    const re = new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    return WP.escapeHTML(fr).replace(re, '<span class="blank">____</span>');
  }

  function renderBuilder(){
    if (state.i >= state.questions.length) return finish('builder');
    const q = state.questions[state.i];
    state.current = q;
    state.locked = false;
    $('board').innerHTML = headerBits() +
      `<div class="bubbleCard">
        <p class="fr" lang="fr">${blanked(q.bubble.fr, q.target.t)}</p>
        <p class="en">${WP.escapeHTML(q.bubble.en)}</p>
      </div>
      <p class="prompt"><small>Tap the missing French word.</small></p>
      <div class="chipTray"><div class="choices">${q.choices.map(c =>
        `<button type="button" data-choice="${WP.escapeHTML(c)}" lang="fr">${WP.escapeHTML(c)}</button>`
      ).join('')}</div></div>
      <div class="feedback" id="feedback" hidden></div>`;
  }

  function finish(kind){
    const g = WP.recordGameRound(kind, state.score, ROUND);
    $('board').innerHTML = `<div class="done">
      <p class="kicker">Round complete</p>
      <h2>${state.score} / ${ROUND}</h2>
      <p class="lead">Games streak: ${g.streak} day${g.streak===1?'':'s'}. Start another short round whenever you like.</p>
      <div class="acts" style="justify-content:center">
        <button type="button" id="again">Play again</button>
        <a class="alt" href="reader.html?series=healer">Read Episode 1</a>
      </div>
    </div>`;
  }

  function answerMatch(btn){
    if (state.locked) return;
    const q = state.current;
    const want = q.askFr ? q.card.en : q.card.fr;
    const ok = btn.dataset.choice === want;
    state.locked = true;
    btn.classList.add(ok ? 'ok' : 'bad');
    if (!ok) {
      [...$('board').querySelectorAll('[data-choice]')].forEach(b => {
        if (b.dataset.choice === want) b.classList.add('ok');
      });
      state.streak = 0;
    } else {
      state.score += 1;
      state.streak += 1;
    }
    const fb = $('feedback');
    fb.hidden = false;
    fb.innerHTML = `<b>${ok ? 'Yes.' : 'Almost.'}</b> ${WP.escapeHTML(q.card.exampleFr)} — ${WP.escapeHTML(q.card.exampleEn)}
      <div class="acts">
        <button type="button" id="hearEx">Hear the sentence</button>
        <button type="button" class="alt" id="saveCard">+ Save to My Vocab</button>
        <button type="button" id="nextQ">Next</button>
      </div>`;
    WP.speak(q.card.exampleFr, 1);
  }

  function answerBuilder(btn){
    if (state.locked) return;
    const q = state.current;
    const ok = btn.dataset.choice.toLowerCase() === q.target.t.toLowerCase();
    state.locked = true;
    btn.classList.add(ok ? 'ok' : 'bad');
    if (!ok) {
      [...$('board').querySelectorAll('[data-choice]')].forEach(b => {
        if (b.dataset.choice.toLowerCase() === q.target.t.toLowerCase()) b.classList.add('ok');
      });
      state.streak = 0;
    } else {
      state.score += 1;
      state.streak += 1;
    }
    const fb = $('feedback');
    fb.hidden = false;
    fb.innerHTML = `<b>${ok ? 'Yes.' : 'The word is ' + WP.escapeHTML(q.target.t) + '.'}</b>
      ${WP.escapeHTML(q.target.t)} means ${WP.escapeHTML(q.target.m)}${q.target.n ? ' · ' + WP.escapeHTML(q.target.n) : ''}.
      <div class="acts">
        <button type="button" id="hearEx">Hear the bubble</button>
        <button type="button" class="alt" id="saveCard">+ Save to My Vocab</button>
        <button type="button" id="nextQ">Next</button>
      </div>`;
    WP.speak(q.bubble.fr, 1);
  }

  function saveCurrent(){
    if (state.mode === 'match') {
      const c = state.current.card;
      WP.addWord({ t: c.fr, m: c.en, n: c.note || '', fr: c.exampleFr, en: c.exampleEn });
    } else {
      const q = state.current;
      WP.addWord({ t: q.target.t, m: q.target.m, n: q.target.n || '', fr: q.bubble.fr, en: q.bubble.en });
    }
    const btn = $('saveCard');
    if (btn) btn.textContent = 'Saved';
  }

  function start(){
    state.mode = modeFromHash();
    setTabs();
    if (state.mode === 'match') makeMatchRound();
    else makeBuilderRound();
  }

  async function boot(){
    try{
      const [manhwa, vocab, ep1, ep2] = await Promise.all([
        fetch('data/original-manhwa-ch1.json').then(r => r.json()),
        fetch('data/peppercarrot/vocab.json').then(r => r.json()),
        fetch('data/peppercarrot/episodes/ep01.json').then(r => r.json()),
        fetch('data/peppercarrot/episodes/ep02.json').then(r => r.json())
      ]);
      state.cards = manhwa.visualCards || [];
      state.vocab = vocab;
      const healerBubbles = [];
      manhwa.pages.forEach(p => p.bubbles.forEach(b => healerBubbles.push(b)));
      const pc = [];
      [ep1, ep2].forEach(ep => ep.pages.forEach(p => p.bubbles.forEach(b => {
        pc.push({ fr: b.fr, en: b.en, words: WP.wordsFromFrench(b.fr, vocab) });
      })));
      state.bubbles = healerBubbles.concat(pc);
      start();
    }catch(err){
      $('board').innerHTML = '<p class="lead">The games did not load. Reload the page to try again.</p>';
    }
  }

  document.addEventListener('click', (e) => {
    const cat = e.target.closest('[data-cat]');
    if (cat) { state.category = cat.dataset.cat; makeMatchRound(); return; }
    const choice = e.target.closest('[data-choice]');
    if (choice) {
      if (state.mode === 'match') answerMatch(choice);
      else answerBuilder(choice);
      return;
    }
    if (e.target.closest('#nextQ')) { state.i += 1; if (state.mode==='match') renderMatch(); else renderBuilder(); return; }
    if (e.target.closest('#again')) { start(); return; }
    if (e.target.closest('#hearEx')) {
      if (state.mode === 'match') WP.speak(state.current.card.exampleFr, 1);
      else WP.speak(state.current.bubble.fr, 1);
      return;
    }
    if (e.target.closest('#saveCard')) { saveCurrent(); return; }
  });
  window.addEventListener('hashchange', start);
  boot();
})();
