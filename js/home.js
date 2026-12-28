(function(){
  const WP = window.Wordplay;
  const $ = (id) => document.getElementById(id);
  function seriesLabel(last){
    if (!last) return "Continue with The Healer's Awakening";
    if (last.series === 'peppercarrot') return 'Continue Pepper&Carrot · ' + (last.ep || 'ep01').toUpperCase();
    if (last.series === 'blackjack') return 'Continue Black Jack · ' + (last.ep || 'ep01').toUpperCase();
    if (last.series === 'lames-de-mumbai') return 'Continue Les Lames de Mumbai · ' + (last.ep || 'ep01').toUpperCase();
    return "Continue with The Healer's Awakening";
  }
  function paintProgress(){
    const s = WP.studyStats();
    const streak = $('stStreak');
    if (streak) streak.textContent = String(s.streak);
    const daily = WP.loadDaily();
    const count = $('dailyCount');
    if (count) count.textContent = Math.min(daily.goal, daily.bubbles) + '/' + daily.goal;
    const start = $('startSession');
    if (start) start.href = WP.resumeHref();
    const label = $('continueLabel');
    if (label) label.textContent = seriesLabel(WP.loadLast());
    const hairH = $('hairHealer'); if (hairH) hairH.style.width = WP.seriesProgress('healer') + '%';
    const hairP = $('hairPc'); if (hairP) hairP.style.width = WP.seriesProgress('peppercarrot') + '%';
    const hairB = $('hairBj'); if (hairB) hairB.style.width = WP.seriesProgress('blackjack') + '%';
    const hairL = $('hairLames'); if (hairL) hairL.style.width = WP.seriesProgress('lames-de-mumbai') + '%';
  }
  async function loadEpisodes(){
    const host = $('epGrid');
    if (!host) return;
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
      host.innerHTML = '<p class="lead">The episode shelf did not load. You can still open Episode 1.</p>';
    }
  }
  paintProgress();
  loadEpisodes();
  window.addEventListener('wordplay-vocab', paintProgress);
  window.addEventListener('pageshow', paintProgress);
})();
