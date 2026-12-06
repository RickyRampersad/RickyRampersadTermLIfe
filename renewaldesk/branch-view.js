/* The branch view (6 December 2026, the branch manager: "tighten up and create even a better interface with a different
   layout that will be easily maneuvered and excellent colors and charts and motions"). For the branch manager and the
   Branch Manager's Assistant. It reads gcm.renList with view=manager and only reads: the one press it offers is handing
   a renewal to someone. Loaded after desk.js and uses its helpers ($, esc, api, post, toast, whole, ymAdd, openOne). */
const BV = { d: null, metric: 'n', month: '' };
const KC = { kept: 'var(--k-kept)', open: 'var(--k-open)', gone: 'var(--k-gone)', lost: 'var(--k-lost)' };
const KL = { kept: 'Kept', open: 'Still open', gone: 'No renewal on file', lost: 'Lost, reason given' };
const ORDER = ['kept', 'open', 'gone', 'lost'];
const MOTION = () => !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const ICON = {
  ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
  warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>',
  up: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
  down: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12l7 7 7-7"/></svg>'
};
const pct = v => v === null || v === undefined ? '–' : (Math.round(v * 10) / 10) + '%';
const dys = v => v === null || v === undefined ? '–' : (v === 1 ? '1 day' : (Math.round(v * 10) / 10) + ' days');
const kshort = n => { n = Math.round(Number(n) || 0); return n >= 1e6 ? 'TT$' + (n / 1e6).toFixed(1) + 'm' : n >= 1e4 ? 'TT$' + Math.round(n / 1000) + 'k' : n >= 1000 ? 'TT$' + (n / 1000).toFixed(1) + 'k' : 'TT$' + n; };
const shortMon = ym => MON[+ym.slice(5) - 1];

async function openBranch(ym) {
  BV.month = ym || BV.month || ymNow(0);
  ONE = null;
  try { history.replaceState(null, '', location.pathname + '?v=branch&m=' + BV.month); } catch (e) {}
  head();
  $('main').innerHTML = '<div class="bv"><div class="bv-band"><h1>Branch view</h1><p class="sub">Reading eight months of renewals from Salesforce. The first look can take half a minute; after that it is quick.</p>' +
    '<div class="bv-kpis">' + [1, 2, 3, 4].map(() => '<div class="kpi skel" style="height:118px"></div>').join('') + '</div></div>' +
    '<div class="bv-grid"><div class="skel" style="height:320px"></div><div class="skel" style="height:320px"></div></div></div>';
  const d = await api({ action: 'gcm.renList', view: 'manager', month: BV.month });
  if (!d.ok || d.view !== 'manager') {
    $('main').innerHTML = '<div class="card empty">' + esc(d.ok ? 'The backend does not have the branch view yet: paste GIRenewals.gs and publish a New version.' : d.error || 'Not read.') +
      ' <button class="btn ghost sm" type="button" onclick="openBranch()">Try again</button> <button class="btn ghost sm" type="button" onclick="leaveBranch()">Back to renewals</button></div>';
    return;
  }
  BV.d = d; head(); drawBranch();
}
function leaveBranch() { BV.d = null; try { history.replaceState(null, '', location.pathname + '?m=' + F.month); } catch (e) {} head(); backToList(); }

function delta(a, b, unit, better) {
  if (BV.d.month >= BV.d.today.slice(0, 7)) return '<span class="dl flat">month still running</span>';
  if (a === null || a === undefined || b === null || b === undefined) return '<span class="dl flat">no month before to compare</span>';
  const d = Math.round((a - b) * 10) / 10, good = better === 'up' ? d > 0 : d < 0;
  if (!d) return '<span class="dl flat">same as ' + esc(shortMon(ymAdd(BV.d.month, -1))) + '</span>';
  return '<span class="dl ' + (good ? 'up' : 'down') + '">' + (d > 0 ? ICON.up : ICON.down) + (d > 0 ? 'up ' : 'down ') + Math.abs(d) + unit + ' on ' + esc(shortMon(ymAdd(BV.d.month, -1))) + '</span>';
}
function spark(vals) {
  const pts = vals.map((v, i) => [i, v]).filter(p => p[1] !== null && p[1] !== undefined);
  if (pts.length < 2) return '';
  const W = 200, H = 36, n = vals.length - 1 || 1, lo = Math.min(...pts.map(p => p[1])), hi = Math.max(...pts.map(p => p[1])), sp = hi - lo || 1;
  const xy = p => [(p[0] / n * (W - 8) + 4).toFixed(1), (H - 5 - (p[1] - lo) / sp * (H - 10)).toFixed(1)];
  const path = pts.map((p, i) => (i ? 'L' : 'M') + xy(p).join(' ')).join(' '), last = xy(pts[pts.length - 1]);
  const len = 400;
  return '<svg class="spark" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><path d="' + path + '" fill="none" stroke="#2C5FA8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"' +
    (MOTION() ? ' stroke-dasharray="' + len + '" stroke-dashoffset="' + len + '" style="animation:bvdraw 1.2s .2s cubic-bezier(.2,.8,.2,1) forwards"' : '') + '/><circle cx="' + last[0] + '" cy="' + last[1] + '" r="3.5" fill="#2C5FA8"/></svg>';
}
function kpi(label, val, unit, sub, dl, sp) {
  return '<div class="kpi fade"><span class="kl">' + esc(label) + '</span><span class="kv">' + val + (unit ? '<small>' + esc(unit) + '</small>' : '') + '</span>' +
    '<span class="ks">' + sub + '</span>' + (dl || '') + (sp || '') + '</div>';
}
function cu(n, fmt) { return '<span class="cu" data-to="' + (Number(n) || 0) + '" data-fmt="' + (fmt || 'n') + '">' + fmtN(n, fmt) + '</span>'; }
function fmtN(n, fmt) { n = Number(n) || 0; return fmt === 'tt' ? whole(n) : fmt === 'p' ? (Math.round(n * 10) / 10) + '' : fmt === 'k' ? kshort(n) : String(Math.round(n)); }

function drawBranch() {
  const d = BV.d, cur = d.months.find(m => m.ym === d.month) || {}, prev = d.months.find(m => m.ym === ymAdd(d.month, -1)) || {};
  const past = d.months.filter(m => !m.future);
  const bad = d.checks.reduce((a, c) => a + c.n, 0), totalChk = d.checks.length, okChk = d.checks.filter(c => !c.n).length;
  const band = '<div class="bv-band"><div class="bv-top"><div><h1>Branch view · ' + esc(d.monthLabel) + '</h1><p class="sub">The renewal book: the five months before, this month and the two coming. Read ' + esc(dmy(d.today)) + '.</p></div>' +
    '<div class="bv-mnav"><button type="button" aria-label="Month before" onclick="openBranch(ymAdd(BV.month,-1))">‹</button><button type="button" onclick="openBranch(ymNow(0))">This month</button><button type="button" aria-label="Month after" onclick="openBranch(ymAdd(BV.month,1))">›</button></div></div>' +
    '<div class="bv-kpis">' +
      kpi('Renewals kept', cur.rate === null || cur.rate === undefined ? '–' : cu(cur.rate, 'p'), cur.rate === null || cur.rate === undefined ? '' : '%',
        cur.n ? cur.kept + ' of ' + (cur.kept + cur.lost + cur.gone) + ' decided · ' + cur.open + ' still open' : 'No renewals this month', delta(cur.rate, prev.rate, ' pts', 'up'), spark(past.map(m => m.rate))) +
      kpi('Premium kept', cu(cur.premKept, 'k'), '', 'of ' + kshort(cur.prem) + ' at stake' + (cur.premRate !== null && cur.premRate !== undefined ? ' · <b>' + pct(cur.premRate) + '</b> of what was decided' : ''), delta(cur.premRate, prev.premRate, ' pts', 'up'), spark(past.map(m => m.premRate))) +
      kpi('Answered on WhatsApp', d.wa.rate === null ? '–' : cu(d.wa.rate, 'p'), d.wa.rate === null ? '' : '%', d.wa.sent ? d.wa.answered + ' of ' + d.wa.sent + ' letters · half answer within ' + dys(d.wa.median) : 'Fills in as letters go out on WhatsApp', '', '') +
      kpi('Client rating', d.ratings.avg === null ? '–' : cu(d.ratings.avg, 'p'), d.ratings.avg === null ? '' : 'of 5', d.ratings.n ? d.ratings.n + ' rating' + (d.ratings.n === 1 ? '' : 's') + (d.ratings.low ? ' · <b style="color:#9B2A1E">' + d.ratings.low + ' low</b>' : ' · none low') : 'Asked the day after a renewal goes ahead', '', '') +
    '</div></div>';
  const acc = d.acc, words = acc ? acc.words.reduce((a, w) => a + w.items.filter(i => i.lateWd && !i.covered).length, 0) : 0;
  const nav = '<nav class="bv-secnav" aria-label="Sections">' + (acc ? [['bvWord', 'Who needs a word' + (words ? ' (' + words + ')' : '')], ['bvAcc', 'Accountability']] : []).concat([['bvMonths', 'Month by month'], ['bvLoss', 'Why we lose them'], ['bvSpeed', 'Where they wait'], ['bvWa', 'WhatsApp'], ['bvLeak', 'Premium leaking'], ['bvTeam', 'The team'], ['bvChk', 'Tighten up']])
    .map(([id, l]) => '<a href="#' + id + '" onclick="event.preventDefault();document.getElementById(\'' + id + '\').scrollIntoView({behavior:\'smooth\',block:\'start\'})">' + l + (id === 'bvChk' && bad ? ' (' + bad + ')' : '') + '</a>').join('') + '</nav>';
  const main = '<div>' + nav + (acc ? wordCard(d) + accCard(d) : '') + monthsCard(d) + lossCard(d) + speedCard(d) + waCard(d) + leakCard(d) + teamCard(d) +
    (d.gaps.length ? '<div class="banner warn">Some months could not be read: ' + esc(d.gaps.join('; ')) + '</div>' : '') + '</div>';
  const side = '<aside class="bv-side" id="bvChk" aria-label="Tighten up"><div class="score fade"><div><span class="small muted">Tighten up</span><div class="bvbig">' + okChk + '<span class="small muted"> of ' + totalChk + ' clear</span></div></div>' +
    '<div class="bvbar"><i class="gx" style="width:' + Math.round(okChk / totalChk * 100) + '%"></i></div></div>' + d.checks.map(chkHtml).join('') + '</aside>';
  $('main').innerHTML = (typeof testBanner === 'function' ? testBanner(d) : '') + '<div class="bv">' + band + '<div class="bv-grid">' + main + side + '</div></div><div id="bvtip" role="tooltip"></div>';
  wireBranch();
}

function monthsCard(d) {
  const ms = d.months;
  /* premium by outcome is kept as kept / lost (lost + no renewal) / open: the backend gives the two sums, open is the rest */
  const parts = m => BV.metric === 'p' ? { kept: m.premKept, open: Math.max(0, m.prem - m.premKept - m.premLost), gone: 0, lost: m.premLost } : { kept: m.kept, open: m.open, gone: m.gone, lost: m.lost };
  const max = Math.max(1, ...ms.map(m => { const p = parts(m); return p.kept + p.open + p.gone + p.lost; }));
  const nice = (() => { const raw = max / 4, mag = Math.pow(10, Math.floor(Math.log10(raw))), st = [1, 2, 2.5, 5, 10].map(x => x * mag).find(x => x >= raw); return st; })();
  const top = nice * 4, ticks = [0, 1, 2, 3, 4].map(i => i * nice);
  const fmtT = v => BV.metric === 'p' ? kshort(v) : String(Math.round(v));
  const cols = ms.map((m, i) => {
    const p = parts(m), segs = ORDER.filter(k => p[k] > 0), tip = '<b>' + m.label + '</b><br>' + ORDER.filter(k => BV.metric === 'n' || k !== 'gone').map(k => (BV.metric === 'p' && k === 'lost' ? 'Lost or no renewal on file' : KL[k]) + ': ' + (BV.metric === 'p' ? whole(p[k]) : p[k])).join('<br>') + (m.rate !== null ? '<br>Kept ' + pct(m.rate) + ' of those decided' : '') + (m.future ? '<br>Still to come' : '');
    const h = segs.map((k, j) => '<i class="sg gy' + (j === segs.length - 1 ? ' top' : '') + '" style="height:calc(' + (p[k] / top * 100) + '% - 2px);background:' + KC[k] + ';animation-delay:' + (i * 60) + 'ms"></i>').join('');
    const tot = p.kept + p.open + p.gone + p.lost;
    return '<button type="button" class="mcol' + (m.future ? ' fut' : '') + (m.ym === d.month ? ' on' : '') + '" data-tip="' + esc(tip) + '" aria-label="' + esc(tip.replace(/<[^>]+>/g, '. ')) + '" onclick="openBranch(\'' + m.ym + '\')">' + h +
      (m.rate !== null && !m.future ? '<span class="rl" style="bottom:calc(' + (tot / top * 100) + '% + 4px)">' + Math.round(m.rate) + '%</span>' : m.future && tot ? '<span class="rl" style="bottom:calc(' + (tot / top * 100) + '% + 4px);color:var(--dim)">' + (BV.metric === 'p' ? kshort(tot) : tot) + '</span>' : '') + '</button>';
  }).join('');
  const table = '<details class="figs"><summary>Show the figures</summary><div class="tw"><table class="t"><thead><tr><th>Month</th><th class="n">Renewals</th><th class="n">Kept</th><th class="n">Still open</th><th class="n">No renewal on file</th><th class="n">Lost</th><th class="n">Kept %</th><th class="n">At stake</th><th class="n">Premium kept</th></tr></thead><tbody>' +
    ms.map(m => '<tr><td>' + esc(m.label) + (m.read ? '' : ' (not read)') + '</td><td class="n">' + m.n + '</td><td class="n">' + m.kept + '</td><td class="n">' + m.open + '</td><td class="n">' + m.gone + '</td><td class="n">' + m.lost + '</td><td class="n">' + pct(m.rate) + '</td><td class="n">' + whole(m.prem) + '</td><td class="n">' + whole(m.premKept) + '</td></tr>').join('') + '</tbody></table></div></details>';
  return '<section class="card bv-card fade" id="bvMonths"><div class="bv-hd"><div><h2>Month by month</h2><p class="lead">How many renewals we kept, lost or have not settled. The figure on each bar is the share kept of those decided. Tap a month to look at it.</p></div>' +
    '<div class="seg" role="group" aria-label="Count or premium"><button type="button" aria-pressed="' + (BV.metric === 'n') + '" onclick="BV.metric=\'n\';drawBranch()">Renewals</button><button type="button" aria-pressed="' + (BV.metric === 'p') + '" onclick="BV.metric=\'p\';drawBranch()">Premium</button></div></div>' +
    '<div class="legend">' + ORDER.filter(k => BV.metric === 'n' || k !== 'gone').map(k => '<span><i style="background:' + KC[k] + '"></i>' + (BV.metric === 'p' && k === 'lost' ? 'Lost or no renewal on file' : KL[k]) + '</span>').join('') + '<span><i style="background:#C9D6EA;background-image:repeating-linear-gradient(135deg,rgba(255,255,255,.7) 0 3px,transparent 3px 7px)"></i>Still to come</span></div>' +
    '<div class="mchart"><div class="maxis">' + ticks.map(t => '<span style="bottom:' + (t / top * 100) + '%">' + fmtT(t) + '</span>').join('') + '</div><div class="mplot">' +
    ticks.slice(1).map(t => '<span class="gl" style="bottom:' + (t / top * 100) + '%"></span>').join('') + cols + '</div></div>' +
    '<div class="mlabels">' + ms.map(m => '<span class="' + (m.ym === d.month ? 'on' : '') + '"><b>' + shortMon(m.ym) + '</b>' + m.ym.slice(2, 4) + '</span>').join('') + '</div>' + table + '</section>';
}
function hbar(name, sub, v, max, color, valHtml, extra) {
  return '<div class="hbr"><span class="bvnm">' + esc(name) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span><span class="bvtr"><i class="gx" style="width:' + Math.max(v > 0 ? 2 : 0, v / max * 100) + '%;background:' + color + '"></i>' + (extra || '') + '</span><span class="vl">' + valHtml + '</span></div>';
}
function lossCard(d) {
  const rows = d.loss.filter(x => x.n).sort((a, b) => b.n - a.n), nr = d.lostNoReason, max = Math.max(1, ...rows.map(x => x.n), nr.n);
  const body = rows.length || nr.n ? '<div class="hbars">' + rows.map(x => hbar(x.label, kshort(x.p) + ' a year', x.n, max, 'var(--k-lost)', x.n)).join('') +
    (nr.n ? hbar('No reason on file', 'past the renewal date with no renewal and nothing recorded', nr.n, max, 'var(--k-gone)', nr.n + '<small>' + kshort(nr.p) + '</small>') : '') + '</div>' +
    (nr.n ? '<p class="small" style="margin:12px 0 0"><span class="st warn">' + ICON.warn + 'Tighten up</span> ' + nr.n + ' renewal' + (nr.n === 1 ? '' : 's') + ' ended with nothing recorded. Each one is listed under <b>Lost with no reason</b> so the reason can be found and put on file.</p>' : '')
    : '<p class="quiet">No renewal lost in these months.</p>';
  return '<section class="card bv-card fade" id="bvLoss"><h2>Why we lose them</h2><p class="lead">Every renewal recorded as not renewing, by its reason, over the eight months. The desk now asks for the reason as a choice, so this fills in properly from today.</p>' + body + '</section>';
}
function speedCard(d) {
  const have = d.speed.filter(s => s.n);
  const max = Math.max(1, ...d.speed.map(s => Math.max(s.median || 0, s.target))) * 1.15;
  const body = have.length ? '<div class="hbars" style="margin-top:14px">' + d.speed.map(s => {
    const over = s.median !== null && s.median > s.target;
    const st = s.median === null ? '' : over ? '<span class="st bad">' + ICON.warn + 'Slow</span>' : '<span class="st ok">' + ICON.ok + 'On target</span>';
    return hbar(s.label, s.n ? s.n + ' renewal' + (s.n === 1 ? '' : 's') + ' · target ' + dys(s.target) + (s.over ? ' · ' + s.over + ' over' : '') : 'nothing yet · target ' + dys(s.target), s.median || 0, max, over ? 'var(--k-lost)' : 'var(--k-open)',
      (s.median === null ? '–' : dys(s.median)) + '<small>' + st + '</small>', '<span class="tg" style="left:' + (s.target / max * 100) + '%"></span>');
  }).join('') + '</div>' + (d.leadN ? '<p class="small" style="margin:14px 0 0">Guardian General\'s notice is read a median <b>' + d.leadMedian + ' days</b> before the renewal; ' + d.leadUnder + ' of ' + d.leadN + ' were read with fewer than ' + d.rules.NOTICE_BY + ' days to go.</p>' : '')
    : '<p class="quiet">The times fill in as renewals move through the desk: from the notice being read to the documents being delivered.</p>';
  return '<section class="card bv-card fade" id="bvSpeed"><h2>Where renewals wait</h2><p class="lead">The middle time each step takes, against the branch\'s own target. A slow step is where the client\'s ten days go.</p>' + body + '</section>';
}
function waCard(d) {
  const w = d.wa, r = 70, C = 2 * Math.PI * r, frac = w.rate === null ? 0 : w.rate / 100, labels = ['Same day', '1', '2', '3', '4', '5', '6–7', '8+'];
  const hmax = Math.max(1, ...w.hist);
  const ring = '<div class="bvring"><svg viewBox="0 0 170 170" aria-hidden="true"><circle cx="85" cy="85" r="' + r + '" fill="none" stroke="#E6EDF7" stroke-width="16"/>' +
    '<circle class="ringfg" cx="85" cy="85" r="' + r + '" fill="none" stroke="var(--k-teal)" stroke-width="16" stroke-linecap="round" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (MOTION() ? C : C * (1 - frac)).toFixed(1) + '" data-off="' + (C * (1 - frac)).toFixed(1) + '"/></svg>' +
    '<div class="bvrc"><div><b>' + (w.rate === null ? '–' : Math.round(w.rate) + '%') + '</b><span>answered</span></div></div></div>';
  const hist = '<div><div class="small muted" style="margin:0 0 6px">Days from the letter to the first answer</div><div class="vh">' + w.hist.map((n, i) => '<div class="vb" data-tip="' + esc((labels[i] === 'Same day' ? 'Same day' : labels[i] + ' day' + (labels[i] === '1' ? '' : 's')) + ': ' + n + ' client' + (n === 1 ? '' : 's')) + '" tabindex="0">' + (n ? n : '') + '<i class="gy" style="height:' + (n / hmax * 100) + '%;animation-delay:' + (i * 50) + 'ms"></i></div>').join('') + '</div><div class="vhl">' + labels.map(l => '<span>' + l + '</span>').join('') + '</div></div>';
  return '<section class="card bv-card fade" id="bvWa"><h2>How clients answer on WhatsApp</h2><p class="lead">Of the letters sent, how many clients answered, and how soon. If almost nobody answers after day five, the reminders are not doing the work and the phone call is.</p>' +
    (w.sent ? '<div class="wa2">' + ring + hist + '</div><p class="small" style="margin:12px 0 0">' + w.answered + ' of ' + w.sent + ' letters answered · half within ' + dys(w.median) + '.</p>' : '<p class="quiet">Nothing yet: this fills in as letters go out on WhatsApp.</p>') + '</section>';
}
function leakCard(d) {
  const L = d.leak;
  return '<section class="card bv-card fade" id="bvLeak"><h2>Premium leaking quietly</h2><p class="lead">A renewal that goes ahead can still lose premium: a vehicle moved to third party, a value cut, a risk taken off. On a plain count these all look like "kept".</p>' +
    '<div class="bt"><div><b>' + cu(L.tp) + '</b><span>moved to third party</span></div><div><b>' + cu(L.cuts) + '</b><span>values cut by the client</span></div><div><b>' + cu(L.cutValue, 'k') + '</b><span>less value insured</span></div><div><b>' + cu(L.off) + '</b><span>risks taken off</span></div></div>' +
    (L.list.length ? '<ul class="mini">' + L.list.slice(0, 12).map(x => '<li><span><button type="button" class="linkb" onclick="bvOpen(\'' + esc(x.k) + '\')">' + esc(x.c) + '</button> · ' + esc(x.what) + '</span><span class="st ' + (x.kind === 'third party' ? 'warn' : 'bad') + '">' + esc(x.kind) + (x.was ? ' ' + whole(x.was) + ' → ' + whole(x.now) : '') + '</span></li>').join('') + '</ul>' : '<p class="quiet">None recorded in these months.</p>') + '</section>';
}
function teamCard(d) {
  const max = Math.max(1, ...d.team.map(t => t.open));
  return '<section class="card bv-card fade" id="bvTeam"><h2>The team</h2><p class="lead">What each person has open for this month and next, how many of those are behind the branch\'s own dates, and what they kept or lost over the eight months.</p>' +
    (d.team.length ? '<div class="hbars">' + d.team.map(t => hbar(t.name, t.kept + ' kept · ' + t.lost + ' lost · ' + kshort(t.prem) + ' in hand', t.open, max, t.name === 'Nobody yet' ? 'var(--k-gone)' : 'var(--k-open)',
      t.open + ' open' + (t.behind ? '<small><span class="st bad">' + ICON.warn + t.behind + ' behind</span></small>' : '<small><span class="st ok">' + ICON.ok + 'on time</span></small>'))).join('') + '</div>' : '<p class="quiet">Nobody has a renewal open.</p>') + '</section>';
}
/* ACCOUNTABILITY (6 Dec 2026: "hold the users accountable ... too much of time you're chasing behind them"). Who has a
   renewal past its date with no reason (the desk asks them; after two working days it lands here), and each person's own
   record over eight weeks against the branch's dates. Nobody is ranked: each is read against the rule. */
function wordCard(d) {
  const a = d.acc, people = d.people || [];
  const late = a.words.filter(w => w.items.some(i => i.lateWd && !i.covered));
  const body = late.length ? late.map(w => '<div class="wd' + (w.unassigned ? ' un' : '') + '"><div class="wd-h"><span class="bvav" aria-hidden="true">' + esc(w.unassigned ? '?' : initials(w.name)) + '</span><b>' + esc(w.name) + '</b>' +
      '<span class="st bad">' + ICON.warn + w.items.filter(i => i.lateWd && !i.covered).length + ' late, no reason</span>' + (w.escalated ? '<span class="st bad">' + w.escalated + ' two days or more</span>' : '') + '</div>' +
      '<ul class="mini">' + w.items.filter(i => i.lateWd && !i.covered).map(i => '<li><span><button type="button" class="linkb" onclick="bvOpen(\'' + esc(i.k) + '\')">' + esc(i.c) + '</button> · ' + esc(i.label) + ' (due ' + esc(dmy(i.by)) + ')</span>' +
        '<span class="st ' + (i.lateWd >= a.rules.ESCALATE_WD ? 'bad' : 'warn') + '">' + i.lateWd + ' working day' + (i.lateWd === 1 ? '' : 's') + ' late</span>' +
        (w.unassigned && people.length ? '<select aria-label="Give ' + esc(i.c) + ' to" onchange="bvAssign(\'' + esc(i.k) + '\',this.value,this)"><option value="">Give it to…</option>' + people.map(p => '<option>' + esc(p.name) + '</option>').join('') + '</select>' : '') + '</li>').join('') + '</ul></div>').join('')
    : '<p class="quiet"><span class="st ok">' + ICON.ok + 'All clear</span> Every step on the desk is on time or has a reason on file.</p>';
  const ap = a.approvals;
  return '<section class="card bv-card fade bv-word" id="bvWord"><h2>Who needs a word</h2><p class="lead">Steps past the branch\'s own date with no reason given. The desk asks the person first, on the renewal and in their 10:30 e-mail; a reason holds for ' + a.rules.REASON_WD + ' working days. You only need to chase what is here.</p>' + body +
    (ap.n ? '<p class="small" style="margin:12px 0 0"><b>' + ap.n + ' letter' + (ap.n === 1 ? '' : 's') + ' waiting for approval</b>' + (ap.late ? ', <span style="color:#9B2A1E;font-weight:700">' + ap.late + ' past the next working day</span>' : '') + '. Approvals are the managers\' own step: see below.</p>' : '') +
    (a.nudge ? '' : '<p class="small muted" style="margin:10px 0 0">The 10:30 e-mails are off. In the group project run <b>girNudgeTest</b> to see each one (they all come to you), then <b>girNudgeOn</b>.</p>') + '</section>';
}
function accCard(d) {
  const a = d.acc, ppl = a.people.filter(p => p.done || p.open), W = a.weeks;
  const weekBars = p => { const max = Math.max(1, ...ppl.flatMap(q => (q.weeks || []).map(w => w.done))); return '<div class="aw" role="img" aria-label="Steps each week, on time and late">' + (p.weeks || []).map((w, i) => '<span data-tip="Week of ' + esc(dmy(w.from)) + ': ' + w.onTime + ' on time, ' + (w.done - w.onTime) + ' late" tabindex="0"><i class="ok gy" style="height:' + (w.onTime / max * 100) + '%;animation-delay:' + (i * 40) + 'ms"></i><i class="lt gy" style="height:' + ((w.done - w.onTime) / max * 100) + '%;animation-delay:' + (i * 40) + 'ms"></i></span>').join('') + '</div>'; };
  const row = p => '<div class="ap"><div class="ap-n"><span class="bvav" aria-hidden="true">' + esc(initials(p.name)) + '</span><div><b>' + esc(p.name) + '</b><small>' + p.open + ' open now · ' + p.done + ' step' + (p.done === 1 ? '' : 's') + ' in ' + W + ' weeks</small></div></div>' +
    '<div class="ap-p' + (p.pct !== null && p.pct < 80 ? ' lo' : '') + '"><b>' + (p.pct === null ? '–' : cu(p.pct)) + '</b>' + (p.pct === null ? '' : '<span>% on time</span>') + '</div>' +
    weekBars(p) +
    '<div class="ap-f">' + (p.lateNow ? '<span class="st ' + (p.needReason ? 'bad' : 'warn') + '">' + p.lateNow + ' late now' + (p.needReason ? ', ' + p.needReason + ' no reason' : ', reasons given') + '</span>' : '<span class="st ok">' + ICON.ok + 'nothing late</span>') +
      (p.lateMedian ? '<span class="st">late by ' + p.lateMedian + ' working day' + (p.lateMedian === 1 ? '' : 's') + ' when late</span>' : '') + (p.reasons ? '<span class="st">' + p.reasons + ' reason' + (p.reasons === 1 ? '' : 's') + ' given</span>' : '') + '</div></div>';
  const ap = a.approvals;
  const appr = '<div class="appr"><h3>Approvals: the managers\' own step</h3><p class="small muted" style="margin:2px 0 10px">The rule is the next working day. ' + (ap.median !== null ? 'Letters wait a median <b>' + dys(ap.median) + '</b> for approval.' : 'No approvals yet in these weeks.') + '</p>' +
    (ap.byApprover.length ? '<div class="hbars">' + ap.byApprover.map(q => hbar(q.name, q.done + ' approved', q.pct || 0, 100, (q.pct || 0) >= 80 ? 'var(--k-kept)' : 'var(--k-lost)', (q.pct === null ? '–' : q.pct + '%') + '<small>on time</small>')).join('') + '</div>' : '') +
    (ap.waiting.length ? '<ul class="mini">' + ap.waiting.map(i => '<li><span><button type="button" class="linkb" onclick="bvOpen(\'' + esc(i.k) + '\')">' + esc(i.c) + '</button> · waiting since ' + esc(dmy(i.by)) + '</span><span class="st ' + (i.lateWd ? 'bad' : 'ok') + '">' + (i.lateWd ? i.lateWd + ' working day' + (i.lateWd === 1 ? '' : 's') + ' late' : 'due today') + '</span></li>').join('') + '</ul>' : '<p class="quiet">No letter waiting for approval.</p>') + '</div>';
  return '<section class="card bv-card fade" id="bvAcc"><h2>Accountability</h2><p class="lead">Each person against the branch\'s own dates over the last ' + W + ' weeks: every step they did, on time or late (in working days), and what is late now. Nobody is compared with anybody else: the bar is the rule.</p>' +
    '<div class="lg"><span><i style="background:var(--k-kept)"></i>On time</span><span><i style="background:var(--k-lost)"></i>Late</span><span class="small muted">Each bar is a week, oldest first. Hover or tab for the figures.</span></div>' +
    (ppl.length ? ppl.map(row).join('') : '<p class="quiet">Nothing recorded yet: the record fills in as steps are done on the desk.</p>') +
    '<details class="rules"><summary>The dates the branch set</summary><ul class="small"><li>Guardian General\'s notice read ' + a.rules.PREP_BY + ' days before the renewal.</li><li>The letter ready for approval the working day before it goes, ' + 10 + ' days out.</li><li>Approved the next working day.</li><li>A call when the client has not answered 5 days out.</li><li>To Guardian General the next working day after the client says yes.</li><li>Their quote and this year\'s premium on the risk in two working days.</li><li>Delivered within ' + a.rules.DELIVER_WD + ' working days of "ready", and the payment by the renewal date.</li></ul></details>' + appr + '</section>';
}
function chkHtml(c) {
  const ok = !c.n, people = BV.d.people || [];
  const items = c.items.map(x => '<div class="ci"><div class="r1"><b>' + esc(x.c) + '</b><span class="muted">' + (x.r ? esc(dmy(x.r)) : '') + '</span></div><div class="bvwhy">' + esc(x.why) + (x.h ? ' · ' + esc(x.h) + ' has it' : '') + '</div>' +
    '<div class="r2"><button type="button" class="btn ghost sm" onclick="bvOpen(\'' + esc(x.k) + '\')">Open</button>' +
    (c.k === 'noHolder' && people.length ? '<select aria-label="Give ' + esc(x.c) + ' to" onchange="bvAssign(\'' + esc(x.k) + '\',this.value,this)"><option value="">Give it to…</option>' + people.map(p => '<option>' + esc(p.name) + '</option>').join('') + '</select>' : '') + '</div></div>').join('');
  return '<details class="chk fade ' + (ok ? 'good' : 'bad') + '"' + (!ok && (c.k === 'noHolder' || c.k === 'approval') ? ' open' : '') + '><summary><span class="ic">' + (ok ? ICON.ok : ICON.warn) + '</span><span class="bvt"><b>' + esc(c.label) + '</b><span>' + esc(c.rule) + '</span></span><span class="bvn">' + c.n + '</span></summary>' +
    '<div class="body">' + (ok ? '<p class="small muted" style="margin:0">All clear.</p>' : items + (c.n > c.items.length ? '<p class="small muted">and ' + (c.n - c.items.length) + ' more.</p>' : '')) + '</div></details>';
}
function bvOpen(key) { const km = /\|(\d{4}-\d{2})$/.exec(key); if (km) F.month = km[1]; LIST = null; BV.d = null; openOne(key); }
async function bvAssign(key, name, sel) {
  if (!name) return;
  sel.disabled = true;
  const r = await post({ action: 'gcm.renAct', key, act: 'assign', name });
  if (!r.ok) { toast(r.error || 'Not saved.', true); sel.disabled = false; sel.value = ''; return; }
  toast(r.said || 'Done.'); openBranch(BV.month);
}
function wireBranch() {
  const tip = $('bvtip');
  const show = el => { const t = el.getAttribute('data-tip'); if (!t) return; tip.innerHTML = t; tip.className = 'on'; const b = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, b.left + b.width / 2 - w / 2)) + 'px'; tip.style.top = Math.max(8, b.top - h - 10) + 'px'; };
  document.querySelectorAll('.bv [data-tip]').forEach(el => { el.addEventListener('pointerenter', () => show(el)); el.addEventListener('focus', () => show(el)); el.addEventListener('pointerleave', () => tip.className = ''); el.addEventListener('blur', () => tip.className = ''); });
  if (!MOTION()) return;
  requestAnimationFrame(() => document.querySelectorAll('.bv .ringfg').forEach(c => c.style.strokeDashoffset = c.getAttribute('data-off')));
  document.querySelectorAll('.bv .cu').forEach(el => {
    const to = Number(el.getAttribute('data-to')), fmt = el.getAttribute('data-fmt'), t0 = performance.now(), dur = 900;
    const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmtN(fmt === 'p' && k < 1 ? Math.round(to * e) : to * e, fmt === 'p' && k < 1 ? 'n' : fmt); if (k < 1) requestAnimationFrame(step); else el.textContent = fmtN(to, fmt); };
    requestAnimationFrame(step);
  });
}
