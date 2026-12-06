/* The renewal desk (29 October 2026). "when Pawan logs in and selects the month and year, he can select the risks, motor,
 * home, pl etc … so any person can help him, then it pulls up last year and guides the renewal process".
 *
 * Everything comes from GIRenewals.gs at request time (gcm.renList, gcm.renOne, gcm.renNoticeFind, gcm.renNoticePdf,
 * gcm.renPreview, gcm.renAct), behind the group client management sign-in (the same two localStorage keys, which the
 * branch app's sso.js fills). Guardian General's notice is read here with pdf.js and girread.js and confirmed by a
 * person before it is saved. No client data lives in this file. */
const SVC = 'https://script.google.com/macros/s/AKfycbyITAN6ag-eh8ahB1TZOMTcRHT6JeMMxoBja6Btm7VgXTemWjyLDsNFmo80GVnTq9Vc/exec';
const PDFJS = { src: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', worker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js' };
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dmy = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? (+m[3]) + ' ' + MON[+m[2] - 1] + ' ' + m[1] : ''; };
const money = n => 'TT$' + (Math.round((Number(n) || 0) * 100) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const whole = n => 'TT$' + Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const STAGE_N = { due: 1, notice: 2, drafted: 3, approval: 4, sent: 5, changes: 6, approved: 7, instructed: 8, confirmed: 9, delivered: 10, done: 11, renewed: 11, lost: 12 };
const STAGE_TONE = { due: 'dim', notice: '', drafted: '', approval: 'vio', sent: 'warn', changes: 'bad', approved: 'ok', instructed: 'vio', confirmed: 'ok', delivered: 'ok', done: 'ok', renewed: 'ok', lost: 'dim' };
let AUTH = { code: '', who: '' }, LIST = null, ONE = null, STEP = 0, NOTICE_DRAFT = null;
let F = { month: '', line: '', tile: '', q: '' };
try { AUTH.code = localStorage.getItem('rrb-gcm-code') || ''; AUTH.who = localStorage.getItem('rrb-gcm-who') || ''; } catch (e) {}
try { const f = JSON.parse(localStorage.getItem('rrb-gir-view') || 'null'); if (f) { F.line = f.line || ''; /* always open on Your turn */ } } catch (e) {}
const keepView = () => { try { localStorage.setItem('rrb-gir-view', JSON.stringify({ line: F.line, tile: F.tile })); } catch (e) {} };

function toast(msg, bad) { const t = $('toast'); t.textContent = msg; t.className = 'toast on' + (bad ? ' bad' : ''); clearTimeout(t._t); t._t = setTimeout(() => t.className = 'toast', bad ? 9000 : 4500); }
async function api(params) {
  const q = Object.entries(Object.assign({}, params, { code: AUTH.code, who: AUTH.who })).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
  try { const txt = await (await fetch(SVC + '?' + q + '&z=' + Date.now())).text(); try { return JSON.parse(txt); } catch (e) { return { ok: false, error: 'The branch backend is not answering for renewals yet: GIRenewals.gs and GroupClients.gs need pasting and a New version publishing.' }; } }
  catch (e) { return { ok: false, error: 'Could not reach the branch backend. Check the connection and try again.' }; }
}
async function post(body) {
  try { const txt = await (await fetch(SVC, { method: 'POST', body: JSON.stringify(Object.assign({}, body, { code: AUTH.code, who: AUTH.who })) })).text(); try { return JSON.parse(txt); } catch (e) { return { ok: false, error: 'The backend answered with a page instead of data.' }; } }
  catch (e) { return { ok: false, error: 'Could not reach the branch backend.' }; }
}
const act = (a, extra) => post(Object.assign({ action: 'gcm.renAct', key: ONE.r.key, act: a }, extra || {}));

/* ── months ── */
function ymNow(add) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + (add || 0)); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
function ymAdd(ym, n) { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
const ymLabel = ym => { const [y, m] = ym.split('-').map(Number); return MONL[m - 1] + ' ' + y; };

/* ── the gate ── */
$('gate').addEventListener('submit', e => { e.preventDefault(); AUTH = { code: $('gCode').value.trim(), who: $('gWho').value.trim() }; start(); });
async function start() {
  const hk = decodeURIComponent((location.hash || '').slice(1));
  const km = /\|(\d{4}-\d{2})$/.exec(hk);
  F.month = new URL(location.href).searchParams.get('m') || (km ? km[1] : ymNow(1));
  const go = $('gGo'), err = $('gErr');
  if (go) { go.disabled = true; go.textContent = 'Opening… reading Salesforce'; }
  const d = await api({ action: 'gcm.renList', month: F.month });
  if (!d.ok) {
    if (!$('gate')) { location.reload(); return; }
    err.textContent = d.error || 'Not opened.'; go.disabled = false; go.textContent = 'Sign in'; return;
  }
  try { localStorage.setItem('rrb-gcm-code', AUTH.code); localStorage.setItem('rrb-gcm-who', AUTH.who); } catch (e) {}
  LIST = d; head();
  if (km) openOne(hk); else if (new URL(location.href).searchParams.get('v') === 'branch' && d.me && d.me.approver && typeof openBranch === 'function') openBranch(F.month); else drawList();
}
function signOut() { try { localStorage.removeItem('rrb-gcm-code'); localStorage.removeItem('rrb-gcm-who'); } catch (e) {} location.href = location.pathname; }
function head() {
  const inBv = typeof BV !== 'undefined' && !!BV.d, me = (inBv ? BV.d : LIST || ONE || {}).me || (LIST || ONE || {}).me || {};
  $('who').innerHTML = '<b>' + esc(me.name || '') + '</b>' + esc(me.title || '') + (me.approver ? ' · approves letters' : '') +
    '<br><button type="button" onclick="document.getElementById(\'help\').showModal()">How it works</button> · <button type="button" onclick="signOut()">Sign out</button>' +
    (me.approver && typeof openBranch === 'function' ? '<br><span class="vnav" role="group" aria-label="View"><button type="button" aria-pressed="' + !inBv + '" onclick="leaveBranch()">Renewals</button><button type="button" aria-pressed="' + inBv + '" onclick="openBranch()">Branch view</button></span>' : '');
}
function testBanner(d) {
  return d.live ? '' : '<div class="testbar"><span class="tag">TEST MODE</span><span>Nothing reaches a client or Guardian General.</span><details><summary>How</summary>These are this month\'s real renewals, read from Salesforce. The WhatsApp goes to your test phone, never the client. Instructions go to you, not Guardian General. Salesforce is written only when you tick it on a step. The branch manager switches it live.</details></div>';
}
/* ── the month ── */
async function loadMonth(ym) {
  F.month = ym;
  history.replaceState(null, '', location.pathname + '?m=' + ym);
  $('main').innerHTML = '<div class="card empty">Reading ' + esc(ymLabel(ym)) + ' from Salesforce…</div>';
  const d = await api({ action: 'gcm.renList', month: ym });
  if (!d.ok) { $('main').innerHTML = '<div class="card empty">' + esc(d.error || 'Not read.') + ' <button class="btn ghost sm" onclick="loadMonth(F.month)">Try again</button></div>'; return; }
  LIST = d; drawList();
}
/* ── What to do next (6 Dec 2026: "further simplify and create an incredible user experience"). Every renewal is in one of
   three places: it is our turn, we are waiting (on the client, the approver or Guardian General), or it is finished.
   The desk says the one thing to do and takes you straight to it. ── */
function firstOf(n) { return String(n || '').replace(/,.*$/, '').trim().split(/\s+/)[0] || 'the client'; }
function nextFor(stage, o) {
  o = o || {}; const who = firstOf(o.client), appr = !!o.approver, dd = o.days;
  const soon = dd !== null && dd !== undefined && dd <= 5;
  switch (stage) {
    case 'due': return { turn: 'us', verb: 'Read the notice', say: 'Read Guardian General\'s renewal notice', step: 1 };
    case 'notice': return { turn: 'us', verb: 'Check the figures', say: 'Check the notice against last year', step: 2 };
    case 'drafted': return { turn: 'us', verb: 'Finish the letter', say: 'Finish the message and send it for approval', step: 3 };
    case 'approval': return appr ? { turn: 'us', verb: 'Approve', say: 'Approve it and send it to ' + who + ' on WhatsApp', step: 4 } : { turn: 'wait', verb: 'With the approver', say: 'Waiting for the branch manager to approve it', step: 4 };
    case 'sent': return soon ? { turn: 'us', verb: 'Chase ' + who, say: who + ' has not answered and it renews ' + (dd <= 0 ? 'now' : 'in ' + dd + ' day' + (dd === 1 ? '' : 's')) + ': call or message them', step: 5 } : { turn: 'wait', verb: 'With ' + who, say: 'Waiting for ' + who + ' to answer on WhatsApp', step: 5 };
    case 'changes': return { turn: 'us', verb: 'Review changes', say: who + ' asked for changes: read them and reply', step: 5 };
    case 'approved': return { turn: 'us', verb: 'Send to Guardian General', say: who + ' said yes: send the renewal to Guardian General', step: 6 };
    case 'instructed': {
      const du = o.due || {};
      if (du.step === 'premium' && du.left !== undefined && du.left <= 0) return { turn: 'us', verb: 'Enter the premium', say: 'Guardian General\'s quote is due: chase it and put this year\'s premium in', step: 7 };
      if (du.step === 'collect' && du.left !== undefined && du.left <= 1) return { turn: 'us', verb: 'Chase the documents', say: 'It renews soon: get the documents ready from Guardian General', step: 7 };
      return { turn: 'wait', verb: 'With Guardian General', say: du.step === 'collect' ? 'Premium in: waiting for Guardian General to say the documents are ready' : 'Waiting for Guardian General to confirm the premium', step: 7 };
    }
    case 'confirmed': return o.due && o.due.step === 'paid' ? { turn: 'us', verb: 'Record the payment', say: 'Delivered: record ' + who + '\'s payment to close it', step: 8 } : { turn: 'us', verb: 'Deliver', say: 'Collect the documents and get them to ' + who, step: 8 };
    case 'delivered': return { turn: 'us', verb: 'Record the payment', say: 'Delivered: record ' + who + '\'s payment to close it', step: 8 };
    case 'lost': return { turn: 'done', verb: 'Not renewing', say: who + ' is not renewing', step: 0 };
    default: return { turn: 'done', verb: 'Done', say: 'Renewed. Nothing more to do', step: 8 };
  }
}
const LANES = [['turn', 'Your turn'], ['wait', 'Waiting'], ['done', 'Done'], ['all', 'All']];
function nxOf(r) { return nextFor(r.stage, { client: r.client, approver: LIST && LIST.me && LIST.me.approver, days: r.days, due: r.due }); }
function nxOne(d) { return nextFor(d.stage, { client: d.r.client, approver: d.me && d.me.approver, days: d.days, due: d.duty }); }
function laneOf(r) { const t = nxOf(r).turn; return t === 'us' ? 'turn' : t === 'wait' ? 'wait' : 'done'; }
/* ACCOUNTABILITY (6 Dec 2026): every renewal owes one step by a date. Late is counted in working days; a late one asks
   the person for the reason, and the branch manager sees it after two working days with no reason. */
const dueWord = du => !du ? '' : du.lateWd ? du.lateWd + ' working day' + (du.lateWd === 1 ? '' : 's') + ' late' : du.left === 0 ? 'due today' : du.left === 1 ? 'due tomorrow' : 'due ' + dmy(du.by);
function dueChip(du) {
  if (!du) return '';
  if (du.lateWd && du.needsReason) return '<span class="pill bad">' + esc(du.label) + ' · ' + esc(dueWord(du)) + ' · say why</span>';
  if (du.lateWd) return '<span class="pill warn" title="' + esc(du.reason ? du.reason.by + ': ' + du.reason.text : '') + '">' + esc(du.label) + ' · ' + esc(dueWord(du)) + ' · reason given</span>';
  if (du.left !== undefined && du.left <= 1) return '<span class="pill warn">' + esc(du.label) + ' · ' + esc(dueWord(du)) + '</span>';
  return '<span class="pill">' + esc(du.label) + ' · ' + esc(dueWord(du)) + '</span>';
}
function myWeekHtml(w) {
  if (!w || !(w.done || w.owe)) return '';
  const max = Math.max(1, ...w.weeks.map(x => x.done));
  const bars = w.weeks.map((x, i) => { const h = Math.round(x.done / max * 100), ot = x.done ? Math.round(x.onTime / x.done * 100) : 0;
    return '<span class="mw-b' + (i === w.weeks.length - 1 ? ' now' : '') + '" title="Week of ' + esc(dmy(x.from)) + ': ' + x.done + ' step' + (x.done === 1 ? '' : 's') + ', ' + x.onTime + ' on time"><i style="height:' + h + '%"><u style="height:' + ot + '%"></u></i></span>'; }).join('');
  const pct = w.pct === null ? '–' : w.pct + '%';
  return '<section class="myweek" aria-label="Your record"><div class="mw-h"><b>Your record</b><span>last ' + w.weeks.length + ' weeks, against the branch\'s dates</span></div>' +
    '<div class="mw-k"><div class="mw-t' + (w.pct !== null && w.pct < 80 ? ' lo' : '') + '"><b>' + pct + '</b><span>on time (' + w.onTime + ' of ' + w.done + ')</span></div>' +
    '<div class="mw-t' + (w.late ? ' lo' : '') + '"><b>' + w.late + '</b><span>late now' + (w.needReason ? ', ' + w.needReason + ' need a reason' : '') + '</span></div>' +
    '<div class="mw-t"><b>' + w.today + '</b><span>due today</span></div>' +
    '<div class="mw-t"><b>' + w.owe + '</b><span>steps you owe</span></div>' +
    '<div class="mw-sp" role="img" aria-label="Steps done each week, darker part on time">' + bars + '</div></div>' +
    (w.needReason ? '<p class="mw-n">Late ' + w.rules.escalateWd + ' working days with no reason, the branch manager sees it. Open the red ones and say why: a reason holds for ' + w.rules.reasonWd + ' working days.</p>' : '') + '</section>';
}
/* Why it is on your list, in a few words (research, 6 Dec 2026: a work queue ranked by urgency, with the reason beside
   each item, is what lets a person start at the top without opening every one). */
function whyOf(r) {
  const dd = r.days, bits = [];
  if (r.mobile === 0) bits.push('no mobile in Salesforce: add it first');
  if (r.answer === 'changes') bits.push('the client asked for changes');
  if (dd !== null && dd <= 0) bits.push(dd === 0 ? 'renews today' : 'renewal date passed ' + Math.abs(dd) + ' day' + (dd === -1 ? '' : 's') + ' ago');
  else if (r.late) bits.push('behind: the client should have had it by now');
  else if (dd !== null && dd <= 10) bits.push('renews in ' + dd + ' day' + (dd === 1 ? '' : 's'));
  const t = bits.join(' · ');
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
}
function urgency(r) { const dd = r.days === null ? 60 : r.days; return Math.max(-30, Math.min(60, dd)) - (r.due && r.due.lateWd ? 4 + r.due.lateWd : 0) - (r.due && r.due.left === 0 ? 2 : 0) - (r.late ? 3 : 0) - (r.mobile === 0 ? 2 : 0) - (r.answer === 'changes' ? 2 : 0); }
function turnQueue() { return (LIST ? LIST.rows : []).filter(r => laneOf(r) === 'turn').sort((a, b) => urgency(a) - urgency(b)); }
function hello() { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
function drawList() {
  ONE = null;
  if (location.hash) history.replaceState(null, '', location.pathname + '?m=' + F.month);
  const d = LIST, opts = [];
  for (let i = -2; i <= 4; i++) { const ym = ymAdd(ymNow(0), i); opts.push('<option value="' + ym + '"' + (ym === d.month ? ' selected' : '') + '>' + ymLabel(ym) + '</option>'); }
  if (!opts.some(o => o.indexOf('"' + d.month + '"') >= 0)) opts.push('<option value="' + d.month + '" selected>' + ymLabel(d.month) + '</option>');
  const cnt = { turn: 0, wait: 0, done: 0, all: d.rows.length }, late = { turn: 0 };
  d.rows.forEach(r => { const l = laneOf(r); cnt[l]++; if (l === 'turn' && r.late) late.turn++; });
  if (!F.tile || !LANES.some(x => x[0] === F.tile)) F.tile = cnt.turn ? 'turn' : 'all';
  const q = F.q.trim().toLowerCase();
  const rows = d.rows.filter(r => (!F.line || r.line === F.line) && (F.tile === 'all' || laneOf(r) === F.tile) && (!q || (r.client + ' ' + r.policy + ' ' + r.what + ' ' + (r.holder || '')).toLowerCase().indexOf(q) >= 0))
    .sort((x, y) => (laneOf(x) === 'turn' ? 0 : 1) - (laneOf(y) === 'turn' ? 0 : 1) || urgency(x) - urgency(y));
  const lines = d.lines.filter(l => l.n);
  const first = firstOf(d.me && d.me.name);
  const lead = cnt.turn ? '<b>' + cnt.turn + ' renewal' + (cnt.turn === 1 ? '' : 's') + ' need' + (cnt.turn === 1 ? 's' : '') + ' you</b>' + (late.turn ? ', <span class="hot">' + late.turn + ' behind</span>' : '') + '. Start at the top.' : 'Nothing needs you right now. ' + (cnt.wait ? cnt.wait + ' waiting on someone else.' : '');
  $('main').innerHTML = testBanner(d) +
    '<div class="hi"><div><p class="hi-g">' + esc(hello()) + (first !== 'the client' ? ', ' + esc(first) : '') + '</p><h1>' + lead + '</h1></div>' +
      '<div class="mnav"><button class="btn ghost sm" type="button" aria-label="Month before" onclick="loadMonth(ymAdd(F.month,-1))">‹</button>' +
      '<label for="mSel" style="position:absolute;left:-9999px">Month</label><select class="field" id="mSel" onchange="loadMonth(this.value)">' + opts.join('') + '</select>' +
      '<button class="btn ghost sm" type="button" aria-label="Month after" onclick="loadMonth(ymAdd(F.month,1))">›</button></div></div>' +
    (cnt.all ? '<div class="mprog" title="' + cnt.done + ' of ' + cnt.all + ' finished"><span class="mp-bar"><i class="d" style="width:' + Math.round(cnt.done / cnt.all * 100) + '%"></i><i class="w" style="width:' + Math.round(cnt.wait / cnt.all * 100) + '%"></i></span><span class="mp-t"><b>' + cnt.done + ' of ' + cnt.all + '</b> finished · ' + cnt.wait + ' waiting · ' + cnt.turn + ' with you</span></div>' : '') + myWeekHtml(d.myWeek) + '<div class="lanes" role="tablist">' + LANES.map(([k, l]) => '<button type="button" role="tab" aria-selected="' + (F.tile === k) + '" class="lane l-' + k + (F.tile === k ? ' on' : '') + '" onclick="F.tile=\'' + k + '\';keepView();drawList()"><span class="lt">' + l + '</span><b>' + cnt[k] + '</b>' + (k === 'turn' && late.turn ? '<i>' + late.turn + ' behind</i>' : '') + '</button>').join('') + '</div>' +
    '<div class="tools"><input class="field search" id="q" type="search" placeholder="Find a client, policy or vehicle" value="' + esc(F.q) + '" aria-label="Search">' +
      (lines.length > 1 ? '<select class="field" aria-label="Line" onchange="F.line=this.value;keepView();drawList()"><option value="">Every line (' + d.rows.length + ')</option>' + lines.map(l => '<option value="' + esc(l.k) + '"' + (F.line === l.k ? ' selected' : '') + '>' + esc(l.label) + ' (' + l.n + ')</option>').join('') + '</select>' : '') + '</div>' +
    '<div class="rows">' + (rows.length ? rows.map(rowHtml).join('') : '<div class="card empty">' + (F.tile === 'turn' && !q ? '<b style="font-size:1.2rem;color:var(--ink)">All caught up.</b><br>Nothing needs you in ' + esc(d.monthLabel) + '. <button class="btn ghost sm" type="button" onclick="F.tile=\'all\';keepView();drawList()">See every renewal</button>' : d.rows.length ? 'Nothing matches. <button class="btn ghost sm" type="button" onclick="F.tile=\'all\';F.line=\'\';F.q=\'\';keepView();drawList()">Show every renewal</button>' : 'No Guardian General renewals in Salesforce for ' + esc(d.monthLabel) + '.') + '</div>') + '</div>' +
    '<p class="muted small" style="margin-top:16px">' + esc(d.monthLabel) + ': every Guardian General renewal in Salesforce. ' + (d.mail ? '' : 'Microsoft 365 is not set up, so nothing can go from support@. ') + '</p>';
  const qi = $('q'); qi.oninput = () => { F.q = qi.value; const p = qi.selectionStart; drawList(); const n = $('q'); n.focus(); try { n.setSelectionRange(p, p); } catch (e) {} };
}
function rowHtml(r) {
  const nx = nxOf(r), dd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(r.ren);
  const flags = [dueChip(r.due), r.late && nx.turn !== 'us' ? '<span class="pill bad">Behind</span>' : '', r.mobile === 0 && nx.turn !== 'us' ? '<span class="pill bad">No mobile</span>' : '', r.noEnd ? '<span class="pill warn">No end date</span>' : '', r.ownerActive === false ? '<span class="pill warn">Owner has left</span>' : ''].join('');
  const when = r.days === null ? '' : r.days < 0 ? Math.abs(r.days) + ' days ago' : r.days === 0 ? 'today' : 'in ' + r.days + ' day' + (r.days === 1 ? '' : 's');
  return '<button type="button" class="row t-' + nx.turn + (r.late ? ' late' : '') + '" onclick="openOne(\'' + esc(r.key) + '\')"><div class="day' + (r.late ? ' late' : '') + '"><b>' + (dd ? +dd[3] : '') + '</b><span>' + (dd ? MON[+dd[2] - 1] : '') + '</span></div>' +
    '<div class="rt"><h3>' + esc(r.client) + '</h3><div class="sub">' + esc(r.what || r.lineLabel) + ' · ' + esc(when) + (r.holder ? ' · ' + esc(firstOf(r.holder)) : '') + '</div>' + (nx.turn === 'us' && whyOf(r) ? '<div class="why">' + esc(whyOf(r)) + '</div>' : '') + (flags ? '<div class="flags">' + flags + '</div>' : '') + '</div>' +
    '<div class="go ' + nx.turn + '">' + (nx.turn === 'us' ? '<span class="cta">' + esc(nx.verb) + ' <span aria-hidden="true">→</span></span>' : '<span class="wt">' + esc(nx.verb) + '</span>') + '<span class="pr">' + (r.newTotal ? money(r.newTotal) : money(r.lastPremium)) + '</span></div></button>';
}

const initials = n => String(n || '').replace(/[^A-Za-z ]/g, ' ').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '·';
const WA_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.6A8.4 8.4 0 1 1 21 11.5z"/></svg>';
/* ── one renewal ── */
const STEPS = ['Last year', 'Notice', 'Reconcile', 'Letter', 'Approve', 'Client', 'Proceed', 'Guardian General', 'Delivered'];

/* ── Reconcile ────────────────────────────────────────────────────────────────────────────
   Our record beside Guardian General's notice, risk by risk, which is the branch's own
   "Recon". Tick what is right; query what is not, and send the queries to them as one
   clarification. On a fleet this is the whole job: sixty registrations on each side, and
   the only way to find the one that moved is to set them side by side.

   A motor notice gives the PREMIUM per vehicle, not the sum insured, so the premium is
   what reconciles. The sum insured is ours until the client confirms it on their page.

   BOTH SIDES ARE TAX-INCLUSIVE. The notice prints its premiums before tax and adds the
   government tax once at the foot; Salesforce holds both figures. Every row shows the
   inclusive figure, which is what the client pays and what the rest of this product reads,
   with the notice's own before-tax figure under it — so a person checking against the paper
   in their hand sees the number that is actually printed on it. */
const RSTATE = {
  same:    { word: 'Ties',          cls: 'ok'   },
  differs: { word: 'Differs',       cls: 'bad'  },
  ours:    { word: 'Not on notice', cls: 'warn' },
  theirs:  { word: 'Not on record', cls: 'warn' }
};
function reconRow(x, n) {
  const s = RSTATE[x.state] || RSTATE.same; n = n || {};
  return '<tr class="rrow' + (x.ok ? ' isok' : '') + (x.q ? ' isq' : '') + '" data-rid="' + esc(x.id) + '">' +
    '<td><b>' + esc(x.label) + '</b>' + (x.coverage ? '<br><span class="muted small">' + esc(x.coverage) + '</span>' : '') +
      (x.on ? '<br><span class="muted small">Matched on the ' + esc(x.on) + ' number: the notice leaves the registration blank</span>' : '') +
      (x.ex ? '<br><span class="small" style="color:var(--warn)">Compared before tax: our record carries no tax-inclusive figure</span>' : '') +
      (x.asked ? '<br><span class="small" style="color:#0F7A54">Queried with them ' + esc(x.asked) + '</span>' : '') + '</td>' +
    '<td class="num">' + (x.ours ? money(x.ours) + (!x.ex && x.oursEx ? '<br><span class="muted small">' + money(x.oursEx) + ' + tax</span>' : '') : '–') + '</td>' +
    '<td class="num">' + (x.theirs ? money(x.theirs) + (!x.ex && x.theirsEx ? '<br><span class="muted small">' + money(x.theirsEx) + ' + tax</span>' : '') : '–') + '</td>' +
    '<td class="num">' + (x.diff ? '<b class="' + (x.diff > 0 ? 'up' : 'down') + '">' + (x.diff > 0 ? '+' : '') + money(x.diff) + '</b>' : '') + '</td>' +
    '<td><span class="pill ' + s.cls + '">' + s.word + '</span></td>' +
    '<td class="rtick"><label><input type="checkbox" data-rok="' + esc(x.id) + '"' + (x.ok ? ' checked' : '') + '> OK</label></td>' +
    '<td><input class="field small" data-rq="' + esc(x.id) + '" placeholder="Query…" value="' + esc(x.q) + '" aria-label="Query on ' + esc(x.label) + '"></td>' +
    /* The sum insured is ours until the client confirms it, and a client who telephones it
       in is confirmed here. Only where there is a figure of theirs to set. */
    (n.values ? '<td>' + (x.cover ? '<input class="field small" inputmode="decimal" data-rval="' + esc(x.id) + '" placeholder="' + Math.round(x.cover) +
      '" value="' + (n.set && n.set[x.id] ? Math.round(n.set[x.id].value) : '') + '" aria-label="Confirmed value for ' + esc(x.label) + '">' +
      (n.set && n.set[x.id] ? '<br><span class="small muted">' + esc(n.set[x.id].by || '') + '</span>' : '') : '<span class="muted">–</span>') + '</td>' : '') +
    '</tr>';
}
function reconStep(d, r) {
  const k = d.recon || { rows: [], counts: {} }, c = k.counts || {};
  if (!d.notice) return '<h2>Reconcile</h2><p class="lead">Read Guardian General\'s notice first: there is nothing to reconcile against until it is in.</p>' +
    '<div class="acts"><button class="btn" type="button" onclick="STEP=1;drawOne()">Go to the notice</button></div>';
  const tiles = [
    ['Risks', k.risks], ['Tie', c.same || 0], ['Differ', c.differs || 0],
    ['Not on notice', c.ours || 0], ['Not on record', c.theirs || 0], ['Still to check', k.open]
  ].map(t => '<div class="rtile"><b>' + t[1] + '</b><span>' + t[0] + '</span></div>').join('');
  const gap = Math.abs((k.theirPremium || 0) - (k.ourPremium || 0)) >= 1;
  const vals = (k.rows || []).some(x => x.cover);
  const pct = Math.round((k.taxRate || 0) * 10000) / 100;
  const go = '<div class="banner info" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between"><span><b>This year\'s notice replaces last year\'s figures.</b> Differences from last year are expected. Checking each risk below is optional.</span>' +
    '<button class="btn teal" type="button" id="rUse">Use the notice and go to the letter</button></div>';
  return '<h2>Reconcile</h2>' + go + '<p class="lead">Last year\'s record beside this year\'s notice, tax included on both sides. Tick what ties; write a query on anything that does not, and send the queries to Guardian General in one e-mail. The client confirms each value on WhatsApp.</p>' +
    '<div class="rtiles">' + tiles + '</div>' +
    (k.itemsTie ? '' : '<div class="banner warn"><b>The notice does not add up.</b> Its own items come to ' + money(k.noticeItems) +
      ' against a notice total of ' + money(k.noticeTotal) + '. Query that first: nothing else can be trusted until it ties.</div>') +
    '<div class="banner ' + (gap ? 'warn' : 'info') + '"><b>Premium, tax included:</b> our record ' + money(k.ourPremium) + ' · the notice ' + money(k.theirPremium) +
      (gap ? ' · <b>' + money(Math.abs(k.theirPremium - k.ourPremium)) + ' apart</b>' : ' · they tie') + '.' +
      (k.noticeTax ? '<br><span class="small">The notice prints ' + money(k.noticeBeforeTax) + ' before tax and adds ' + money(k.noticeTax) +
        ' government tax (' + pct + '%), for ' + money(k.noticeTotal) + '.</span>'
        : '<br><span class="small">The notice prints no tax line, so ' + pct + '% government tax is added here, which is how Salesforce holds it.</span>') +
      '</div>' +
    (k.exRows ? '<div class="banner warn"><b>' + k.exRows + ' risk' + (k.exRows === 1 ? ' has' : 's have') + ' no tax-inclusive premium on our record.</b> ' +
      (k.exRows === 1 ? 'It is' : 'They are') + ' compared before tax instead, on both sides, and marked in the table. Put the figure on the risk in Salesforce so the whole policy reads on one basis.</div>' : '') +
    '<div class="rwrap"><table class="rtab"><thead><tr><th>Risk</th><th class="num">Our record<br><span class="muted small">tax incl.</span></th><th class="num">The notice<br><span class="muted small">tax incl.</span></th><th class="num">Difference</th><th>Where it stands</th><th>Right</th><th>Clarification</th>' +
    (vals ? '<th>Value to insure</th>' : '') + '</tr></thead>' +
    '<tbody>' + k.rows.map(x => reconRow(x, { values: vals, set: d.values || {} })).join('') + '</tbody></table></div>' +
    (vals ? '<p class="small muted">The premium is what reconciles against the notice. <b>Value to insure</b> is the sum insured, which is ours until the client confirms it: type it here if they telephone it in, or leave it and they choose it on WhatsApp.</p>' : '') +
    '<div class="acts"><button class="btn ghost" type="button" id="rAllOk">Tick every one that ties</button>' +
    '<button class="btn" type="button" id="rSave">Save the reconciliation</button></div>' +
    '<h4 class="sub">Clarification to Guardian General</h4>' +
    '<p class="small muted">Every query above goes in one e-mail' + (d.live ? ' to their renewal desk' : ', and in test mode it comes to you instead') + '. Add anything else here.</p>' +
    (k.asked ? '<div class="banner info"><b>Last sent ' + esc(k.asked.at) + ' by ' + esc(k.asked.by) + '</b> · ' + k.asked.n + ' query/queries to ' + esc(k.asked.to) + (k.asked.test ? ' (test copy)' : '') + '</div>' : '') +
    '<textarea class="field" id="rAsk" style="min-height:80px" placeholder="Anything else to ask them"></textarea>' +
    '<div class="acts"><button class="btn" type="button" id="rAskGo">Send the clarification</button>' +
    '<button class="btn ghost" type="button" onclick="STEP=3;drawOne()">Next: the letter</button></div>';
}
/* What the rows do as they are filled in. Beside the renderer rather than in the desk's
   wiring, so it is the same function a test drives. */
function reconWire(root) {
  const el = root || document, pick = (k, id) => el.querySelector('[data-' + k + '="' + CSS.escape(id) + '"]');
  el.querySelectorAll('[data-rq]').forEach(q => q.addEventListener('input', () => {
    /* a query and a tick are never both true: a question is not a thing you have passed */
    const t = pick('rok', q.dataset.rq); if (t && q.value.trim()) t.checked = false;
    const row = q.closest('.rrow'); if (row) { row.classList.toggle('isq', !!q.value.trim()); if (q.value.trim()) row.classList.remove('isok'); }
  }));
  el.querySelectorAll('[data-rok]').forEach(t => t.addEventListener('change', () => {
    const row = t.closest('.rrow'); if (row) row.classList.toggle('isok', t.checked);
  }));
}
/** Every row a person has ticked or queried, for the save. */
function reconRows(root) {
  const el = root || document, o = {};
  el.querySelectorAll('[data-rok]').forEach(t => {
    const id = t.dataset.rok, q = el.querySelector('[data-rq="' + CSS.escape(id) + '"]');
    const text = q ? (q.value || '').trim() : '';
    if (t.checked || text) o[id] = { ok: t.checked, q: text };
  });
  return o;
}
function stepNow(o) {
  const s = o.stage;
  if (s === 'renewed' || s === 'lost' || s === 'done') return 0;
  if (!o.notice) return o.holder ? 1 : 0;   /* nobody has it yet: open on last year */
  if (!o.letter || s === 'notice' || s === 'drafted') return 3;
  if (s === 'approval') return 4;
  if (s === 'sent' || s === 'changes') return 5;
  if (s === 'approved') return 6;
  if (s === 'instructed' || s === 'confirmed') return 7;
  return 8;
}
function stepDone(o, i) {
  const n = STAGE_N[o.stage] || 1;
  return [true, !!o.notice, Object.keys(o.values || {}).length > 0 || n >= 5, n >= 4 && !!o.letter, n >= 5 && n !== 12, n >= 7 && n !== 12, n >= 8 && n !== 12 && !!o.proceed, n >= 9 && n !== 12, n >= 10 && n !== 12][i];
}
async function openOne(key, keepStep, fresh) {
  history.replaceState(null, '', location.pathname + '?m=' + F.month + '#' + encodeURIComponent(key));
  if (!keepStep) $('main').innerHTML = '<div class="card empty">Opening the renewal: last year, the history and the claims from Salesforce…</div>';
  const d = await api(fresh ? { action: 'gcm.renOne', key, fresh: 'Y' } : { action: 'gcm.renOne', key });
  if (!d.ok) { $('main').innerHTML = '<div class="card empty">' + esc(d.error || 'Not opened.') + ' <button class="btn ghost sm" type="button" onclick="backToList()">Back to the month</button></div>'; return; }
  ONE = d; if (!LIST) head();
  if (!keepStep) { const nx = nxOne(d); STEP = nx.turn === 'done' ? stepNow(d) : nx.step; TAB = 'check'; }
  drawOne();
}
async function backToList() { if (!LIST || LIST.month !== F.month) await loadMonth(F.month); else drawList(); }
function heroHtml(d, days, take) {
  const r = d.r, dd = d.days, pct = dd === null ? 0 : dd <= 0 ? 100 : Math.max(4, Math.min(100, Math.round((45 - dd) / 45 * 100)));
  const rc = dd === null ? '#3A7BD5' : dd <= 0 ? '#B3261E' : dd <= 10 ? '#D99A00' : '#3A7BD5';
  const mob = r.contact && r.contact.mobile;
  return '<div class="hero"><div class="big" aria-hidden="true">' + esc(initials(r.client)) + '</div>' +
    '<div><h1>' + esc(r.client) + '</h1><div class="sub">' + esc(r.lineLabel) + ' · ' + esc(r.policy) + ' · ' + esc(dmy(r.ren)) + ', ' + esc(days) + '</div>' +
      '<div class="flags"><span class="pill ' + (STAGE_TONE[d.stage] || '') + '">' + esc(d.stageLabel) + '</span>' +
      (mob ? '<span class="chan">' + WA_ICON + 'WhatsApp ' + esc(mob) + '</span>' : '<span class="pill bad">No mobile in Salesforce</span>') +
      (d.test && d.sentAt ? '<span class="pill warn">Sent in test mode</span>' : '') + '</div>' +
      '<div class="acts" style="margin-top:10px">' + take + (d.sfUrl && r.trans[0] ? ' <a class="btn ghost sm" target="_blank" rel="noopener" href="' + esc(d.sfUrl + r.trans[0]) + '">Last year in Salesforce</a>' : '') + '</div></div>' +
    '<div class="side"><div class="ring" style="--p:' + pct + ';--rc:' + rc + '"><div><span>' + (dd === null ? '' : dd < 0 ? 'days ago' : dd === 0 ? 'renews' : 'days') + '</span><b' + (dd === 0 ? ' class="sm"' : '') + '>' + (dd === null ? '–' : dd === 0 ? 'Today' : Math.abs(dd)) + '</b><span>' + (dd > 0 ? 'to go' : '') + '</span></div></div></div></div>';
}
/* The WhatsApp the client receives, drawn from the approved template's own words and this renewal's figures. */
function waPreview(d) {
  const r = d.r, items = r.items || [], first = (r.contact && r.contact.name || r.client || '').split(/\s+/)[0] || 'there';
  const comp = x => x.kind === 'vehicle' && !/third\s*party/i.test(String(x.coverage || ''));
  const nItem = x => ((d.notice && d.notice.items) || []).find(n => n.reg && x.vehicle && n.reg.replace(/\W/g, '').toUpperCase() === String(x.vehicle).replace(/\W/g, '').toUpperCase()) || {};
  const veh = x => [x.year, x.make, x.model, x.vehicle ? '(' + x.vehicle + ')' : ''].filter(Boolean).join(' ');
  const ren = dmy(r.ren), paid = money(r.lastPremium);
  let body;
  if (items.length === 1 && comp(items[0])) {
    const x = items[0], set = d.values && d.values[x.id], prop = set ? set.value : (nItem(x).value || Math.round((x.value || x.cover || 0) * 0.9));
    body = 'Hello ' + first + ' 👋\n\nYour motor renewal with Guardian General is ready.\n\n🚗 *Vehicle:* ' + veh(x) + '\n📄 *Policy:* ' + r.policy + '\n🛡️ *Cover:* Comprehensive\n💰 *Value:* ' + whole(x.value || x.cover) + ' last year, ' + whole(prop) + ' proposed this year\n📅 *Renews on:* ' + ren + '\n🧾 *Last year you paid:* ' + paid;
  } else if (items.length === 1) {
    body = 'Hello ' + first + ' 👋\n\nYour motor renewal with Guardian General is ready.\n\n🚗 *Vehicle:* ' + veh(items[0]) + '\n📄 *Policy:* ' + r.policy + '\n🛡️ *Cover:* Third party\n📅 *Renews on:* ' + ren + '\n🧾 *Last year you paid:* ' + paid;
  } else {
    body = 'Hello ' + first + ' 👋\n\nYour motor renewal with Guardian General is ready.\n\n📄 *Policy:* ' + r.policy + '\n📅 *Renews on:* ' + ren + '\n🚗 *What renews:* ' + items.length + ' vehicles\n🧾 *Last year you paid:* ' + paid;
  }
  const fmt = t => esc(t).replace(/\*([^*]+)\*/g, '<b>$1</b>');
  return '<div><div class="phone" role="img" aria-label="Preview of the WhatsApp the client receives"><div class="scr"><div class="top"><span class="pic"></span><div><b>HELP 868</b><small>Ricky Rampersad Branch</small></div></div>' +
    '<div class="chat"><div class="bub">' + fmt(body) + '<span class="ft">Ricky Rampersad Branch · Guardian General Insurance</span></div>' +
    ['Yes, renew it', 'Something changed', 'Please call me'].map(b => '<span class="qr">' + b + '</span>').join('') + '</div></div></div>' +
    '<p class="phcap">What ' + esc(first) + ' receives on WhatsApp' + (d.live ? '' : ' (test mode: your test phone)') + '</p></div>';
}
/* ── one renewal, laid out simply (6 Dec 2026: "not scaled and not laid out nice, still very difficult to manoeuvre,
   simplicity is needed and a different layout"). One header, five plain stages, the job in hand at full width, and
   everything else in tabs beneath it, one at a time. The nine working steps are still there inside the stages. */
const PHASES = [['Prepare', [0, 1, 2, 3]], ['Approve', [4]], ['Client', [5]], ['Guardian General', [6, 7]], ['Done', [8]]];
const SUBNAME = ['Last year', 'Notice', 'Check the figures', 'Letter', 'Approve', 'Client', 'Send to Guardian General', 'Guardian General', 'Delivered'];
let TAB = 'check';
function phaseOf(i) { return PHASES.findIndex(p => p[1].indexOf(i) >= 0); }
function phaseDone(d, pi) { return PHASES[pi][1].every(i => stepDone(d, i)); }
function goStep(i) { STEP = i; drawOne(); const p = $('panel'); if (p && p.scrollIntoView) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
function headHtml(d, days, take) {
  const r = d.r, dd = d.days, mob = r.contact && r.contact.mobile;
  const what = (r.items || []).length === 1 ? itemLabel(r.items[0]) : (r.items || []).length + ' items';
  const when = dd === null ? '' : dd < 0 ? Math.abs(dd) + ' days ago' : dd === 0 ? 'today' : 'in ' + dd + ' days';
  const tone = dd === null ? '' : dd <= 0 ? 'late' : dd <= 10 ? 'soon' : '';
  const more = [
    d.sfUrl && r.trans[0] ? '<a class="mi" target="_blank" rel="noopener" href="' + esc(d.sfUrl + r.trans[0]) + '">Open last year in Salesforce</a>' : '',
    '<button class="mi" type="button" onclick="openOne(ONE.r.key, true, true)">Read Salesforce again</button>',
    d.practice && d.practice.can && (!d.live || d.test) ? '<button class="mi" type="button" onclick="practice(\'letter\')">Practice: back to the letter</button><button class="mi" type="button" onclick="practice(\'start\')">Practice: start from the beginning</button>' : '',
    d.stage !== 'lost' && d.stage !== 'done' ? '<button class="mi bad" type="button" onclick="lost()">The client is not renewing</button>' : ''
  ].join('');
  return '<section class="rhead"><div class="rh-main"><h1>' + esc(r.client) + '</h1>' +
      '<p class="rh-sub">' + esc(r.lineLabel) + ' · ' + esc(r.policy) + (what ? ' · ' + esc(what) : '') + '</p>' +
      '<div class="flags"><span class="pill ' + (STAGE_TONE[d.stage] || '') + '">' + esc(d.stageLabel) + '</span>' +
        (mob ? '<span class="chan">' + WA_ICON + esc(mob) + '</span>' : '<span class="pill bad">No mobile in Salesforce</span>') +
        (d.test && d.sentAt ? '<span class="pill warn">Test</span>' : '') + '</div></div>' +
    '<div class="rh-side"><div class="when ' + tone + '"><span>Renews</span><b>' + esc(dmy(r.ren)) + '</b><i>' + esc(when) + '</i></div>' +
      '<div class="rh-acts">' + take + (more ? '<details class="more"><summary class="btn ghost sm">More</summary><div class="menu">' + more + '</div></details>' : '') + '</div></div></section>';
}
function phasesHtml(d) {
  const cur = phaseOf(STEP);
  const bar = '<ol class="phases">' + PHASES.map((p, pi) => {
    const done = phaseDone(d, pi), on = pi === cur;
    return '<li class="' + (on ? 'on' : done ? 'done' : '') + '"><button type="button" onclick="goStep(' + (on ? STEP : p[1][0]) + ')"' + (on ? ' aria-current="step"' : '') + '><span class="dot">' + (done && !on ? '✓' : pi + 1) + '</span><span class="nm">' + p[0] + '</span></button></li>';
  }).join('') + '</ol>';
  const subs = PHASES[cur][1];
  const sub = subs.length > 1 ? '<div class="subnav" role="tablist">' + subs.map(i => '<button type="button" role="tab" aria-selected="' + (i === STEP) + '" class="' + (i === STEP ? 'on' : stepDone(d, i) ? 'done' : '') + '" onclick="goStep(' + i + ')">' + (stepDone(d, i) && i !== STEP ? '✓ ' : '') + SUBNAME[i] + '</button>').join('') + '</div>' : '';
  const nx = nxOne(d), du = d.duty;
  const nextLine = '<div class="nextline ' + nx.turn + '"><span class="nl-k">' + (nx.turn === 'us' ? 'Next' : nx.turn === 'wait' ? 'Waiting' : 'Finished') + '</span><span class="nl-t">' + esc(nx.say) + (du ? ' <span class="nl-due' + (du.lateWd ? ' late' : '') + '">' + esc(dueWord(du)) + (du.lateWd ? '' : du.left > 1 ? '' : '') + '</span>' : '') + '</span>' +
    (nx.turn !== 'done' && STEP !== nx.step ? '<button class="btn sm" type="button" onclick="goStep(' + nx.step + ')">Take me there</button>' : '') + '</div>';
  return '<nav class="stagebar" aria-label="Where this renewal is">' + nextLine + bar + sub + '</nav>';
}
function tabsHtml() {
  const d = ONE, ins = d.insights || [], hot = ins.filter(i => i.level === 'act' || i.level === 'check').length;
  const T = [['check', 'Things to check', hot], ['mail', 'E-mails', MAILS && MAILS.key === d.r.key ? MAILS.mails.length : 0], ['history', 'History', 0], ['client', 'Client & tasks', d.tasks.length], ['log', 'Every step', d.log.length]];
  if (TAB === 'mail' && (!MAILS || MAILS.key !== d.r.key)) setTimeout(loadMails, 0);
  const body = TAB === 'mail' ? mailsHtml(d)
    : TAB === 'history' ? historyHtml(d, Math.max(1, ...d.history.years.map(y => y.premium || 0)))
    : TAB === 'client' ? clientHtml(d)
    : TAB === 'log' ? (d.log.length ? '<ul class="log">' + d.log.map(l => '<li><b>' + esc(l.at) + '</b> · ' + esc(l.step) + ' · ' + esc(l.by) + (l.detail ? ' · <span class="muted">' + esc(l.detail) + '</span>' : '') + '</li>').join('') + '</ul>' : '<p class="muted">Nothing yet.</p>')
    : (ins.length ? '<div class="ins">' + ins.map(i => '<div class="in ' + i.level + '"><span class="lv">' + ({ act: 'Act', check: 'Check', good: 'In their favour', note: 'Note' }[i.level] || '') + '</span><b>' + esc(i.title) + '</b>' + esc(i.text) + '</div>').join('') + '</div>' : '<p class="muted">Nothing stands out.</p>');
  return '<div class="tabs" role="tablist">' + T.map(t => '<button type="button" role="tab" aria-selected="' + (TAB === t[0]) + '" class="' + (TAB === t[0] ? 'on' : '') + '" onclick="TAB=\'' + t[0] + '\';$(\'tabs\').innerHTML=tabsHtml()">' + t[1] + (t[2] ? '<span class="n">' + t[2] + '</span>' : '') + '</button>').join('') + '</div><div class="tabpane">' + body + '</div>';
}
/* THE E-MAIL TRAIL (6 Dec 2026): every message in support@ about this renewal (the policy number, a registration, the
   client's own address), received and sent: Guardian General's replies, the client's, ours. Read when the tab opens. */
let MAILS = null, MF = 'all';
const MWHO = { us: ['Sent by us', 'mw-us'], guardian: ['Guardian General', 'mw-gg'], client: ['The client', 'mw-cl'], other: ['Other', 'mw-ot'] };
async function loadMails(fresh) {
  const key = ONE.r.key;
  MAILS = { key, loading: true, mails: [] };
  if ($('tabs') && TAB === 'mail') $('tabs').innerHTML = tabsHtml();
  const r = await api({ action: 'gcm.renNoticeFind', mode: 'mails', key, policy: ONE.r.policy });
  if (!ONE || ONE.r.key !== key) return;
  MAILS = r.ok ? Object.assign({ key }, r) : { key, mails: [], error: r.error || 'support@ could not be read.' };
  if ($('tabs') && TAB === 'mail') $('tabs').innerHTML = tabsHtml();
}
function mailsHtml(d) {
  if (!MAILS || MAILS.key !== d.r.key || MAILS.loading) return '<p class="muted">Reading support@ for ' + esc(d.r.policy) + ': Guardian General, the client and our own e-mails…</p>';
  if (MAILS.error) return '<p class="err">' + esc(MAILS.error) + '</p><button class="btn ghost sm" type="button" onclick="loadMails()">Try again</button>';
  const m = MAILS.mails, f = x => MF === 'all' || (MF === 'guardian' ? x.who === 'guardian' || x.toGuardian : MF === 'client' ? x.who === 'client' || x.toClient : x.who === MF);
  const chips = [['all', 'All', m.length], ['guardian', 'Guardian General', MAILS.counts.guardian], ['client', 'The client', MAILS.counts.client], ['us', 'Sent by us', m.filter(x => x.who === 'us').length]]
    .map(c => '<button type="button" class="mchip' + (MF === c[0] ? ' on' : '') + '" onclick="MF=\'' + c[0] + '\';$(\'tabs\').innerHTML=tabsHtml()">' + c[1] + ' <span>' + c[2] + '</span></button>').join('');
  const rows = m.filter(f).map((x, i) => {
    const w = MWHO[x.who] || MWHO.other, dir = x.who === 'us' ? (x.toGuardian ? 'to Guardian General' : x.toClient ? 'to the client' : x.to.length ? 'to ' + x.to[0] : '') : '';
    return '<details class="mrow" data-id="' + esc(x.id) + '"><summary><span class="mwho ' + w[1] + '">' + w[0] + '</span><span class="mmeta"><b>' + esc(x.subject) + '</b><span class="muted small">' + esc(x.at) + ' · ' + esc(x.from) + (dir ? ' ' + esc(dir) : '') + (x.att ? ' · attachment' : '') + '</span><span class="mprev">' + esc(x.preview) + '</span></span></summary><div class="mbody">Opening…</div></details>';
  }).join('');
  return '<div class="mchips">' + chips + '<button class="btn ghost sm" type="button" onclick="loadMails(true)">Read again</button></div>' +
    (rows || '<p class="muted">No e-mails in support@ about ' + esc(d.r.policy) + (MF !== 'all' ? ' in this group' : '') + '.</p>') +
    ((MAILS.gaps || []).length ? '<p class="small muted">Part of the search did not answer: ' + esc(MAILS.gaps[0]) + '</p>' : '') +
    '<p class="small muted">Searched in support@ (received and sent) by the policy number, the registration' + (MAILS.client ? ' and the client\'s e-mail' : '') + ', the last 13 months.</p>';
}
document.addEventListener('toggle', async e => {
  const el = e.target;
  if (!el.classList || !el.classList.contains('mrow') || !el.open || el.dataset.read) return;
  el.dataset.read = '1';
  const box = el.querySelector('.mbody'), r = await api({ action: 'gcm.renNoticeFind', mode: 'mail', key: ONE.r.key, msg: el.dataset.id });
  if (!r.ok) { box.innerHTML = '<p class="err">' + esc(r.error) + '</p>'; el.dataset.read = ''; return; }
  box.innerHTML = '<pre class="mtext">' + esc(r.text || '(no text)') + '</pre>' +
    (r.atts && r.atts.length ? '<p class="small"><b>Attachments:</b> ' + r.atts.map(a => a.pdf ? '<button class="linkbtn" type="button" data-msg="' + esc(el.dataset.id) + '" data-att="' + esc(a.id) + '" data-name="' + esc(a.name) + '">' + esc(a.name) + '</button>' : esc(a.name)).join(' · ') + '</p>' : '') +
    (r.link ? '<p class="small"><a target="_blank" rel="noopener" href="' + esc(r.link) + '">Open it in Outlook (support@)</a></p>' : '');
  box.querySelectorAll('button[data-att]').forEach(b => b.onclick = async () => {
    b.disabled = true; const p = await api({ action: 'gcm.renNoticePdf', msg: b.dataset.msg, att: b.dataset.att }); b.disabled = false;
    if (!p.ok) { toast(p.error, true); return; }
    const bin = atob(p.b64), u = new Uint8Array(bin.length); for (let j = 0; j < bin.length; j++) u[j] = bin.charCodeAt(j);
    window.open(URL.createObjectURL(new Blob([u], { type: 'application/pdf' })), '_blank');
  });
}, true);
function clientHtml(d) {
  return '<div class="cgrid"><div><h3>' + esc(d.r.contact.name || d.r.client) + '</h3><p class="muted" style="margin:4px 0">' + esc(d.email || 'No e-mail on file') + (d.r.contact.mobile ? ' · ' + esc(d.r.contact.mobile) : '') + '</p>' +
    '<p class="muted small">Account owner: ' + esc(d.r.owner.name || 'not set') + (d.r.owner.active === false ? ' (no longer active)' : '') + '</p>' +
    '<label class="l" for="em">E-mail on file</label><div style="display:flex;gap:6px"><input class="field" id="em" type="email" value="' + esc(d.email) + '"><button class="btn ghost sm" type="button" onclick="setEmail()">Save</button></div></div>' +
    '<div><h3>Open tasks</h3>' + (d.tasks.length ? '<ul class="small" style="padding-left:18px;margin:6px 0 0">' + d.tasks.map(t => '<li>' + (d.sfUrl ? '<a target="_blank" rel="noopener" href="' + esc(d.sfUrl + t.id) + '">' + esc(t.subject) + '</a>' : esc(t.subject)) + ' <span class="muted">· ' + esc(t.owner) + (t.due ? ', due ' + esc(dmy(t.due)) : '') + '</span></li>').join('') + '</ul>' : '<p class="muted">None open.</p>') + '</div></div>';
}
function navLine(key) {
  const q = turnQueue(), i = q.findIndex(x => x.key === key), nxt = i >= 0 ? q[i + 1] : q[0];
  return '<div class="backline"><button class="btn ghost sm" type="button" onclick="backToList()">‹ ' + esc(ymLabel(F.month)) + '</button>' +
    (q.length ? '<span class="qpos">' + (i >= 0 ? (i + 1) + ' of ' + q.length + ' on your turn' : q.length + ' on your turn') + '</span>' : '') +
    (nxt && nxt.key !== key ? '<button class="btn ghost sm" type="button" onclick="openOne(\'' + esc(nxt.key) + '\')">Next: ' + esc(firstOf(nxt.client)) + ' ›</button>' : '') + '</div>';
}
function stickyAct(d) {
  const nx = nxOne(d);
  if (nx.turn === 'done') return '';
  return '<div class="sticky"><span>' + esc(nx.say) + '</span>' + (STEP !== nx.step ? '<button class="btn sm" type="button" onclick="goStep(' + nx.step + ')">Go</button>' : '<button class="btn sm" type="button" onclick="(document.querySelector(\'#panel .btn.teal, #panel .btn:not(.ghost)\')||$(\'panel\')).scrollIntoView({behavior:\'smooth\',block:\'center\'})">Do it</button>') + '</div>';
}
function drawOne() {
  const d = ONE, r = d.r;
  const take = d.holder ? '<span class="pill">' + esc(d.holder) + ' has it</span>' + (d.holder !== d.me.name ? ' <button class="btn ghost sm" type="button" onclick="doAct(\'take\')">Take it over</button>' : '') : '<button class="btn sm" type="button" onclick="doAct(\'take\')">Take it</button>';
  $('main').innerHTML = testBanner(d) +
    navLine(r.key) +
    headHtml(d, '', take) +
    (d.stage === 'renewed' ? '<div class="banner info"><b>Already renewed in Salesforce.</b> A newer term for this policy begins ' + esc(dmy(r.newer && r.newer.from)) + '. Nothing to do here unless the desk should still write to the client.</div>' : '') +
    (d.stage === 'lost' ? '<div class="banner info"><b>Not renewing.</b> ' + esc(d.outcome) + '</div>' : '') +
    (d.closed ? '<div class="banner done"><b>Renewal complete.</b> Closed ' + esc(d.closed.at) + ' by ' + esc(d.closed.by) + (d.closed.tasks && d.closed.tasks.length ? ', and its ' + d.closed.tasks.length + ' task(s) completed in Salesforce' : '') + '.</div>' : '') +
    lateHtml(d) + phasesHtml(d) +
    '<div class="card panel" id="panel">' + panel(STEP) + '</div>' +
    '<section class="card" id="tabs">' + tabsHtml() + '</section>' + stickyAct(d);
  wire(STEP);
}
/* A step past its date: say why, under your own name (6 Dec 2026). */
function lateHtml(d) {
  const du = d.duty;
  if (!du || !du.lateWd) return '';
  if (du.covered) return '<div class="banner warn lateb"><b>' + esc(du.label) + ': ' + esc(dueWord(du)) + '</b> (due ' + esc(dmy(du.by)) + '). ' + esc(du.reason.by) + ' said why on ' + esc(du.reason.at) + ': “' + esc(du.reason.text) + '” The desk asks again if it is still not done in two working days.</div>';
  return '<div class="banner bad lateb" role="alert"><b>This is ' + esc(dueWord(du)) + ':</b> ' + esc(du.what.toLowerCase()) + ' was due ' + esc(dmy(du.by)) + (du.from === 'approver' ? ' (the approvers)' : du.who ? ' (' + esc(du.who) + ')' : '') + '. Do it now, or say why it is held up and when it will be done.' +
    (du.escalate && d.me.role !== 'branch' ? ' <b>The branch manager sees this one.</b>' : '') +
    '<div class="lateform"><label for="lateTxt" class="l">Why is it late?</label><textarea class="field" id="lateTxt" placeholder="What is holding it up, and when it will be done"></textarea><button class="btn" type="button" onclick="doAct(\'late\',{text:$(\'lateTxt\').value.trim()})">Record the reason</button></div></div>';
}
/* ── the panels ── */
function panel(i) {
  const d = ONE, r = d.r;
  if (i === 0) {
    return '<h2>What renews</h2><p class="lead">Last year\'s cover, as it stands in Salesforce.</p>' +
      '<div class="tw"><table class="t"><thead><tr><th>What renews</th><th>Cover</th><th class="n">Value or sum</th><th class="n">Premium</th></tr></thead><tbody>' +
      r.items.map(x => '<tr><td><b>' + esc(itemLabel(x)) + '</b>' + (x.assignee ? '<br><span class="muted small">Bank: ' + esc(x.assignee) + '</span>' : '') + (x.noEnd ? '<br><span class="pill warn">No end date</span>' : '') + '</td><td>' + esc(x.coverage || '') + (x.ncd ? '<br><span class="muted small">NCD ' + esc(x.ncd) + '</span>' : '') + '</td><td class="n">' + (x.value || x.cover ? whole(x.value || x.cover) : '') + '</td><td class="n">' + money(x.total) + '<br><span class="muted small">' + esc(dmy(x.from)) + ' to ' + esc(dmy(x.to)) + '</span></td></tr>').join('') +
      '</tbody></table></div>' +
      '<p class="muted small" style="margin-top:10px">Every year since the policy began, the claims and the payments are in the <button class="linkbtn" type="button" onclick="TAB=\'history\';$(\'tabs\').innerHTML=tabsHtml();$(\'tabs\').scrollIntoView({behavior:\'smooth\'})">History</button> tab below.</p>' +
      '<div class="acts"><button class="btn" type="button" onclick="goStep(1)">Next: Guardian General\'s notice</button></div>';
  }
  if (i === 1) {
    const n = d.notice;
    return '<h2>Guardian General\'s renewal notice</h2><p class="lead">The new premium is on Guardian General\'s notice: a PDF on their reminder in support@. The desk reads it; you check the figures and save.</p>' +
      (n ? '<div class="banner info"><b>Saved by ' + esc(n.by) + ', ' + esc(n.at) + ':</b> ' + money(n.total) + ' tax included, ' + esc(dmy(n.from)) + ' to ' + esc(dmy(n.to)) + (n.tranId ? ' · Tran Id ' + esc(n.tranId) : '') + '. Read another to replace it.</div>' : '') +
      '<div class="acts"><button class="btn" type="button" id="nFind">Find it in support@</button><label class="btn ghost" for="nFile" style="cursor:pointer">Upload the PDF</label><input id="nFile" type="file" accept="application/pdf" hidden><button class="btn ghost" type="button" id="nType">Type the figures</button></div>' +
      '<div id="nFound" class="found"></div><div id="nForm"></div>' + reqHtml(d);
  }
  if (i === 2) return reconStep(d, r);
  if (i === 3) {
    const L = d.letter;
    if (!d.notice) return '<h2>The letter</h2><p class="lead">Read Guardian General\'s notice first: the letter states the new premium.</p><div class="acts"><button class="btn" type="button" onclick="STEP=1;drawOne()">Go to the notice</button></div>';
    return '<h2>The renewal letter</h2><p class="lead">It carries the items, the premium this year and last, the history since the policy began, the documents Guardian General needs and the button to approve. You write the personal part: <i>Draft with AI</i> writes it from the record. Read every word.</p>' +
      '<div class="acts"><button class="btn vio" type="button" id="lAi"' + (d.ai ? '' : ' disabled title="AI drafts are not set up"') + '>Draft with AI</button><button class="btn ghost" type="button" id="lPlain">Start from the plain letter</button><button class="btn ghost" type="button" id="lPrev"' + (L ? '' : ' disabled') + '>See it as the client will</button></div>' +
      (L ? '<label class="l" for="lOpen">Opening</label><textarea class="field" id="lOpen">' + esc(L.opening) + '</textarea>' +
        '<label class="l">Worth a look before they approve (up to six)</label><div id="lPts">' + (L.points || []).map(ptHtml).join('') + '</div><button class="btn ghost sm" type="button" id="lAdd">Add a point</button>' +
        '<label class="l" for="lClose">Closing</label><textarea class="field" id="lClose" style="min-height:60px">' + esc(L.closing) + '</textarea>' +
        '<p class="muted small">' + (L.ai ? 'Drafted with AI by ' : 'Written by ') + esc(L.by || '') + (L.at ? ', ' + esc(L.at) : '') + '. A [blank] left in stops the save.</p>' +
        '<div class="acts"><button class="btn" type="button" id="lSave">Save the letter</button><button class="btn teal" type="button" id="lSubmit"' + (d.stage === 'approval' ? ' disabled' : '') + '>' + (d.stage === 'approval' ? 'Waiting for approval' : 'Save and send for approval') + '</button></div><div id="lPv"></div>' : '<p class="muted">No letter yet.</p>');
  }
  if (i === 4) {
    const can = d.me.approver, L = d.letter;
    return '<h2>Approve and send</h2><p class="lead">The branch manager or the Branch Manager\'s Assistant approves. One press sends the renewal to the client on WhatsApp, 10 days before it is due, and opens the renewal task on last year\'s record.</p><div class="apprgrid"><div>' +
      (d.sentAt ? '<div class="banner info"><b>Sent ' + esc(d.sentAt) + '</b> to ' + esc(d.sentTo) + (d.test ? ' (test)' : '') + ', approved by ' + esc(d.approvedBy) + '.</div>' : '') +
      (!L ? '<p class="muted">No letter yet.</p>' : d.stage !== 'approval' && !d.sentAt ? '<p>' + (d.submittedBy ? 'Sent back to ' + esc(d.submittedBy) + '.' : 'Not sent for approval yet.') + '</p><div class="acts"><button class="btn" type="button" onclick="STEP=3;drawOne()">Go to the letter</button></div>' :
        (d.stage === 'approval' ? '<p>' + esc(d.submittedBy) + ' sent it for approval.</p><div class="acts"><button class="btn ghost" type="button" id="aPrev">Read the full letter</button></div><div id="aPv"></div>' +
          (can ? '<p class="small">It goes on WhatsApp' + (d.r.contact && d.r.contact.mobile ? ' to <b>' + esc(d.r.contact.mobile) + '</b>' : '') + (d.email && !d.waOnly ? ', with a copy by e-mail to <b>' + esc(d.email) + '</b>' : '') + (d.live && !(d.r.contact && d.r.contact.mobile) ? ' · <b style="color:#B4232A">No mobile in Salesforce: add it first</b>' : '') + '.</p>' + (d.live ? '' : '<p class="small"><b>Test mode:</b> the WhatsApp goes to your test phone, never the client.' + (d.waOnly ? '' : ' The e-mail copy goes to you and the test inbox.') + '</p>') + (d.live ? '' : '<label class="tickrow"><input type="checkbox" id="aSf"> Open the renewal task in Salesforce too (only for a renewal that is really going ahead)</label>') +
            '<div class="acts"><button class="btn teal" type="button" id="aGo"' + (!d.live || (d.r.contact && d.r.contact.mobile) || (d.email && !d.waOnly) ? '' : ' disabled') + '>Approve and send</button></div><label class="l" for="aWhy">Or send it back, saying what to change</label><textarea class="field" id="aWhy" style="min-height:60px"></textarea><div class="acts"><button class="btn ghost" type="button" id="aBack">Send it back</button></div>'
            : '<p class="muted">Waiting for the branch manager or the Branch Manager\'s Assistant.</p>') : '')) + '</div>' + waPreview(d) + '</div>';
  }
  if (i === 5) {
    const a = d.answer, rem = d.reminders || {};
    return '<h2>The client\'s answer</h2><p class="lead">One way per client: the renewal goes on WhatsApp, and by e-mail only when WhatsApp cannot reach them. They answer by tapping on WhatsApp (or on their renewal page from the e-mail), and it comes onto the renewal task\'s Chatter. If they ask for the full letter, e-mail it from here. The letter goes 10 days out; at 5 days with no answer they get one reminder and you get a call task; on the renewal day they are told their cover ends unless they say yes, and the day after a renewal that went ahead they are asked for a star rating. Their yes, or a change made with the page\'s own choices, goes to Guardian General Renewals at once, and Pawan has two working days to put this year\'s premium on the risk. With a yes they choose how to pay: online (MyGG Online), card by phone (we call; never a card number in writing), in person, or we collect a cheque. Nothing renews without their yes.</p>' +
      (!d.sentAt ? '<p class="muted">The letter has not gone yet.</p>' : '') +
      (a ? '<div class="ans"><b>' + ({ approve: 'Approved', changes: 'Asked for changes', '': 'Wrote to us' }[a.decision || ''] || esc(a.decision)) + '</b> · ' + esc(a.at) + (a.name ? ' · ' + esc(a.name) : '') + (a.comment ? '<p style="margin:6px 0 0">“' + esc(a.comment) + '”</p>' : '') +
        (a.values && Object.keys(a.values).length ? '<p class="small" style="margin:6px 0 0">New values: ' + Object.keys(a.values).map(id => { const x = d.r.items.find(z => z.id === id); return esc(x ? itemLabel(x) : id) + ' ' + whole(a.values[id]); }).join('; ') + '</p>' : '') +
        /* risks the client ticked as no longer theirs — a fleet loses vehicles every year, and
           before this it was a sentence in the comment box that nobody could act on risk by risk */
        ((a.off || []).length ? '<p class="small" style="margin:6px 0 0"><b>No longer theirs (' + a.off.length + '):</b> ' + a.off.map(z => { const x = d.r.items.find(y => y.id === z.id); return esc(x ? itemLabel(x) : z.label || z.id); }).join('; ') + ' — take these off before you instruct.</p>' : '') +
        (a.pay ? '<p class="small" style="margin:6px 0 0"><b>Will pay:</b> ' + esc(a.pay.how === 'online' ? 'online at MyGG Online' : a.pay.how === 'card' ? 'by card over the phone, call in the ' + (a.pay.slot || 'morning') : a.pay.how === 'location' ? 'in person at ' + (a.pay.where || '') : 'cheque collected ' + (a.pay.day || '') + ' ' + (a.pay.slot || '') + ' at ' + (a.pay.address || '')) +
          (a.pay.task ? ' · call task opened' : a.pay.event ? ' · collection on the driver\'s calendar' : '') + '</p>' : '') +
        (a.permit ? '<p class="small" style="margin:6px 0 0"><b>Driver\'s permit given:</b> ' + esc(a.permit.no || '(no number)') + (a.permit.exp ? ', expires ' + esc(a.permit.exp) : '') + '</p>' : '') +
        ((a.history || []).length ? '<details class="small"><summary>Earlier</summary><ul>' + a.history.map(h => '<li>' + esc(h.at) + ' · ' + esc(h.name || '') + ': ' + esc(h.text || '') + '</li>').join('') + '</ul></details>' : '') + '</div>' : (d.sentAt ? '<p>No answer yet.</p>' : '')) +
      (d.sentAt ? '<p class="small muted">Reminders: ' + (['r14', 'r10', 'r', 'call', 'r5', 'd0', 'prem', 'ready', 'pay', 'rate'].map(k => rem[k] ? ({ r14: '14 days', r10: '10 days', r: 'reminder', call: 'no answer: call', r5: '5 days: reminder and call task', d0: 'renewal day', prem: 'told this year\'s premium', ready: 'told it is ready to pay', pay: 'payment not seen: follow-up task', rate: 'star rating asked' }[k]) + ' ' + esc(rem[k].at) + (rem[k].via ? ' (' + (rem[k].via === 'whatsapp' ? 'WhatsApp' : 'e-mail') + ')' : '') : '').filter(String).join(' · ') || 'none yet') + '</p>' : '') +
      '<label class="l" for="pYes">They said yes on WhatsApp, the phone, by e-mail or in person</label><textarea class="field" id="pYes" style="min-height:60px" placeholder="Who said yes, how, and when"></textarea><div class="acts"><button class="btn ghost" type="button" id="pYesGo">Record their yes</button></div>' +
      (d.sentAt ? '<label class="l" for="mlTo">They asked for the full letter by e-mail</label><input class="field" id="mlTo" type="email" placeholder="Their e-mail (leave blank for the one on file)"><div class="acts"><button class="btn ghost" type="button" id="mlGo">E-mail the full letter</button></div>' : '') +
      '<label class="l" for="cm">A comment on the renewal task\'s Chatter</label><textarea class="field" id="cm" style="min-height:60px"></textarea><div class="acts"><button class="btn ghost" type="button" id="cmGo">Post it</button></div>' +
      (a && a.decision === 'approve' ? '<div class="acts"><button class="btn teal" type="button" onclick="STEP=6;drawOne()">Next: proceed to renew</button></div>' : '');
  }
  if (i === 6) {
    const yes = d.answer && d.answer.decision === 'approve';
    if (d.proceed) return '<h2>Proceed to renew</h2><div class="banner info"><b>Instructed ' + esc(d.proceed.at) + '</b> by ' + esc(d.proceed.by) + ' to ' + esc(d.proceed.to) + '.<br>' + esc(d.proceed.subject) + '</div>' + sfDone(d.proceed);
    return '<h2>Proceed to renew</h2><p class="lead">One press does all of it.</p><ul>' +
      '<li>' + tick(yes) + ' The client said yes' + (yes ? ' (' + esc(d.answer.name || '') + ', ' + esc(d.answer.at) + ')' : '') + '</li><li>' + tick(!!d.notice) + ' Guardian General\'s notice is read' + (d.notice ? ': ' + money(d.notice.total) : '') + '</li></ul>' +
      '<p>Then, in Salesforce: a new billing record for the year, a cover term for each item with the confirmed values and the notice\'s dates, a follow-up task on the new record, and the delivery in the driver\'s calendar the working day before the renewal. The instruction goes to Guardian General\'s renewals team with support@ and sales support copied.</p>' +
      (d.live ? '' : '<label class="tickrow"><input type="checkbox" id="pSf"> Write Salesforce too (only for a renewal that is really going ahead). In test mode the instruction goes to you and the test inbox.</label>') +
      '<div class="acts"><button class="btn teal" type="button" id="pGo"' + (yes && d.notice ? '' : ' disabled') + '>Proceed to renew</button></div>';
  }
  if (i === 7) {
    const p = d.proceed;
    if (!p) return '<h2>Guardian General</h2><p class="muted">Nothing has gone to Guardian General yet.</p>';
    const pr = d.premium, risks = (p.risks || []).filter(String);
    const premHtml = '<h3 style="margin:18px 0 6px">This year\'s premium</h3>' + (pr ? '<div class="ans"><b>' + money(pr.total) + '</b> tax included · entered by ' + esc(pr.by) + ', ' + esc(pr.at) + (pr.wrote ? ' · on ' + pr.wrote + ' cover term(s) in Salesforce' : '') + (pr.quote ? '<br><span class="muted small">' + esc(pr.quote) + '</span>' : '') + '</div><p class="muted small">Enter it again to correct it.</p>' :
      '<p class="muted small">From Guardian General\'s quote. It goes on the new cover term' + (risks.length === 1 ? '' : 's') + ' in Salesforce (before tax and with the tax), and the client is told it at once with last year beside it.</p>') +
      '<div class="premrow"><div><label class="l" for="prEx">Before tax</label><input class="field" id="prEx" inputmode="decimal" placeholder="e.g. 4250.00"></div><div><label class="l" for="prIn">Or with the tax</label><input class="field" id="prIn" inputmode="decimal" placeholder="e.g. 4505.00"></div>' +
      '<div><label class="l" for="prRef">Quote reference (optional)</label><input class="field" id="prRef" placeholder="Their e-mail or Tran Id"></div></div><div class="acts"><button class="btn teal" type="button" id="prGo">Save the premium</button></div>';
    return '<h2>Guardian General</h2><p class="lead">No reply in two working days: the desk follows up with the trail, every two working days, and posts it on the follow-up task. Their "ready" moves the delivery to the next working day.</p>' +
      '<div class="banner info">Instruction ' + esc(p.at) + ' to ' + esc(p.to) + '</div>' + premHtml +
      (d.chases.length ? '<ul class="small">' + d.chases.map(c => '<li>Follow-up ' + c.n + ' · ' + esc(c.at) + ' · ' + esc(c.by) + '</li>').join('') + '</ul>' : '<p class="muted small">No follow-ups yet.</p>') +
      (d.ggReply ? '<div class="ans"><b>' + (d.ggReply.ready ? 'Ready' : 'Replied') + '</b> · ' + esc(d.ggReply.at) + (d.ggReply.from ? ' · ' + esc(d.ggReply.from) : '') + '<br>' + esc(d.ggReply.subject) + '</div>' : '') +
      '<div class="acts"><button class="btn ghost" type="button" id="gChase">Send a follow-up now</button></div>' +
      '<label class="l" for="gTxt">Guardian General answered (if the desk did not see it)</label><input class="field" id="gTxt" placeholder="What they said"><label class="tickrow"><input type="checkbox" id="gReady"> The documents are ready</label><div class="acts"><button class="btn ghost" type="button" id="gMark">Save</button></div>';
  }
  if (i === 8) {
    return '<h2>Delivered and paid</h2><p class="lead">The schedule and certificates collected at Endeavour and delivered, and the premium paid. With both recorded the renewal closes itself: its tasks are completed in Salesforce with the receipt in the note.</p>' +
      (d.closed ? '<div class="banner done"><b>Closed</b> ' + esc(d.closed.at) + ' by ' + esc(d.closed.by) + '.</div>' : '') +
      (d.delivered ? '<div class="ans"><b>Delivered</b> · ' + esc(d.delivered) + '</div>' : '<label class="l" for="dTxt">Delivered: to whom, where</label><input class="field" id="dTxt"><div class="acts"><button class="btn" type="button" id="dGo">Mark delivered</button></div>') +
      (d.paid ? '<div class="ans"><b>Paid</b> · ' + esc(d.paid) + '</div>' : '<label class="l" for="pdTxt">Paid: receipt number and how</label><input class="field" id="pdTxt"><div class="acts"><button class="btn" type="button" id="pdGo">Mark paid</button></div>');
  }
  return '';
}
const tick = b => b ? '<span class="pill ok">Done</span>' : '<span class="pill bad">Not yet</span>';
function sfDone(p) {
  const base = ONE.sfUrl, link = (id, l) => id ? (base ? '<a target="_blank" rel="noopener" href="' + esc(base + id) + '">' + l + '</a>' : l) : '';
  return p.trans ? '<p>In Salesforce: ' + [link(p.trans, 'the new billing record'), (p.risks || []).filter(String).length + ' cover term(s)', link(p.follow, 'the follow-up task'), link(p.event, 'the delivery')].filter(String).join(' · ') + '</p>' : '<p class="muted">Salesforce was not written (test mode).</p>';
}
/* ── the whole history: every year since the policy began, newest first, each a fold ── */
function historyHtml(d, max) {
  const H = d.history, ys = H.years || [], S = H.summary;
  if (!ys.length) return '<h3 style="margin:16px 0 4px;font-size:1rem">Since the policy began</h3><p class="muted">No earlier terms in Salesforce.</p>' + claimsAll(d);
  const tiles = S ? '<div class="tiles htiles" style="margin-top:14px">' +
    tileH(dmy(S.since).replace(/^\d+ /, ''), 'with us since') + tileH(S.terms, S.terms === 1 ? 'term' : 'terms') +
    tileH(whole(S.paid), 'paid since ' + (S.since || '').slice(0, 4)) +
    tileH(S.claims, (S.claims === 1 ? 'claim' : 'claims') + ' · ' + S.clean + ' of ' + S.terms + ' years with none') +
    (S.payDays !== null ? tileH(S.payDays + ' days', 'usual time to pay after the renewal' + (S.paidLate ? ' · late ' + S.paidLate + ' time' + (S.paidLate === 1 ? '' : 's') : '')) : '') +
    (S.owed > 1 ? tileH(whole(S.owed), 'still owed on the record', 'bad') : '') + '</div>' : '';
  const gaps = (H.gaps || []).length ? '<p class="muted small">Salesforce did not give the ' + esc(H.gaps.join(', ')) + ' this time; the rest is complete.</p>' : '';
  return '<h3 style="margin:0 0 4px;font-size:1.05rem">Since the policy began</h3>' + tiles +
    '<h4 class="sub">The premium, year by year</h4><div class="hist">' + ys.map(y => '<div class="hb"><b>' + y.year + '</b><div class="tr"><i style="width:' + Math.max(3, Math.round((y.premium || 0) / max * 100)) + '%"></i></div><div class="v">' + money(y.premium) + '<span class="ch">' + (y.change === null ? 'first year' : (y.change > 0 ? '+' : '') + y.change + '%') + '</span></div></div>').join('') + '</div>' +
    (H.vehicles.length ? '<h4 class="sub">Each vehicle\'s value over the years</h4><div class="tw"><table class="t"><thead><tr><th>Vehicle</th>' + yearsHead() + '</tr></thead><tbody>' + H.vehicles.map(v => '<tr><td><b>' + esc(v.reg) + '</b> <span class="muted">' + esc(v.desc) + '</span></td>' + yearsCells(v) + '</tr>').join('') + '</tbody></table></div>' : '') +
    '<h4 class="sub">Every year, newest first</h4>' + ys.slice().reverse().map((y, i) => yearFold(d, y, i === 0)).join('') + gaps + claimsAll(d);
}
function tileH(v, label, tone) { return '<div class="tile' + (tone ? ' ' + tone : '') + '" style="cursor:default"><b>' + esc(String(v)) + '</b><span>' + esc(label) + '</span></div>'; }
function yearFold(d, y, open) {
  const billed = sum(y.bills, 'billed'), paid = sum(y.bills, 'paid'), owed = sum(y.bills, 'owed'), first = y.bills.map(b => b.firstPaid).filter(Boolean).sort()[0];
  const chips = [];
  if (!y.bills.length) chips.push('<span class="pill dim">No billing record</span>');
  else if (owed > 1) chips.push('<span class="pill bad">Owed ' + money(owed) + '</span>');
  else if (paid) chips.push('<span class="pill ok">Paid' + (first ? ' ' + esc(dmy(first)) : '') + '</span>');
  else chips.push('<span class="pill warn">No payment recorded</span>');
  chips.push(y.claims.length ? '<span class="pill warn">' + y.claims.length + ' claim' + (y.claims.length === 1 ? '' : 's') + '</span>' : '<span class="pill dim">No claims</span>');
  const rt = (y.tasks || []).filter(t => t.renewal);
  if (rt.length) chips.push(rt.some(t => !t.closed) ? '<span class="pill vio">Renewal task open</span>' : '<span class="pill">Renewal task closed</span>');
  if (y.desk) chips.push('<span class="pill">Renewal desk: ' + esc(deskWord(y.desk)) + '</span>');
  const sf = id => d.sfUrl ? '<a target="_blank" rel="noopener" href="' + esc(d.sfUrl + id) + '">' : '', sfe = () => d.sfUrl ? '</a>' : '';
  const body =
    '<div><h4>What was insured</h4><div class="tw"><table class="t"><thead><tr><th>Item</th><th class="n">Value or sum</th><th class="n">Premium</th></tr></thead><tbody>' +
      y.risks.map(k => '<tr><td>' + esc(k.label) + '</td><td class="n">' + (k.value ? whole(k.value) : '–') + '</td><td class="n">' + money(k.premium) + '</td></tr>').join('') + '</tbody></table></div></div>' +
    '<div><h4>Billed and paid</h4>' + (y.bills.length ? y.bills.map(b => '<p class="small" style="margin:2px 0">' + sf(b.id) + esc(b.name || 'Billing record') + sfe() + (b.ren ? ' · renewal ' + esc(dmy(b.ren)) : '') + ' · billed <b>' + money(b.billed) + '</b> · paid <b>' + money(b.paid) + '</b>' + (b.owed > 1 ? ' · <b style="color:var(--bad)">owed ' + money(b.owed) + '</b>' : '') + '</p>' +
      (b.pays.length ? '<ul class="small" style="margin:2px 0 6px;padding-left:18px">' + b.pays.map(p => '<li>' + esc(dmy(p.on)) + ' · ' + money(p.amount) + (p.how ? ' · ' + esc(p.how) : '') + '</li>').join('') + '</ul>' + (b.lateDays !== null ? '<p class="muted small" style="margin:0 0 6px">First payment ' + b.lateDays + ' days ' + (b.lateDays < 0 ? 'before' : 'after') + ' the renewal.</p>' : '') : '<p class="muted small" style="margin:0 0 6px">No payment recorded on it.</p>')).join('') : '<p class="muted small">No billing record linked to this term.</p>') + '</div>' +
    '<div><h4>Claims in this term</h4>' + (y.claims.length ? '<ul class="small" style="margin:0;padding-left:18px">' + y.claims.map(c => '<li>' + esc(dmy(c.on)) + ' · ' + esc(c.type) + (c.vehicle ? ' · ' + esc(c.vehicle) : '') + ' · ' + esc(c.status) + (c.paid ? ' · paid ' + money(c.paid) : '') + '</li>').join('') + '</ul>' : '<p class="muted small">None.</p>') + '</div>' +
    ((y.tasks || []).length ? '<div><h4>Tasks on this year\'s billing</h4>' + y.tasks.map(t => '<div class="tk"><p class="small" style="margin:0"><b>' + sf(t.id) + esc(t.subject) + sfe() + '</b><br><span class="muted">' + esc(t.owner) + ' · opened ' + esc(dmy(t.opened)) + (t.closed ? ' · closed ' + esc(dmy(t.closedOn)) : ' · ' + esc(t.status) + (t.due ? ', due ' + esc(dmy(t.due)) : '')) + ' · ' + t.notes + ' note' + (t.notes === 1 ? '' : 's') + '</span></p>' +
      t.last.map(n => '<div class="nt"><i>' + esc(n.by) + ', ' + esc(dmy(n.on)) + '</i>' + esc(n.text) + '</div>').join('') + '</div>').join('') + '</div>' : '') +
    (y.desk ? '<div><h4>On the renewal desk</h4><p class="small" style="margin:0">' + esc(deskLine(y.desk)) + '</p></div>' : '');
  return '<details class="yr"' + (open ? ' open' : '') + '><summary><span class="y">' + y.year + '</span><span class="d">' + esc(dmy(y.from)) + ' to ' + esc(dmy(y.to)) + (y.policies.length ? ' · ' + esc(y.policies.join(', ')) : '') + '</span>' +
    '<span class="p">' + money(y.premium) + (y.change !== null ? ' <span class="muted small">' + (y.change > 0 ? '+' : '') + y.change + '%</span>' : '') + '</span><span class="c">' + chips.join(' ') + '</span></summary><div class="yb">' + body + '</div></details>';
}
function sum(a, k) { return (a || []).reduce((x, y) => x + (Number(y[k]) || 0), 0); }
function deskWord(x) { return x.outcome === 'lost' ? 'not renewed' : x.proceedAt ? 'instructed' : x.answer === 'approve' ? 'client said yes' : x.sentAt ? 'letter sent' : 'started'; }
function deskLine(x) { return [x.sentAt ? 'Letter sent ' + x.sentAt + (x.test ? ' (test)' : '') : 'No letter sent', x.answer ? 'client: ' + ({ approve: 'approved', changes: 'asked for changes', question: 'asked a question' }[x.answer] || x.answer) : '', x.proceedAt ? 'instructed ' + x.proceedAt : '', x.outcome === 'lost' ? 'not renewed' : ''].filter(Boolean).join(' · ') + '.'; }
function claimsAll(d) {
  const extra = d.history.summary ? d.history.summary.claimsBefore : d.claims.length;
  if (!d.claims.length) return '<p class="muted small">No claims on record for this policy or its vehicles.</p>';
  return '<details class="small" style="margin-top:8px"><summary>Every claim on record (' + d.claims.length + ')' + (extra ? ', ' + extra + ' before these terms' : '') + '</summary><ul style="padding-left:18px">' + d.claims.map(c => '<li>' + esc(dmy(c.on)) + ' · ' + esc(c.type) + (c.vehicle ? ' · ' + esc(c.vehicle) : '') + ' · ' + esc(c.status) + (c.paid ? ' · paid ' + money(c.paid) : '') + '</li>').join('') + '</ul></details>';
}
function yearsHead() { const ys = [...new Set(ONE.history.vehicles.flatMap(v => v.years.map(y => y.year)))].sort(); return ys.map(y => '<th class="n">' + y + '</th>').join(''); }
function yearsCells(v) { const ys = [...new Set(ONE.history.vehicles.flatMap(w => w.years.map(y => y.year)))].sort(); return ys.map(y => { const h = v.years.find(z => z.year === y); return '<td class="n">' + (h && h.value ? whole(h.value) : '–') + '</td>'; }).join(''); }
function itemLabel(x) {
  if (x.vehicle) return [x.year, x.make, x.model].filter(Boolean).join(' ') + ' (' + x.vehicle + ')';
  if (x.location) return x.location + (x.sums && x.sums.length ? ': ' + x.sums.map(s => s.label + ' ' + whole(s.value)).join(', ') : '');
  if (x.cats && x.cats.length) return x.cats.map(c => [c.cat, c.model].filter(Boolean).join(' ') + (c.value ? ' ' + whole(c.value) : '')).join('; ');
  return x.coverage || x.name || 'Cover';
}
const ptHtml = p => '<div class="pt"><input class="field" data-pt="t" value="' + esc(p.title || '') + '" placeholder="A short title" aria-label="Point title"><textarea class="field" data-pt="x" style="min-height:60px;margin-top:6px" aria-label="Point text">' + esc(p.text || '') + '</textarea><button class="btn ghost sm" type="button" onclick="this.parentNode.remove()" style="margin-top:6px">Remove</button></div>';

/* ── what Guardian General needs: a Servicing task for sales support, and its due diligence form ── */
function reqHtml(d) {
  const q = d.req || {}, list = q.list || [];
  if (!d.notice || !list.length) return '';
  const t = q.task, link = id => d.sfUrl && id ? '<a target="_blank" rel="noopener" href="' + esc(d.sfUrl + id) + '">' : '', end = id => d.sfUrl && id ? '</a>' : '';
  let h = '<div class="pt" style="background:#fff;margin-top:16px"><h3 style="font-size:1rem;margin:0 0 6px">What Guardian General needs before it renews</h3><ul class="small" style="padding-left:18px;margin:0 0 8px">' + list.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
  if (t) h += '<div class="banner info" style="margin:8px 0 0"><b>' + link(t.id) + 'The Servicing task is open' + end(t.id) + '</b> for ' + esc(t.owner || 'sales support') + (t.due ? ', due ' + esc(dmy(t.due)) : '') + ' (opened by ' + esc(t.by || '') + ', ' + esc(t.at || '') + ').' +
    (t.form ? (t.form.attached ? ' Guardian General\'s due diligence check list is attached to it, filled in.' : ' The due diligence form did not attach' + (t.form.why ? ': ' + esc(t.form.why) : '') + '.') : '') + '</div>';
  else {
    const pool = q.pool || [], sug = q.suggest || {};
    h += '<p class="small">One Servicing task goes on last year\'s billing record for a person on the sales support team to follow up: ' + (sug.name ? '<b>' + esc(sug.name) + '</b> (' + esc(sug.via || '') + ')' : 'the team') + ', unless you choose someone else.' + (q.company ? ' Guardian General\'s due diligence check list (company) is filled from Salesforce and the notice and attached to it.' : '') + '</p>' +
      '<div class="grid2"><div><label class="l" for="rqTo">Who follows up</label><select class="field" id="rqTo">' + pool.map(p => '<option' + (p === sug.name ? ' selected' : '') + '>' + esc(p) + '</option>').join('') + '</select></div></div>' +
      (ONE.live ? '' : '<label class="tickrow"><input type="checkbox" id="rqReal"> This is real: open the task in Salesforce (test mode never opens it otherwise)</label>') +
      '<div class="acts"><button class="btn" type="button" id="rqGo">Open the task for sales support</button></div>';
  }
  if (q.company) h += '<div class="acts" style="margin-top:6px"><button class="btn ghost sm" type="button" id="rqForm">Download the due diligence form, filled</button></div><div id="rqMiss" class="small muted"></div>';
  return h + '</div>';
}
async function reqForm() {
  const b = $('rqForm'); b.disabled = true; b.textContent = 'Filling the form…';
  const r = await act('reqform', {});
  b.disabled = false; b.textContent = 'Download the due diligence form, filled';
  if (!r.ok) { toast(r.error, true); return; }
  const bin = atob(r.b64), u = new Uint8Array(bin.length); for (let j = 0; j < bin.length; j++) u[j] = bin.charCodeAt(j);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([u], { type: 'application/pdf' })); a.download = r.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  if (r.missing && r.missing.length) $('rqMiss').innerHTML = 'Left for the client and the salesperson: ' + r.missing.map(esc).join(', ') + '.';
}

/* ── the presses ── */
async function doAct(a, extra, msgOk) {
  const r = await act(a, extra);
  if (!r.ok) { toast(r.error || 'Not saved.', true); return r; }
  toast(r.said || msgOk || 'Saved.');
  await openOne(ONE.r.key, true);
  return r;
}
async function setEmail() { await doAct('email', { email: $('em').value.trim() }); }
async function practice(from) {
  const q = from === 'start' ? 'Start this renewal again from the beginning? The notice, values, letter and everything after them are cleared, so the next person can practise the whole renewal.'
    : 'Put this renewal back to its letter? The test letter and everything after it are cleared; the notice, values and letter stay and need approving again.';
  if (!confirm(q)) return;
  STEP = from === 'start' ? 0 : 3;
  await doAct('reset', { from });
}
/* Why the client is not renewing: a choice the branch view can count, and their words (6 Dec 2026). */
const LOSS = [['sold', 'Sold it or no longer owns it'], ['price', 'Price'], ['insurer', 'Went to another insurer'], ['noanswer', 'Never answered us'], ['notneeded', 'No longer needs the cover'], ['other', 'Another reason']];
async function lost() {
  const dl = $('whyDlg');
  $('whyList').innerHTML = LOSS.map(([k, l]) => '<label><input type="radio" name="why" value="' + k + '" required> ' + esc(l) + '</label>').join('');
  $('whyText').value = ''; $('whyErr').textContent = '';
  dl.showModal();
  $('whyForm').onsubmit = async e => {
    e.preventDefault();
    const k = (document.querySelector('#whyList input:checked') || {}).value, t = $('whyText').value.trim();
    if (!k) { $('whyErr').textContent = 'Choose a reason.'; return; }
    if (t.length < 10) { $('whyErr').textContent = 'Add a few words on what the client said.'; return; }
    dl.close(); await doAct('lost', { why: k, text: t });
  };
}
function letterFromForm() {
  return { opening: $('lOpen').value.trim(), closing: $('lClose').value.trim(),
    points: [...document.querySelectorAll('#lPts .pt')].map(p => ({ title: p.querySelector('[data-pt="t"]').value.trim(), text: p.querySelector('[data-pt="x"]').value.trim() })).filter(p => p.title || p.text) };
}
async function preview(where) {
  const box = $(where); box.innerHTML = '<p class="muted">Putting the letter together…</p>';
  const r = await api({ action: 'gcm.renPreview', key: ONE.r.key });
  if (!r.ok) { box.innerHTML = '<p class="err">' + esc(r.error || 'No preview.') + '</p>'; return; }
  box.innerHTML = '<p class="small muted" style="margin-top:12px">Subject: <b>' + esc(r.subject) + '</b></p><iframe class="sframe" title="The letter as the client reads it" sandbox="allow-popups allow-popups-to-escape-sandbox"></iframe>';
  box.querySelector('iframe').srcdoc = '<!doctype html><meta charset="utf-8"><base target="_blank"><body style="margin:0;padding:12px;background:#f1f4f8">' + r.html;
}
function wire(i) {
  const on = (id, fn) => { const el = $(id); if (el) el.onclick = fn; };
  if (i === 1) {
    on('nFind', findNotice); on('nType', () => noticeForm(ONE.notice || { policy: ONE.r.policy, items: [], reqs: [] }, null));
    $('nFile').onchange = async e => { const f = e.target.files[0]; if (!f) return; readPdf(await f.arrayBuffer(), f.name); };
    on('rqGo', async () => { const b = $('rqGo'); b.disabled = true; b.textContent = 'Opening it in Salesforce…'; const r = await doAct('reqtask', { to: $('rqTo') ? $('rqTo').value : '', really: $('rqReal') && $('rqReal').checked ? 'Y' : '' }); if (!r.ok) { b.disabled = false; b.textContent = 'Open the task for sales support'; } });
    on('rqForm', reqForm);
  }
  if (i === 2) {
    const gather = () => reconRows();
    reconWire();
    on('rAllOk', () => {
      let n = 0;
      (ONE.recon.rows || []).forEach(x => { if (x.state !== 'same') return; const t = document.querySelector('[data-rok="' + CSS.escape(x.id) + '"]'); const q = document.querySelector('[data-rq="' + CSS.escape(x.id) + '"]');
        if (t && !t.checked && !(q && q.value.trim())) { t.checked = true; n++; const row = t.closest('.rrow'); if (row) row.classList.add('isok'); } });
      toast(n ? n + ' ticked. Save to keep it.' : 'Nothing left that ties.');
    });
    on('rSave', async () => {
      const rows = gather(), v = {};
      document.querySelectorAll('[data-rval]').forEach(el => { const n = Number(String(el.value).replace(/[^0-9.]/g, '')); if (n > 0) v[el.dataset.rval] = n; });
      if (!Object.keys(rows).length && !Object.keys(v).length) { toast('Tick a risk, write a query, or type a value first.', true); return; }
      if (Object.keys(v).length) await doAct('values', { values: v });
      if (Object.keys(rows).length) await doAct('recon', { rows: rows });
    });
    /* The notice is this year's figures: tick every risk as right (no query left open) and go on to the letter. */
    on('rUse', async () => {
      const rows = {};
      (ONE.recon.rows || []).forEach(x => { const q = document.querySelector('[data-rq="' + CSS.escape(x.id) + '"]'); const text = q ? q.value.trim() : (x.q || ''); rows[x.id] = text ? { ok: false, q: text } : { ok: true, q: '' }; });
      if (Object.keys(rows).length) { const r = await act('recon', { rows: rows }); if (!r.ok) { toast(r.error || 'Not saved.', true); return; } }
      STEP = 3; await openOne(ONE.r.key, true);
    });
    on('rAskGo', async () => {
      const rows = gather(), text = $('rAsk').value.trim();
      const anyQ = Object.keys(rows).some(id => rows[id].q);
      if (!anyQ && !text) { toast('Write a query on a risk, or a question below.', true); return; }
      if (Object.keys(rows).length) await doAct('recon', { rows: rows, quiet: 'Y' });
      await doAct('reconAsk', { text: text });
    });
  }
  if (i === 3) {
    on('lAi', async () => { const b = $('lAi'); b.disabled = true; b.textContent = 'Drafting… about 20 seconds'; await doAct('draft', { ai: 'Y' }); });
    on('lPlain', async () => { if (ONE.letter && !confirm('Replace the letter with the plain one?')) return; await doAct('draft', {}); });
    on('lPrev', () => preview('lPv'));
    on('lAdd', () => { if (document.querySelectorAll('#lPts .pt').length >= 6) { toast('Six points at most.', true); return; } $('lPts').insertAdjacentHTML('beforeend', ptHtml({})); });
    on('lSave', () => doAct('letter', { letter: letterFromForm() }));
    on('lSubmit', async () => { const s = await act('letter', { letter: letterFromForm() }); if (!s.ok) { toast(s.error, true); return; } await doAct('submit'); });
  }
  if (i === 4) {
    on('aPrev', () => preview('aPv'));
    on('aGo', async () => { const b = $('aGo'); b.disabled = true; b.textContent = 'Sending…'; await doAct('approve', { writeSf: $('aSf') && $('aSf').checked ? 'Y' : '' }); });
    on('aBack', () => doAct('reject', { text: $('aWhy').value.trim() }));
  }
  if (i === 5) { on('pYesGo', () => doAct('phoneYes', { text: $('pYes').value.trim() })); on('cmGo', () => doAct('comment', { text: $('cm').value.trim() })); on('mlGo', () => doAct('mailletter', { email: $('mlTo') ? $('mlTo').value.trim() : '' })); }
  if (i === 6) on('pGo', async () => { if (!confirm('Proceed to renew ' + ONE.r.policy + '?')) return; const b = $('pGo'); b.disabled = true; b.textContent = 'Instructing… about 30 seconds'; await doAct('proceed', { writeSf: $('pSf') && $('pSf').checked ? 'Y' : '' }); });
  if (i === 7) { on('prGo', () => doAct('premium', { premium: $('prEx').value.trim(), total: $('prIn').value.trim(), ref: $('prRef').value.trim() })); on('gChase', () => doAct('chase')); on('gMark', () => doAct('ggReply', { text: $('gTxt').value.trim(), ready: $('gReady').checked ? 'Y' : '' })); }
  if (i === 8) { on('dGo', () => doAct('delivered', { text: $('dTxt').value.trim() })); on('pdGo', () => doAct('paid', { text: $('pdTxt').value.trim() })); }
}

/* ── the notice ── */
async function findNotice() {
  const box = $('nFound'); box.innerHTML = '<p class="muted">Looking in support@ for ' + esc(ONE.r.policy) + '…</p>';
  const r = await api({ action: 'gcm.renNoticeFind', key: ONE.r.key, policy: ONE.r.policy });
  if (!r.ok) { box.innerHTML = '<p class="err">' + esc(r.error) + '</p>'; return; }
  if (!r.found.length) { box.innerHTML = '<p>No notice for ' + esc(ONE.r.policy) + ' in support@ yet. Ask CRMS Renewals for it, or upload the PDF.</p>'; return; }
  box.innerHTML = r.found.map((f, k) => '<div class="fd"><div><b>' + esc(f.name) + '</b><br><span class="muted small">' + esc(f.at) + ' · ' + esc(f.from) + ' · ' + esc(f.subject) + '</span></div><button class="btn sm" type="button" data-k="' + k + '">Read it</button></div>').join('');
  box.querySelectorAll('button[data-k]').forEach(b => b.onclick = async () => {
    const f = r.found[+b.dataset.k]; b.disabled = true; b.textContent = 'Reading…';
    const p = await api({ action: 'gcm.renNoticePdf', msg: f.msg, att: f.att });
    if (!p.ok) { toast(p.error, true); b.disabled = false; b.textContent = 'Read it'; return; }
    const bin = atob(p.b64), u = new Uint8Array(bin.length); for (let j = 0; j < bin.length; j++) u[j] = bin.charCodeAt(j);
    readPdf(u.buffer, f.name);
  });
}
function loadPdfJs() {
  if (window.pdfjsLib) return Promise.resolve();
  return new Promise((ok, no) => { const s = document.createElement('script'); s.src = PDFJS.src; s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS.worker; ok(); }; s.onerror = () => no(new Error('The PDF reader did not load.')); document.head.appendChild(s); });
}
async function readPdf(buf, name) {
  $('nForm').innerHTML = '<p class="muted">Reading ' + esc(name) + '…</p>';
  try { await loadPdfJs(); const n = GirRead.parse(await GirRead.text(buf)); n.source = { name }; noticeForm(n, name); }
  catch (e) { $('nForm').innerHTML = '<p class="err">' + esc(e.message || e) + ' Type the figures instead.</p>'; }
}
function noticeForm(n, name) {
  NOTICE_DRAFT = n;
  const items = n.items || [], other = n.key && n.key !== ONE.r.key.split('|')[0] && GirRead.polKey(n.replaces || '') !== ONE.r.key.split('|')[0];
  $('nForm').innerHTML = '<div class="pt" style="background:#fff">' + (name ? '<p class="small muted">Read from <b>' + esc(name) + '</b>. Check every figure against the PDF before you save.</p>' : '') +
    ((n.warnings || []).length ? '<div class="banner test">' + n.warnings.map(esc).join('<br>') + '</div>' : '') +
    /* This year's notice often carries a new policy number. It replaces last year's: no tick to remember (5 Dec 2026, "simplify"). */
    (other ? '<div class="banner info">This year\'s notice is for <b>' + esc(n.policy) + '</b>. It replaces last year\'s number, ' + esc(ONE.r.policy) + ', when you save.</div>' : '') +
    '<div class="grid2"><div><label class="l" for="nPol">Policy number</label><input class="field" id="nPol" value="' + esc(n.policy || '') + '"></div><div><label class="l" for="nTran">Tran Id</label><input class="field" id="nTran" value="' + esc(n.tranId || '') + '"></div>' +
    '<div><label class="l" for="nFrom">From</label><input class="field" type="date" id="nFrom" value="' + esc(n.from || '') + '"></div><div><label class="l" for="nTo">To</label><input class="field" type="date" id="nTo" value="' + esc(n.to || '') + '"></div>' +
    '<div><label class="l" for="nPrem">Premium</label><input class="field" inputmode="decimal" id="nPrem" value="' + (n.premium || '') + '"></div><div><label class="l" for="nTax">Tax</label><input class="field" inputmode="decimal" id="nTax" value="' + (n.tax || '') + '"></div>' +
    '<div><label class="l" for="nTot">Total, tax included</label><input class="field" inputmode="decimal" id="nTot" value="' + (n.total || '') + '"></div></div>' +
    (items.length ? '<h3 style="font-size:.95rem;margin:14px 0 4px">What the notice lists</h3><div class="tw"><table class="t"><thead><tr><th>Item</th><th class="n">Value</th><th class="n">Premium</th></tr></thead><tbody>' + items.map((x, k) => '<tr><td>' + esc(x.reg ? x.reg + ' ' + (x.desc || '') : x.location || x.type || x.desc || 'Item') + '</td><td class="n"><input class="field" style="min-width:7rem" data-iv="' + k + '" value="' + (x.value || '') + '" aria-label="Value"></td><td class="n">' + (x.premium ? money(x.premium) : '') + '</td></tr>').join('') + '</tbody></table></div>' : '') +
    '<label class="l" for="nReqs">What Guardian General needs with the renewal (one a line)</label><textarea class="field" id="nReqs" style="min-height:70px">' + esc((n.reqs || []).join('\n')) + '</textarea>' +
    '<label class="tickrow"><input type="checkbox" id="nKyc"' + (n.kyc ? ' checked' : '') + '> The notice also asks for any outstanding "Know Your Customer" documents</label>' +
    '<div class="acts"><button class="btn" type="button" id="nSave">Save the notice</button></div></div>';
  $('nSave').onclick = async () => {
    const num = id => Number(($(id).value || '').replace(/[^0-9.]/g, '')) || 0;
    const out = Object.assign({}, NOTICE_DRAFT, { policy: $('nPol').value.trim(), key: GirRead.polKey($('nPol').value), tranId: $('nTran').value.trim(), from: $('nFrom').value, to: $('nTo').value,
      premium: num('nPrem'), tax: num('nTax'), total: num('nTot'), reqs: $('nReqs').value.split('\n').map(s => s.trim()).filter(String), kyc: $('nKyc').checked });
    out.items = (NOTICE_DRAFT.items || []).map((x, k) => { const el = document.querySelector('[data-iv="' + k + '"]'); return Object.assign({}, x, { value: el ? Number(el.value.replace(/[^0-9.]/g, '')) || 0 : x.value }); });
    const r = await act('notice', { notice: out, confirmOther: 'Y' });
    if (!r.ok) { toast(r.error, true); return; }
    toast(r.said); STEP = 2; await openOne(ONE.r.key, true);
  };
}

/* ── start: signed in already (here, in group client management, or in the branch app) ── */
window.addEventListener('hashchange', () => { const k = decodeURIComponent(location.hash.slice(1)); const km = /\|(\d{4}-\d{2})$/.exec(k); if (LIST && km && (!ONE || ONE.r.key !== k)) { F.month = km[1]; openOne(k); } });
if (AUTH.code) { $('gWho').value = AUTH.who; start(); }
