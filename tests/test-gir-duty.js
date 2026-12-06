/* The renewal desk's accountability (6 Dec 2026): who owes which step by when, late in working days, the reason box,
   each person's on-time record, the 10:30 e-mails, and finishing a motor renewal (premium on the desk, close-out). */
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../apps-script/GIRenewals.gs'), 'utf8');
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
let TODAY = '2026-12-07';   // a Monday
const add = (ymd, n) => { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const pad = n => String(n).padStart(2, '0');
const fmt = (d, tz, f) => f === 'yyyy-MM-dd' ? d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) : f === 'H' ? String(d.getHours()) : f === 'm' ? String(d.getMinutes()) : '';
const props = {}, mails = [], sf = [], feeds = [], logs = [], saved = {};
const ctx = { console, JSON, Math, Date, String, Number, Object, Array, RegExp, isFinite,
  Utilities: { formatDate: fmt }, PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; } }) },
  gcmToday_: () => TODAY, gcmDays_: (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 864e5), gcmAddDays_: add,
  gcmDow_: ymd => { const d = new Date(ymd + 'T12:00:00Z').getUTCDay(); return d === 0 ? 7 : d; },
  gcmText_: v => v == null ? '' : String(v).trim(), gcmYmd_: v => v instanceof Date ? fmt(v, '', 'yyyy-MM-dd') : String(v || '').slice(0, 10),
  gcmWhen_: () => '7 Dec 2026, 10:00 AM', gcmYes_: v => v === true || v === 'Y' || v === 'true',
  gcmSameName_: (a, b) => String(a).toLowerCase().split(' ')[0] === String(b).toLowerCase().split(' ')[0], gblTitle_: s => s, tTz_: () => 'x', tDmy_: s => s, tEsc_: s => String(s),
  tSfOn_: () => true, tMsCreds_: () => true, gcmAiKey_: () => '', tInternal_: () => 'internal', tSay_: s => s,
  gblCacheGet_: () => null, gblCachePut_: () => true, gblInternalMail_: (to, subject, html) => { mails.push({ to, subject, html }); return true; },
  gblSfwSave_: (m, url, body) => { sf.push({ m, url, body }); return { res: { id: 'X' + sf.length }, dropped: [] }; }, tSfSend_: (m, url, body) => { sf.push({ m, url, body }); return {}; },
  tTeam_: () => ({ people: [{ name: 'Pawan Persad', role: 'staff', active: true, email: 'pawan@x' }, { name: 'Kamla Dookran', role: 'abm', active: true, email: 'kamla@x', roleText: 'Branch Manager Assistant' }, { name: 'Ricky Rampersad', role: 'bm', active: true, email: 'ricky@x' }] }),
  gcmIsBma_: () => false, gcmWho_: p => ({ ok: true, name: p.who === 'staff' ? 'Pawan Persad' : 'Ricky Rampersad', role: p.who === 'staff' ? 'staff' : 'branch', title: '', email: p.who === 'staff' ? 'pawan@x' : 'ricky@x' }),
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) } };
vm.createContext(ctx); vm.runInContext(src, ctx);
ctx.girLive_ = () => false; ctx.girWaPhone_ = m => m ? '+1868' + m : ''; ctx.girClientEmail_ = () => false;
ctx.girLog_ = (k, r, step, by, detail) => logs.push({ Key: k, Step: step, By: by, Detail: detail, When: new Date(TODAY + 'T10:00:00') });
ctx.girFeed_ = (id, t) => feeds.push({ id, t });
const ms = (ymd, h) => new Date(ymd + 'T' + pad(h || 9) + ':00:00');
/* ── girDuty_: the rules ── */
const D = o => ctx.girDuty_(Object.assign({ today: TODAY, ev: {} }, o));
let d = D({ stage: 'due', ren: '2026-12-28', holder: 'Pawan Persad' });
ok(d.step === 'notice' && d.by === '2026-12-14' && !d.late && d.left === 7, 'due: read the notice 14 days out (by 14 Dec, 7 days left)');
d = D({ stage: 'due', ren: '2026-12-15', holder: 'Pawan Persad' });
ok(d.step === 'notice' && d.by === '2026-12-01' && d.late && d.lateWd === 4, 'due 15 Dec, notice by 1 Dec: 4 working days late on Mon 7 Dec');
ok(d.needsReason && d.escalate, 'late 4 working days with no reason: a reason is needed and it goes to the branch manager');
d = D({ stage: 'due', ren: '2026-12-15', holder: 'Pawan Persad', reasons: [{ step: 'notice', text: 'Guardian General has not sent it', on: '2026-12-04' }] });
ok(d.covered && !d.needsReason && !d.escalate && d.reason.text === 'Guardian General has not sent it', 'a reason given on Friday covers it on Monday');
d = D({ stage: 'due', ren: '2026-12-15', holder: 'Pawan Persad', reasons: [{ step: 'notice', text: 'waiting', on: '2026-12-01' }] });
ok(!d.covered && d.needsReason, 'a reason from four working days ago no longer covers it: it asks again');
d = D({ stage: 'due', ren: '2026-12-15', reasons: [{ step: 'letter', text: 'other step', on: '2026-12-07' }] });
ok(!d.covered, 'a reason for another step does not cover this one');
d = D({ stage: 'notice', ren: '2026-12-21' });
ok(d.step === 'letter' && d.by === '2026-12-10', 'letter for approval the working day before the 10-day letter (renewal 21 Dec: by Thu 10 Dec)');
d = D({ stage: 'approval', ren: '2026-12-21', ev: { submit: [{ at: ms('2026-12-03').getTime(), by: 'Pawan' }] } });
ok(d.step === 'approve' && d.from === 'approver' && d.by === '2026-12-04' && d.lateWd === 1 && d.who === 'the approvers', 'approval: the next working day (sent Thu, due Fri, 1 working day late on Monday), owed by the approvers');
d = D({ stage: 'sent', ren: '2026-12-20', sentAt: '2026-12-04' });
ok(d.step === 'call' && d.by === '2026-12-15', 'no answer: call 5 days out (15 Dec)');
d = D({ stage: 'sent', ren: '2026-12-10', sentAt: '2026-12-04' });
ok(d.by === '2026-12-08', 'a letter sent late still gets two working days before the call is due');
d = D({ stage: 'approved', ren: '2026-12-20', answerAt: '2026-12-04' });
ok(d.step === 'instruct' && d.by === '2026-12-07' && !d.late && d.left === 0, 'client said yes Friday: to Guardian General by Monday (due today)');
d = D({ stage: 'instructed', ren: '2026-12-20', ev: { proceed: [{ at: ms('2026-12-01').getTime() }] } });
ok(d.step === 'premium' && d.by === '2026-12-03' && d.lateWd === 2, 'instructed Tue: quote and premium in two working days (Thu), 2 late on Monday');
d = D({ stage: 'instructed', ren: '2026-12-20', premium: true });
ok(d.step === 'collect' && d.by === '2026-12-18', 'premium in: the documents ready by the working day before the renewal');
d = D({ stage: 'confirmed', ren: '2026-12-20', ggAt: '2026-12-02' });
ok(d.step === 'deliver' && d.by === '2026-12-07', 'documents ready Wed: delivered within three working days');
d = D({ stage: 'confirmed', ren: '2026-12-20', delivered: true });
ok(d.step === 'paid' && d.by === '2026-12-20', 'delivered first: record the payment by the renewal date');
ok(D({ stage: 'done', ren: '2026-12-20' }) === null && D({ stage: 'lost', ren: '2026-12-20' }) === null, 'done and lost owe nothing');
/* weekend: a Saturday is not a working day late */
TODAY = '2026-12-05';
d = D({ stage: 'approval', ren: '2026-12-21', ev: { submit: [{ at: ms('2026-12-03').getTime() }] } });
ok(d.by === '2026-12-04' && d.lateWd === 0 && !d.late, 'Saturday after a Friday deadline: not counted late until Monday');
TODAY = '2026-12-07';
/* ── girScore_: each person against the rule ── */
const st = { 'A|2026-12': { Key: 'A|2026-12', Renewal: '2026-12-20' }, 'B|2026-12': { Key: 'B|2026-12', Renewal: '2026-12-10' } };
const ev = ctx.girEvents_([
  { Key: 'A|2026-12', Step: 'notice read', By: 'Pawan Persad', When: ms('2026-12-01') },          // by 6 Dec: on time
  { Key: 'B|2026-12', Step: 'notice read', By: 'Pawan Persad', When: ms('2026-12-01') },          // by 26 Nov: 3 working days late
  { Key: 'A|2026-12', Step: 'sent for approval', By: 'Pawan Persad', When: ms('2026-12-02') },
  { Key: 'A|2026-12', Step: 'letter sent', By: 'Kamla Dookran', When: ms('2026-12-04') },         // due 3 Dec: late
  { Key: 'B|2026-12', Step: 'late: Read the notice', By: 'Pawan Persad', When: ms('2026-12-01') },
  { Key: 'A|2026-12', Step: 'client approved', By: 'the client', When: ms('2026-12-04') }]);
const sc = ctx.girScore_(ev, st, TODAY);
const P = sc['pawan persad'], K = sc['kamla dookran'];
ok(P && P.done === 3 && P.onTime === 2 && P.pct === 67 && P.reasons === 1, 'Pawan: 3 steps, 2 on time (67%), 1 reason given');
ok(P.lateMedian === 3 && P.weeks.length === 8 && P.weeks[6].from === '2026-11-30' && P.weeks[6].done === 3 && P.weeks[7].done === 0, 'his late one was 3 working days late; last week (from 30 Nov) holds all three, this week none yet');
ok(K && K.done === 1 && K.onTime === 0, 'Kamla: one approval, a day late');
ok(!sc['the client'], 'the client is never scored');
/* ── the desk: reason box, premium, close-out ── */
const rows = [];
ctx.girFind_ = key => ({ key, pk: 'TTAPG1', policy: 'TT APG 1', line: 'motor', lineLabel: 'Motor', client: 'Client One', account: 'ACC', ren: '2026-12-15', month: '2026-12', trans: ['T1'],
  contact: { id: 'C1', mobile: '7771234' }, owner: { name: 'Pawan Persad', active: true, email: 'pawan@x' }, items: [{ id: 'R1' }], assignees: [], shells: [] });
const state = { 'P1|2026-12': { Key: 'P1|2026-12', Stage: 'due', Holder: 'Pawan Persad', Renewal: '2026-12-15' } };
ctx.girState_ = () => state;
ctx.girRows_ = n => n === 'GI Renewal Log' ? logs : Object.values(state);
ctx.girSave_ = (key, patch) => { const s = state[key] = state[key] || { Key: key }; Object.keys(patch).forEach(h => { s[h] = typeof patch[h] === 'object' && !(patch[h] instanceof Date) ? JSON.stringify(patch[h]) : patch[h]; }); };
let a = ctx.girAct_({ who: 'staff', act: 'late', key: 'P1|2026-12', text: 'short' });
ok(!a.ok && /Say why/.test(a.error), 'a reason must be a sentence');
a = ctx.girAct_({ who: 'staff', act: 'late', key: 'P1|2026-12', text: 'Guardian General has not sent the notice yet, chased today' });
ok(a.ok, 'the reason is recorded');
const lt = JSON.parse(state['P1|2026-12'].Late);
ok(lt.length === 1 && lt[0].step === 'notice' && lt[0].by === 'Pawan Persad' && lt[0].lateWd === 4, 'under Pawan\'s name, for the notice step, 4 working days late');
ok(logs.some(l => /^late: Read the notice/.test(l.Step) && l.By === 'Pawan Persad'), 'and in the log, which his record counts');
/* premium entered on the desk */
state['P1|2026-12'].Stage = 'instructed'; state['P1|2026-12']['New risks'] = JSON.stringify(['R9']);
sf.length = 0;
a = ctx.girAct_({ who: 'staff', act: 'premium', key: 'P1|2026-12', premium: '1000' });
ok(a.ok && /TT\$1,060\.00/.test(a.said), 'premium before tax 1,000: 1,060 with the tax');
ok(sf.some(x => x.m === 'patch' && /Risk_Details__c\/R9/.test(x.url) && x.body.Premium_01_Cover_01__c === 1000 && x.body.Total_Premiums_Gov_t_Inclusive__c === 1060), 'written on the new cover term, both figures');
ok(JSON.parse(state['P1|2026-12'].Premium).total === 1060, 'kept on the desk');
a = ctx.girAct_({ who: 'staff', act: 'premium', key: 'P1|2026-12' });
ok(!a.ok, 'no figure, no save');
/* delivered then paid closes it */
state['P1|2026-12'].Stage = 'confirmed'; state['P1|2026-12'].Task = 'TK1'; state['P1|2026-12']['Follow task'] = 'TK2'; state['P1|2026-12']['New trans'] = 'T9';
sf.length = 0;
a = ctx.girAct_({ who: 'staff', act: 'delivered', key: 'P1|2026-12', text: 'to the client at home' });
ok(a.ok && /Record the payment/.test(a.said) && !state['P1|2026-12'].Closed, 'delivered alone does not close it');
a = ctx.girAct_({ who: 'staff', act: 'paid', key: 'P1|2026-12', text: 'Receipt 12345, card' });
ok(a.ok && /closed/.test(a.said) && state['P1|2026-12'].Stage === 'done', 'paid as well: the renewal is closed');
ok(sf.filter(x => x.m === 'patch' && /Task\/TK[12]/.test(x.url) && x.body.Status === 'Completed').length === 2, 'both tasks completed in Salesforce');
ok(feeds.some(f => /Renewal complete/.test(f.t) && /Receipt 12345/.test(f.t)), 'the note carries the receipt');
/* ── the branch view's accountability and the 10:30 e-mails ── */
ctx.girMgMonth_ = ym => ym === '2026-12' ? [{ k: 'Q1|2026-12', c: 'Late Client', pol: 'TT APG 2', r: '2026-12-15', p: 900, nw: 0, m: 1 }, { k: 'Q2|2026-12', c: 'Waiting Client', pol: 'TT APG 3', r: '2026-12-21', p: 800, nw: 0, m: 1 }, { k: 'Q3|2026-12', c: 'Nobody Client', pol: 'TT APG 4', r: '2026-12-12', p: 700, nw: 0, m: 1 }] : [];
const st2 = { 'Q1|2026-12': { Key: 'Q1|2026-12', Stage: 'due', Holder: 'Pawan Persad', 'Holder e-mail': 'pawan@x', Renewal: '2026-12-15' }, 'Q2|2026-12': { Key: 'Q2|2026-12', Stage: 'approval', Holder: 'Pawan Persad', Renewal: '2026-12-21' } };
const ev2 = ctx.girEvents_([{ Key: 'Q2|2026-12', Step: 'sent for approval', By: 'Pawan Persad', When: ms('2026-12-02') }]);
const du = ctx.girDutiesAll_(TODAY, st2, ev2), acc = ctx.girAccount_(TODAY, st2, ev2, du);
const pw = acc.people.find(p => p.name === 'Pawan Persad');
ok(pw && pw.lateNow === 1 && pw.escalated === 1, 'Pawan: the late notice, escalated');
ok(acc.approvals.n === 1 && acc.approvals.late === 1, 'one letter waiting on the approvers, and it is late');
ok(acc.unassigned.n === 1 && acc.words[0].unassigned, 'the renewal nobody has comes first on "who needs a word"');
ok(acc.words.some(w => w.name === 'Pawan Persad'), 'Pawan is on "who needs a word"');
mails.length = 0;
ctx.girState_ = () => st2; ctx.girRows_ = n => n === 'GI Renewal Log' ? [{ Key: 'Q2|2026-12', Step: 'sent for approval', By: 'Pawan Persad', When: ms('2026-12-02') }] : Object.values(st2);
let n = ctx.girNudge_({ test: true });
ok(n.ok && mails.length === 4 && mails.every(m => m.to === 'ricky@x' && /^\[TEST\]/.test(m.subject)), 'test: four e-mails (Pawan, two approvers, the branch manager), all to the branch manager, marked TEST');
ok(mails.some(m => /Your renewals today: 1 late/.test(m.subject) && /Late Client/.test(m.html)), 'Pawan\'s lists his late renewal');
ok(mails.some(m => /Letters waiting for your approval: 1 \(1 late\)/.test(m.subject)), 'the approvers\' lists the letter');
ok(mails.some(m => /2 late with no reason/.test(m.subject) && /Nobody has it/.test(m.html) && /Pawan Persad/.test(m.html)), 'the branch manager\'s names who needs a word');
ok(!props.GIR_NUDGE_LAST, 'a test run marks nothing');
ok(ctx.girNudgeDue_() === false, 'off until GIR_NUDGE is on');
console.log(fail ? fail + ' FAILED' : 'ALL PASS'); process.exit(fail ? 1 : 0);
