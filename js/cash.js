// First calculation has no runtime dependency. Keep existing deep links in the full simulator.
(() => {
  const panel = document.getElementById('cash');
  const query = new URLSearchParams(location.search);
  const runtime = document.getElementById('cash-runtime');
  function loadSimulator() {
    for (const item of runtime.content.children) {
      if (item.tagName === 'SCRIPT') {
        const script = document.createElement('script');
        script.async = false;
        script.src = item.getAttribute('src');
        document.body.append(script);
      } else document.head.append(item.cloneNode(true));
    }
  }
  let preferFull = false;
  try {
    const language = localStorage.getItem('pl_language');
    preferFull = language && language !== 'tr';
  } catch { /* Browser storage is optional. */ }
  if (!panel || preferFull || ['amount','currency','view','shared','lang','l','full'].some(k => query.has(k))) {
    panel?.remove();
    loadSimulator();
    return;
  }
  const amount = panel.querySelector('input');
  const currency = panel.querySelector('select');
  const specs = JSON.parse(panel.dataset.specs);
  const num = new Intl.NumberFormat('tr-TR',{maximumFractionDigits:3});
  const result = document.getElementById('cash-result');
  const open = document.getElementById('cash-open');
  const hint = document.getElementById('cash-hint');
  const fmt = value => num.format(value);
  const distance = m => m >= 1000 ? fmt(m/1000)+' km' : m >= 1 ? fmt(m)+' m' :
      m >= .01 ? fmt(m*100)+' cm' : fmt(m*1000)+' mm';
  const track = name => window.plTrack?.(name,{currency:currency.value,calculator:'quick'});
  let used = false;
  function update(user) {
    const digits = amount.value.replace(/\D/g,'');
    const n = Math.min(1e15, Number(digits));
    const [unit,length,width,thickness,g] = specs[currency.value];
    const count = Math.floor(n/unit);
    const kg = count*g/1000;
    const litres = count*length*width*thickness/1e6;
    const height = count*thickness/1000;
    const link = new URL('/money-size/', location.origin);
    if(n === Number(panel.dataset.initial) && currency.value === panel.dataset.currency)
      link.pathname = location.pathname;
    link.search = new URLSearchParams({currency:currency.value, amount:String(n),lang:'tr',full:'1'});
    open.href = link.href;
    open.hidden = !count;
    result.hidden = !count;
    const remainder = n%unit;
    hint.textContent = !count ? 'En az '+fmt(unit)+' gir.' :
      digits.length && Number(digits)>1e15 ? 'Üst sınır olan '+fmt(n)+' kullanıldı.' :
      remainder ? 'Yalnızca tam banknotlar sayıldı. Kalan tutar '+fmt(remainder)+' '+currency.value+'.' : '';
    if (!count) return;
    if (user && !used && track('money_size_used')) used = true;
    const values = [fmt(count),kg>=1000?fmt(kg/1000)+' ton':kg>=1?fmt(kg)+' kg':fmt(kg*1000)+' g',
      litres>=1000?fmt(litres/1000)+' m³':fmt(litres)+' L',distance(height)];
    result.querySelectorAll('dd').forEach((node,i)=>node.textContent=values[i]);
    const ref = height<12 ? [1.75,'1,75 m insan','person'] : height<600 ? [300,'300 m gökdelen','tower'] :
      height<50000 ? [8849,'Everest · 8.849 m','peak'] : [100000,'100 km','line'];
    const max = Math.max(height,ref[0]);
    panel.querySelector('.cash-pile').style.height = 100*height/max+'%';
    const marker = panel.querySelector('.cash-mark');
    marker.className = 'cash-mark '+ref[2];
    marker.style.height = 100*ref[0]/max+'%';
    panel.querySelector('.cash-caption').textContent = 'Tek sıra yükseklik · '+ref[1]+' ile karşılaştırma';
  }
  currency.addEventListener('change',()=>update(true));
  amount.addEventListener('input',()=>update(true));
  amount.addEventListener('blur',()=>{
    if(amount.value) amount.value=fmt(Math.min(1e15, Number(amount.value.replace(/\D/g,''))));
    update(false);
  });
  panel.querySelectorAll('button[data-amount]').forEach(button=>button.onclick=()=>{
    amount.value=fmt(Number(button.dataset.amount));
    update(true);
  });
  open.addEventListener('click',()=>track('money_visual_open'));
  update(false);
  panel.hidden=false;
  performance.mark('calculator-ready');
})();
