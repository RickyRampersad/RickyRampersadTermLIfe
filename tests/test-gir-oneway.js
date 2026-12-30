/* One way per client (6 Dec 2026: "i dont want to duplicate"): every renewal message tries WhatsApp first and goes by
   e-mail only when the WhatsApp did not go. The full letter by e-mail is a press on the desk. */
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../apps-script/GIRenewals.gs'), 'utf8');
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const ctx = { console, JSON, Math, Date, String, Number, Object, Array, RegExp, isFinite,
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty: () => {} }) },
  gcmText_: v => v == null ? '' : String(v).trim(), tEsc_: s => String(s), tDmy_: s => s, gcmWhen_: () => 'now' };
vm.createContext(ctx); vm.runInContext(src, ctx);
const calls = [];
const wa = res => () => { calls.push('wa'); return res; }, mail = res => () => { calls.push('mail'); return res; };
let v = ctx.girReach_(wa({ ok: true, phone: '+1868' }), mail(true));
ok(v === 'whatsapp' && calls.join() === 'wa', 'WhatsApp went: no e-mail');
calls.length = 0; v = ctx.girReach_(wa({ ok: false, skipped: 'no phone' }), mail(true));
ok(v === 'email' && calls.join() === 'wa,mail', 'no WhatsApp: the e-mail goes instead');
calls.length = 0; v = ctx.girReach_(() => { throw new Error('respond.io down'); }, mail(true));
ok(v === 'email', 'WhatsApp failed with an error: the e-mail goes instead');
calls.length = 0; v = ctx.girReach_(wa({ ok: false }), mail(false));
ok(v === '', 'neither reached the client: nothing, and the caller can say so');
/* girWaReach_: test mode uses the test phone; live uses the client's mobile */
ctx.girWaOn_ = () => true; ctx.girWaProp_ = k => k === 'GIR_WA_TEST' ? '7777777' : ''; ctx.girWaPhone_ = m => m ? '+1868' + m : '';
ctx.girLive_ = () => false;
ok(ctx.girWaReach_({ Test: 'Y' }, { contact: {} }) === true, 'test mode: WhatsApp reaches the test phone');
ctx.girLive_ = () => true;
ok(ctx.girWaReach_({}, { contact: { mobile: '' } }) === false, 'live with no mobile: WhatsApp does not reach them (so the e-mail goes)');
ok(ctx.girWaReach_({ 'Client view': JSON.stringify({ mobile: '6785555' }) }, { contact: {} }) === true, 'live with a mobile: WhatsApp reaches them');
ctx.girWaOn_ = () => false;
ok(ctx.girWaReach_({ 'Client view': JSON.stringify({ mobile: '6785555' }) }, { contact: {} }) === false, 'WhatsApp switched off: e-mail');
/* every client message in the file goes through girReach_, never both */
['girWaReminder_(st, r); }, function () { return girClientNote_', 'girWaToday_(st, r); }, function () { return girClientNote_',
  'girWaRating_(st, r); }, rvia === \'whatsapp\' ? null : function () { return girRateAsk_', 'girWaPremium_(st, r, total); }, function () { return girClientNote_'].forEach(p => ok(src.indexOf(p) >= 0, 'one way: ' + p.split('(')[0]));
ok(!/try \{ girWa(Reminder|Today|Premium)_\(st, r(, total)?\); \} catch/.test(src), 'no WhatsApp sent beside an e-mail any more');
ok(/if \(!wa\.ok && mailOn/.test(src), 'the letter goes by e-mail only when the WhatsApp did not go');
ok(/case 'mailletter'/.test(src), 'the desk can e-mail the full letter on request');
ok(/if \(!girWaReach_\(st, r\)\) girClientNote_\(st, r, 'Your renewal is complete/.test(src), '"complete" by e-mail only to a client WhatsApp does not reach');
const desk = fs.readFileSync(path.join(__dirname, '../renewaldesk/desk.js'), 'utf8');
ok(/doAct\('mailletter'/.test(desk) && /E-mail the full letter/.test(desk), 'the desk has the "E-mail the full letter" button');
console.log(fail ? fail + ' FAILED' : 'ALL PASS'); process.exit(fail ? 1 : 0);
