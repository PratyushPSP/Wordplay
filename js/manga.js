(function(){
  const $ = (id) => document.getElementById(id);
  const PROG_KEY = 'wordplay-manga-ch1';
  const VOCAB_KEY = 'wordplay-vocab';
  const PREF_KEY = 'wordplay-manga-prefs';

  const state = {
    data: null,
    bubbles: [],
    byId: {},
    current: null,
    word: null,
    overlay: 'french',
    read: 'scroll',
    page: 1,
    alwaysEn: true,
    showEn: true,
    pagesRead: new Set(),
    bubblesStudied: new Set(),
    vocab: [],
    hintDone: false
  };

  function loadJSON(key, fallback){
    try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v == null ? fallback : v; }
    catch(e){ return fallback; }
  }
  function saveJSON(key, val){
    try { localStorage.setItem(key, JSON.stringify(val)); } catch(e){}
  }
  function loadProgress(){
    const p = loadJSON(PROG_KEY, {});
    state.pagesRead = new Set(p.pages || []);
    state.bubblesStudied = new Set(p.bubbles || []);
    if (p.page) state.page = p.page;
  }
  function saveProgress(){
    saveJSON(PROG_KEY, {
      pages: [...state.pagesRead],
      bubbles: [...state.bubblesStudied],
      page: state.page,
      last: state.current && state.current.id
    });
  }
  function loadPrefs(){
    const p = loadJSON(PREF_KEY, {});
    if (p.overlay) state.overlay = p.overlay;
    if (p.read) state.read = p.read;
    if (typeof p.alwaysEn === 'boolean') state.alwaysEn = p.alwaysEn;
    state.showEn = state.alwaysEn ? true : (p.showEn !== false);
  }
  function savePrefs(){
    saveJSON(PREF_KEY, { overlay: state.overlay, read: state.read, alwaysEn: state.alwaysEn, showEn: state.showEn });
  }
  function loadVocab(){
    const v = loadJSON(VOCAB_KEY, []);
    state.vocab = Array.isArray(v) ? v : [];
  }
  function saveVocab(){ saveJSON(VOCAB_KEY, state.vocab); }

  function speak(text, rate){
    if (!text || !window.speechSynthesis) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'fr-FR';
    u.rate = rate || 1;
    const voices = speechSynthesis.getVoices();
    const fr = voices.find(v => /^fr(-|_)/i.test(v.lang)) || voices.find(v => /french/i.test(v.name));
    if (fr) u.voice = fr;
    speechSynthesis.speak(u);
  }

  function setOverlay(mode){
    state.overlay = mode;
    document.body.classList.remove('mode-french','mode-both','mode-original');
    document.body.classList.add(mode === 'both' ? 'mode-both' : mode === 'original' ? 'mode-original' : 'mode-french');
    document.querySelectorAll('[data-overlay]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.overlay === mode)));
    savePrefs();
    layoutAll();
  }
  function setRead(mode){
    state.read = mode;
    document.body.classList.toggle('read-page', mode === 'page');
    document.body.classList.toggle('read-scroll', mode !== 'page');
    document.querySelectorAll('[data-read]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.read === mode)));
    savePrefs();
    if (mode === 'page' && state.data) showPage(state.page);
    layoutAll();
  }

  function updateStats(){
    const pages = state.data ? state.data.pages.length : 23;
    const totalB = state.bubbles.length || 118;
    $('stPages').textContent = state.pagesRead.size + ' / ' + pages;
    $('stBubbles').textContent = state.bubblesStudied.size + ' / ' + totalB;
    $('stVocab').textContent = String(state.vocab.length);
    $('vocabCount').textContent = String(state.vocab.length);
    const pct = totalB ? Math.round(100 * state.bubblesStudied.size / totalB) : 0;
    $('progBar').style.width = pct + '%';
    $('progLabel').textContent = pct + '% of bubbles studied';
  }

  function markPage(n){
    if (!state.pagesRead.has(n)) { state.pagesRead.add(n); saveProgress(); updateStats(); }
  }

  function bubbleHTML(b, i){
    return `<button type="button" class="bubble ${b.type}" data-id="${b.id}" style="left:${b.x}%;top:${b.y}%;width:${b.w}%;height:${b.h}%" aria-label="Study bubble: ${escapeAttr(b.fr)}">
      <span class="fr" lang="fr">${escapeHTML(b.fr)}</span>
      <span class="en">${escapeHTML(b.en)}</span>
    </button>
    <button type="button" class="pin" data-id="${b.id}" style="left:calc(${b.x + b.w/2}% - 14px);top:calc(${b.y + b.h/2}% - 14px)" aria-label="Bubble ${i+1}">${i+1}</button>`;
  }

  function escapeHTML(s){
    return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function escapeAttr(s){ return escapeHTML(s); }

  function renderPages(){
    const host = $('pages');
    host.innerHTML = state.data.pages.map(p => {
      const lazy = p.index > 2 ? 'lazy' : 'eager';
      const bubbles = p.bubbles.map((b,i) => bubbleHTML(b,i)).join('');
      return `<article class="pageCard${p.index===1?' show':''}" data-page="${p.index}" id="page-${p.index}">
        <div class="pageMeta"><span>Page ${p.index} / ${state.data.pages.length}</span><span>${p.bubbles.length} bubble${p.bubbles.length===1?'':'s'}</span></div>
        <div class="page" data-page="${p.index}">
          <img src="${p.image}" width="${p.width}" height="${p.height}" alt="Bonjour Black Jack, page ${p.index}" loading="${lazy}" decoding="async">
          ${bubbles}
        </div>
      </article>`;
    }).join('');
    host.querySelectorAll('img').forEach(img => {
      const done = () => layoutPage(img.closest('.page'));
      if (img.complete) done();
      else img.addEventListener('load', done);
    });
    const first = host.querySelector('.bubble');
    if (first) first.classList.add('hint');
  }

  function layoutPage(pageEl){
    if (!pageEl) return;
    const pw = pageEl.clientWidth;
    const ph = pageEl.clientHeight;
    if (!pw || !ph) return;
    const nodes = [...pageEl.querySelectorAll('.bubble')];
    nodes.forEach(el => {
      const b = state.byId[el.dataset.id];
      if (!b) return;
      const origW = b.w / 100 * pw;
      const cx = (b.x + b.w/2) / 100 * pw;
      const cy = (b.y + b.h/2) / 100 * ph;
      const both = state.overlay === 'both';
      const sample = both ? ((b.fr || '') + ' ' + (b.en || '')) : (b.fr || '');
      const size = pw < 430 ? 13.5 : 14.5;
      const fr = el.querySelector('.fr');
      const en = el.querySelector('.en');
      fr.style.fontSize = size + 'px';
      if (en) en.style.fontSize = (size - 2) + 'px';
      const maxW = Math.min(pw - 8, Math.max(pw * (sample.length > 100 ? 0.62 : 0.5), 156));
      const minReadable = Math.min(maxW, Math.max(pw < 430 ? 118 : 132, origW));
      let targetW = Math.min(maxW, Math.max(minReadable, Math.min(maxW, 22 + Math.min(sample.length, 46) * (both ? 3.6 : 6.2))));
      if (sample.length > 80) targetW = Math.max(targetW, Math.min(maxW, pw * 0.44));
      el.style.width = targetW + 'px';
      el.style.height = 'auto';
      el.style.minHeight = '44px';
      let guard = 0;
      while (guard++ < 8 && el.scrollWidth > el.clientWidth + 1 && targetW < maxW) {
        targetW = Math.min(maxW, targetW + 12);
        el.style.width = targetW + 'px';
      }
      const origH = b.h / 100 * ph;
      let w = Math.max(44, Math.min(Math.max(el.offsetWidth, targetW), pw - 8));
      let h = Math.max(el.scrollHeight, el.offsetHeight, 44);
      if (origW > w) w = Math.min(pw - 8, origW);
      if (origH > h) h = Math.min(ph - 8, origH);
      el.style.width = w + 'px';
      el.style.height = 'auto';
      h = Math.max(h, el.scrollHeight, 44);
      let left = cx - w/2;
      let top = cy - h/2;
      left = Math.max(4, Math.min(left, pw - w - 4));
      top = Math.max(4, Math.min(top, ph - h - 4));
      el.style.left = left + 'px';
      el.style.top = top + 'px';
      el.style.width = w + 'px';
      el.style.height = h + 'px';
    });
    resolveCollisions(pageEl);
  }
  function resolveCollisions(pageEl){
    const ph = pageEl.clientHeight;
    const nodes = [...pageEl.querySelectorAll('.bubble')];
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i], b = nodes[j];
          const ar = a.getBoundingClientRect(), br = b.getBoundingClientRect();
          const ox = Math.min(ar.right, br.right) - Math.max(ar.left, br.left);
          const oy = Math.min(ar.bottom, br.bottom) - Math.max(ar.top, br.top);
          if (ox <= 8 || oy <= 8) continue;
          const lower = ar.top <= br.top ? b : a;
          const top = parseFloat(lower.style.top) + oy + 4;
          if (top + lower.offsetHeight <= ph - 4) lower.style.top = top + 'px';
        }
      }
    }
  }
  function layoutAll(){
    document.querySelectorAll('.page').forEach(layoutPage);
  }

  function findBubble(id){ return state.byId[id]; }
  function bubbleIndex(id){ return state.bubbles.findIndex(b => b.id === id); }

  function openBubble(id, opts){
    const b = findBubble(id);
    if (!b) return;
    state.current = b;
    state.word = null;
    state.bubblesStudied.add(id);
    markPage(b.page);
    saveProgress();
    updateStats();
    document.querySelectorAll('.bubble.on,.pin.on').forEach(el => el.classList.remove('on'));
    document.querySelectorAll(`[data-id="${id}"]`).forEach(el => el.classList.add('on'));
    const hint = document.querySelector('.bubble.hint');
    if (hint) hint.classList.remove('hint');
    if (state.alwaysEn) state.showEn = true;
    renderStudy();
    if (window.innerWidth < 980) openSheet();
    if (!(opts && opts.silentScroll) && state.read === 'scroll') {
      const el = document.querySelector(`.bubble[data-id="${id}"]`);
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.top < 80 || r.bottom > innerHeight - 40) el.scrollIntoView({behavior:'smooth', block:'center'});
      }
    }
  }

  function stepBubble(dir){
    if (!state.bubbles.length) return;
    let i = state.current ? bubbleIndex(state.current.id) : 0;
    i = Math.max(0, Math.min(state.bubbles.length - 1, i + dir));
    const b = state.bubbles[i];
    if (state.read === 'page' && b.page !== state.page) showPage(b.page);
    openBubble(b.id);
  }

  function renderStudy(){
    const b = state.current;
    const html = !b ? emptyStudy() : studyHTML(b);
    $('studyDesk').innerHTML = html;
    $('studySheetBody').innerHTML = html;
    bindStudy($('studyDesk'));
    bindStudy($('studySheetBody'));
  }
  function emptyStudy(){
    return `<h2>Study a bubble</h2><p class="empty">Tap any French speech bubble on the page. You’ll get the English meaning, a word-by-word breakdown, and audio.</p>`;
  }
  function studyHTML(b){
    const idx = bubbleIndex(b.id);
    const tokens = (b.words || []).map((w,i) => `<button type="button" class="tok${state.word===i?' on':''}" data-wi="${i}" lang="fr">${escapeHTML(w.t)}</button>`).join('');
    const w = state.word != null ? b.words[state.word] : null;
    const saved = w && state.vocab.some(v => v.t === w.t && v.m === w.m);
    const detail = w ? `<div class="detail">
        <p class="mean">${escapeHTML(w.m)}</p>
        <p class="note">${escapeHTML(w.n || 'word')}</p>
        <div class="wordActs">
          <button type="button" data-act="slow">Slow 0.75×</button>
          <button type="button" data-act="say">Hear 1.0×</button>
          <button type="button" data-act="save">${saved ? 'Saved' : '+ Save word'}</button>
        </div>
      </div>` : `<p class="empty">Tap a French word to see its meaning in this sentence.</p>`;
    return `<h2>Page ${b.page} · bubble ${idx+1} of ${state.bubbles.length}</h2>
      <p class="frLine" lang="fr">${escapeHTML(b.fr)}</p>
      <p class="enLine"${state.showEn?'':' hidden'}>${escapeHTML(b.en)}</p>
      <div class="tokens">${tokens}</div>
      ${detail}
      <div class="rowBtns">
        <button type="button" class="primary" data-act="listen">Listen to full bubble</button>
        <button type="button" data-act="toggleEn">${state.showEn ? 'Hide English' : 'Show English'}</button>
        <button type="button" data-act="prevB">Prev bubble</button>
        <button type="button" data-act="nextB">Next bubble</button>
      </div>
      <label class="always"><input type="checkbox" data-act="alwaysEn"${state.alwaysEn?' checked':''}> Always show English</label>`;
  }
  function bindStudy(root){
    if (!root) return;
    root.onclick = (e) => {
      const tok = e.target.closest('.tok');
      if (tok) { state.word = +tok.dataset.wi; renderStudy(); return; }
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;
      const b = state.current;
      if (act === 'listen' && b) speak(b.fr, 1);
      if (act === 'toggleEn') { state.showEn = !state.showEn; savePrefs(); renderStudy(); }
      if (act === 'alwaysEn') { state.alwaysEn = btn.checked; if (state.alwaysEn) state.showEn = true; savePrefs(); renderStudy(); }
      if (act === 'prevB') stepBubble(-1);
      if (act === 'nextB') stepBubble(1);
      if (act === 'slow' && b && state.word != null) speak(b.words[state.word].t, 0.75);
      if (act === 'say' && b && state.word != null) speak(b.words[state.word].t, 1);
      if (act === 'save' && b && state.word != null) saveWord(b, b.words[state.word]);
    };
  }
  function saveWord(b, w){
    if (state.vocab.some(v => v.t === w.t && v.m === w.m)) return;
    state.vocab.unshift({ t: w.t, m: w.m, n: w.n || '', fr: b.fr, en: b.en, id: b.id, at: Date.now() });
    saveVocab(); updateStats(); renderStudy(); renderVocab();
  }

  function openSheet(){
    $('sheetMask').classList.add('open');
    $('studySheet').classList.add('open');
    $('studySheet').setAttribute('aria-hidden','false');
  }
  function closeSheet(){
    $('sheetMask').classList.remove('open');
    $('studySheet').classList.remove('open');
    $('studySheet').setAttribute('aria-hidden','true');
  }

  function showPage(n){
    if (!state.data) return;
    const total = state.data.pages.length;
    state.page = Math.max(1, Math.min(total, n));
    document.querySelectorAll('.pageCard').forEach(c => c.classList.toggle('show', +c.dataset.page === state.page));
    $('pageRange').value = String(state.page);
    $('pageLabel').textContent = state.page + ' / ' + total;
    markPage(state.page);
    saveProgress();
    const card = document.querySelector(`.pageCard[data-page="${state.page}"]`);
    if (card) layoutPage(card.querySelector('.page'));
    const first = state.bubbles.find(b => b.page === state.page);
    if (first && state.current && state.current.page !== state.page) openBubble(first.id, { silentScroll: true });
    window.scrollTo({top: $('reader').offsetTop - 70, behavior: 'smooth'});
  }

  function renderVocab(){
    const body = $('vocabBody');
    if (!state.vocab.length) {
      body.innerHTML = `<p class="muted">No saved words yet. Open a bubble, tap a French word, then tap <b>+ Save word</b>.</p>`;
      return;
    }
    const card = state.vocab[0];
    body.innerHTML = `<div class="flash" id="flashCard">
        <p class="fw" lang="fr">${escapeHTML(card.t)}</p>
        <p class="fm" id="flashMean" hidden>${escapeHTML(card.m)} · ${escapeHTML(card.n || '')}</p>
        <div class="rowBtns" style="justify-content:center;margin-top:12px">
          <button type="button" data-v="flip">Show meaning</button>
          <button type="button" data-v="hear">Hear</button>
          <button type="button" data-v="next">Next card</button>
        </div>
      </div>` + state.vocab.map((v,i) => `<div class="vocabItem">
        <b lang="fr">${escapeHTML(v.t)}</b>
        <div>${escapeHTML(v.m)}</div>
        <div class="muted">${escapeHTML(v.n || '')}</div>
        <div class="rowBtns">
          <button type="button" data-hear="${i}">Hear</button>
          <button type="button" data-del="${i}">Remove</button>
        </div>
      </div>`).join('');
  }

  function openVocab(){
    renderVocab();
    $('drawerMask').classList.add('open');
    $('vocabDrawer').classList.add('open');
  }
  function closeVocab(){
    $('drawerMask').classList.remove('open');
    $('vocabDrawer').classList.remove('open');
  }

  function observePages(){
    const io = new IntersectionObserver((entries) => {
      entries.forEach(en => {
        if (en.isIntersecting && en.intersectionRatio >= 0.45) markPage(+en.target.dataset.page);
      });
    }, { threshold: [0.45] });
    document.querySelectorAll('.page').forEach(p => io.observe(p));
  }

  async function boot(){
    loadPrefs(); loadProgress(); loadVocab();
    setOverlay(state.overlay);
    setRead(state.read);
    updateStats();
    renderStudy();
    try {
      const res = await fetch('data/blackjack-ch1.json');
      if (!res.ok) throw new Error('Could not load chapter data (' + res.status + ')');
      state.data = await res.json();
      state.bubbles = [];
      state.data.pages.forEach(p => p.bubbles.forEach(b => {
        const item = Object.assign({ page: p.index }, b);
        state.bubbles.push(item);
        state.byId[item.id] = item;
      }));
      $('chapterTitle').textContent = state.data.frenchTitle;
      $('chapterSub').textContent = state.data.chapterTitle + ' · ' + state.data.title;
      $('licenseNote').textContent = state.data.licenseNote;
      renderPages();
      observePages();
      updateStats();
      if (state.read === 'page') showPage(state.page || 1);
      layoutAll();
    } catch (err) {
      $('pages').innerHTML = `<p class="empty">The manga chapter did not load. ${escapeHTML(err.message || err)}</p>`;
    }
  }

  document.addEventListener('click', (e) => {
    const bub = e.target.closest('.bubble, .pin');
    if (bub && bub.dataset.id) { openBubble(bub.dataset.id); return; }
    const ov = e.target.closest('[data-overlay]');
    if (ov) { setOverlay(ov.dataset.overlay); return; }
    const rd = e.target.closest('[data-read]');
    if (rd) { setRead(rd.dataset.read); return; }
    if (e.target.closest('#vocabBtn')) { openVocab(); return; }
    if (e.target.closest('#closeVocab') || e.target === $('drawerMask')) { closeVocab(); return; }
    if (e.target === $('sheetMask') || e.target.closest('#closeSheet')) { closeSheet(); return; }
    if (e.target.closest('#prevPage')) { showPage(state.page - 1); return; }
    if (e.target.closest('#nextPage')) { showPage(state.page + 1); return; }
    const hear = e.target.closest('[data-hear]');
    if (hear) { speak(state.vocab[+hear.dataset.hear].t, 1); return; }
    const del = e.target.closest('[data-del]');
    if (del) { state.vocab.splice(+del.dataset.del, 1); saveVocab(); updateStats(); renderVocab(); return; }
    const v = e.target.closest('[data-v]');
    if (v) {
      if (!state.vocab.length) return;
      if (v.dataset.v === 'flip') { const m = $('flashMean'); if (m) m.hidden = !m.hidden; }
      if (v.dataset.v === 'hear') speak(state.vocab[0].t, 1);
      if (v.dataset.v === 'next') { state.vocab.push(state.vocab.shift()); saveVocab(); renderVocab(); }
    }
  });
  $('pageRange').addEventListener('input', e => showPage(+e.target.value));
  addEventListener('resize', () => { layoutAll(); if (innerWidth >= 980) closeSheet(); });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeSheet(); closeVocab(); }
    if (e.key === 'ArrowRight') stepBubble(1);
    if (e.key === 'ArrowLeft') stepBubble(-1);
  });
  if (speechSynthesis) speechSynthesis.onvoiceschanged = () => {};
  boot();
})();
