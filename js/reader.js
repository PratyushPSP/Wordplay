(function(){
  const $ = (id) => document.getElementById(id);
  const WP = window.Wordplay;
  const PREF_KEY = 'wordplay-manga-prefs';

  const state = {
    series: 'healer',
    ep: 'ep01',
    kind: 'overlay',
    data: null,
    index: null,
    vocab: {},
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
    saved: [],
    rate: 1
  };

  function pad(n){ return String(n).padStart(2,'0'); }
  function useSheet(){
    const w = innerWidth, h = innerHeight;
    if (w < 768) return true;
    if (w < 1120 && h >= w) return true;
    return false;
  }
  function params(){
    const q = new URLSearchParams(location.search);
    const series = q.get('series') || 'healer';
    const rawEp = q.get('ep');
    const seriesOk = ['healer','peppercarrot','blackjack'].includes(series) ? series : 'healer';
    let ep = /^ep\d{2}$/.test(rawEp || '') ? rawEp : '';
    if (!ep && seriesOk === 'blackjack') {
      const last = WP.loadLast();
      const stored = WP.loadBlackjackProgress();
      if (last && last.series === 'blackjack' && /^ep0[1-7]$/.test(last.ep || '')) ep = last.ep;
      else if (stored && /^ep0[1-7]$/.test(stored.lastEp || '')) ep = stored.lastEp;
      else ep = 'ep01';
    }
    if (!ep) ep = 'ep01';
    if (seriesOk === 'blackjack' && !/^ep0[1-7]$/.test(ep)) ep = 'ep01';
    return { series: seriesOk, ep, explicitEp: !!rawEp };
  }
  function progressKey(){
    if (state.series === 'blackjack') return WP.BJ_KEY;
    if (state.series === 'healer') return WP.HEALER_KEY;
    return WP.PC_KEY;
  }
  function loadProgress(){
    if (state.series === 'peppercarrot') {
      const all = WP.loadJSON(WP.PC_KEY, {});
      const p = all[state.ep] || {};
      state.pagesRead = new Set(p.pages || []);
      state.bubblesStudied = new Set(p.bubbles || []);
      state.page = p.page || 1;
      return;
    }
    if (state.series === 'blackjack') {
      const all = WP.loadBlackjackProgress();
      const p = all[state.ep] || {};
      state.pagesRead = new Set(p.pages || []);
      state.bubblesStudied = new Set(p.bubbles || []);
      state.page = p.page || 1;
      return;
    }
    const p = WP.loadJSON(progressKey(), {});
    state.pagesRead = new Set(p.pages || []);
    state.bubblesStudied = new Set(p.bubbles || []);
    if (p.page) state.page = p.page;
  }
  function saveProgress(){
    const payload = {
      pages: [...state.pagesRead],
      bubbles: [...state.bubblesStudied],
      page: state.page,
      last: state.current && state.current.id
    };
    if (state.series === 'peppercarrot') {
      const all = WP.loadJSON(WP.PC_KEY, {});
      all[state.ep] = payload;
      WP.saveJSON(WP.PC_KEY, all);
    } else if (state.series === 'blackjack') {
      const all = WP.loadBlackjackProgress();
      all[state.ep] = payload;
      all.lastEp = state.ep;
      WP.saveJSON(WP.BJ_KEY, all);
    } else {
      WP.saveJSON(progressKey(), payload);
    }
    WP.saveLast({ series: state.series, ep: state.ep, page: state.page });
  }
  function loadPrefs(){
    const p = WP.loadJSON(PREF_KEY, {});
    if (p.overlay) state.overlay = p.overlay;
    if (p.read) state.read = p.read;
    if (typeof p.alwaysEn === 'boolean') state.alwaysEn = p.alwaysEn;
    if (p.rate === 0.75 || p.rate === 1) state.rate = p.rate;
    state.showEn = state.alwaysEn ? true : (p.showEn !== false);
  }
  function savePrefs(){
    WP.saveJSON(PREF_KEY, { overlay: state.overlay, read: state.read, alwaysEn: state.alwaysEn, showEn: state.showEn, rate: state.rate });
  }
  function loadSaved(){ state.saved = WP.loadVocab(); }

  function setOverlay(mode){
    if (state.kind === 'lettered' && mode === 'original') mode = 'english';
    if (state.kind !== 'lettered' && mode === 'english') mode = 'original';
    state.overlay = mode;
    document.body.classList.remove('mode-french','mode-both','mode-original','mode-english');
    const cls = mode === 'both' ? 'mode-both' : mode === 'original' ? 'mode-original' : mode === 'english' ? 'mode-english' : 'mode-french';
    document.body.classList.add(cls);
    document.querySelectorAll('[data-overlay]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.overlay === mode)));
    savePrefs();
    if (state.kind === 'lettered') swapLetteredImages();
    else layoutAll();
  }
  function setRead(mode){
    state.read = mode;
    document.body.classList.toggle('read-page', mode === 'page');
    document.body.classList.toggle('read-scroll', mode !== 'page');
    document.querySelectorAll('[data-read]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.read === mode)));
    savePrefs();
    if (mode === 'page' && state.data) showPage(state.page);
    if (state.kind !== 'lettered') layoutAll();
  }

  function paintStudied(){
    document.querySelectorAll('.bubble, .hotspot, .pin').forEach(el => {
      el.classList.toggle('studied', state.bubblesStudied.has(el.dataset.id));
    });
  }
  function updateStats(){
    const pages = state.data ? state.data.pages.length : 0;
    const totalB = state.bubbles.length;
    $('stPages').textContent = state.pagesRead.size + ' / ' + pages;
    $('stBubbles').textContent = state.bubblesStudied.size + ' / ' + totalB;
    $('stVocab').textContent = String(state.saved.length);
    const count = document.getElementById('vocabCount');
    if (count) count.textContent = String(state.saved.length);
    const readerVocab = $('readerVocab');
    if (readerVocab) readerVocab.textContent = String(state.saved.length);
    const pct = totalB ? Math.round(100 * state.bubblesStudied.size / totalB) : 0;
    $('progBar').style.width = pct + '%';
    $('progLabel').textContent = pct + '% of bubbles studied';
    const hud = $('hudCount');
    if (hud) hud.textContent = pad(state.page) + '/' + pad(pages || 0);
    paintStudied();
  }
  function markPage(n){
    if (!state.pagesRead.has(n)) { state.pagesRead.add(n); saveProgress(); updateStats(); }
    else {
      const hud = $('hudCount');
      if (hud && state.data) hud.textContent = pad(n) + '/' + pad(state.data.pages.length);
    }
  }

  function pageImage(p){
    if (state.kind === 'lettered') return state.overlay === 'english' ? p.enImageUrl : p.frImageUrl;
    return p.image;
  }
  function bubbleHTML(b, i){
    if (state.kind === 'lettered') {
      return `<button type="button" class="hotspot" data-id="${b.id}" style="left:${b.x}%;top:${b.y}%;width:${b.w}%;height:${b.h}%" aria-label="Study bubble: ${WP.escapeHTML(b.fr)}"></button>
        <span class="enPill" data-id="${b.id}" style="left:${Math.min(b.x, 58)}%;top:${Math.min(b.y + b.h + 0.6, 92)}%">${WP.escapeHTML(b.en)}</span>`;
    }
    const type = b.type || 'speech';
    return `<button type="button" class="bubble ${type}" data-id="${b.id}" style="left:${b.x}%;top:${b.y}%;width:${b.w}%;height:${b.h}%" aria-label="Study bubble: ${WP.escapeHTML(b.fr)}">
      <span class="fr" lang="fr">${WP.escapeHTML(b.fr)}</span>
      <span class="en">${WP.escapeHTML(b.en)}</span>
    </button>
    <button type="button" class="pin" data-id="${b.id}" style="left:calc(${b.x + b.w/2}% - 14px);top:calc(${b.y + b.h/2}% - 14px)" aria-label="Bubble ${i+1}">${i+1}</button>`;
  }

  function renderPages(){
    const host = $('pages');
    host.innerHTML = state.data.pages.map(p => {
      const lazy = p.index > 2 ? 'lazy' : 'eager';
      const bubbles = p.bubbles.map((b,i) => bubbleHTML(b,i)).join('');
      const alt = (state.data.frenchTitle || state.data.title || 'Story') + ', page ' + p.index;
      return `<article class="pageCard${p.index===1?' show':''}" data-page="${p.index}" id="page-${p.index}">
        <div class="pageMeta"><span>Page ${p.index} / ${state.data.pages.length}</span><span>${p.bubbles.length} bubble${p.bubbles.length===1?'':'s'}</span></div>
        <div class="page" data-page="${p.index}">
          <img src="${pageImage(p)}" width="${p.width || 900}" height="${p.height || 1200}" alt="${WP.escapeHTML(alt)}" loading="${lazy}" decoding="async">
          ${bubbles}
        </div>
      </article>`;
    }).join('');
    host.querySelectorAll('img').forEach(img => {
      const done = () => { if (state.kind !== 'lettered') layoutPage(img.closest('.page')); };
      if (img.complete) done();
      else img.addEventListener('load', done);
    });
    const firstUnread = state.bubbles.find(b => !state.bubblesStudied.has(b.id));
    const hintId = firstUnread ? firstUnread.id : (state.bubbles[0] && state.bubbles[0].id);
    if (hintId) {
      const first = host.querySelector((state.kind === 'lettered' ? '.hotspot' : '.bubble') + '[data-id="'+hintId+'"]');
      if (first) first.classList.add('hint');
    }
    $('pageRange').max = String(state.data.pages.length);
    paintStudied();
  }
  function swapLetteredImages(){
    state.data.pages.forEach(p => {
      const img = document.querySelector(`.pageCard[data-page="${p.index}"] img`);
      if (img) img.src = pageImage(p);
    });
  }

  function layoutPage(pageEl){
    if (!pageEl || state.kind === 'lettered') return;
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
  function layoutAll(){ document.querySelectorAll('.page').forEach(layoutPage); }

  function findBubble(id){ return state.byId[id]; }
  function bubbleIndex(id){ return state.bubbles.findIndex(b => b.id === id); }

  function openBubble(id, opts){
    const b = findBubble(id);
    if (!b) return;
    const fresh = !state.bubblesStudied.has(id);
    state.current = b;
    state.word = null;
    state.bubblesStudied.add(id);
    if (fresh) WP.noteBubbleStudy();
    markPage(b.page);
    saveProgress();
    updateStats();
    document.body.classList.add('spotlight');
    document.querySelectorAll('.bubble.on,.pin.on,.hotspot.on').forEach(el => el.classList.remove('on'));
    document.querySelectorAll(`[data-id="${id}"]`).forEach(el => el.classList.add('on'));
    const hint = document.querySelector('.bubble.hint, .hotspot.hint');
    if (hint) hint.classList.remove('hint');
    if (state.alwaysEn) state.showEn = true;
    renderStudy();
    if (useSheet()) openSheet();
    if (!(opts && opts.silentScroll) && state.read === 'scroll') {
      const el = document.querySelector(`.bubble[data-id="${id}"], .hotspot[data-id="${id}"]`);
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
    return `<h2>Breakdown lens</h2><p class="empty">Tap any speech bubble on the page. You’ll get the English meaning, a word-by-word matrix, and audio.</p>`;
  }
  function studyHTML(b){
    const idx = bubbleIndex(b.id);
    const words = b.words || [];
    const tokens = words.map((w,i) => `<button type="button" class="tok${state.word===i?' on':''}" data-wi="${i}" lang="fr"><b>${WP.escapeHTML(w.t)}</b><span>${WP.escapeHTML(w.m)}</span></button>`).join('');
    const w = state.word != null ? words[state.word] : null;
    const saved = w && WP.hasWord(state.saved, w.t, w.m);
    const detail = w ? `<div class="detail">
        <p class="mean">${WP.escapeHTML(w.m)}</p>
        <p class="note">${WP.escapeHTML(w.n || 'word')}</p>
        <div class="wordActs">
          <button type="button" data-act="slow">Slow 0.75×</button>
          <button type="button" data-act="say">Hear 1.0×</button>
          <button type="button" class="primary" data-act="save">${saved ? 'Saved' : '+ Save'}</button>
        </div>
      </div>` : `<p class="empty">Tap a French chip to hear it and save it.</p>`;
    return `<h2>Page ${b.page} · bubble ${idx+1} of ${state.bubbles.length}</h2>
      <p class="frLine" lang="fr">${WP.escapeHTML(b.fr)}</p>
      <p class="enLine"${state.showEn?'':' hidden'}>${WP.escapeHTML(b.en)}</p>
      <div class="audioBar">
        <button type="button" class="playFr" data-act="listen">Play FR</button>
        <div class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
        <div class="speedPills">
          <button type="button" data-act="rateSlow" aria-pressed="${state.rate===0.75}">0.75×</button>
          <button type="button" data-act="rateNorm" aria-pressed="${state.rate===1}">1.0×</button>
        </div>
      </div>
      <div class="tokens">${tokens}</div>
      ${detail}
      <div class="rowBtns">
        <button type="button" data-act="toggleEn">${state.showEn ? 'Hide English' : 'Show English'}</button>
      </div>
      <div class="stepper">
        <button type="button" data-act="prevB">← Prev Bubble</button>
        <span>Bubble ${idx+1}/${state.bubbles.length}</span>
        <button type="button" data-act="nextB">Next Bubble →</button>
      </div>
      <label class="always"><input type="checkbox" data-act="alwaysEn"${state.alwaysEn?' checked':''}> Always show English</label>`;
  }
  function bindStudy(root){
    if (!root) return;
    root.onclick = (e) => {
      const tok = e.target.closest('.tok');
      if (tok) {
        state.word = +tok.dataset.wi;
        const b = state.current;
        if (b && b.words[state.word]) WP.speak(b.words[state.word].t, state.rate);
        renderStudy();
        return;
      }
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;
      const b = state.current;
      if (act === 'listen' && b) WP.speak(b.fr, state.rate);
      if (act === 'toggleEn') { state.showEn = !state.showEn; savePrefs(); renderStudy(); }
      if (act === 'alwaysEn') { state.alwaysEn = btn.checked; if (state.alwaysEn) state.showEn = true; savePrefs(); renderStudy(); }
      if (act === 'prevB') stepBubble(-1);
      if (act === 'nextB') stepBubble(1);
      if (act === 'rateSlow') { state.rate = 0.75; savePrefs(); if (b) WP.speak(b.fr, 0.75); renderStudy(); }
      if (act === 'rateNorm') { state.rate = 1; savePrefs(); if (b) WP.speak(b.fr, 1); renderStudy(); }
      if (act === 'slow' && b && state.word != null) WP.speak(b.words[state.word].t, 0.75);
      if (act === 'say' && b && state.word != null) WP.speak(b.words[state.word].t, 1);
      if (act === 'save' && b && state.word != null) saveWord(b, b.words[state.word]);
    };
  }
  function saveWord(b, w){
    state.saved = WP.addWord({ t: w.t, m: w.m, n: w.n || '', fr: b.fr, en: b.en, id: b.id });
    updateStats(); renderStudy();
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
    document.body.classList.remove('spotlight');
  }

  function showPage(n){
    if (!state.data) return;
    const total = state.data.pages.length;
    state.page = Math.max(1, Math.min(total, n));
    document.querySelectorAll('.pageCard').forEach(c => c.classList.toggle('show', +c.dataset.page === state.page));
    $('pageRange').value = String(state.page);
    $('pageLabel').textContent = pad(state.page) + ' / ' + pad(total);
    markPage(state.page);
    saveProgress();
    const card = document.querySelector(`.pageCard[data-page="${state.page}"]`);
    if (card && state.kind !== 'lettered') layoutPage(card.querySelector('.page'));
    const first = state.bubbles.find(b => b.page === state.page);
    if (first && state.current && state.current.page !== state.page) openBubble(first.id, { silentScroll: true });
    window.scrollTo({top: 0, behavior: 'smooth'});
  }

  function observePages(){
    const io = new IntersectionObserver((entries) => {
      entries.forEach(en => {
        if (en.isIntersecting && en.intersectionRatio >= 0.45) {
          const n = +en.target.dataset.page;
          state.page = n;
          markPage(n);
          updateStats();
        }
      });
    }, { threshold: [0.45] });
    document.querySelectorAll('.page').forEach(p => io.observe(p));
  }

  function normalizePages(rawPages, lettered, useVocab){
    return rawPages.map(p => ({
      index: p.index || p.page,
      image: p.image,
      frImageUrl: p.frImageUrl,
      enImageUrl: p.enImageUrl,
      width: p.width,
      height: p.height,
      bubbles: (p.bubbles || []).map(b => {
        const words = b.words && b.words.length
          ? b.words
          : ((lettered || useVocab) ? WP.wordsFromFrench(b.fr, state.vocab) : []);
        return Object.assign({}, b, { words, type: b.type || 'speech' });
      })
    }));
  }

  function multiChapter(){
    return state.series === 'peppercarrot' || state.series === 'blackjack';
  }
  function chapterList(){
    if (!state.index) return [];
    return state.series === 'blackjack' ? (state.index.chapters || []) : (state.index.episodes || []);
  }
  function chapterHref(ep){
    return 'reader.html?series=' + state.series + '&ep=' + ep;
  }
  function paintChrome(){
    document.querySelectorAll('[data-series]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.series === state.series)));
    const orig = $('origBtn');
    if (state.kind === 'lettered') {
      orig.dataset.overlay = 'english';
      orig.textContent = 'EN';
    } else {
      orig.dataset.overlay = 'original';
      orig.textContent = 'ORIG';
    }
    if (multiChapter()) {
      $('epPick').hidden = false;
      $('epNav').classList.add('show');
    } else {
      $('epPick').hidden = true;
      $('epNav').classList.remove('show');
    }
  }
  function paintEpisodeNav(){
    if (!multiChapter() || !state.index) return;
    const list = chapterList();
    const n = parseInt(state.ep.slice(2), 10);
    const last = list.length || (state.series === 'blackjack' ? 7 : 39);
    const noun = state.series === 'blackjack' ? 'chapter' : 'episode';
    const prev = $('prevEp'), next = $('nextEp');
    prev.textContent = '← Previous ' + noun;
    next.textContent = 'Next ' + noun + ' →';
    if (n > 1) { prev.href = chapterHref('ep' + String(n-1).padStart(2,'0')); prev.hidden = false; }
    else { prev.hidden = true; }
    if (n < last) { next.href = chapterHref('ep' + String(n+1).padStart(2,'0')); next.hidden = false; }
    else { next.hidden = true; }
  }
  function renderEpisodeDrawer(){
    if (!state.index) return;
    const list = chapterList();
    const heading = document.querySelector('#epDrawer .drawerHead h2');
    if (heading) heading.textContent = state.series === 'blackjack' ? (list.length + ' chapters') : (list.length + ' episodes');
    $('epDrawer').setAttribute('aria-label', state.series === 'blackjack' ? 'Black Jack chapters' : 'Pepper and Carrot episodes');
    $('epBody').innerHTML = '<div class="epGrid">' + list.map(ep => {
      const cover = ep.coverUrl || ep.coverImage || '';
      const label = state.series === 'blackjack' ? 'Ch. ' : 'Ep. ';
      return `<a class="epCard${ep.id===state.ep?' on':''}" href="${chapterHref(ep.id)}">
        <img src="${WP.escapeHTML(cover)}" alt="" loading="lazy">
        <b>${label}${ep.number} · ${WP.escapeHTML(ep.titleFr)}</b>
        <span>${WP.escapeHTML(ep.titleEn)}</span>
      </a>`;
    }).join('') + '</div>';
  }
  function openEp(){ $('epMask').classList.add('open'); $('epDrawer').classList.add('open'); }
  function closeEp(){ $('epMask').classList.remove('open'); $('epDrawer').classList.remove('open'); }

  async function loadSeries(){
    const p = params();
    state.series = p.series;
    state.ep = p.ep;
    state.kind = state.series === 'peppercarrot' ? 'lettered' : 'overlay';
    state.current = null;
    state.word = null;
    state.byId = {};
    state.bubbles = [];
    loadProgress();
    paintChrome();
    WP.saveLast({ series: state.series, ep: state.ep, page: state.page });

    if (state.series === 'healer') {
      const res = await fetch('data/original-manhwa-ch1.json');
      if (!res.ok) throw new Error('Could not load the healer story (' + res.status + ')');
      const raw = await res.json();
      state.data = {
        title: raw.titleEn,
        frenchTitle: raw.title,
        pages: normalizePages(raw.pages, false)
      };
      $('seriesKicker').textContent = 'Start Here · A1 Beginner';
      $('chapterTitle').textContent = raw.title;
      $('chapterSub').textContent = raw.episodeTitle + ' · ' + raw.titleEn + ' · ' + raw.episodeTitleEn;
      $('licenseNote').textContent = raw.license + ' Pepper&Carrot by David Revoy (www.peppercarrot.com), CC BY 4.0. Give My Regards to Black Jack by Shuho Sato is free for secondary use.';
      document.title = raw.title + ' · Wordplay';
    } else if (state.series === 'blackjack') {
      const [manRes, vocRes] = await Promise.all([
        fetch('data/blackjack/manifest.json'),
        fetch('data/blackjack/vocab.json')
      ]);
      if (!manRes.ok || !vocRes.ok) throw new Error('Could not load Black Jack');
      state.index = await manRes.json();
      state.vocab = await vocRes.json();
      const known = (state.index.chapters || []).map(ch => ch.id);
      if (known.length && known.indexOf(state.ep) === -1) state.ep = known[0];
      const epRes = await fetch('data/blackjack/chapters/' + state.ep + '.json');
      if (!epRes.ok) throw new Error('Could not load Black Jack (' + epRes.status + ')');
      const raw = await epRes.json();
      state.data = {
        title: raw.title,
        frenchTitle: raw.frenchTitle,
        pages: normalizePages(raw.pages, false, true)
      };
      $('seriesKicker').textContent = 'Intermediate–Advanced · Vol. 1 · Chapter ' + raw.number + ' of ' + (state.index.chapterCount || 7);
      $('chapterTitle').textContent = raw.frenchTitle;
      $('chapterSub').textContent = raw.chapterTitle + ' · ' + raw.titleEn;
      $('licenseNote').textContent = raw.attribution || state.index.attribution || 'Give My Regards to Black Jack / SHUHO SATO';
      $('epPick').textContent = 'Chapter ' + raw.number + ' · ' + raw.titleFr;
      document.title = raw.frenchTitle + ' · Chapter ' + raw.number + ' · Wordplay';
      if (!p.explicitEp) {
        const url = new URL(location.href);
        url.searchParams.set('series', 'blackjack');
        url.searchParams.set('ep', state.ep);
        history.replaceState(null, '', url.pathname + url.search);
      }
      renderEpisodeDrawer();
      paintEpisodeNav();
    } else {
      const [idxRes, vocRes, epRes] = await Promise.all([
        fetch('data/peppercarrot/peppercarrot-index.json'),
        fetch('data/peppercarrot/vocab.json'),
        fetch('data/peppercarrot/episodes/' + state.ep + '.json')
      ]);
      if (!idxRes.ok || !vocRes.ok || !epRes.ok) throw new Error('Could not load Pepper&Carrot');
      state.index = await idxRes.json();
      state.vocab = await vocRes.json();
      const raw = await epRes.json();
      state.data = {
        title: raw.titleEn,
        frenchTitle: raw.titleFr,
        pages: normalizePages(raw.pages, true)
      };
      $('seriesKicker').textContent = 'Easy–Intermediate · Episode ' + raw.number + ' of 39';
      $('chapterTitle').textContent = raw.titleFr;
      $('chapterSub').textContent = raw.titleEn + ' · Pepper&Carrot by David Revoy';
      $('licenseNote').textContent = state.index.attribution + '. Give My Regards to Black Jack by Shuho Sato is free for secondary use.';
      $('epPick').textContent = 'Episode ' + raw.number + ' · ' + raw.titleFr;
      document.title = raw.titleFr + ' · Pepper&Carrot · Wordplay';
      renderEpisodeDrawer();
      paintEpisodeNav();
    }

    state.data.pages.forEach(pg => pg.bubbles.forEach(b => {
      const item = Object.assign({ page: pg.index }, b);
      state.bubbles.push(item);
      state.byId[item.id] = item;
    }));
    renderPages();
    observePages();
    updateStats();
    if (state.read === 'page') showPage(state.page || 1);
    if (state.kind !== 'lettered') layoutAll();
  }

  async function boot(){
    loadPrefs(); loadSaved();
    setRead(state.read);
    updateStats();
    renderStudy();
    try {
      await loadSeries();
      setOverlay(state.overlay);
    } catch (err) {
      $('pages').innerHTML = `<p class="empty">The story did not load. ${WP.escapeHTML(err.message || err)}</p>`;
    }
  }

  let lastY = 0;
  addEventListener('scroll', () => {
    if (innerWidth >= 768) { document.body.classList.remove('hud-hide'); return; }
    const y = scrollY;
    if (y > lastY + 8 && y > 40) document.body.classList.add('hud-hide');
    else if (y < lastY - 8) document.body.classList.remove('hud-hide');
    lastY = y;
  }, { passive: true });

  let touchX = null;
  addEventListener('touchstart', (e) => {
    if (state.read !== 'page') return;
    touchX = e.changedTouches[0].clientX;
  }, { passive: true });
  addEventListener('touchend', (e) => {
    if (state.read !== 'page' || touchX == null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(dx) < 48) return;
    if (dx < 0) showPage(state.page + 1);
    else showPage(state.page - 1);
  }, { passive: true });

  const sheet = $('studySheet');
  let dragY = null;
  function dragStart(y){ dragY = y; }
  function dragMove(y){
    if (dragY == null) return;
    const dy = Math.max(0, y - dragY);
    sheet.style.transform = 'translateY(' + dy + 'px)';
  }
  function dragEnd(y){
    if (dragY == null) return;
    const dy = y - dragY;
    dragY = null;
    sheet.style.transform = '';
    if (dy > 72) closeSheet();
  }
  sheet.addEventListener('touchstart', (e) => {
    if (e.target.closest('#sheetGrab, .grab')) dragStart(e.touches[0].clientY);
  }, { passive: true });
  sheet.addEventListener('touchmove', (e) => { if (dragY != null) dragMove(e.touches[0].clientY); }, { passive: true });
  sheet.addEventListener('touchend', (e) => { if (dragY != null) dragEnd(e.changedTouches[0].clientY); });

  document.addEventListener('click', (e) => {
    const bub = e.target.closest('.bubble, .pin, .hotspot');
    if (bub && bub.dataset.id) { openBubble(bub.dataset.id); return; }
    if (e.target.closest('.page') && !e.target.closest('.bubble, .pin, .hotspot, .controlPill, .hud')) {
      document.body.classList.remove('hud-hide');
    }
    const ov = e.target.closest('[data-overlay]');
    if (ov) { setOverlay(ov.dataset.overlay); return; }
    const rd = e.target.closest('[data-read]');
    if (rd) { setRead(rd.dataset.read); return; }
    const sw = e.target.closest('[data-series]');
    if (sw) {
      const s = sw.dataset.series;
      if (s === 'peppercarrot' || s === 'blackjack') {
        const ep = s === state.series ? state.ep : 'ep01';
        location.href = 'reader.html?series=' + s + '&ep=' + ep;
      } else {
        location.href = 'reader.html?series=' + s;
      }
      return;
    }
    if (e.target.closest('#epPick')) { openEp(); return; }
    if (e.target.closest('#closeEp') || e.target.id === 'epMask') { closeEp(); return; }
    if (e.target === $('sheetMask') || e.target.closest('#closeSheet')) { closeSheet(); return; }
    if (e.target.closest('#prevPage')) { showPage(state.page - 1); return; }
    if (e.target.closest('#nextPage')) { showPage(state.page + 1); return; }
  });
  $('pageRange').addEventListener('input', e => showPage(+e.target.value));
  addEventListener('resize', () => { layoutAll(); if (!useSheet()) closeSheet(); });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeSheet(); closeEp(); }
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.key === 'ArrowRight') stepBubble(1);
    if (e.key === 'ArrowLeft') stepBubble(-1);
  });
  window.addEventListener('wordplay-vocab', () => { loadSaved(); updateStats(); });
  window.addEventListener('wordplay-speak', (e) => {
    document.body.classList.toggle('speaking', !!(e.detail && e.detail.speaking));
  });
  if (speechSynthesis) speechSynthesis.onvoiceschanged = () => {};
  boot();
})();
