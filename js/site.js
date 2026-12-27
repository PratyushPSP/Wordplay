(function(){
  const KEY='wordplay-theme';
  const root=document.documentElement;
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
})();
