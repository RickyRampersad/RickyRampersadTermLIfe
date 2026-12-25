// Motor renewals on WhatsApp, end to end, with nothing live (19 December 2026).
// Loads the real apps-script/GIRenewals.gs with its helpers from GroupClients.gs and Transition.gs in a sandbox: no
// respond.io, Salesforce, mail or sheet is touched, every send is recorded. One made-up client, two made-up vehicles.
// Run: node tests/e2e-motor-renewal.js   (exits 1 if any check fails)
const { createWorld } = require('./motor-renewal-bench.js');
const args = process.argv.slice(2);
const results = [];
function check(name, ok, info) { results.push([ok ? 'PASS' : 'FAIL', name, ok ? '' : (info === undefined ? '' : JSON.stringify(info).slice(0, 300))]); }
function tpl(w) { return w.sent.filter(s => s.body && s.body.message && s.body.message.type === 'whatsapp_template').map(s => s.body.message.template.name); }
function qr(w) { return w.sent.filter(s => s.body && s.body.message && s.body.message.type === 'quick_reply').map(s => s.body.message); }
function texts(w) { return w.sent.filter(s => s.body && s.body.message && s.body.message.type === 'text').map(s => s.body.message.text); }
function q0() { return qr(W0)[0] || { title: '', replies: [] }; }
function comments(w) { return w.sent.filter(s => /\/comment$/.test(s.url)).map(s => s.body.text); }

const REN = '2027-01-04';
const fixture = () => ({ key: 'AP APG 1234|2027-01', policy: 'AP APG 1234', line: 'motor', lineLabel: 'Motor', client: 'Test Client', account: '001TEST', acctRt: 'Household', ren: REN, month: '2027-01',
  owner: { id: '005A', name: 'Jordan Agent', email: 'jordan@branch.test', active: true },
  contact: { id: '003A', first: 'Alex', name: 'Alex Test', email: 'alex@client.test', mobile: '8685551111', dp: '', dpExp: '' },
  items: [{ id: 'a1', vehicle: 'PDK 1234', year: '2018', make: 'Toyota', model: 'Axio', coverage: 'Private Comprehensive', value: 120000, cover: 120000, total: 3000, windscreen: 2500, assignee: '' },
          { id: 'a2', vehicle: 'TCX 99', year: '2009', make: 'Honda', model: 'Fit', coverage: 'Private Comprehensive', value: 33000, cover: 33000, total: 1200, windscreen: 0, assignee: '' }],
  lastPremium: 4200, trans: [], shells: [], assignees: [] });
const others = [
  Object.assign(fixture(), { key: 'AP APG 2222|2027-01', policy: 'AP APG 2222', client: 'No Mobile', contact: { first: 'Sam', mobile: '' } }),
  Object.assign(fixture(), { key: 'FH FHO 3333|2027-01', policy: 'FH FHO 3333', line: 'home', lineLabel: 'Home', client: 'Home Client' })
];
const ALLT = 'rrb_renewal_first,rrb_renewal_week,rrb_renewal_endstoday,rrb_renewal_lapsed,rrb_payment_received,rrb_certificate_ready';
const w = createWorld({ today: '2026-12-23', fixtures: [fixture()].concat(others), props: { GIR_WA_NEW: ALLT, GIR_WA_XSELL: 'on', GIR_BANK_DETAILS: 'Test Bank, account 000-000' },
  soql: q => /FROM Account/.test(q) ? [{ OwnerId: '005A', Owner: { Name: 'Jordan Agent', Email: 'jordan@branch.test', IsActive: true } }] : [] });
const W0 = w; const C = w.ctx, KEY = fixture().key, SIG = C.girRateSig_(KEY), PH = '+18685550000';
const wa = b => C.girWa_(Object.assign({ key: KEY, sig: SIG, phone: PH }, b));
const ask = (a, more) => wa(Object.assign({ act: 'ask', ask: a }, more || {}));
const tick = day => { w.W.today = day; w.clear(); return C.girTick_({ force: true }); };

/* 1. the first notice, 12 days out (25 Dec 2026: "So 12, 7, and 5") */
w.clear(); check('30 days out: no first notice any more', C.girWaFirstRun_('2026-12-05', new Date()) === 0 && tpl(w).length === 0, tpl(w));
w.clear(); check('day -13: no first notice yet', C.girWaFirstRun_('2026-12-22', new Date()) === 0 && tpl(w).length === 0, tpl(w));
w.clear(); const n1 = C.girWaFirstRun_('2026-12-23', new Date());
check('day -12: first notice sent (motor, with mobile)', n1 === 1 && tpl(w).join() === 'rrb_renewal_first', { n1, t: tpl(w) });
check('first notice: goes to the test number in test mode', w.sent.some(s => /phone%3A%2B18685550000|phone:%2B18685550000/.test(s.url)), w.sent.map(s => s.url));
check('first notice: no premium, no law, no day count in it', !/TT\$|offence|law|in \d+ days|30/i.test(C.GIR_WA_TPL.rrb_renewal_first.body));
check('first notice: names Guardian General as insurer', /Underwritten by Guardian General Insurance Limited/.test(C.GIR_WA_TPL.rrb_renewal_first.body));
check('first notice: row started at stage due, with both vehicles', w.row(KEY) && w.row(KEY).Stage === 'due' && JSON.parse(w.row(KEY)['Client view']).items.length === 2, w.row(KEY) && w.row(KEY).Stage);
check('first notice: daily list e-mailed (test inbox)', w.mails.some(m => /Renewal first notices/.test(m)), w.mails);
w.clear(); check('first notice: not sent twice the same day', C.girWaFirstRun_('2026-12-23', new Date()) === 0);
w.props.GIR_FIRST_LAST = ''; w.clear(); check('first notice: not sent again the next day', C.girWaFirstRun_('2026-12-24', new Date()) === 0 && tpl(w).length === 0, tpl(w));

/* 1b. renewals that reach the desk after day 12, and a STOP before the first notice */
{
  const late = (k, ren, extra) => Object.assign(fixture(), { key: k + '|2027-01', policy: k, ren, contact: Object.assign({}, fixture().contact, { mobile: '8685552222' }) }, extra || {});
  const w2 = createWorld({ today: '2026-12-23', fixtures: [late('AP APG 5001', '2027-01-01'), late('AP APG 5002', '2026-12-29')], props: { GIR_WA_NEW: ALLT } });
  const n2 = w2.ctx.girWaFirstRun_('2026-12-23', new Date());
  const tl = w2.sent.filter(x => x.body && x.body.message && x.body.message.type === 'whatsapp_template').map(x => x.body.message.template.name);
  check('picked up at day 9: still gets the first notice', n2 === 1 && tl.join() === 'rrb_renewal_first' && !!w2.row('AP APG 5001|2027-01'), { n2, tl });
  check('picked up at day 6: no first notice (the letter and day 5 carry it)', !w2.row('AP APG 5002|2027-01') || !JSON.parse(w2.row('AP APG 5002|2027-01').Reminders || '{}').first, w2.row('AP APG 5002|2027-01'));
  const w3 = createWorld({ today: '2026-12-23', fixtures: [late('AP APG 5003', '2027-01-04')], props: { GIR_WA_NEW: ALLT } });
  w3.ctx.girSave_('AP APG 5003|2027-01', { Stage: 'due', Reminders: JSON.stringify({ optout: '2026-12-20' }) });
  check('STOP before day 12: no first notice', w3.ctx.girWaFirstRun_('2026-12-23', new Date()) === 0 && !w3.sent.length, w3.sent.length);
}

/* 2. consent and the first-notice answer */
w.clear(); let r = wa({ act: 'brief', tap: 'Yes, update me here' });
check('brief: reads the renewal (stage due, 2 vehicles, registrations)', r.ok && r.stage === 'due' && r.vehicles.length === 2 && r.vehicles[1].reg === 'TCX 99', r);
r = ask('consent', { ack: 'yes' });
check('consent yes: recorded, next is firstchange', r.ok && /firstchange/.test(r.note) && JSON.parse(w.row(KEY).Reminders).consent.yes === true, r);
w.clear(); r = ask('firstchange');
check('first notice: changes question as taps, with duty to disclose', r.sentToChat && /incorrect details can affect a claim/.test(q0().title) && q0().replies.length === 3, qr(w));
w.clear(); r = ask('what');
check('changes list: 10 options incl. Vehicle sold and New address', r.options.length === 10 && r.options.some(o => o.tap === 'Vehicle sold') && r.options.some(o => o.tap === 'New address'));
w.clear(); r = ask('sold');
check('sold: both vehicles by registration with renewal date, plus Not listed', q0().replies.join() === 'PDK 1234,TCX 99,Not listed' && /renews 4 Jan 2027/.test(q0().title), q0());
w.clear(); r = ask('sold', { said: 'I sold the Honda' });
check('typed clear: "I sold the Honda" confirmed back as TCX 99', r.pending && r.pending.reg === 'TCX 99' && /Just to confirm, you have sold or no longer have your 2009 Honda Fit \(TCX 99\)\?/.test(q0().title), r);
w.clear(); r = ask('when');
check('when: this month, last month, Earlier', q0().replies.join() === '📅 December,📅 November,📅 Earlier', q0() && q0().replies);
r = ask('early', { why: 'Sold 2009 Honda Fit (TCX 99) in November 2026' });
check('early answer kept on the renewal for the letter', /Sold 2009 Honda Fit/.test(JSON.parse(w.row(KEY).Reminders).first.answer) && /noted it/.test(r.note), r);

/* 3. the letter goes (staff approval simulated), reminders and the law */
C.girSave_(KEY, { Stage: 'sent', 'Sent at': '2026-12-23', Test: 'Y' });
tick('2026-12-24'); check('day -11: nothing (the first notice went yesterday)', tpl(w).length === 0, tpl(w));
tick('2026-12-25'); check('day -10: nothing', tpl(w).length === 0, tpl(w));
tick('2026-12-28'); check('day -7: rrb_renewal_week, states the law once', tpl(w).join() === 'rrb_renewal_week' && /law gives no grace period/.test(C.GIR_WA_TPL.rrb_renewal_week.body), tpl(w));
tick('2026-12-29'); check('day -6: nothing (day 7 goes once)', tpl(w).length === 0, tpl(w));
tick('2026-12-30'); check('day -5: the desk\'s own reminder (unchanged)', tpl(w).join() === 'rrb_renewal_reminder', tpl(w));
tick('2026-12-31'); check('day -4: nothing', tpl(w).length === 0, tpl(w));
tick('2027-01-01'); check('day -3: nothing (the 3-day reminder is gone)', tpl(w).length === 0, tpl(w));
tick('2027-01-03'); check('day -1: nothing (the 1-day reminder is gone)', tpl(w).length === 0, tpl(w));
tick('2027-01-04'); check('renewal day, unanswered: rrb_renewal_endstoday with the law', tpl(w).join() === 'rrb_renewal_endstoday' && /offence under the Motor Vehicles Insurance/.test(C.GIR_WA_TPL.rrb_renewal_endstoday.body), tpl(w));
tick('2027-01-05'); check('day +1: rrb_renewal_lapsed', tpl(w).join() === 'rrb_renewal_lapsed', tpl(w));
tick('2027-01-06'); check('day +2: nothing more', tpl(w).length === 0, tpl(w));
check('no 30, 14, 3 or 1-day step left in the code', !('rrb_renewal_due' in C.GIR_WA_TPL) && JSON.stringify(C.GIR_WA.REMIND_WIN) === '{"7":5}' && C.GIR_WA.FIRST_AT === 12 && C.GIR.REMIND_AT === 5, { win: C.GIR_WA.REMIND_WIN, first: C.GIR_WA.FIRST_AT });
const fines = Object.keys(C.GIR_WA_TPL).filter(n => /7,?500|10,?000|prison|jail|fined|ban/i.test(C.GIR_WA_TPL[n].body));
check('no template mentions fine amounts, prison, a ban or "fined"', fines.length === 0, fines);
const allNew = ['rrb_renewal_first', 'rrb_renewal_week', 'rrb_renewal_endstoday', 'rrb_renewal_lapsed', 'rrb_payment_received', 'rrb_certificate_ready'];
check('every new template names the underwriter', allNew.every(n => /Guardian General Insurance Limited/.test(C.GIR_WA_TPL[n].body)));
check('every reminder template offers STOP and COMPLAINT', ['rrb_renewal_first', 'rrb_renewal_week', 'rrb_renewal_endstoday', 'rrb_renewal_lapsed'].every(n => /STOP/.test(C.GIR_WA_TPL[n].footer) && /COMPLAINT/.test(C.GIR_WA_TPL[n].footer)));
check('every template button fits WhatsApp (20 characters, 3 at most)', ['DUE', 'FIRST', 'ENDS', 'LAPSED', 'PAID', 'CERT'].every(k => C.GIR_WA[k].length <= 3 && C.GIR_WA[k].every(b => b.length <= 20)));
check('every footer fits WhatsApp (60 characters)', Object.values(C.GIR_WA_TPL).every(t => typeof t.footer !== 'string' || t.footer.length <= 60));

/* 4. step 2 (your cover and the extras) and step 3 (your price), comprehensive: the Doc's wording (25 Dec 2026) */
C.girSave_(KEY, { Stage: 'sent', Reminders: JSON.stringify({ consent: { yes: true } }), 'TP only': '', Premium: JSON.stringify({ total: 4560.5 }) }); w.W.today = '2026-12-21';
w.clear(); r = ask('card');
check('step 2 comes first: "is on comprehensive cover", valued at, three taps', r.ask === 'valcheck' && /Thanks, Alex\. Your 2018 Toyota Axio \(PDK 1234\) is on comprehensive cover\. That looks after other people and your own vehicle too\./.test(q0().title) && /We have it valued at TT\$108,000\. Is that still right\?/.test(q0().title) && q0().replies.join() === 'Yes, keep it,Update the value,Not sure' && /Then ask valcheck with n = 2/.test(r.options[0].then), q0());
w.clear(); r = ask('valcheck', { n: 2 });
check('value check: second vehicle, then the rest of step 2', /Honda Fit/.test(q0().title) && /Then ask cover/.test(r.options[0].then), r.options);
w.clear(); r = ask('cover');
check('windscreen: camera question first (it can change the suggestion)', r.ask === 'wscam' && /camera or sensor behind your rear-view mirror/.test(q0().title) && q0().replies.join() === 'Yes,No,Not sure', q0());
w.clear(); r = ask('wscam', { n: '1', ack: 'no' });
check('windscreen they have (TT$2,500): suggest TT$5,000 for an 8-year-old sedan, Doc taps', r.ask === 'wsoffer' && /Your windscreen cover is TT\$2,500\. For a 2018 Toyota Axio \(PDK 1234\), we suggest about TT\$5,000\./.test(q0().title) && q0().replies.join() === 'Yes, price it,Keep what I have,Tell me more', q0());
w.clear(); r = ask('windscreen', { n: '1', ack: 'yes' });
check('yes: to be priced, told nothing is added, next question in the same call', /Wants windscreen cover of TT\$5,000 for 2018 Toyota Axio/.test(r.note) && /nothing is added until you say yes/.test(q0().title) && r.ask === 'wscam' && JSON.parse(w.row(KEY).Reminders).wa.s2.ws['1'].ans === 'yes', { note: r.note, ask: r.ask });
w.clear(); r = ask('wscam', { n: '2', ack: 'not sure' });
check('none yet, 17 years old, "Not sure" stays the age amount (TT$3,500): add windscreen, Doc wording', r.ask === 'wsoffer' && /Would you like to add windscreen cover\? We recommend it\./.test(q0().title) && /we suggest about TT\$3,500/.test(q0().title) && q0().replies.join() === 'Yes, get my price,Tell me more,Not this year', q0());
w.clear(); r = ask('wsmore', { n: '2' });
check('Tell me more, comprehensive: all glass, no excess, NCD kept', /It covers all the glass/.test(q0().title) && q0().replies.join() === 'Yes, get my price,Not this year', q0());
w.clear(); r = ask('windscreen', { n: '2', ack: 'no' });
check('Motor Assist (comprehensive wording, free if they qualify), two taps', r.ask === 'assistq' && /It\u2019s free if you qualify/.test(q0().title) && q0().replies.join() === 'Yes, check for me,Not this year' && !/877|4445|tow/i.test(q0().title), q0());
w.clear(); r = ask('assist', { ack: 'yes' });
check('step 2 done with the price in: straight to step 3, the price card', r.ask === 'card' && /Wants Motor Assist/.test(r.note), r.ask);
const cardT = q0().title;
check('price card: last year, this year, each extra, one total tax included, renews, underwriter, Doc taps', /Alex, your renewal is ready\./.test(cardT) && /Vehicle: 2018 Toyota Axio/.test(cardT) && /Last year: TT\$4,200\.00/.test(cardT) && /This year: TT\$4,560\.50/.test(cardT) && /Windscreen, TT\$5,000 cover \(PDK 1234\): being priced/.test(cardT) && /Motor Assist: being priced/.test(cardT) && /Total to pay: TT\$4,560\.50, tax included/.test(cardT) && /still pricing your extras/.test(cardT) && /Nothing renews without your yes/.test(cardT) && /Underwritten by Guardian General/.test(cardT) && q0().replies.join() === 'Yes, renew it,Change something,Speak to my agent', cardT);
C.girSave_(KEY, { Extras: 'PDK 1234 windscreen=689; assist=free' }); w.clear(); r = ask('card');
check('extras priced: each shown, added to the one total', /Windscreen, TT\$5,000 cover \(PDK 1234\): TT\$689\.00/.test(q0().title) && /Motor Assist: free/.test(q0().title) && /Total to pay: TT\$5,249\.50, tax included/.test(q0().title) && !/still pricing/.test(q0().title) && /Ask pay/.test(r.options[0].then), q0().title);
w.clear(); r = ask('cover');
check('each extra offered once: step 2 asks nothing again', r.ask === 'card', r.ask);
{ const keepP = w.row(KEY).Premium, cv = JSON.parse(w.row(KEY)['Client view']);
  C.girSave_(KEY, { Premium: '', 'Client view': JSON.stringify(Object.assign({}, cv, { total: 4000, tax: 0 })) }); w.clear(); r = ask('card');
  check('total not known to include tax: price held back, team asked first, no pay step', r.held === 'tax' && /confirming your final total/.test(r.note) && !qr(w).length, r.note);
  C.girSave_(KEY, { 'Client view': JSON.stringify(Object.assign({}, cv, { total: 4240, tax: 240 })) }); w.clear(); r = ask('card');
  check('a notice that states its tax: price shown', /This year: TT\$4,240\.00/.test(q0().title), q0().title);
  C.girSave_(KEY, { Premium: keepP, 'Client view': JSON.stringify(cv) }); }
w.clear(); r = ask('pay');
check('step 4: online first, policy number, amount, the Doc steps; Pay online now sends the link, then "did it go through"', /The fastest way to pay is online, straight to Guardian General/.test(q0().title) && /Policy number: AP APG 1234/.test(q0().title) && /Amount: TT\$5,249\.50/.test(q0().title) && /Choose Trinidad and Tobago, then \*Make a Custom Payment\*, then motor/.test(q0().title) && q0().replies.join() === 'Pay online now,Other ways to pay,Speak to my agent' && r.options[0].then.includes(C.GIR.PAY.ONLINE) && /ask paidonline/.test(r.options[0].then), q0());
w.clear(); r = ask('payother');
check('other ways: five, as a list; bank details with the policy as reference; no card number in chat', r.options.length === 5 && q0().replies.join() === 'Bank transfer,At the branch,Agent collects,Card by phone,I\u2019ll pay later' && /Test Bank, account 000-000 · Reference: AP APG 1234/.test(r.options[0].then) && /No one types a card number in the chat/.test(q0().title), q0());
w.clear(); r = ask('paywhen');
check('pay by when (not online): taps carry a date before the renewal', r.options.every(o => /^\d{4}-\d{2}-\d{2}$/.test(o.day) && o.day < REN), r.options);
r = wa({ act: 'ai', decision: 'approve', values: '1=108000;2=29700', pay: 'transfer', payWhen: r.options[0].day, delivery: 'copy' });
const ans = JSON.parse(w.row(KEY)['Client answer'] || '{}');
check('Renewal answer: approve taken, bank transfer recorded', r.ok && ans.pay && ans.pay.how === 'transfer', { r, pay: ans.pay });
check('Renewal answer: when they will pay is on the note', /Will pay by bank transfer/.test(ans.comment || ''), ans.comment);
w.clear(); r = ask('proof');
check('proof of payment kept for bank transfer: Send proof now / later', q0().replies.join() === '📎 Send proof now,⏰ I\'ll send it later', q0());
r = ask('proofin');
check('proof received: logged, client told it will be checked', /We have your proof of payment/.test(r.note) && w.logs.some(l => /proof of payment received/.test(l)), r);

/* 5. paid: receipt, then the one offer, then the certificate */
C.girSave_(KEY, { Paid: C.gcmWhen_(new Date()) + ' · Pawan · RCPT-1', Stage: 'approved' }); w.W.today = C.gcmYmd_(new Date());
tick(w.W.today); check('payment recorded: rrb_payment_received sent', tpl(w).join() === 'rrb_payment_received', tpl(w));
w.clear(); r = ask('xsell');
check('offer after payment: the household\'s first gap (home)', r.offer === 'home' && /Is your home covered too\?/.test(q0().title), r);
w.clear(); r = ask('xsell');
check('offer: only once a renewal', /already made/.test(r.note), r);
w.clear(); r = ask('xsellyes');
check('Get a quote: Opportunity (test mode, not written) and handover to the agent', /Opportunity not created \(test mode\)/.test(comments(w).join()) && /Jordan will reply here shortly/.test(r.note), { r, c: comments(w) });
C.girSave_(KEY, { Stage: 'confirmed', 'GG reply': JSON.stringify({ at: C.gcmWhen_(new Date()), ready: true }) });
tick(w.W.today); check('documents issued: rrb_certificate_ready (copy chosen)', tpl(w).join() === 'rrb_certificate_ready', tpl(w));

/* 6. third party only, in writing; then step 2 for third party */
C.girSave_(KEY, { Stage: 'sent', Paid: '', 'TP only': 'TCX 99=2100', Extras: '', Reminders: JSON.stringify({ consent: { yes: true } }) }); Object.keys(w.cache).forEach(k => delete w.cache[k]);
w.clear(); r = ask('card');
check('TP only: warning comes before the card', r.ask === 'tponly' && /third party cover only/.test(q0().title) && q0().replies.join() === 'Accept third party,Ask about options,Speak to my agent', q0());
w.clear(); r = ask('card', { ack: 'Accept third party' });
check('TP only accepted: confirmed in writing, then step 2', /Confirmed in writing/.test(texts(w).join()) && /Ask cover/.test(r.note) && w.logs.some(l => /in writing/.test(l)), { t: texts(w), n: r.note });
w.clear(); r = ask('cover');
check('step 2: value check only for the vehicle still comprehensive', r.ask === 'valcheck' && /Axio/.test(q0().title) && !/Honda/.test(q0().title) && /Then ask cover/.test(r.options[0].then), q0().title);
w.clear(); r = ask('cover');
check('third party: what it covers, what it doesn\'t, Doc taps', r.ask === 'tpcover' && /Your 2009 Honda Fit \(TCX 99\) is on third party cover\. If you cause an accident, it looks after the other person\u2019s injuries and property/.test(q0().title) && /It does not pay to fix or replace your own vehicle\. That part stays with you\./.test(q0().title) && q0().replies.join() === 'I understand,See my limits,Ask about more cover' && /handover/.test(r.options[2].then), q0());
w.clear(); r = ask('limits');
check('See my limits: Guardian General\'s standard figures, said to be standard, two taps', /Injury: up to \$2 million for one person and \$4 million for one accident/.test(q0().title) && /Property: up to \$1 million for one claim and \$2\.5 million for one accident/.test(q0().title) && /standard limits\. Your schedule shows yours/.test(q0().title) && q0().replies.join() === 'I understand,Ask about more cover', q0());
C.girSave_(KEY, { 'TP limits': 'Injury: up to $3 million for one person.' }); w.clear(); r = ask('limits');
check('See my limits: the client\'s own schedule when the team has typed it', /\$3 million/.test(q0().title) && !/standard/.test(q0().title), q0().title);
C.girSave_(KEY, { 'TP limits': '' });

/* 7. typed answers */
w.clear(); r = ask('pay', { said: 'erm whatever is easiest' });
check('typed unclear once: asked again in fewer words, same taps', r.sentToChat && /Please tap one of these/.test(q0().title) && !r.handover, r);
w.clear(); r = ask('pay', { said: 'banana' });
check('typed unclear twice: handed to a person', r.handover === true && /handover/.test(r.note), r);
w.clear(); r = ask('payother');
w.clear(); r = ask('payother', { said: 'I will do a bank transfer' });
check('typed clear after a fresh ask: confirmed back (bank transfer)', r.pending && /Bank transfer/.test(r.pending.tap), r);
w.clear(); r = ask('lower', { said: 'can I raise my excess' });
check('typed: "raise my excess" read as Raise my excess', r.pending && r.pending.tap === 'Raise my excess', r.pending);

/* 8. handover, complaint, STOP, consent no */
w.clear(); r = ask('handover', { why: 'Speak to someone' });
check('handover: agent named to the client, facts in a comment, nothing assigned in test', /Jordan will reply here shortly/.test(r.note) && /TEST: would go to Jordan Agent/.test(comments(w).join()) && !w.sent.some(s => /assignee/.test(s.url)), { r, c: comments(w) });
w.clear(); r = ask('complaint', { why: 'Nobody called me back' });
check('complaint: branch manager named, Ombudsman named, e-mail and comment', /Ombudsman/.test(r.note) && w.mails.some(m => /Complaint on WhatsApp/.test(m)) && /COMPLAINT/.test(comments(w).join()), { r, m: w.mails });
r = ask('stop');
check('STOP: recorded', !!JSON.parse(w.row(KEY).Reminders).optout, w.row(KEY).Reminders);
C.girSave_(KEY, { Stage: 'sent', 'Sent at': '2026-12-15' });
tick('2026-12-28'); check('after STOP: no reminder goes', tpl(w).length === 0, tpl(w));
C.girSave_(KEY, { Reminders: JSON.stringify({}) });
w.clear(); r = ask('consent', { ack: 'no' });
check('consent no: no WhatsApp, holder to phone or e-mail', /phone or e-mail/.test(r.note) && !!JSON.parse(w.row(KEY).Reminders).optout, r);
tick('2026-12-28'); check('after a no: no day 7 reminder goes', tpl(w).length === 0, tpl(w));
C.girSave_(KEY, { Reminders: JSON.stringify({}) });
tick('2026-12-28'); check('no consent given yet: no day 7 reminder goes', tpl(w).filter(t => t !== 'rrb_renewal_reminder').length === 0, tpl(w));


/* 9. card asks consent when never asked */
w.clear(); r = ask('card');
check('card asks consent first when never asked', r.ask === 'consent' && /May we send you updates/.test(q0().title), r.ask);

/* 10. more cases */
C.girSave_(KEY, { Stage: 'sent', Reminders: JSON.stringify({ consent: { yes: true } }) });
Object.keys(w.cache).forEach(k => delete w.cache[k]); w.clear(); ask('pay'); ask('pay');
check('desk fires the same question twice: client sees it once', qr(w).length === 1, qr(w).length);
w.clear(); r = ask('what', { said: 'we moved house to Couva' });
check('typed: "we moved house" read as New address and confirmed back', /New address/.test(q0().title + JSON.stringify(q0().replies)), q0());
w.clear(); r = ask('what', { said: 'I sold the Honda last week' });
check('typed: "I sold the Honda" read as Vehicle sold', /Vehicle sold/.test(q0().title + JSON.stringify(q0().replies)), q0());
w.props.GIR_CLIENT_EMAIL = 'on'; C.girSave_(KEY, { Stage: 'sent', 'Sent at': '2026-12-15', 'Sent to': 'client@example.com', Reminders: JSON.stringify({ consent: { yes: true }, optout: '2026-12-20' }) });
tick('2026-12-30');
check('after STOP, the day -5 reminder goes by e-mail, not WhatsApp', tpl(w).length === 0 && w.mails.some(m => /Reminder: your renewal/.test(m)), { t: tpl(w), m: w.mails });

/* 11. windscreen amounts by car and age (the motor-renewals channel's table), never below last year */
{
  const C2 = C.girWaCover_(), veh = (label, ws) => ({ n: 1, x: { kind: 'vehicle', label, ws: ws || 0 } });
  const sg = (label, st2, ws) => C.girWaWsSuggest_(veh(label, ws), C2, st2 || {});
  check('European or luxury: top amount, no camera question', sg('2019 BMW X3 (PBX 1), Private Comprehensive').suggested === 10000);
  check('SUV under 5 years: TT$10,000', sg('2023 Toyota RAV4 (PDA 1)', { cam: 'no' }).suggested === 10000);
  check('SUV 5 to 10 years: TT$7,500', sg('2019 Honda CR-V (PDA 2)', { cam: 'no' }).suggested === 7500);
  check('car over 10 years, no camera: TT$3,500', sg('2012 Nissan Tiida (PDA 3)', { cam: 'no' }).suggested === 3500);
  check('camera or sensor: TT$10,000', sg('2012 Nissan Tiida (PDA 3)', { cam: 'yes' }).suggested === 10000);
  check('"Not sure" counts as yes under 5 years, not over', sg('2023 Toyota Yaris (PDA 4)', { cam: 'unsure' }).suggested === 10000 && sg('2012 Nissan Tiida (PDA 3)', { cam: 'unsure' }).suggested === 3500);
  check('camera question asked when it can change the amount', sg('2012 Nissan Tiida (PDA 3)').ask === 'wscam');
  check('model not in the lists: ask car or SUV', sg('2015 Zotye Z100 (PDA 5)').ask === 'wsbody' && sg('2015 Zotye Z100 (PDA 5)', { body: 'suv', cam: 'no' }).suggested === 5000);
  check('never less than last year: TT$8,000 last year, table TT$5,000: no offer', sg('2019 Toyota Axio (PDA 6)', { cam: 'no' }, 8000).skip === true);
  check('last year below the table: suggest the table', sg('2019 Toyota Axio (PDA 6)', { cam: 'no' }, 2500).suggested === 5000);
  const tp = C2.tp;
  check('third party windscreen: front and back glass only, Tell me more has Pick another amount', /front and back glass/.test(tp.wsNone) && tp.wsMoreTaps.join() === 'Yes, get my price,Pick another amount,Not this year' && !/excess|no claim/i.test(tp.wsMore + tp.wsNone));
  check('left out of client wording: Motor Assist services list, 877-4445, unconfirmed third party glass answers', !/877|4445|towing|tow |flat tyre|battery|fuel|locked/i.test(JSON.stringify(C2.comp) + JSON.stringify(C2.tp)));
  const labels = [].concat(C2.comp.valueTaps, C2.comp.wsHaveTaps, C2.comp.wsNoneTaps, C2.comp.wsMoreTaps, C2.tp.coverTaps, C2.tp.limitsTaps, C2.tp.wsMoreTaps, C2.assistTaps, C2.cameraTaps, C2.bodyTaps,
    C.GIR_WA_ASK.CARD, C.GIR_WA_ASK.PAY, C.GIR_WA_ASK.HELP, C.GIR_WA_ASK.LATER, C.GIR_WA_ASK.FIXED.payother[1], C.GIR_WA_ASK.FIXED.paidonline[1], C.GIR_WA_ASK.FIXED.cert[1], C.GIR_WA.PAIDQ);
  check('every tap fits WhatsApp (20 characters)', labels.every(t => [...t].length <= 20), labels.filter(t => [...t].length > 20));
}

/* 11b. a yes with no amount yet never records TT$0 (25 Dec 2026, found building the phone tests) */
{ const keepR = w.row(KEY).Reminders, rr = JSON.parse(keepR); rr.wa = rr.wa || {}; rr.wa.s2 = { val: true, tp: true, ws: { 1: { cam: 'no' } } };
  C.girSave_(KEY, { Reminders: JSON.stringify(Object.assign({}, rr, { wa: Object.assign({}, rr.wa, { s2: { ws: { 9: {} } } }) })) });
  w.clear(); r = ask('windscreen', { n: '1', ack: 'yes, amount 0' });
  const s2b = JSON.parse(w.row(KEY).Reminders).wa.s2.ws['1'] || {};
  check('windscreen yes with no amount: not recorded, offered again, no TT$0 anywhere', s2b.ans !== 'yes' && !/TT\$0\b/.test(JSON.stringify(w.sent)) && !/TT\$0 /.test(r.note || ''), { s2b, note: r.note });
  C.girSave_(KEY, { Reminders: keepR }); }
{ const keepR = w.row(KEY).Reminders, rr = JSON.parse(keepR); rr.wa = Object.assign({}, rr.wa, { s2: { val: true, tp: true, ws: { 1: { cam: 'no' }, 2: { cam: 'no' } } } });
  C.girSave_(KEY, { Reminders: JSON.stringify(rr), Extras: '' });
  w.clear(); ask('windscreen', { n: '1', ack: 'yes' }); const t1 = (qr(w)[0] || {}).title || '';
  w.clear(); ask('assist', { ack: 'yes' }); const t2 = (qr(w)[0] || {}).title || '';
  check('"nothing is added until you say yes" is said once a renewal, not after each extra', /nothing is added until you say yes/.test(t1) && !/nothing is added until you say yes/.test(t2), { t1: t1.slice(0, 120), t2: t2.slice(0, 120) });
  C.girSave_(KEY, { Reminders: keepR }); }

/* 12. steps 4 to 6: did it go through, help, pay later, certificate; Paid only when confirmed */
{
  const R = Object.assign(fixture(), {});
  C.girSave_(KEY, { Stage: 'confirmed', Paid: '', 'TP only': '', Extras: '', Premium: JSON.stringify({ total: 4560.5 }), 'Client answer': JSON.stringify({ pay: { how: 'online', on: '2026-12-21' } }), Reminders: JSON.stringify({ consent: { yes: true } }) });
  Object.keys(w.cache).forEach(k => delete w.cache[k]); w.props.GIR_WA_NEW = ALLT + ',rrb_renewal_premium_online'; w.clear();
  C.girWaPremium_(w.row(KEY), R, 4560.5);
  const tm = w.sent.filter(x => x.body && x.body.message && x.body.message.type === 'whatsapp_template').map(x => x.body.message.template)[0] || {};
  check('confirmed premium, the link and the Doc steps in one message, with "did it go through" taps', tm.name === 'rrb_renewal_premium_online' && JSON.stringify(tm).includes(C.GIR.PAY.ONLINE) && /Choose Trinidad and Tobago, then \*Make a Custom Payment\*, then motor/.test(C.GIR_WA_TPL.rrb_renewal_premium_online.body) && JSON.stringify(tm).includes('Yes, it went through'), tm.name);
  w.props.GIR_WA_NEW = ALLT; w.clear(); C.girWaPremium_(w.row(KEY), R, 4560.5);
  const tm2 = w.sent.filter(x => x.body && x.body.message && x.body.message.type === 'whatsapp_template').map(x => x.body.message.template)[0] || {};
  check('until that template is approved, the approved premium message carries the link', tm2.name === 'rrb_renewal_premium' && JSON.stringify(tm2).includes(C.GIR.PAY.ONLINE), tm2.name);
  w.props.GIR_WA_NEW = ALLT + ',rrb_renewal_premium_online';
  w.clear(); r = ask('paidonline');
  check('step 5: "Did your payment go through?" with the Doc taps', /Did your payment go through\?/.test(q0().title) && q0().replies.join() === 'Yes, it went through,No, I need help,I\u2019ll pay later', q0());
  w.clear(); r = ask('paidonline', { ack: 'yes' });
  const remY = JSON.parse(w.row(KEY).Reminders);
  check('yes: Doc reply, no receipt, then the certificate question', /You don\u2019t need to send a receipt\. We\u2019ll confirm it with Guardian General/.test(r.note) && /ask cert/.test(r.note), r.note);
  check('their yes is not a confirmed payment: Paid empty, a confirm task (test: logged), payment chase gives way', !w.row(KEY).Paid && remY.wa.paidSaid && remY.pay && remY.pay.said === 'online' && w.logs.some(l => /TEST: would create the confirm task/.test(l)), remY.pay);
  w.clear(); r = ask('cert');
  check('step 6: certificate, three taps', /Last one\. How would you like your certificate\?/.test(q0().title) && q0().replies.join() === 'Send it here,Deliver it to me,Collect at branch', q0());
  r = ask('cert', { ack: 'here' });
  check('certificate choice kept on their answer, then the permit check', JSON.parse(w.row(KEY)['Client answer']).delivery.how === 'copy' && /permit/i.test(r.note), r.note);
  tick('2026-12-26');
  check('no receipt or certificate message on their word alone', !tpl(w).some(t => /payment_received|certificate_ready/.test(t)), tpl(w));
  w.clear(); C.girWaToday_(w.row(KEY), R);
  check('renewal-day note: we are confirming their payment', /confirming your payment with Guardian General/.test(JSON.stringify(w.sent)), '');
  C.girSave_(KEY, { Reminders: JSON.stringify({ consent: { yes: true } }) });
  w.clear(); r = ask('paidonline', { ack: 'no' });
  check('no: the help list', /Ask payhelp/.test(r.note), r.note);
  w.clear(); r = ask('payhelp');
  check('help list: six, as a list, Doc answers', q0().replies.join() === 'No code came,Can\u2019t find my policy,Card didn\u2019t work,Page wouldn\u2019t open,Pay another way,Please call me' && /junk mail/.test(r.options[0].then) && /Your policy number is AP APG 1234/.test(r.options[1].then) && /check with the bank that nothing was taken/.test(r.options[2].then) && r.options[3].then.includes(C.GIR.PAY.ONLINE) && /payother/.test(r.options[4].then) && /Jordan will call you/.test(r.options[5].then), r.options.map(o => o.then.slice(0, 40)));
  w.clear(); r = ask('payhelp');
  check('help needed twice: a person takes over', r.handover === true && /twice/.test(r.note), r.note);
  w.clear(); r = ask('paidonline', { ack: 'later' });
  check('I\u2019ll pay later: when to remind', /Ask paylater/.test(r.note), r.note);
  w.clear(); r = ask('paylater');
  check('pay later: Tomorrow, In 2 days, Speak to my agent; cover end date stated', /Your cover ends on 4 Jan 2027 if it isn\u2019t renewed/.test(q0().title) && q0().replies.join() === 'Tomorrow,In 2 days,Speak to my agent', q0());
  w.W.today = '2026-12-21'; r = ask('paylater', { ack: 'tomorrow' });
  const onL = JSON.parse(w.row(KEY).Reminders).wa.payLater.on;
  check('pay later: reminder day kept', onL === '2026-12-22' && /remind you here on 22 Dec 2026/.test(r.note), { onL, n: r.note });
  tick('2026-12-22');
  check('on that day: the price and the link once more', tpl(w).join() === 'rrb_renewal_premium_online', tpl(w));
  tick('2026-12-23');
  check('and only once', !tpl(w).includes('rrb_renewal_premium_online'), tpl(w));
  C.girSave_(KEY, { Stage: 'sent', 'Client answer': '', Reminders: JSON.stringify({ consent: { yes: true } }) }); w.clear(); r = ask('lower');
  check('comprehensive: the change list keeps excess, value and third party', r.options.length === 9, r.options.map(o => o.tap));
  C.girSave_(KEY, { Reminders: JSON.stringify({ consent: { yes: true }, wa: { tp: { choice: 'Accept third party', vehicles: [1, 2] } } }) }); w.clear(); r = ask('lower');
  check('third party: no excess, value or third party options', r.options.length === 6 && !r.options.some(o => /excess|value|Third party only/i.test(o.tap)), r.options.map(o => o.tap));
  w.clear(); r = ask('cover');
  check('all third party: no value check, straight to what third party covers', r.ask === 'tpcover', r.ask);
  w.clear(); r = ask('wscam', { n: '1', ack: 'no' });
  w.clear(); r = ask('windscreen', { n: '1', ack: 'keep' });
  w.clear(); r = ask('wscam', { n: '2', ack: 'no' });
  check('third party windscreen: "two things you can add", front and back glass, Doc taps', r.ask === 'wsoffer' && /There are two things you can add\. The first is windscreen/.test(q0().title) && /front and back glass/.test(q0().title) && q0().replies.join() === 'Yes, get my price,Tell me more,Not this year', q0());
  w.clear(); r = ask('wsamount', { n: '2' });
  check('Pick another amount: TT$1,500 to TT$10,000, or Not this year', q0().replies.join() === 'TT$1,500,TT$3,500,TT$5,000,TT$7,500,TT$10,000,Not this year', q0().replies);
  w.clear(); r = ask('windscreen', { n: '2', ack: 'amount 1500' });
  check('a picked amount is priced at that amount', /Wants windscreen cover of TT\$1,500 for 2009 Honda Fit/.test(r.note) && r.ask === 'assistq' && /The second is roadside assistance/.test(q0().title) && !/free/.test(q0().title), { n: r.note, a: r.ask });
}

const pass = results.filter(x => x[0] === 'PASS').length;
results.forEach(x => console.log(x[0] + '  ' + x[1] + (x[2] ? '  ← ' + x[2] : '')));
console.log('\n' + pass + ' of ' + results.length + ' passed');
process.exit(pass === results.length ? 0 : 1);
