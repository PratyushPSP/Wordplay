(function(){
  const KEY='wordplay-theme';
  const root=document.documentElement;
  const WP=window.Wordplay;
  function current(){
    const saved=localStorage.getItem(KEY);
    if(saved==='light'||saved==='dark') return saved;
    return matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
  }
  function apply(theme){
    root.setAttribute('data-theme', theme);
    const btn=document.getElementById('themeBtn');
    if(btn){
      btn.setAttribute('aria-label', theme==='dark'?'Switch to light mode':'Switch to dark mode');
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
  try{
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{
      if(!localStorage.getItem(KEY)) apply(current());
    });
  }catch(err){}

  function vocabList(){ return WP ? WP.loadVocab() : []; }
  function speak(text){ if(WP) WP.speak(text,1); }
  function esc(s){ return WP ? WP.escapeHTML(s) : String(s||''); }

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
    if(!vocab.length){
      body.innerHTML='<p class="muted">No saved words yet. Open a story bubble or finish a game, then tap <b>+ Save</b>.</p>';
      return;
    }
    const card=vocab[0];
    body.innerHTML='<div class="flash" id="flashCard">'+
      '<p class="fw" lang="fr">'+esc(card.t)+'</p>'+
      '<p class="fm" id="flashMean" hidden>'+esc(card.m)+(card.n?' · '+esc(card.n):'')+'</p>'+
      '<div class="rowBtns" style="justify-content:center;margin-top:12px">'+
      '<button type="button" data-v="flip">Show meaning</button>'+
      '<button type="button" data-v="hear">Hear</button>'+
      '<button type="button" data-v="next">Next card</button></div></div>'+
      vocab.map((v,i)=>'<div class="vocabItem"><b lang="fr">'+esc(v.t)+'</b><div>'+esc(v.m)+'</div>'+
      '<div class="muted">'+esc(v.n||'')+'</div><div class="rowBtns">'+
      '<button type="button" data-hear="'+i+'">Hear</button>'+
      '<button type="button" data-del="'+i+'">Remove</button></div></div>').join('');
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

  ensureDrawer();
  updateCount();
  window.addEventListener('wordplay-vocab', ()=>{ updateCount(); if(document.getElementById('vocabDrawer') && document.getElementById('vocabDrawer').classList.contains('open')) renderVocab(); });

  document.addEventListener('click', e=>{
    if(e.target.closest('#vocabBtn')){ openVocab(); return; }
    if(e.target.closest('#closeVocab') || e.target.id==='drawerMask'){ closeVocab(); return; }
    const hear=e.target.closest('[data-hear]');
    if(hear){ const v=vocabList()[+hear.dataset.hear]; if(v) speak(v.t); return; }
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
