(function(){
  const WP = window.Wordplay;
  const $ = (id) => document.getElementById(id);
  function paintProgress(){
    const s = WP.studyStats();
    $('stBubbles').textContent = String(s.bubbles);
    $('stWords').textContent = String(s.words);
    $('stStreak').textContent = String(s.streak);
    const goal = 24;
    const pct = Math.min(100, Math.round(100 * Math.min(s.healer, goal) / goal));
    $('progBar').style.width = pct + '%';
    if (!s.bubbles && !s.words) $('progLabel').textContent = 'Start with Episode 1. Five minutes is enough.';
    else if (s.healer < 24) $('progLabel').textContent = s.healer + ' of 24 beginner bubbles studied.';
    else $('progLabel').textContent = 'Episode 1 is studied. Keep going with a game or Pepper&Carrot.';

    const daily = WP.loadDaily();
    const ring = $('dailyRing');
    const count = $('dailyCount');
    if (ring && count) {
      const c = 2 * Math.PI * 38;
      const done = Math.min(daily.goal, daily.bubbles);
      ring.style.strokeDasharray = String(c);
      ring.style.strokeDashoffset = String(c * (1 - done / daily.goal));
      count.textContent = done + '/' + daily.goal;
    }
    const start = $('startSession');
    if (start) start.href = WP.resumeHref();
    const hairH = $('hairHealer'); if (hairH) hairH.style.width = WP.seriesProgress('healer') + '%';
    const hairP = $('hairPc'); if (hairP) hairP.style.width = WP.seriesProgress('peppercarrot') + '%';
    const hairB = $('hairBj'); if (hairB) hairB.style.width = WP.seriesProgress('blackjack') + '%';
  }
  async function loadEpisodes(){
    const host = $('epGrid');
    try{
      const res = await fetch('data/peppercarrot/peppercarrot-index.json');
      if(!res.ok) throw new Error('Could not load episodes');
      const data = await res.json();
      host.innerHTML = data.episodes.map(ep =>
        '<a class="epCard" href="reader.html?series=peppercarrot&ep='+encodeURIComponent(ep.id)+'">'+
        '<img src="'+WP.escapeHTML(ep.coverUrl)+'" alt="" loading="lazy">'+
        '<b>Ep. '+ep.number+' · '+WP.escapeHTML(ep.titleFr)+'</b>'+
        '<span>'+WP.escapeHTML(ep.titleEn)+' · '+ep.pageCount+' pages</span></a>'
      ).join('');
    }catch(err){
      host.innerHTML = '<p class="hint">The episode shelf did not load. You can still open Episode 1.</p>';
    }
  }
  paintProgress();
  loadEpisodes();
  window.addEventListener('wordplay-vocab', paintProgress);
  window.addEventListener('pageshow', paintProgress);
})();
