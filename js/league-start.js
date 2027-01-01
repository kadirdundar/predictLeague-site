// The first choice needs no .NET. Saved sessions, teams, and shared URLs still use the router.
(() => {
  const query = new URLSearchParams(location.search);
  const runtime = document.getElementById('league-runtime');
  const boot = () => {
    for (const node of runtime.content.children) {
      const script = document.createElement('script');
      script.async = false;
      script.src = node.getAttribute('src');
      document.body.append(script);
    }
  };
  let saved;
  try {
    if (location.pathname !== '/' || location.hash ||
        [...query.keys()].some(k=>!['lang','l'].includes(k) && !k.startsWith('utm_')) ||
        localStorage.getItem('predictleague_predictions_v1')) return boot();
    saved = localStorage.getItem('pl_language');
  } catch { return boot(); }
  const locale = (query.get('lang') || query.get('l') || saved || navigator.language || 'en').toLowerCase().split('-')[0];
  const languages = {
    en:['Select Competition','36 teams · # matches','Teams and fixtures','All simulators'],
    tr:['Lig Seç','36 takım · # lig maçı','Takımlar ve fikstür','Tüm simülatörler'],
    es:['Seleccionar Competición','36 equipos · # jornadas','Equipos y calendario','Simuladores'],
    de:['Wettbewerb wählen','36 Teams · # Spieltage','Teams und Spielplan','Simulatoren'],
    fr:['Choisir la Compétition','36 équipes · # journées','Équipes et calendrier','Simulateurs']
  };
  const lang = Object.hasOwn(languages,locale) ? locale : 'en';
  const [heading,meta,more,tools] = languages[lang];
  const names = lang === 'tr' ? ['Şampiyonlar Ligi','Avrupa Ligi','Konferans Ligi'] :
    lang === 'fr' ? ['Ligue des Champions','Ligue Europa','Ligue Conférence'] :
    ['Champions League','Europa League','Conference League'];
  document.documentElement.lang = lang;
  const app = document.getElementById('app');
  const picker = document.getElementById('league-choice').content.cloneNode(true);
  picker.querySelector('.pl-picker-title').textContent = heading;
  picker.querySelector('summary').textContent = more;
  picker.querySelector('[data-tools]').textContent = tools;
  picker.querySelector('[data-turkey]').hidden = lang !== 'tr';
  picker.querySelectorAll('.pl-comp-card').forEach((card,i)=>{
    card.querySelector('.comp-name').textContent = names[i];
    card.querySelector('.comp-meta').textContent = meta.replace('#', i===2?6:8);
    const target = new URL(card.getAttribute('href'), location.origin);
    if (query.has('lang') || query.has('l')) target.searchParams.set('lang',lang);
    card.href = target.href;
    card.addEventListener('click',()=>window.plTrack?.('competition_selected',{competition:target.searchParams.get('comp')}));
  });
  picker.querySelector('details').append(app.querySelector('#league-directory'));
  app.replaceChildren(picker);
  performance.mark('league-picker-ready');
})();
