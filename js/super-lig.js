(() => {
    const $ = id => document.getElementById(id);
    const season = JSON.parse($('season-data').textContent);
    const {teams, games} = season;
    const icons = {
        calendar: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4m8-4v4M8 15h1m5 0h1',
        chart: 'M4 20V10h3v10zM11 20V4h3v16zM18 20v-7h3v7z',
        reset: 'M3 11a9 9 0 1 1 2 7M3 4v7h7',
        left:'M15 6l-6 6 6 6', right:'M9 6l6 6-6 6',
        cup:'M6 4h12v5a6 6 0 0 1-12 0zM6 6H2q0 6 5 6m11-6h4q0 6-5 6M12 15v5m-4 1h8',
        shield:'M12 2l8 3v6q0 6-8 11-8-5-8-11V5zM8 11l3 3 5-5',
        down:'M12 3v17m-7-7 7 7 7-7'
    };
    document.querySelectorAll('#sim [data-icon]').forEach(i => {
        i.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[i.dataset.icon]}"/></svg>`;
    });
    const clubs = $('clubs');
    const params = new URLSearchParams(location.search);
    const tabs = [...document.querySelectorAll('.sim-tabs button')];
    let mode = tabs.find(b => b.dataset.mode === params.get('hedef'))?.dataset.mode || 'title';
    const remaining = games.map((g,id) => ({...g,id})).filter(g => !g.score);
    const picks = {};
    const pageSize = 9;
    let page = 0, expanded = false, revision = 0, baseline, scenario;
    teams.forEach((t,i) => clubs.add(new Option(t.name, i, false, params.get('takim') === t.slug)));
    const crest = t => `<img width="24" height="24" src="/${t.logoUrl}" alt="">`;
    const date = new Intl.DateTimeFormat('tr-TR', {day:'numeric',month:'short', timeZone:'Europe/Istanbul'});
    const worker = new Worker('/js/super-lig-worker.js');
    worker.onmessage = ({data}) => {
        if (!data.revision) baseline = data.odds;
        if (data.revision !== revision) return;
        scenario = data.odds;
        renderOdds();
    };
    worker.onerror = () => { $('results').textContent = 'Hesaplama başlatılamadı. Sayfayı yenileyip tekrar dene.'; };
    worker.postMessage({season, picks, revision});

    function recalculate() {
        const count = Object.keys(picks).length;
        $('count').textContent = count + ' / ' + remaining.length + ' maç seçildi';
        $('reset').disabled = !count;
        revision++;
        if (!count && baseline) {
            scenario = baseline;
            renderOdds();
        } else {
            $('results').setAttribute('aria-busy','true');
            worker.postMessage({picks, revision});
        }
    }

    function renderGames() {
        const matches = remaining.filter(g => !clubs.value || [g.home,g.away].includes(+clubs.value));
        const visible = matches.slice(page*pageSize, (page+1)*pageSize);
        $('prev').disabled = !page;
        $('next').disabled = (page+1)*pageSize >= matches.length;
        const dates = visible.map(g => g.date ? date.format(new Date(g.date)) : 'Tarihsiz');
        $('range').textContent = [...new Set([dates[0], dates.at(-1)])].join(' – ') || 'Maç yok';
        const perspective = clubs.value ? teams[+clubs.value].name : 'Ev sahibi';
        $('result-hint').textContent = perspective + ' için sonuç seç veya skoru elle gir.';
        $('games').replaceChildren();
        $('games').scrollTop = 0;
        visible.forEach(({id,home,away},index) => {
            const h = teams[home], a = teams[away];
            const row = document.createElement('div');
            row.className = 'fixture';
            const input = team => `<input type="text" inputmode="numeric" maxlength="1" autocomplete="off"
                placeholder="–" aria-label="${h.name} - ${a.name}, ${team.name} gol sayısı">`;
            row.innerHTML = `<span>${h.name}${crest(h)}</span>
                <div>${input(h)}<b>:</b>${input(a)}</div>
                <span>${crest(a)}${a.name}</span>
                <div class="outcomes" role="group" aria-label="${h.name} - ${a.name}, ${perspective} için sonuç">
                  <small>${dates[index]}</small>
                  <button>Galibiyet</button><button>Beraberlik</button><button>Mağlubiyet</button>
                </div>`;
            const side = clubs.value === String(away) ? 1 : 0;
            const choices = [...row.querySelectorAll('button')];
            const fields = [...row.querySelectorAll('input')];
            function sync() {
                row.classList.toggle('picked', !!picks[id]);
                fields.forEach((el,i) => el.value = picks[id]?.[i] ?? '');
                const score = picks[id];
                const selected = score ? 1 - Math.sign(score[side] - score[1-side]) : -1;
                choices.forEach((button,i) => button.setAttribute('aria-pressed', i === selected));
            }
            choices.forEach((button,i) => {
                button.onclick = () => {
                    if (button.getAttribute('aria-pressed') === 'true') delete picks[id];
                    else {
                        const score = [Number(i === 0), Number(i === 2)];
                        picks[id] = side ? score.reverse() : score;
                    }
                    sync();
                    recalculate();
                };
            });
            fields.forEach((el,i) => {
                el.onfocus = el.onclick = () => el.select();
                el.oninput = () => {
                    if (el.value && !/^\d$/.test(el.value)) return sync();
                    if (el.value === '') delete picks[id];
                    else {
                        picks[id] ??= [0,0];
                        picks[id][i] = Number(el.value);
                    }
                    sync();
                    recalculate();
                    if (i === 0 && picks[id]) fields[1].focus({preventScroll:true});
                };
            });
            sync();
            $('games').append(row);
        });
    }

    const decimal = tenths => (tenths/10).toFixed(1).replace('.',',');
    function renderOdds() {
        tabs.forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
        if (!baseline) {
            $('results').textContent = 'İhtimaller hesaplanıyor…';
            return;
        }
        // Round once so the displayed stay and relegation odds always sum to 100%.
        const tenths = odds => mode === 'stay' ? 1000-Math.round(odds.relegation*10) : Math.round(odds[mode]*10);
        const rows = teams.map((team,i) => ({team, i, before:tenths(baseline[i]), after:tenths(scenario[i])}));
        // Show the relegation battle in the same order on both tabs.
        const direction = mode === 'stay' ? -1 : 1;
        rows.sort((a,b) => direction * (b.after-a.after || b.before-a.before));
        // Keep the selected team visible even when its probability is small.
        if (clubs.value) rows.unshift(...rows.splice(rows.findIndex(r => r.i === +clubs.value),1));
        $('results').innerHTML = rows.slice(0, expanded ? rows.length : 8).map(({team,i,before,after}) => {
            const delta = after-before;
            const change = delta ? (delta>0?'+':'')+decimal(delta) : '–';
            const color = !delta ? '' : (delta>0) !== (mode==='relegation') ? 'gain' : 'loss';
            return `<div class="sim-row ${String(i) === clubs.value ? 'focused':''}">
              <span>${crest(team)}${team.name}</span>
              <span>%${decimal(before)}</span>
              <strong><span>%${decimal(after)}</span><em><i style="width:${after/10}%"></i></em></strong>
              <span class="${color}">${change}</span></div>`;
        }).join('');
        $('results').setAttribute('aria-busy','false');
        $('expand').textContent = expanded ? 'Daha az göster ⌃' : 'Tüm takımları göster ('+teams.length+') ⌄';
        $('expand').setAttribute('aria-expanded', expanded);
    }
    $('expand').onclick = () => { expanded = !expanded; renderOdds(); };
    tabs.forEach(b => b.onclick = () => { mode = b.dataset.mode; renderOdds(); });
    $('prev').onclick = () => { page--; renderGames(); };
    $('next').onclick = () => { page++; renderGames(); };
    clubs.onchange = () => { page = 0; renderGames(); renderOdds(); };
    $('reset').onclick = () => {
        for (const id in picks) delete picks[id];
        renderGames();
        recalculate();
    };
    $('count').textContent = '0 / '+remaining.length+' maç seçildi';
    renderGames();
    renderOdds();
})();
