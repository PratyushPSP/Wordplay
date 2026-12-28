(function(){
  const $ = (id) => document.getElementById(id);
  const WP = window.Wordplay;
  const PREF_KEY = 'wordplay-manga-prefs';
  const PIN = 24;
  const MIN_DIST = 28;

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
    overlay: 'pins',
    lang: 'both',
    read: 'scroll',
    page: 1,
    pagesRead: new Set(),
    bubblesStudied: new Set(),
    saved: [],
    rate: 1,
    gloss: {}
  };

  function pad(n){ return String(n).padStart(2,'0'); }
  function params(){
    const q = new URLSearchParams(location.search);
    const series = q.get('series') || 'healer';
    const rawEp = q.get('ep');
    const seriesOk = ['healer','peppercarrot','blackjack','lames-de-mumbai'].includes(series) ? series : 'healer';
    let ep = /^ep\d{2}$/.test(rawEp || '') ? rawEp : '';
    if (!ep && seriesOk === 'blackjack') {
      const last = WP.loadLast();
      const stored = WP.loadBlackjackProgress();
      if (last && last.series === 'blackjack' && /^ep0[1-7]$/.test(last.ep || '')) ep = last.ep;
      else if (stored && /^ep0[1-7]$/.test(stored.lastEp || '')) ep = stored.lastEp;
      else ep = 'ep01';
    }
    if (!ep && seriesOk === 'lames-de-mumbai') {
      const last = WP.loadLast();
      const stored = WP.loadLamesProgress();
      if (last && last.series === 'lames-de-mumbai' && /^ep0[1-4]$/.test(last.ep || '')) ep = last.ep;
      else if (stored && /^ep0[1-4]$/.test(stored.lastEp || '')) ep = stored.lastEp;
      else ep = 'ep01';
    }
    if (!ep) ep = 'ep01';
    if (seriesOk === 'blackjack' && !/^ep0[1-7]$/.test(ep)) ep = 'ep01';
    if (seriesOk === 'lames-de-mumbai' && !/^ep0[1-4]$/.test(ep)) ep = 'ep01';
    return { series: seriesOk, ep, explicitEp: !!rawEp };
  }
  function progressKey(){
    if (state.series === 'blackjack') return WP.BJ_KEY;
    if (state.series === 'healer') return WP.HEALER_KEY;
    if (state.series === 'lames-de-mumbai') return WP.LAMES_KEY;
    return WP.PC_KEY;
  }
  function seriesRoot(){
    return state.series === 'lames-de-mumbai' ? 'assets/comics/lames-de-mumbai/' : '';
  }
  function resolveAsset(path){
    if (!path) return '';
    if (/^(https?:|data:|assets\/)/.test(path)) return path;
    const root = seriesRoot();
    return root ? root + String(path).replace(/^\.\//, '') : path;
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
    if (state.series === 'lames-de-mumbai') {
      const all = WP.loadLamesProgress();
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
    } else if (state.series === 'lames-de-mumbai') {
      const all = WP.loadLamesProgress();
      all[state.ep] = payload;
      all.lastEp = state.ep;
      WP.saveJSON(WP.LAMES_KEY, all);
    } else {
      WP.saveJSON(progressKey(), payload);
    }
    WP.saveLast({ series: state.series, ep: state.ep, page: state.page });
  }
  function loadPrefs(){
    const p = WP.loadJSON(PREF_KEY, {});
    if (p.overlay === 'original' || p.overlay === 'english') state.overlay = 'original';
    else state.overlay = 'pins';
    if (p.lang === 'fr' || p.lang === 'both') state.lang = p.lang;
    else if (p.overlay === 'french') state.lang = 'fr';
    else state.lang = 'both';
    if (p.read) state.read = p.read;
    if (p.rate === 0.75 || p.rate === 1) state.rate = p.rate;
  }
  function savePrefs(){
    WP.saveJSON(PREF_KEY, { overlay: state.overlay, lang: state.lang, read: state.read, rate: state.rate });
  }
  function loadSaved(){ state.saved = WP.loadVocab(); }

  function setOverlay(mode){
    state.overlay = mode === 'original' ? 'original' : 'pins';
    document.body.classList.toggle('mode-original', state.overlay === 'original');
    document.body.classList.toggle('mode-pins', state.overlay !== 'original');
    document.querySelectorAll('[data-overlay]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.overlay === state.overlay)));
    savePrefs();
    layoutAll();
  }
  function setLang(mode){
    state.lang = mode === 'fr' ? 'fr' : 'both';
    document.body.classList.toggle('lang-fr', state.lang === 'fr');
    document.body.classList.toggle('lang-both', state.lang !== 'fr');
    document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang)));
    savePrefs();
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
  function setRate(rate){
    state.rate = rate === 0.75 ? 0.75 : 1;
    document.querySelectorAll('[data-rate]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.rate === state.rate)));
    savePrefs();
  }

  function paintStudied(){
    document.querySelectorAll('.pin, .dCard').forEach(el => {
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
    if (state.kind === 'lettered') return p.frImageUrl;
    return resolveAsset(p.image);
  }
  function pageNumber(b){
    const page = state.data.pages.find(p => p.index === b.page);
    if (!page) return 1;
    return page.bubbles.findIndex(x => x.id === b.id) + 1;
  }
  function pinHTML(b, i){
    return `<button type="button" class="pin" data-id="${b.id}" data-n="${i+1}" aria-label="Bubble ${i+1}: ${WP.escapeHTML(b.fr)}">${i+1}</button>`;
  }
  function wordButtons(b){
    const words = b.words && b.words.length ? b.words : WP.wordsFromFrench(b.fr, state.vocab);
    b.words = words;
    return words.map((w,i) => `<button type="button" class="w" data-id="${b.id}" data-wi="${i}" lang="fr">${WP.escapeHTML(w.t)}</button>`).join(' ');
  }
  function cardHTML(b, i){
    const savedWord = state.gloss[b.id];
    const gloss = savedWord != null && b.words[savedWord]
      ? `<p class="dGloss"><b lang="fr">${WP.escapeHTML(b.words[savedWord].t)}</b> · ${WP.escapeHTML(b.words[savedWord].m)} <span>${WP.escapeHTML(b.words[savedWord].n || '')}</span></p>`
      : '';
    const w = savedWord != null ? b.words[savedWord] : null;
    const saved = w ? WP.hasWord(state.saved, w.t, w.m) : WP.hasWord(state.saved, b.fr, b.en);
    return `<article class="dCard" data-id="${b.id}" id="card-${b.id}">
      <button type="button" class="dNum" data-id="${b.id}" aria-label="Show pin ${i+1}">${i+1}</button>
      <div class="dBody">
        <div class="dFr">${wordButtons(b)}</div>
        ${gloss}
        <p class="dEn">${WP.escapeHTML(b.en)}</p>
        <div class="dActs">
          <button type="button" data-act="listen" data-id="${b.id}">Play FR</button>
          <button type="button" class="primary" data-act="save" data-id="${b.id}">${saved ? 'Saved' : '+ Save'}</button>
        </div>
      </div>
    </article>`;
  }

  function renderPages(){
    const host = $('pages');
    host.innerHTML = state.data.pages.map(p => {
      const lazy = p.index > 2 ? 'lazy' : 'eager';
      const pins = p.bubbles.map((b,i) => pinHTML(b,i)).join('');
      const cards = p.bubbles.map((b,i) => cardHTML(b,i)).join('');
      const alt = (state.data.frenchTitle || state.data.title || 'Story') + ', page ' + p.index;
      return `<article class="pageBlock${p.index===1?' show':''}" data-page="${p.index}" id="page-${p.index}">
        <div class="pageCard">
          <div class="pageMeta"><span>Page ${p.index} / ${state.data.pages.length}</span><span>${p.bubbles.length} bubble${p.bubbles.length===1?'':'s'}</span></div>
          <div class="page" data-page="${p.index}">
            <img src="${pageImage(p)}" width="${p.width || 900}" height="${p.height || 1200}" alt="${WP.escapeHTML(alt)}" loading="${lazy}" decoding="async">
            ${pins}
          </div>
        </div>
        <section class="dialogueStrip" aria-label="Dialogue for page ${p.index}">
          <h2>Dialogue · page ${p.index}</h2>
          ${cards || '<p class="hintLine">No speech on this page.</p>'}
        </section>
      </article>`;
    }).join('');
    host.querySelectorAll('img').forEach(img => {
      const done = () => layoutPage(img.closest('.page'));
      if (img.complete) done();
      else img.addEventListener('load', done);
    });
    $('pageRange').max = String(state.data.pages.length);
    paintStudied();
    highlightCurrent();
  }

  function layoutPage(pageEl){
    if (!pageEl) return;
    const pw = pageEl.clientWidth;
    const ph = pageEl.clientHeight;
    if (!pw || !ph) return;
    const pins = [...pageEl.querySelectorAll('.pin')];
    const half = PIN / 2;
    const pts = pins.map(pin => {
      const b = state.byId[pin.dataset.id];
      const x = b ? ((b.x + b.w / 2) / 100) * pw : half;
      const y = b ? ((b.y + b.h / 2) / 100) * ph : half;
      return { el: pin, x, y };
    });
    const minDist = Math.max(MIN_DIST, PIN + 4);
    for (let pass = 0; pass < 80; pass++) {
      let moved = false;
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          let dx = pts[j].x - pts[i].x;
          let dy = pts[j].y - pts[i].y;
          let d = Math.hypot(dx, dy);
          if (d < 0.001) {
            dx = ((i + j) % 2 ? 1 : -1) * 0.8;
            dy = 0.8;
            d = Math.hypot(dx, dy);
          }
          if (d < minDist) {
            const push = (minDist - d) / 2;
            const ux = dx / d, uy = dy / d;
            pts[i].x -= ux * push;
            pts[i].y -= uy * push;
            pts[j].x += ux * push;
            pts[j].y += uy * push;
            moved = true;
          }
        }
      }
      pts.forEach(p => {
        p.x = Math.max(half + 2, Math.min(pw - half - 2, p.x));
        p.y = Math.max(half + 2, Math.min(ph - half - 2, p.y));
      });
      if (!moved) break;
    }
    pts.forEach(p => {
      p.el.style.left = (p.x - half) + 'px';
      p.el.style.top = (p.y - half) + 'px';
      p.el.style.width = PIN + 'px';
      p.el.style.height = PIN + 'px';
    });
  }
  function layoutAll(){ document.querySelectorAll('.page').forEach(layoutPage); }

  function findBubble(id){ return state.byId[id]; }
  function highlightCurrent(){
    document.querySelectorAll('.pin.on, .dCard.on, .dNum.on').forEach(el => el.classList.remove('on'));
    if (!state.current) return;
    document.querySelectorAll(`[data-id="${state.current.id}"]`).forEach(el => {
      if (el.classList.contains('pin') || el.classList.contains('dCard') || el.classList.contains('dNum')) el.classList.add('on');
    });
  }
  function pulsePin(id){
    const pin = document.querySelector(`.pin[data-id="${id}"]`);
    if (!pin) return;
    pin.classList.remove('pulse');
    void pin.offsetWidth;
    pin.classList.add('pulse');
    const r = pin.getBoundingClientRect();
    if (r.top < 90 || r.bottom > innerHeight - 70) pin.scrollIntoView({behavior:'smooth', block:'center'});
  }
  function refreshCard(id){
    const b = findBubble(id);
    const card = document.getElementById('card-' + id);
    if (!b || !card) return;
    const n = pageNumber(b);
    card.outerHTML = cardHTML(b, n - 1);
    highlightCurrent();
    paintStudied();
  }

  function openBubble(id, opts){
    const b = findBubble(id);
    if (!b) return;
    const fresh = !state.bubblesStudied.has(id);
    state.current = b;
    state.bubblesStudied.add(id);
    if (fresh) WP.noteBubbleStudy();
    markPage(b.page);
    saveProgress();
    updateStats();
    highlightCurrent();
    if (opts && opts.fromCard) pulsePin(id);
    if (!(opts && opts.silentScroll)) {
      const card = document.getElementById('card-' + id);
      if (card && !(opts && opts.fromCard)) {
        card.scrollIntoView({behavior:'smooth', block:'nearest'});
      }
    }
  }

  function saveFromCard(id){
    const b = findBubble(id);
    if (!b) return;
    const wi = state.gloss[id];
    if (wi != null && b.words[wi]) {
      const w = b.words[wi];
      state.saved = WP.addWord({ t: w.t, m: w.m, n: w.n || '', fr: b.fr, en: b.en, id: b.id });
    } else {
      state.saved = WP.addWord({ t: b.fr, m: b.en, n: 'sentence', fr: b.fr, en: b.en, id: b.id });
    }
    updateStats();
    refreshCard(id);
  }

  function showPage(n){
    if (!state.data) return;
    const total = state.data.pages.length;
    state.page = Math.max(1, Math.min(total, n));
    document.querySelectorAll('.pageBlock').forEach(c => c.classList.toggle('show', +c.dataset.page === state.page));
    $('pageRange').value = String(state.page);
    $('pageLabel').textContent = pad(state.page) + ' / ' + pad(total);
    markPage(state.page);
    saveProgress();
    const card = document.querySelector(`.pageBlock[data-page="${state.page}"]`);
    if (card) layoutPage(card.querySelector('.page'));
    window.scrollTo({top: 0, behavior: 'smooth'});
  }

  function observePages(){
    const io = new IntersectionObserver((entries) => {
      entries.forEach(en => {
        if (en.isIntersecting && en.intersectionRatio >= 0.35) {
          const n = +en.target.dataset.page;
          state.page = n;
          markPage(n);
          updateStats();
        }
      });
    }, { threshold: [0.35] });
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
          : ((lettered || useVocab) ? WP.wordsFromFrench(b.fr, state.vocab) : WP.wordsFromFrench(b.fr, state.vocab));
        return Object.assign({}, b, { words, type: b.type || 'speech' });
      })
    }));
  }

  function multiChapter(){
    return state.series === 'peppercarrot' || state.series === 'blackjack' || state.series === 'lames-de-mumbai';
  }
  function chapterList(){
    if (!state.index) return [];
    if (state.series === 'blackjack' || state.series === 'lames-de-mumbai') return state.index.chapters || [];
    return state.index.episodes || [];
  }
  function liveChapterCount(){
    const list = chapterList();
    if (list.length) return list.length;
    if (state.series === 'blackjack') return 7;
    if (state.series === 'lames-de-mumbai') return 4;
    return 39;
  }
  function chapterHref(ep){
    return 'reader.html?series=' + state.series + '&ep=' + ep;
  }
  function paintChrome(){
    document.querySelectorAll('[data-series]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.series === state.series)));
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
    const last = liveChapterCount();
    const noun = (state.series === 'blackjack' || state.series === 'lames-de-mumbai') ? 'chapter' : 'episode';
    const prev = $('prevEp'), next = $('nextEp');
    prev.textContent = '← Previous ' + noun;
    next.textContent = 'Next ' + noun + ' →';
    if (n > 1) { prev.href = chapterHref('ep' + String(n-1).padStart(2,'0')); prev.hidden = false; }
    else { prev.hidden = true; }
    if (n < last) { next.href = chapterHref('ep' + String(n+1).padStart(2,'0')); next.hidden = false; }
    else { next.hidden = true; }
  }
  function renderLamesDrawer(){
    const saga = state.saga;
    const live = {};
    (state.index.chapters || []).forEach(ch => { live[ch.id] = ch; });
    const heading = document.querySelector('#epDrawer .drawerHead h2');
    if (heading) heading.textContent = '50-chapter saga';
    $('epDrawer').setAttribute('aria-label', 'Les Lames de Mumbai chapters');
    if (!saga || !Array.isArray(saga.arcs)) {
      renderLiveChapterGrid();
      return;
    }
    $('epBody').innerHTML = saga.arcs.map(arc => {
      const chapters = (saga.chapters || []).filter(ch => ch.arc === arc.arc);
      const liveCards = chapters.filter(ch => live[ch.id]).map(ch => {
        const meta = live[ch.id];
        const cover = resolveAsset(meta.coverImage || '');
        return `<a class="epCard${ch.id===state.ep?' on':''}" href="${chapterHref(ch.id)}">
          <img src="${WP.escapeHTML(cover)}" alt="" loading="lazy">
          <b>Ch. ${ch.number} · ${WP.escapeHTML(ch.titleFr)}</b>
          <span>${WP.escapeHTML(ch.titleEn)}</span>
        </a>`;
      }).join('');
      const upcoming = chapters.filter(ch => !live[ch.id]).map(ch =>
        `<div class="sagaSoon"><b>Ch. ${ch.number} · ${WP.escapeHTML(ch.titleFr)}</b><span>Upcoming · ${WP.escapeHTML(ch.titleEn)}</span></div>`
      ).join('');
      return `<section class="sagaArc">
        <h3>Arc ${arc.arc} · ${WP.escapeHTML(arc.titleFr)}</h3>
        <p>${WP.escapeHTML(arc.titleEn)} · ${WP.escapeHTML(arc.cefr)}</p>
        ${liveCards ? '<div class="epGrid">' + liveCards + '</div>' : ''}
        ${upcoming}
      </section>`;
    }).join('');
  }
  function renderLiveChapterGrid(){
    const list = chapterList();
    const heading = document.querySelector('#epDrawer .drawerHead h2');
    const chapters = state.series === 'blackjack' || state.series === 'lames-de-mumbai';
    if (heading) heading.textContent = chapters ? (list.length + ' chapters') : (list.length + ' episodes');
    $('epDrawer').setAttribute('aria-label', chapters ? 'Story chapters' : 'Pepper and Carrot episodes');
    $('epBody').innerHTML = '<div class="epGrid">' + list.map(ep => {
      const cover = resolveAsset(ep.coverUrl || ep.coverImage || '');
      const label = chapters ? 'Ch. ' : 'Ep. ';
      return `<a class="epCard${ep.id===state.ep?' on':''}" href="${chapterHref(ep.id)}">
        <img src="${WP.escapeHTML(cover)}" alt="" loading="lazy">
        <b>${label}${ep.number} · ${WP.escapeHTML(ep.titleFr)}</b>
        <span>${WP.escapeHTML(ep.titleEn)}</span>
      </a>`;
    }).join('') + '</div>';
  }
  function renderEpisodeDrawer(){
    if (!state.index) return;
    if (state.series === 'lames-de-mumbai') {
      renderLamesDrawer();
      return;
    }
    renderLiveChapterGrid();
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
    state.gloss = {};
    state.byId = {};
    state.bubbles = [];
    state.saga = null;
    state.index = null;
    state.vocab = {};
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
    } else if (state.series === 'lames-de-mumbai') {
      const root = seriesRoot();
      const [manRes, vocRes, sagaRes] = await Promise.all([
        fetch(root + 'manifest.json'),
        fetch(root + 'vocab.json'),
        fetch(root + 'saga-outline-50.json')
      ]);
      if (!manRes.ok || !vocRes.ok) throw new Error('Could not load Les Lames de Mumbai');
      state.index = await manRes.json();
      state.vocab = await vocRes.json();
      if (sagaRes.ok) state.saga = await sagaRes.json();
      const known = (state.index.chapters || []).map(ch => ch.id);
      if (known.length && known.indexOf(state.ep) === -1) state.ep = known[0];
      const epRes = await fetch(root + 'chapters/' + state.ep + '.json');
      if (!epRes.ok) throw new Error('Could not load Les Lames de Mumbai (' + epRes.status + ')');
      const raw = await epRes.json();
      state.data = {
        title: raw.titleEn || raw.title,
        frenchTitle: raw.title,
        pages: normalizePages(raw.pages, false, true)
      };
      $('seriesKicker').textContent = (raw.cefr || 'A1') + ' Beginner · Chapter ' + raw.number + ' of ' + (state.index.totalPlannedChapters || 50);
      $('chapterTitle').textContent = raw.title;
      $('chapterSub').textContent = raw.chapterTitle + ' · ' + (raw.episodeTitleEn || raw.titleEn) + (raw.location ? ' · ' + raw.location : '');
      $('licenseNote').textContent = raw.license || 'Original Indian mythic-action manhwa created for Wordplay French learning.';
      $('epPick').textContent = 'Chapter ' + raw.number + ' · ' + raw.titleFr;
      document.title = raw.title + ' · Chapter ' + raw.number + ' · Wordplay';
      if (!p.explicitEp) {
        const url = new URL(location.href);
        url.searchParams.set('series', 'lames-de-mumbai');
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
    layoutAll();
  }

  async function boot(){
    loadPrefs(); loadSaved();
    setOverlay(state.overlay);
    setLang(state.lang);
    setRead(state.read);
    setRate(state.rate);
    updateStats();
    try {
      await loadSeries();
    } catch (err) {
      $('pages').innerHTML = `<p class="empty">The story did not load. ${WP.escapeHTML(err.message || err)}</p>`;
    }
  }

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

  document.addEventListener('click', (e) => {
    const word = e.target.closest('.dFr .w');
    if (word) {
      const id = word.dataset.id;
      const wi = +word.dataset.wi;
      const b = findBubble(id);
      state.gloss[id] = wi;
      openBubble(id, { fromCard: true, silentScroll: true });
      if (b && b.words[wi]) WP.speak(b.words[wi].t, state.rate);
      refreshCard(id);
      document.querySelectorAll(`.dFr .w[data-id="${id}"]`).forEach(el => el.classList.toggle('on', +el.dataset.wi === wi));
      return;
    }
    const pin = e.target.closest('.pin');
    if (pin && pin.dataset.id) { openBubble(pin.dataset.id); return; }
    const act = e.target.closest('[data-act]');
    if (act) {
      const id = act.dataset.id;
      const b = findBubble(id);
      if (act.dataset.act === 'listen' && b) {
        openBubble(id, { fromCard: true, silentScroll: true });
        WP.speak(b.fr, state.rate);
      }
      if (act.dataset.act === 'save') {
        openBubble(id, { fromCard: true, silentScroll: true });
        saveFromCard(id);
      }
      return;
    }
    const num = e.target.closest('.dNum, .dCard');
    if (num && num.dataset.id) {
      openBubble(num.dataset.id, { fromCard: true });
      return;
    }
    const ov = e.target.closest('[data-overlay]');
    if (ov) { setOverlay(ov.dataset.overlay); return; }
    const lang = e.target.closest('[data-lang]');
    if (lang) { setLang(lang.dataset.lang); return; }
    const rd = e.target.closest('[data-read]');
    if (rd) { setRead(rd.dataset.read); return; }
    const rateBtn = e.target.closest('[data-rate]');
    if (rateBtn) { setRate(+rateBtn.dataset.rate); return; }
    const sw = e.target.closest('[data-series]');
    if (sw) {
      const s = sw.dataset.series;
      if (s === 'peppercarrot' || s === 'blackjack' || s === 'lames-de-mumbai') {
        const ep = s === state.series ? state.ep : 'ep01';
        location.href = 'reader.html?series=' + s + '&ep=' + ep;
      } else {
        location.href = 'reader.html?series=' + s;
      }
      return;
    }
    if (e.target.closest('#epPick')) { openEp(); return; }
    if (e.target.closest('#closeEp') || e.target.id === 'epMask') { closeEp(); return; }
    if (e.target.closest('#prevPage')) { showPage(state.page - 1); return; }
    if (e.target.closest('#nextPage')) { showPage(state.page + 1); return; }
  });
  $('pageRange').addEventListener('input', e => showPage(+e.target.value));
  addEventListener('resize', () => { layoutAll(); });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeEp();
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (!state.bubbles.length) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      let i = state.current ? state.bubbles.findIndex(b => b.id === state.current.id) : 0;
      i = Math.max(0, Math.min(state.bubbles.length - 1, i + (e.key === 'ArrowRight' ? 1 : -1)));
      const b = state.bubbles[i];
      if (state.read === 'page' && b.page !== state.page) showPage(b.page);
      openBubble(b.id);
    }
  });
  window.addEventListener('wordplay-vocab', () => { loadSaved(); updateStats(); });
  if (speechSynthesis) speechSynthesis.onvoiceschanged = () => {};
  boot();
})();
