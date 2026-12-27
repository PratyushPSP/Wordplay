(function(){
  const KEY='wordplay-theme';
  const root=document.documentElement;
  const WP=window.Wordplay;
  const ICONS={
    home:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z"/></svg>',
    reader:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H20v16H7.5A2.5 2.5 0 0 0 5 21.5z"/><path d="M5 5.5V21"/></svg>',
    games:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="8" width="18" height="10" rx="3"/><path d="M8 13h4M10 11v4M16 12.5h.01M18 14.5h.01"/></svg>',
    player:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M10 9.5v5l5-2.5z"/></svg>',
    lessons:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 3H20v14H6.5A2.5 2.5 0 0 0 4 19.5V5.5A2.5 2.5 0 0 1 6.5 3z"/></svg>'
  };
  const PAGES=[
    {href:'index.html', id:'home', label:'Home'},
    {href:'reader.html', id:'reader', label:'Reader'},
    {href:'games.html', id:'games', label:'Games'},
    {href:'word-player.html', id:'player', label:'Player'},
    {href:'lessons.html', id:'lessons', label:'Lessons'}
  ];
  function currentPage(){
    const file=(location.pathname.split('/').pop()||'index.html').toLowerCase();
    if(file.indexOf('reader')===0) return 'reader';
    if(file.indexOf('games')===0) return 'games';
    if(file.indexOf('word-player')===0) return 'player';
    if(file.indexOf('lessons')===0) return 'lessons';
    return 'home';
  }
  function current(){
    const saved=localStorage.getItem(KEY);
    if(saved==='light'||saved==='dark') return saved;
    return 'dark';
  }
  function apply(theme){
    root.setAttribute('data-theme', theme);
    const btn=document.getElementById('themeBtn');
    if(btn){
      btn.setAttribute('aria-label', theme==='dark'?'Switch to Daylight Studio':'Switch to Dark HUD');
      btn.innerHTML=theme==='dark'
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm0-5h0v3m0 14v3M4.2 4.2l2.1 2.1m11.4 11.4 2.1 2.1M2 12h3m14 0h3M4.2 19.8l2.1-2.1m11.4-11.4 2.1-2.1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="12" r="4"/></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.1 3a9 9 0 1 0 8.9 10.4A7.2 7.2 0 0 1 12.1 3z"/></svg>';
    }
  }
  apply(current());
  document.addEventListener('click',e=>{
    const btn=e.target.closest('#themeBtn');
    if(!btn) return;
    const next=current()==='dark'?'light':'dark';
    try{localStorage.setItem(KEY,next)}catch(err){}
    apply(next);
  });

  function ensureChrome(){
    const page=currentPage();
    document.body.classList.add('page-'+page);
    if(!document.querySelector('.pageTitle')){
      const nav=document.querySelector('.siteNav');
      if(nav){
        const title=document.createElement('p');
        title.className='pageTitle';
        title.textContent=({home:'Launchpad',reader:'Reader',games:'Games',player:'Word Player',lessons:'Book Lessons'})[page];
        const brand=nav.querySelector('.brand');
        if(brand) brand.after(title); else nav.prepend(title);
      }
    }
    if(!document.querySelector('.dock')){
      const dock=document.createElement('nav');
      dock.className='dock';
      dock.setAttribute('aria-label','Primary');
      dock.innerHTML=PAGES.map(p=>'<a href="'+p.href+'"'+(p.id===page?' aria-current="page"':'')+'>'+ICONS[p.id]+'<span>'+p.label+'</span></a>').join('');
      document.body.appendChild(dock);
    }
    if(!document.querySelector('.rail')){
      const rail=document.createElement('aside');
      rail.className='rail';
      rail.setAttribute('aria-label','Primary');
      rail.innerHTML='<a class="railBrand" href="index.html"><i aria-hidden="true"></i><span>Wordplay</span></a><nav>'+
        PAGES.map(p=>'<a class="railLink" href="'+p.href+'" data-tip="'+p.label+'"'+(p.id===page?' aria-current="page"':'')+'>'+ICONS[p.id]+'<span>'+p.label+'</span></a>').join('')+
        '</nav>';
      document.body.appendChild(rail);
    }
  }

  function vocabList(){ return WP ? WP.loadVocab() : []; }
  function speak(text){ if(WP) WP.speak(text,1); }
  function esc(s){ return WP ? WP.escapeHTML(s) : String(s||''); }
  let vocabQuery='';

  function ensureDrawer(){
    if(document.getElementById('vocabDrawer')) return;
    document.body.insertAdjacentHTML('beforeend',
      '<div class="drawerMask" id="drawerMask"></div>'+
      '<aside class="drawer" id="vocabDrawer" aria-label="My vocabulary">'+
      '<div class="drawerHead"><h2>My Vocab</h2><button class="chip" type="button" id="closeVocab">Close</button></div>'+
      '<div class="drawerBody" id="vocabBody"></div></aside>');
  }
  function updateCount(){
    const n=String(vocabList().length);
    document.querySelectorAll('#vocabCount').forEach(el=>{ el.textContent=n; });
  }
  function renderVocab(){
    const body=document.getElementById('vocabBody');
    if(!body) return;
    const vocab=vocabList();
    const q=vocabQuery.trim().toLowerCase();
    const filtered=vocab.map((v,i)=>({v,i})).filter(x=>!q || (x.v.t+' '+x.v.m+' '+(x.v.n||'')).toLowerCase().indexOf(q)!==-1);
    if(!vocab.length){
      body.innerHTML='<p class="muted">No saved words yet. Open a story bubble or finish a game, then tap <b>+ Save</b>.</p>'+
        '<a class="vocabCta" href="games.html">Practice in Games →</a>';
      return;
    }
    const card=vocab[0];
    body.innerHTML='<input class="vocabFilter" id="vocabFilter" type="search" placeholder="Filter saved words" value="'+esc(vocabQuery)+'">'+
      '<div class="flash" id="flashCard">'+
      '<p class="fw" lang="fr">'+esc(card.t)+'</p>'+
      '<p class="fm" id="flashMean" hidden>'+esc(card.m)+(card.n?' · '+esc(card.n):'')+'</p>'+
      '<div class="rowBtns" style="justify-content:center;margin-top:12px">'+
      '<button type="button" data-v="flip">Show meaning</button>'+
      '<button type="button" data-v="hear">Hear</button>'+
      '<button type="button" data-v="next">Next card</button></div></div>'+
      filtered.map(({v,i})=>'<div class="vocabItem'+(v.mastered?' mastered':'')+'"><b lang="fr">'+esc(v.t)+'</b><div>'+esc(v.m)+'</div>'+
      '<div class="muted">'+esc(v.n||'')+'</div><div class="rowBtns">'+
      '<button type="button" data-hear="'+i+'">Hear</button>'+
      '<button type="button" data-master="'+i+'">'+(v.mastered?'Mastered':'Mark mastered')+'</button>'+
      '<button type="button" data-del="'+i+'">Remove</button></div></div>').join('')+
      '<a class="vocabCta" href="games.html">Practice in Games →</a>';
    const filter=document.getElementById('vocabFilter');
    if(filter){
      filter.addEventListener('input',()=>{ vocabQuery=filter.value; renderVocab(); const again=document.getElementById('vocabFilter'); if(again){ again.focus(); again.setSelectionRange(again.value.length, again.value.length);} });
    }
  }
  function openVocab(){
    ensureDrawer();
    renderVocab();
    document.getElementById('drawerMask').classList.add('open');
    document.getElementById('vocabDrawer').classList.add('open');
  }
  function closeVocab(){
    const mask=document.getElementById('drawerMask');
    const drawer=document.getElementById('vocabDrawer');
    if(mask) mask.classList.remove('open');
    if(drawer) drawer.classList.remove('open');
  }

  ensureChrome();
  ensureDrawer();
  updateCount();
  window.addEventListener('wordplay-vocab', ()=>{ updateCount(); if(document.getElementById('vocabDrawer') && document.getElementById('vocabDrawer').classList.contains('open')) renderVocab(); });

  document.addEventListener('click', e=>{
    if(e.target.closest('#vocabBtn')){ openVocab(); return; }
    if(e.target.closest('#closeVocab') || e.target.id==='drawerMask'){ closeVocab(); return; }
    const hear=e.target.closest('[data-hear]');
    if(hear){ const v=vocabList()[+hear.dataset.hear]; if(v) speak(v.t); return; }
    const master=e.target.closest('[data-master]');
    if(master && WP){
      const list=vocabList();
      const item=list[+master.dataset.master];
      if(item){ item.mastered=!item.mastered; WP.saveVocab(list); }
      return;
    }
    const del=e.target.closest('[data-del]');
    if(del && WP){
      const list=vocabList();
      list.splice(+del.dataset.del,1);
      WP.saveVocab(list);
      updateCount(); renderVocab();
      return;
    }
    const v=e.target.closest('[data-v]');
    if(v && WP){
      const list=vocabList();
      if(!list.length) return;
      if(v.dataset.v==='flip'){ const m=document.getElementById('flashMean'); if(m) m.hidden=!m.hidden; }
      if(v.dataset.v==='hear') speak(list[0].t);
      if(v.dataset.v==='next'){ list.push(list.shift()); WP.saveVocab(list); renderVocab(); }
    }
  });
  document.addEventListener('keydown', e=>{ if(e.key==='Escape') closeVocab(); });
})();
