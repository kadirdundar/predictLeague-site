// Mirror super_lig_model.score_cdf with the fitted expected goals from the page.
function distribution([home, away], grid, rho) {
    function poisson(rate) {
        const p = [Math.exp(-rate)];
        for (let k = 1; k < grid; k++) p.push(p[k-1] * rate / k);
        return p;
    }
    const correction = [[1-home*away*rho, 1+home*rho], [1+away*rho, 1-rho]];
    const ph = poisson(home), pa = poisson(away);
    let total = 0;
    const cdf = ph.flatMap((h, i) => pa.map((a, j) =>
        total += h * a * Math.max(0, correction[i]?.[j] ?? 1)));
    return cdf.map(p => p / total);
}

function prepare({teams, games, drop, runs, grid, rho}) {
    const n = teams.length;
    const ids = teams.map((_, i) => i);
    // Seeded draws are reused across edits, including the last-resort tie breaker.
    let seed = 20262027;
    const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
    const lots = Float64Array.from({length: runs*n}, random);
    for (const game of games) {
        if (game.score) continue;
        const cdf = distribution(game.xg, grid, rho);
        game.samples = Uint8Array.from({length: runs}, () => {
            const value = random();
            let lo = 0, hi = cdf.length - 1;
            while (lo < hi) {
                const mid = (lo + hi) >> 1;
                if (cdf[mid] < value) lo = mid + 1;
                else hi = mid;
            }
            return lo;
        });
    }

    const points = new Int16Array(n), gd = new Int16Array(n), gf = new Int16Array(n);
    const goals = new Int16Array(n*n).fill(-1);
    const headPts = new Int16Array(n), headGD = new Int16Array(n), headGF = new Int16Array(n);
    const awarded = (x, y) => x > y ? 3 : Number(x === y);

    function rank(run) {
        const order = ids.slice().sort((a,b) => points[b] - points[a]);
        for (let i = 0, j; i < n; i = j) {
            j = i+1;
            while (j < n && points[order[j]] === points[order[i]]) j++;
            // Only ties crossing the title or relegation boundary affect these odds.
            if (j === i+1 || (i > 0 && !(i < n-drop && j > n-drop))) continue;
            const group = order.slice(i, j);
            for (const a of group) headPts[a] = headGD[a] = headGF[a] = 0;
            for (const a of group) for (const b of group) {
                const score = goals[a*n+b];
                if (score < 0) continue;
                const x = Math.floor(score/grid), y = score%grid;
                headPts[a] += awarded(x,y); headPts[b] += awarded(y,x);
                headGD[a] += x-y; headGD[b] += y-x;
                headGF[a] += x; headGF[b] += y;
            }
            group.sort((a,b) => headPts[b]-headPts[a] || headGD[b]-headGD[a] ||
                headGF[b]-headGF[a] || gd[b]-gd[a] || gf[b]-gf[a] || lots[run*n+a]-lots[run*n+b]);
            order.splice(i, group.length, ...group);
        }
        return order;
    }

    return picks => {
        const result = ids.map(() => ({title: 0, relegation: 0}));
        const fixtures = games.map((game,i) => ({...game, fixed: game.score ?? picks[i]}));
        for (let run = 0; run < runs; run++) {
            points.fill(0); gd.fill(0); gf.fill(0);
            for (const {home:h, away:a, fixed, samples} of fixtures) {
                const score = fixed ? fixed[0]*grid + fixed[1] : samples[run];
                goals[h*n+a] = score;
                const x = Math.floor(score/grid), y = score%grid;
                points[h] += awarded(x,y); points[a] += awarded(y,x);
                gd[h] += x-y; gd[a] += y-x;
                gf[h] += x; gf[a] += y;
            }
            const order = rank(run);
            result[order[0]].title++;
            for (let i = n-drop; i < n; i++) result[order[i]].relegation++;
        }
        return result.map(({title, relegation}) => ({
            title: title*100/runs, relegation: relegation*100/runs, stay: (runs-relegation)*100/runs
        }));
    };
}

let simulate;
onmessage = ({data}) => {
    if (data.season) simulate = prepare(data.season);
    postMessage({revision: data.revision, odds: simulate(data.picks)});
};
