/* Speed (6 Dec 2026: "it needs to be super fast"): the month's renewals and one renewal's Salesforce read are kept for
   a few minutes, so a save that changes nothing in Salesforce does not read it all again. */
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../apps-script/GIRenewals.gs'), 'utf8');
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const cache = {}, n = { month: 0, claims: 0, hist: 0 };
const ctx = { console, JSON, Math, Date, String, Number, Object, Array, RegExp, isFinite,
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty: () => {} }) },
  CacheService: { getScriptCache: () => ({ remove: k => { delete cache[k]; } }) },
  gblCacheGet_: k => cache[k] ? JSON.parse(cache[k]) : null, gblCachePut_: (k, v) => { cache[k] = JSON.stringify(v); return true; },
  gcmText_: v => v == null ? '' : String(v).trim(), gcmYes_: v => v === true || v === 'Y', gcmToday_: () => '2026-12-07', gcmWhen_: () => 'now', gcmDays_: () => 10, tEsc_: s => s, tDmy_: s => s,
  tSfOn_: () => true, tMsCreds_: () => true, gcmAiKey_: () => '' };
vm.createContext(ctx); vm.runInContext(src, ctx);
ctx.girHash_ = s => 'h' + s;
const R = { key: 'APG1|2026-12', policy: 'APG1', items: [], contact: {}, trans: [], ren: '2026-12-20', lineLabel: 'Motor' };
ctx.girMonthRisks_ = () => { n.month++; return []; }; ctx.girBundle_ = () => [R]; ctx.girMarkRenewed_ = l => l;
ctx.girWho_ = () => ({ ok: true, name: 'Ricky', role: 'branch' }); ctx.girState_ = () => ({}); ctx.girRows_ = () => [];
ctx.girClaims_ = () => { n.claims++; return []; }; ctx.girHistory_ = () => { n.hist++; return { terms: [] }; }; ctx.girBills_ = () => []; ctx.girTasks_ = () => [];
['girStageOf_', 'girInsights_', 'girStage_', 'girPublic_', 'girClientEmail_', 'girWaOn_', 'girLive_', 'girSfBase_', 'girPracticeFor_', 'girReqInfo_', 'girRecon_', 'girDutyOf_'].forEach(f => { ctx[f] = () => f === 'girStage_' ? { label: 'x' } : f === 'girStageOf_' ? 'notice' : null; });
ctx.girFind_('APG1|2026-12'); ctx.girFind_('APG1|2026-12');
ok(n.month === 1, 'the month is read from Salesforce once, then kept');
let d = ctx.girOne_({ key: 'APG1|2026-12' }); d = ctx.girOne_({ key: 'APG1|2026-12' });
ok(d.ok && n.claims === 1 && n.hist === 1, 'opening a renewal twice reads its history once');
ctx.girOne_({ key: 'APG1|2026-12', fresh: 'Y' });
ok(n.hist === 2, '"Read Salesforce again" reads it fresh');
ok(ctx.GIR_FAST.SHEET_ONLY.indexOf('values') >= 0 && ctx.GIR_FAST.SHEET_ONLY.indexOf('premium') < 0 && ctx.GIR_FAST.SHEET_ONLY.indexOf('approve') < 0, 'a save that writes Salesforce (approve, premium) is not treated as sheet-only');
ctx.girForget_('APG1|2026-12', '2026-12'); ctx.girOne_({ key: 'APG1|2026-12' }); ctx.girFind_('APG1|2026-12');
ok(n.hist === 3 && n.month === 2, 'after an act that writes Salesforce, the next open reads it again');
console.log(fail ? fail + ' FAILED' : 'ALL PASS'); process.exit(fail ? 1 : 0);
