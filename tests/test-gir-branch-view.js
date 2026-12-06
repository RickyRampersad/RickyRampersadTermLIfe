/* The renewal desk's branch view (girManager_ in GIRenewals.gs, 6 Dec 2026): Salesforce and the sheets made up. */
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../apps-script/GIRenewals.gs'), 'utf8');
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const TODAY = '2026-12-06', add = (ymd, n) => { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const ctx = { console, JSON, Math, Date, String, Number, Object, Array, RegExp, isFinite,
  Utilities: { formatDate: () => '' }, PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) },
  gcmToday_: () => TODAY, gcmDays_: (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 864e5), gcmAddDays_: add,
  gcmText_: v => v == null ? '' : String(v).trim(), gcmYmd_: v => v instanceof Date ? v.toISOString().slice(0, 10) : String(v || '').slice(0, 10),
  gcmSameName_: (a, b) => String(a).toLowerCase() === String(b).toLowerCase(), gblTitle_: s => s, tSfOn_: () => true, tMsCreds_: () => true, gcmAiKey_: () => '',
  gblCacheGet_: () => null, gblCachePut_: () => true, tTeam_: () => ({ people: [{ name: 'Pawan Persad', role: 'staff', active: true, email: 'p@x' }, { name: 'Kamla Dookran', role: 'abm', active: true, email: 'k@x' }, { name: 'An Agent', role: 'agent', active: true }] }),
  gcmWho_: p => ({ ok: true, name: p.who === 'staff' ? 'Pawan Persad' : 'Ricky Rampersad', role: p.who === 'staff' ? 'staff' : 'branch', title: '' }) };
vm.createContext(ctx); vm.runInContext(src, ctx);
ctx.girLive_ = () => false; ctx.girWaPhone_ = m => m ? '+1868' + m : '';
/* Salesforce: three renewals a month; in past months one has a newer term */
const months = {};
ctx.girMonthRisks_ = ym => ym; ctx.girBundle_ = ym => {
  const out = [1, 2, 3].map(i => ({ key: 'P' + i + '|' + ym, client: 'Client ' + i + ' ' + ym, policy: 'TT APG ' + i, line: 'motor', ren: ym + '-1' + i, lastPremium: 1000 * i, items: [{}], contact: { mobile: i === 3 ? '' : '7771234' }, owner: { name: 'Pawan Persad' } }));
  if (ym < '2026-12') out[0].newer = { n: 1 };
  months[ym] = 1; return out;
};
ctx.girMarkRenewed_ = l => l;
const ms = (y, m, d, h) => new Date(y, m - 1, d, h || 9);
const state = {
  'P2|2026-10': { Key: 'P2|2026-10', Stage: 'lost', Outcome: 'not renewing [price]: too dear' },
  'P2|2026-11': { Key: 'P2|2026-11', Stage: 'lost', Outcome: 'not renewing: sold the car last month' },
  'P1|2026-12': { Key: 'P1|2026-12', Stage: 'approval', Holder: 'Pawan Persad' },
  'P2|2026-12': { Key: 'P2|2026-12', Stage: 'sent', Holder: 'Pawan Persad', 'Sent at': ms(2026, 12, 1),
    'Client answer': JSON.stringify({ decision: 'changes', at: '3 Dec 2026, 10:00 AM', values: { a: 60000 }, cover: { b: 'tp' }, off: [] }),
    'Client view': JSON.stringify({ items: [{ id: 'a', label: 'Car A', lastValue: 80000 }, { id: 'b', label: 'Car B', lastPremium: 900 }] }), Rating: JSON.stringify({ stars: 2, comment: 'slow' }) }
};
ctx.girState_ = () => state;
ctx.girRows_ = () => [
  { Key: 'P1|2026-12', Step: 'notice read', When: ms(2026, 11, 25) }, { Key: 'P1|2026-12', Step: 'sent for approval', When: ms(2026, 11, 27) },
  { Key: 'P2|2026-12', Step: 'notice read', When: ms(2026, 11, 20) }, { Key: 'P2|2026-12', Step: 'sent for approval', When: ms(2026, 11, 22) },
  { Key: 'P2|2026-12', Step: 'letter sent', When: ms(2026, 12, 1) }, { Key: 'P2|2026-12', Step: 'client asked for changes', When: ms(2026, 12, 3, 10) }];
let d = ctx.girList_({ view: 'manager', who: 'staff' });
ok(!d.ok && /branch manager/.test(d.error), 'staff are refused the branch view');
d = ctx.girList_({ view: 'manager', month: '2026-12' });
ok(d.ok && d.view === 'manager' && d.months.length === 8, 'eight months: five back, this one, two ahead');
ok(d.months[0].ym === '2026-07' && d.months[7].ym === '2027-02', 'July 2026 to February 2027');
const oct = d.months.find(m => m.ym === '2026-10'), nov = d.months.find(m => m.ym === '2026-11'), dec = d.months.find(m => m.ym === '2026-12');
ok(oct.kept === 1 && oct.lost === 1 && oct.gone === 1 && oct.rate === 33.3, 'October: one kept, one lost, one with no renewal on file (33.3%)');
ok(nov.kept === 1 && nov.lost === 1 && nov.open === 1, 'November: the third is still inside the 30 days, so open');
ok(dec.open === 3 && dec.rate === null, 'December: all open, no rate yet');
const L = k => d.loss.find(x => x.k === k);
ok(L('price').n === 1 && L('sold').n === 1, 'loss reasons: the chosen [price] and "sold" read from the words');
ok(d.lostNoReason.n >= 3, 'past months with no renewal and nothing recorded are counted apart (' + d.lostNoReason.n + ')');
const sp = k => d.speed.find(s => s.k === k);
ok(sp('prep').median === 2 && sp('prep').n === 2, 'notice to letter ready: median 2 days over 2 renewals');
ok(sp('client').median === 2 && sp('client').n === 1, 'client answered in 2 days');
ok(d.wa.sent === 1 && d.wa.answered === 1 && d.wa.hist[2] === 1, 'WhatsApp: one sent, answered on day 2');
ok(d.leak.tp === 1 && d.leak.tpPrem === 900 && d.leak.cuts === 1 && d.leak.cutValue === 20000, 'leaks: one moved to third party (TT$900), one value cut by TT$20,000');
ok(d.ratings.n === 1 && d.ratings.low === 1, 'ratings: one, and it is low');
const C = k => d.checks.find(c => c.k === k);
ok(C('noMobile').n >= 1 && C('noMobile').items.every(x => /no mobile/.test(x.why)), 'no mobile: the client with no number');
ok(C('approval').n === 1 && /waiting \d+ days for approval/.test(C('approval').items[0].why), 'approval waiting since 27 Nov');
ok(C('noHolder').n >= 1, 'December renewals with nobody on them');
ok(C('noReason').n === d.lostNoReason.n, 'lost with no reason listed for follow-up');
ok(C('lowRating').n === 1, 'the low rating is on the list');
ok(d.people.length === 2 && d.people.every(p => p.name !== 'An Agent'), 'the people to give work to: staff and managers, never an agent');
ok(d.team.some(t => t.name === 'Pawan Persad' && t.open >= 2), 'the team: Pawan has his open renewals');
console.log(fail ? fail + ' FAILED' : 'ALL PASS'); process.exit(fail ? 1 : 0);
