/* The rating after a renewal (6 Dec 2026): 1 to 5 stars; 3 or lower asks why, from a list, and a High task opens for
   the branch manager with what to do. A WhatsApp follow-up to the same rating adds to it, never a second task. */
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../apps-script/GIRenewals.gs'), 'utf8');
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const state = { 'K|2026-12': { Key: 'K|2026-12', Policy: 'TT APC 0000001', Client: 'Anika Sample', Holder: 'Pawan Persad', 'Holder e-mail': 'pawan@x', Task: 'T0', 'Last trans': 'a031 a032', Test: '' } };
const sf = [], mails = [], feeds = [], logs = [];
const ctx = { console, JSON, Math, Date, String, Number, Object, Array, RegExp, isFinite, encodeURIComponent,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => k === 'GIR_RATE_SECRET' ? 'sec' : null, setProperty: () => {} }) },
  Utilities: { computeHmacSha256Signature: () => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
  gcmText_: v => v == null ? '' : String(v).trim(), gcmToday_: () => '2026-12-07', gcmWhen_: () => 'now', tEsc_: s => String(s), tDmy_: s => s, tSfOn_: () => true };
vm.createContext(ctx); vm.runInContext(src, ctx);
ctx.girState_ = () => state; ctx.girSave_ = (k, p) => { Object.keys(p).forEach(f => { state[k][f] = typeof p[f] === 'object' ? JSON.stringify(p[f]) : p[f]; }); };
ctx.girLog_ = (k, r, step, by, d) => logs.push(step + ' | ' + d); ctx.girFeed_ = (id, t) => feeds.push({ id, t });
ctx.girInternal_ = (to, sub, html) => mails.push({ to, sub, html }); ctx.girApprovers_ = () => [{ name: 'Ricky Rampersad', email: 'ricky@x' }, { name: 'Kamla', email: 'kamla@x' }];
ctx.girUserId_ = e => e === 'ricky@x' ? '005BM' : ''; ctx.girNextWorking_ = () => '2026-12-08';
ctx.gblSfwSave_ = (m, u, b) => { sf.push({ m, u, b }); return { res: { id: '00T1' } }; };
const sig = ctx.girRateSig_('K|2026-12');
let r = ctx.girRateTake_({ key: 'K|2026-12', sig, stars: 5 });
ok(r.ok && !r.askWhy && /glad/.test(r.said) && !sf.length, '5 stars: thanks, no task');
ok(mails.length === 1 && mails[0].to === 'pawan@x', '5 stars: only the person who handled it is told');
mails.length = 0;
r = ctx.girRateTake_({ key: 'K|2026-12', sig, stars: 3 });
ok(r.askWhy && /What could we have done better/.test(r.said), '3 stars with no reason: asks what could have been better');
ok(sf.length === 1 && sf[0].b.OwnerId === '005BM' && sf[0].b.Priority === 'High' && sf[0].b.ActivityDate === '2026-12-08' && sf[0].b.WhatId === 'a031', '3 stars: a High task for the branch manager, due the next working day, on the renewal\'s billing record');
ok(mails.some(m => m.to === 'ricky@x' && /LOW RATING 3\/5/.test(m.sub)) && mails.some(m => m.to === 'kamla@x'), 'the approvers are told');
mails.length = 0;
r = ctx.girRateTake_({ key: 'K|2026-12', sig, stars: 3, why: 'It took too long, Nobody kept me informed', comment: 'Three weeks and no update' });
ok(sf.length === 1, 'the WhatsApp follow-up to the same rating opens no second task');
ok(feeds.some(f => f.id === '00T1' && /It took too long; Nobody kept me informed/.test(f.t) && /Three weeks/.test(f.t)), 'the reasons and their words go on the task\'s Chatter');
const rt = JSON.parse(state['K|2026-12'].Rating);
ok(rt.why.join() === 'slow,informed' && rt.task === '00T1', 'the rating keeps the reasons and the task');
ok(mails.some(m => /What fell short/.test(m.html) && /Check where it waited/.test(m.html) && /call to update them/.test(m.html)), 'the e-mail says what fell short and what to do');
ok(/look into it/.test(r.said), 'the client is told the branch manager will look into it');
sf.length = 0; state['K|2026-12'].Rating = '';
r = ctx.girRateTake_({ key: 'K|2026-12', sig, stars: 1, why: ['staff', 'nonsense', 'price'] });
ok(JSON.parse(state['K|2026-12'].Rating).why.join() === 'staff,price' && /How I was looked after; The premium/.test(sf[0].b.Subject), 'reasons from the page: keys kept, anything unknown dropped, named in the task subject');
ok(/branch manager speaks to the client/.test(sf[0].b.Description) && /explain this year's premium/.test(sf[0].b.Description), 'the task says what to do for each reason');
state['K|2026-12'].Test = 'Y'; sf.length = 0; state['K|2026-12'].Rating = '';
ctx.girRateTake_({ key: 'K|2026-12', sig, stars: 2, why: 'slow' });
ok(!sf.length, 'a test renewal opens no Salesforce task');
ok(!ctx.girRateTake_({ key: 'K|2026-12', sig: 'bad', stars: 2 }).ok, 'an unsigned link rates nothing');
console.log(fail ? fail + ' FAILED' : 'ALL PASS'); process.exit(fail ? 1 : 0);
