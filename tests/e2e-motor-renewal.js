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
const w = createWorld({ today: '2026-12-23', fixtures: [fixture()].concat(others), props: { GIR_WA_NEW: ALLT, GIR_WA_XSELL: 'on', GIR_BANK_DETAILS: 'Test Bank, account 000-000', GIR_WA_FIRST_AT: '12' },   // this timeline keeps the 25 Dec days; 14 is checked in section 9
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
tick('2026-12-28'); check('day -7: rrb_renewal_week waits while the $10,000 fine is open (GIR_FINE_LINE off)', tpl(w).length === 0, tpl(w));
w.props.GIR_FINE_LINE = 'on';
tick('2026-12-28'); check('day -7, GIR_FINE_LINE on: rrb_renewal_week, three variables as submitted', tpl(w).join() === 'rrb_renewal_week' && w.sent.filter(s => s.body && s.body.message && s.body.message.template && s.body.message.template.name === 'rrb_renewal_week')[0].body.message.template.components[0].parameters.length === 3, tpl(w));
delete w.props.GIR_FINE_LINE;
tick('2026-12-29'); check('day -6: nothing (day 7 goes once)', tpl(w).length === 0, tpl(w));
tick('2026-12-30'); check('day -5: the desk\'s own reminder (unchanged)', tpl(w).join() === 'rrb_renewal_reminder', tpl(w));
tick('2026-12-31'); check('day -4: nothing', tpl(w).length === 0, tpl(w));
tick('2027-01-01'); check('day -3: nothing (the 3-day reminder is gone)', tpl(w).length === 0, tpl(w));
tick('2027-01-03'); check('day -1: nothing (the 1-day reminder is gone)', tpl(w).length === 0, tpl(w));
tick('2027-01-04'); check('renewal day, unanswered: rrb_renewal_endstoday with the law', tpl(w).join() === 'rrb_renewal_endstoday' && /offence under the Motor Vehicles Insurance/.test(C.GIR_WA_TPL.rrb_renewal_endstoday.body), tpl(w));
tick('2027-01-05'); check('day +1: rrb_renewal_lapsed', tpl(w).join() === 'rrb_renewal_lapsed', tpl(w));
tick('2027-01-06'); check('day +2: nothing more', tpl(w).length === 0, tpl(w));
check('no 30, 14, 3 or 1-day step left in the code', !('rrb_renewal_due' in C.GIR_WA_TPL) && JSON.stringify(C.GIR_WA.REMIND_WIN) === '{"7":5}' && C.GIR_WA.FIRST_AT === 14 && C.GIR_SET.GIR_WA_FIRST_AT === '14' && C.GIR.REMIND_AT === 5, { win: C.GIR_WA.REMIND_WIN, first: C.GIR_WA.FIRST_AT });
const fines = Object.keys(C.GIR_WA_TPL).filter(n => /7,?500|10,?000|prison|jail|fined|ban/i.test(C.GIR_WA_TPL[n].body));
check('only rrb_renewal_week (as submitted) names a fine, and it waits for GIR_FINE_LINE', fines.join() === 'rrb_renewal_week' && C.GIR_SET.GIR_FINE_LINE === 'off', fines);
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

/* ══ 13 to 22: THE 30 DECEMBER 2026 BUILD, switched off (made-up client, made-up policies; nothing leaves this machine) ══ */
const mk = (o) => {
  const W2 = createWorld(Object.assign({ today: '2026-12-21', fixtures: [fixture()], props: { GIR_WA_NEW: ALLT + ',rrb_renewal_late,rrb_certificate_incar,rrb_certificate_incar_car,rrb_motor_renewal_review' } }, o || {}));
  Object.assign(W2.props, (o && o.more) || {});
  const C2 = W2.ctx, S2 = C2.girRateSig_(KEY);
  const a = (q, more) => C2.girWa_(Object.assign({ key: KEY, sig: S2, phone: PH, act: 'ask', ask: q }, more || {}));
  const first = () => { C2.girWaFirstRun_('2026-12-21', new Date()); W2.props.GIR_FIRST_LAST = ''; a('consent', { ack: 'yes' }); W2.clear(); };
  const rem = () => JSON.parse(W2.row(KEY).Reminders || '{}');
  const setRem = f => { const x = rem(); f(x); C2.girSave_(KEY, { Reminders: JSON.stringify(x) }); };
  const clr = () => { Object.keys(W2.cache).forEach(k => delete W2.cache[k]); W2.clear(); };
  return { W2, C2, a, first, rem, setRem, clr, q: () => (qr(W2)[0] || { title: '', replies: [] }), t: () => tpl(W2), x: () => texts(W2) };
};

/* 13. every new switch is off, and the new defaults are the 30 Dec timing */
{
  const { W2, C2, a, first, q, t } = mk();
  const S = C2.GIR_SET;
  check('switches off by default: new look, average, lost client, CRMS, Pawan, payment first, online confirmation, week fine', S.GIR_WA_LOOK === 'v1' && S.GIR_WA_AVERAGE === 'off' && S.GIR_WA_LOST === 'off' && S.GIR_CRMS_AUTO === 'off' && S.GIR_CRMS_READ === 'off' && S.GIR_PAWAN === 'off' && S.GIR_PAWAN_COUNTS === 'off' && S.GIR_PAY_FIRST === 'off' && S.GIR_PAY_CONFIRM === 'off' && S.GIR_FINE_LINE === 'off' && S.GIR_ONLY_POLICIES === '');
  check('new defaults: first notice 14 days, premium by day 10, late message day 7, follow-up after 2 working days, rating on WhatsApp', C2.girFirstAt_() === 14 && C2.girLetterBy_() === 10 && S.GIR_WA_LATE7 === 'on' && C2.girPayFollowWd_() === 2 && S.GIR_RATE_VIA === 'auto');
  check('defaults kept for the open questions: 10% lower value, no certificate fields', C2.girSuggestPct_() === 10 && S.GIR_CERT_FIELDS === '' && S.GIR_HOLD_NO_CONSENT === 'on');
  W2.clear(); check('day -15: no first notice', C2.girWaFirstRun_('2026-12-20', new Date()) === 0 && t().length === 0, t());
  W2.props.GIR_FIRST_LAST = ''; W2.clear(); const n = C2.girWaFirstRun_('2026-12-21', new Date());
  check('day -14: first notice, rrb_renewal_first, as submitted in respond.io', n === 1 && t().join() === 'rrb_renewal_first' && /This is our new motor renewal desk at the Ricky Rampersad Branch\./.test(C2.GIR_WA_TPL.rrb_renewal_first.body) && !/\b12\b|\b14\b/.test(C2.GIR_WA_TPL.rrb_renewal_first.body), { n, t: t() });
  check('the first notice log says 14 days', W2.logs.some(l => /first notice \(14 days\)/.test(l)), W2.logs);
  check('late pickups still reach day 8 (FIRST_FROM), so day 14 widens the window', C2.GIR_WA.FIRST_FROM === 8);
  a('consent', { ack: 'yes' }); W2.clear(); a('firstchange');
  check('new look off: today\'s first question, no progress bar', /Has anything changed since last year/.test(q().title) && !/🚗⬜|of 6/.test(q().title) && q().replies.join() === 'Nothing has changed,Something changed,Speak to my agent', q());
  const r1 = a('early', { why: 'Nothing has changed.' });
  check('new look off: no policy review step', /Ask cover/.test(r1.note) && !/review/.test(r1.note), r1.note);
  check('switch off: no CRMS e-mail at the end of step 2', !W2.mails.some(m => /Quote Request/i.test(m)));
  check('templates as submitted: rrb_renewal_week has 3 variables and its own buttons; rrb_motor_renewal_review has Review my renewal', (C2.GIR_WA_TPL.rrb_renewal_week.body.match(/\{\{\d\}\}/g) || []).length === 3 && C2.GIR_WA.WEEK.join() === 'Yes, renew it,Something changed,Speak to my agent' && C2.GIR_WA.REVIEW.join() === 'Review my renewal,Speak to my agent');
  check('rrb_motor_invite (marketing) is not used', !('rrb_motor_invite' in C2.GIR_WA_TPL));
  const tr = C2.girWa_({ key: KEY, sig: C2.girRateSig_(KEY), phone: PH, act: 'tap', tap: 'Review my renewal' });
  check('a tap on Review my renewal opens the renewal card', tr.route === 'card', tr);
}

/* 14. the go-live list: once live, only listed policies are contacted; empty means nobody */
{
  const { W2, C2, first, t } = mk();
  first();
  const st = W2.row(KEY), r = { key: KEY, policy: 'AP APG 1234', client: 'Test Client', ren: REN };
  check('test mode: the list does not apply', C2.girAllowed_(st, r) === true);
  W2.props.GIR_LIVE = 'on';
  check('live, list empty: nobody is contacted', C2.girAllowed_(st, r) === false);
  W2.clear(); const s1 = C2.girWaSend_(st, r, 'rrb_renewal_reminder', ['A', 'B']);
  check('live, not listed: no WhatsApp, logged why', !s1.ok && s1.skipped === 'not on the go-live list' && t().length === 0 && W2.logs.some(l => /GIR_ONLY_POLICIES/.test(l)), s1);
  const srcG = require('fs').readFileSync(require('path').join(__dirname, '..', 'apps-script', 'GIRenewals.gs'), 'utf8');
  check('live, not listed: no client e-mail either (girClientNote_ checks the list first)', /function girClientNote_\(st, r, subject, body\) \{\n  if \(!girAllowed_\(st, r\)\)/.test(srcG));
  W2.props.GIR_ONLY_POLICIES = 'AP APG 9999, ap-apg-1234';
  check('live, listed (spacing and case do not matter): contacted', C2.girAllowed_(st, r) === true);
  W2.props.GIR_ONLY_POLICIES = 'all'; check('"all" means everyone', C2.girAllowed_(st, r) === true);
}

/* 15. a reminder waits for the client's yes to WhatsApp */
{
  const { W2, C2, t } = mk();
  C2.girWaFirstRun_('2026-12-21', new Date());   // no answer to the first notice: no consent
  const st = W2.row(KEY), r = { key: KEY, policy: 'AP APG 1234', client: 'Test Client', ren: REN };
  W2.clear(); const s1 = C2.girWaSend_(st, r, 'rrb_renewal_reminder', ['A', 'B']);
  check('no yes to WhatsApp: the reminder is held', !s1.ok && s1.skipped === 'no consent yet' && t().length === 0, s1);
  W2.clear(); const s2 = C2.girWaSend_(st, r, 'rrb_renewal_comp', ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I']);
  check('the letter itself is not a reminder: it goes', s2.ok && t().join() === 'rrb_renewal_comp', s2);
}

/* 16. the new chat (GIR_WA_LOOK = v2): look, review, value, windscreen, Motor Assist, the card */
{
  const { W2, C2, a, first, q, t, x, clr, rem } = mk({ more: { GIR_WA_LOOK: 'v2' } });
  first();
  a('firstchange');
  check('new look: progress bar with the vehicle, "1 of 6", the branch\'s assistant, warmer words', /🚗 _Any changes_\n🟧🚗⬜⬜⬜⬜⬜⬜⬜⬜ 1 of 6/.test(q().title) && /I\u2019m the branch\u2019s motor renewal assistant/.test(q().title) && q().replies.join() === '✅ Nothing changed,📝 Something changed,🙋 Speak to my agent', q().title.slice(0, 160));
  clr(); const who = a('firstchange', { said: 'am I talking to a bot?' });
  check('asked who it is: it says it is the branch\'s assistant', x().some(s => /motor renewal assistant, not a person/.test(s)) && /again/.test(who.note), { x: x(), n: who.note });
  const e = a('early', { why: 'Nothing has changed.' });
  check('nothing changed: the optional policy review comes next', /Ask review/.test(e.note), e.note);
  clr(); a('review');
  check('policy review: three taps, skip allowed', q().replies.join() === '📘 My key benefits,💰 Why value matters,⏭️ Skip for now' && /you can skip it/.test(q().title));
  clr(); a('benefits'); check('key benefits (comprehensive): the limits and the excess', /TT\$2 million for one person/.test(q().title) && /excess/.test(q().title));
  clr(); a('whyvalue');
  check('why value matters: total loss only; no partial repair example', /If it\u2019s a total loss/.test(q().title) && !/average|repair/i.test(q().title), q().title);
  W2.props.GIR_WA_AVERAGE = 'on'; clr(); a('whyvalue'); check('average example only with GIR_WA_AVERAGE on', /average/i.test(q().title)); delete W2.props.GIR_WA_AVERAGE;
  clr(); const c1 = a('cover');
  check('value step: last year, the 10% lower suggestion, the client chooses', c1.ask === 'valcheck' && /💰 _Your cover_\n🟧🟧🟧🚗/.test(q().title) && /Value: TT\$120,000/.test(q().title) && /we recommend \*TT\$108,000\* this year, 10% lower/.test(q().title) && q().replies.join() === '✅ Use TT$108,000,Keep TT$120,000,✏️ Another value', { t: q().title, r: q().replies });
  clr(); a('valpick', { n: '1' }); check('another value: a list of amounts and Another amount', q().replies.length >= 3 && q().replies[q().replies.length - 1] === '📝 Another amount' && /more than 20%/.test(q().title), q().replies);
  clr(); const c2 = a('valcheck', { n: '1', ack: 'use' });
  check('value kept, then the next vehicle\'s value', c2.ask === 'valcheck' && rem().wa.s2.vals['1'] === 108000 && /Honda Fit/.test(q().title) && /that\u2019s noted/.test(q().title), { ask: c2.ask, t: q().title.slice(0, 200) });
  clr(); let c3 = a('valcheck', { n: '2', ack: 'keep' });
  check('both values chosen: on to the extras', rem().wa.s2.val === true && rem().wa.s2.vals['2'] === 33000 && /^ws/.test(c3.ask), c3.ask);
  let g0 = 0; while (/^ws(body|cam)$/.test(c3.ask) && g0++ < 4) { clr(); c3 = a(c3.ask, { n: c3.n || (c3.options && c3.options[0] && c3.options[0].n), ack: c3.ask === 'wsbody' ? 'car' : 'no' }); }
  if (/Your windscreen cover is/.test(q().title)) { clr(); c3 = a('windscreen', { n: c3.n, ack: 'keep' }); g0 = 0; while (/^ws(body|cam)$/.test(c3.ask) && g0++ < 4) { clr(); c3 = a(c3.ask, { n: c3.n || (c3.options && c3.options[0] && c3.options[0].n), ack: c3.ask === 'wsbody' ? 'car' : 'no' }); } }
  check('windscreen (comprehensive): "Here\'s one extra", Get my price, Tell me more, Not this year', /Here\u2019s one extra that\u2019s worth having/.test(q().title) && q().replies.join() === '✅ Get my price,💡 Tell me more,Not this year' && /🪟 _Extras_/.test(q().title), { t: q().title.slice(0, 200), r: q().replies });
  const getP = (c3.options || []).filter(o => /Get my price/.test(o.tap))[0] || {};
  check('"Get my price" is a yes', /ack = yes/.test(getP.then || ''), getP);
  // answer every windscreen question, then the end of step 2
  let guard = 0, last = c3;
  while (/^ws/.test(last.ask || '') && guard++ < 6) { clr(); last = a(last.ask === 'wsbody' ? 'wsbody' : last.ask === 'wscam' ? 'wscam' : 'windscreen', { n: last.n || (last.options && last.options[0] && last.options[0].n), ack: last.ask === 'wsbody' ? 'car' : last.ask === 'wscam' ? 'no' : 'no' }); }
  const s2 = rem().wa.s2;
  check('Motor Assist: included on every vehicle up to 3 tons, no question, never "free"', s2.assist === 'included' && s2.done && !(last.options || []).some(o => /Motor Assist/.test(o.tap || '')) && !/free/i.test(C2.GIR_WA_V2.ASSIST), { s2, note: last.note });
  check('a vehicle over 3 tons goes to the team for Motor Assist', C2.girWaAssistOk_({ x: { label: '2015 Isuzu NPR truck (TCK 1)' } }) === false && C2.girWaAssistOk_({ x: { label: '2019 Toyota Axio (PDK 1)', tons: 1.2 } }) === true && C2.girWaAssistOk_({ x: { label: 'Toyota Hiace', tons: 3.5 } }) === false);
  // the card with a price
  C2.girSave_(KEY, { Premium: JSON.stringify({ total: 3870, tax: 0, by: 'test' }), Stage: 'sent' });
  W2.props.GIR_WA_COVER = ''; clr(); const cd = a('card');
  check('the card: new look, Motor Assist "included", total with tax, three taps', /🧾 _Your price_/.test(q().title) && /🛟 Motor Assist: included/.test(q().title) && /Nothing renews without your yes/.test(q().title) && q().replies.join() === '✅ Yes, renew it,📝 Change something,🙋 Speak to my agent' && !/free/i.test(q().title), { t: q().title, ask: cd.ask, note: cd.note });
  const all = [].concat(C2.GIR_WA_V2.FIRSTCHANGE, C2.GIR_WA_V2.REVIEW, C2.GIR_WA_V2.BENEFITS, C2.GIR_WA_V2.WHYVALUE, C2.GIR_WA_V2.TPCOVER, C2.GIR_WA_V2.LIMITS, C2.GIR_WA_V2.WSNONE, C2.GIR_WA_V2.WSMORE_COMP, C2.GIR_WA_V2.WSMORE_TP,
    C2.GIR_WA_V2.CARD, C2.GIR_WA_V2.PAY, C2.GIR_WA_V2.PAIDQ, C2.GIR_WA_V2.HELP, C2.GIR_WA_V2.LATER, C2.GIR_WA_V2.COLLECT, C2.GIR_WA_V2.ADDR, C2.GIR_WA_V2.CERT, C2.GIR_WA_V2.INCAR, C2.GIR_WA_V2.INCARONLY, C2.GIR_WA.WEEK, C2.GIR_WA.REVIEW, C2.GIR_WA.INCAR, C2.GIR_WA.INCARONLY);
  check('every new tap fits WhatsApp (20 characters)', all.every(s => s.length <= 20), all.filter(s => s.length > 20));
}

/* 17. the new chat: one payment list, MyGG Online first, cash with Pawan, the certificate, the permit */
{
  const { W2, C2, a, first, q, rem, clr } = mk({ more: { GIR_WA_LOOK: 'v2' } });
  first();
  C2.girSave_(KEY, { Premium: JSON.stringify({ total: 4559.4, tax: 0 }), Stage: 'sent' });
  clr(); const p = a('pay');
  check('one payment list, MyGG Online first, cash and cheque in it, never a card number', q().replies.join() === '⚡ MyGG Online,💵 Cash,🧾 Cheque,🏦 Bank transfer,📞 Card by phone,⏰ I\'ll pay later,🙋 Speak to my agent' && /never type a card number/.test(q().title) && /💳 _Payment_/.test(q().title), q().replies);
  check('bank transfer: never asks for a receipt or proof', /Never ask for a receipt or proof/.test(p.options[3].then) && !/ask proof/.test(p.options[3].then), p.options[3].then);
  clr(); a('collect', { how: 'cash' });
  check('cash: Pawan collects, day and morning or afternoon', /Pawan from our branch will collect it/.test(q().title) && q().replies.join() === '🌅 Tomorrow, AM,🌇 Tomorrow, PM,🌅 In 2 days, AM,🌇 In 2 days, PM');
  const k1 = a('collect', { how: 'cash', ack: 'tomorrow pm' });
  check('collection kept: next working day, afternoon', rem().wa.collect.how === 'cash' && rem().wa.collect.slot === 'afternoon' && rem().wa.collect.day === '2026-12-22' && /colladdr/.test(k1.note), rem().wa.collect);
  const k2 = a('colladdr', {});
  check('no address held: the client types it (nothing guessed)', /What address should Pawan come to/.test(k2.note), k2.note);
  const k3 = a('colladdr', { why: '1 Test Street, Testville' });
  check('address confirmed: Renewal answer with pay = cash, day, slot, address; then the certificate', /pay = cash, day = 2026-12-22, slot = afternoon, address = 1 Test Street, Testville/.test(k3.note) && /ask cert/.test(k3.note), k3.note);
  const pr = C2.girPayRead_({ pay: { how: 'cash', day: '2026-12-22', slot: 'afternoon', address: '1 Test Street, Testville' } }, REN, '2026-12-21');
  check('cash is a way to pay, collected like a cheque', pr.ok && pr.pay.how === 'cash' && /in cash, collected on/.test(C2.girPayWords_(pr.pay)), pr);
  clr(); a('cert');
  check('certificate: print, deliver or collect; released once payment is confirmed', q().replies.join() === '🖨️ I\'ll print it,📦 Deliver it to me,🏢 Collect at branch' && /released once your payment is confirmed/.test(q().title) && /📄 _Certificate_/.test(q().title));
  const ce = a('cert', { ack: 'print' });
  check('printing at home: kept, then the permit', JSON.parse(W2.row(KEY)['Client answer']).delivery.how === 'print' && /Ask permit/.test(ce.note));
  clr(); const pm = a('permit');
  check('no permit on file: asked once, by typing, last question', /When does your driver\u2019s permit expire/.test(pm.question) && /🪪 _Driver's permit_/.test(pm.question), pm);
  const pa = a('permit', { ack: '15 March 2029' });
  check('permit date kept (saved to Salesforce when live), then all done', JSON.parse(W2.row(KEY)['Client answer']).permit.exp === '2029-03-15' && /Ask done/.test(pa.note), pa);
  check('typed dates read as people write them', C2.girDateTyped_('15/03/2029') === '2029-03-15' && C2.girDateTyped_('March 2029') === '2029-03-31' && C2.girDateTyped_('March 15, 2029') === '2029-03-15' && C2.girDateTyped_('31 Feb 2029') === '');
  // a permit already on file is never asked for
  const v0 = JSON.parse(W2.row(KEY)['Client view']); v0.permit = { no: 'X1', exp: '2030-01-01' }; C2.girSave_(KEY, { 'Client view': JSON.stringify(v0) });
  const ph2 = a('permit');
  check('a permit on file and in date: never asked', /never ask for it/.test(ph2.note) && /Ask done/.test(ph2.note), ph2);
}

/* 18. payment before the certificate: no path releases it while the payment is unconfirmed */
{
  const { W2, C2, a, first, t, rem, setRem } = mk({ more: { GIR_WA_LOOK: 'v2' } });
  first();
  C2.girSave_(KEY, { Stage: 'confirmed', 'GG reply': JSON.stringify({ at: '2026-12-21', ready: true }), 'Client answer': JSON.stringify({ delivery: { how: 'print' }, pay: { how: 'online', on: '2026-12-21' } }) });
  a('paidonline', { ack: '✅ It went through' });
  check('"It went through" is noted, Paid stays empty', !W2.row(KEY).Paid && rem().wa.paidSaid);
  const r0 = { key: KEY, policy: 'AP APG 1234', client: 'Test Client', ren: REN };
  W2.clear(); C2.girWaAfter_(W2.row(KEY), r0, 'confirmed', '2026-12-21', new Date());
  check('no certificate while Paid is empty, even after "It went through"', !t().includes('rrb_certificate_ready'), t());
  ['delivered', 'done'].forEach(sg => { W2.clear(); C2.girWaAfter_(W2.row(KEY), r0, sg, '2026-12-21', new Date()); });
  check('no certificate at any stage while Paid is empty', !t().includes('rrb_certificate_ready'), t());
  C2.girSave_(KEY, { Paid: '21 Dec 2026, 10:00 AM · Test Staff · receipt 1' });
  W2.clear(); C2.girWaAfter_(W2.row(KEY), r0, 'confirmed', '2026-12-21', new Date()); W2.clear(); C2.girWaAfter_(W2.row(KEY), r0, 'confirmed', '2026-12-21', new Date());
  check('Paid recorded: the certificate goes (with the receipt first)', rem().cert && rem().cert.ok, rem());
  // GIR_PAY_FIRST: the delivery appointment waits for Paid
  const moved = []; C2.girMoveEvent_ = (id, d) => moved.push(id);
  W2.props.GIR_PAY_FIRST = 'on';
  C2.girSave_(KEY, { Paid: '', Stage: 'instructed', Event: 'EV1', 'GG sent at': '2026-12-18', 'GG to': 'x@gg.test', 'GG subject': 'S', 'New trans': 'T1', 'GG reply': '' });
  C2.tMsCreds_ = () => true; C2.girSearchPol_ = () => [{ id: 'm1', subject: 'Re: renewal ready for collection', from: 'crmsrenewals@myguardiangroup.com', name: 'CRMS', ts: Date.parse('2026-12-21T12:00:00Z'), at: '', att: false, preview: 'Your documents are ready for collection' }];
  const tk2 = d => { W2.W.today = d; W2.clear(); return C2.girTick_({ force: true }); };
  tk2('2026-12-21');
  check('payment first: documents ready, not paid: the delivery is not moved', moved.length === 0 && W2.row(KEY).Stage === 'confirmed', { moved, stage: W2.row(KEY).Stage });
}

/* 19. CRMS: the quote request by itself, the 10 AM follow-up, automatic receipts, replies with and without the quote */
{
  const { W2, C2, a, first, rem, setRem } = mk({ more: { GIR_WA_LOOK: 'v2', GIR_CRMS_AUTO: 'test', GIR_CRMS_READ: 'test' } });
  first();
  let inbox = []; C2.tMsCreds_ = () => true; C2.girSearchPol_ = () => inbox.slice(); C2.girGraph_ = p => { const m = inbox.filter(x => p.indexOf(encodeURIComponent(x.id)) >= 0)[0]; return { body: { content: m ? m.body || m.preview : '' } }; };
  const st0 = W2.row(KEY), v0 = JSON.parse(st0['Client view']), r0 = { key: KEY, policy: 'AP APG 1234', client: 'Test Client', ren: REN, line: 'motor' };
  W2.clear(); const q1 = C2.girCrmsQuote_(st0, r0, v0, { s2: { vals: { 1: 108000 }, ws: { 1: { ans: 'yes', amount: 5000 } } } });
  const cr = rem().crms;
  check('test mode: the quote request goes to the test inbox, marked [TEST], with last year and the client\'s choices', q1.ok && W2.mails.some(m => /\[TEST\] Renewal Quote Request - Renewal Due -1\/4\/2027 Policy #AP APG 1234/.test(m)) && /value TT\$108,000/.test(cr.html) && /windscreen cover of TT\$5,000/.test(cr.html) && /Motor Assist included/.test(cr.html) && /Last year/.test(cr.html), { m: W2.mails, html: cr && cr.html.slice(0, 300) });
  check('it goes once', C2.girCrmsQuote_(W2.row(KEY), r0, v0, {}).skipped === 'already sent');
  setRem(x => { x.crms.ymd = '2026-12-21'; x.crms.ts = Date.parse('2026-12-21T13:00:00Z'); });
  W2.clear(); C2.girCrmsTick_(W2.row(KEY), r0, '2026-12-22', 9, new Date());
  check('next working day, before 10 AM: no follow-up yet', !W2.mails.some(m => /Follow up/.test(m)), W2.mails);
  inbox = [{ id: 'a1', subject: 'Automatic reply: Renewal Quote Request', from: 'crmsrenewals@myguardiangroup.com', ts: Date.parse('2026-12-22T13:00:00Z'), preview: 'Thank you for your email. We have received your request.' }];
  W2.clear(); C2.girCrmsTick_(W2.row(KEY), r0, '2026-12-22', 10, new Date());
  check('10 AM, only an automatic receipt: it is not a reply, the follow-up goes with the trail', W2.mails.some(m => /\[TEST\] Follow up: Renewal Quote Request/.test(m)) && W2.logs.some(l => /automatic receipt/.test(l)), { m: W2.mails, l: W2.logs.slice(-3) });
  inbox.push({ id: 'b1', subject: 'RE: Renewal Quote Request', from: 'agent.crms@myguardiangroup.com', ts: Date.parse('2026-12-23T13:00:00Z'), preview: 'Hi, we are working on it and will revert.', body: 'Hi, we are working on it and will revert.' });
  W2.clear(); C2.girCrmsTick_(W2.row(KEY), r0, '2026-12-23', 10, new Date());
  const logs1 = W2.logs.filter(l => /CRMS answered without a quote/.test(l)).length;
  W2.clear(); C2.girCrmsTick_(W2.row(KEY), r0, '2026-12-23', 11, new Date());
  check('a reply without the quote: noted once, not again every hour', logs1 === 1 && !W2.logs.some(l => /CRMS answered/.test(l)), { logs1, l: W2.logs });
  W2.clear(); C2.girCrmsTick_(W2.row(KEY), r0, '2026-12-24', 10, new Date());
  check('a reply without the quote: the follow-ups go on the next working day', W2.mails.some(m => /Follow up 2:/.test(m)), W2.mails);
  inbox.push({ id: 'c1', subject: 'RE: Renewal Quote Request Policy AP APG 1234', from: 'agent.crms@myguardiangroup.com', ts: Date.parse('2026-12-28T13:00:00Z'), preview: 'Renewal quote attached. Total premium TT$4,559.40', body: 'Policy AP APG 1234. PDK 1234 premium TT$3,500.00. TCX 99 premium TT$1,059.40. VAT TT$0.00. Total premium TT$4,559.40 tax included.' });
  W2.clear(); C2.girCrmsTick_(W2.row(KEY), r0, '2026-12-28', 10, new Date());
  check('a clear quote, matched by policy: premium kept, follow-ups stop', JSON.parse(W2.row(KEY).Premium || '{}').total === 4559.4 && rem().crms.done && !W2.mails.some(m => /Follow up/.test(m)), { p: W2.row(KEY).Premium, l: W2.logs });
  check('in test mode Salesforce is not written', W2.logs.some(l => /Salesforce not written/.test(l)));
  const p2 = C2.girCrmsParse_('Total premium TT$4,559.40', { policy: 'AP APG 1234' }, ['PDK 1234', 'TCX 99']);
  check('unclear (no policy, no tax, a vehicle missing): held for the team', !p2.ok && /policy number/.test(p2.why.join()) && /tax/.test(p2.why.join()) && /vehicle PDK 1234/.test(p2.why.join()), p2);
  W2.props.GIR_CRMS_AUTO = 'on';
  check('"on" in test mode sends nothing to CRMS (live only)', C2.girCrmsMode_() === 'off');
  W2.props.GIR_CRMS_AUTO = 'crms-test';
  const mt = C2.girMailTo_('crms-test', 'motor');
  check('crms-test: Guardian General\'s CRMS addresses, TESTING in the subject, support@ and sales support copied', /CRMS/i.test(mt.to.join()) && mt.mark === 'TESTING ' && mt.cc.join() === C2.GIR.CC.join(), mt);
}

/* 20. Guardian General's reply to the renewal instruction: noted once, the follow-ups go on without the documents */
{
  const { W2, C2, first } = mk();
  first();
  C2.girSave_(KEY, { Stage: 'instructed', 'GG sent at': '2026-12-17', 'GG to': 'crmsrenewals@myguardiangroup.com', 'GG subject': 'Renewal instruction', 'New trans': 'T1', Chases: '[]' });
  let inbox = [{ id: 'g1', subject: 'RE: Renewal instruction', from: 'crmsrenewals@myguardiangroup.com', name: 'CRMS', ts: Date.parse('2026-12-21T13:00:00Z'), preview: 'Noted, we will process it.', att: false }];
  C2.tMsCreds_ = () => true; C2.girSearchPol_ = () => inbox.slice();
  const tk = d => { W2.W.today = d; W2.clear(); return C2.girTick_({ force: true }); };
  tk('2026-12-21'); const l1 = W2.logs.filter(l => /Guardian General replied/.test(l)).length;
  tk('2026-12-21'); const l2 = W2.logs.filter(l => /Guardian General replied/.test(l)).length;
  check('a reply without the documents is logged once, not again every hour', l1 === 1 && l2 === 0, { l1, l2 });
  tk('2026-12-22'); check('one working day after the reply: no follow-up yet', !W2.mails.some(m => /Follow up/.test(m)), W2.mails);
  tk('2026-12-23'); check('two working days after it: the follow-up goes, thanking them for the reply', W2.mails.some(m => /Follow up/.test(m)), W2.mails);
  inbox = [{ id: 'g0', subject: 'Automatic reply: Renewal instruction', from: 'crmsrenewals@myguardiangroup.com', ts: Date.parse('2026-12-18T13:00:00Z'), preview: 'This is an automated message. We have received your email.' }];
  check('an automatic receipt is not a reply', C2.girGgReplied_({ policy: 'AP APG 1234' }, W2.row(KEY)) === null);
}

/* 21. Guardian General confirms an online payment (GIR_PAY_CONFIRM): only a clear answer, on the desk's own thread */
{
  const { W2, C2, a, first, rem } = mk({ more: { GIR_PAY_CONFIRM: 'test' } });
  first();
  C2.girSave_(KEY, { Stage: 'confirmed', Premium: JSON.stringify({ total: 4559.4 }), 'Client answer': JSON.stringify({ pay: { how: 'online', on: '2026-12-21' } }) });
  W2.clear(); a('paidonline', { ack: 'yes' });
  const pc = rem().payConfirm;
  check('"It went through": the desk asks Guardian General itself (test inbox), never the client for a receipt', pc && W2.mails.some(m => /\[TEST\] Payment confirmation request · Policy # AP APG 1234/.test(m)) && /RRB-PAY-APAPG1234/.test(pc.subject) && !W2.sent.some(s => /receipt/i.test(JSON.stringify(s.body || {}))), { pc, m: W2.mails });
  const r0 = { policy: 'AP APG 1234' }, base = { from: 'crmsrenewals@myguardiangroup.com', ts: Date.now() + 1000, subject: 'RE: Payment confirmation request · Policy # AP APG 1234 · RRB-PAY-APAPG1234' };
  const rd = m => C2.girPayConfirmRead_(W2.row(KEY), r0, pc, [Object.assign({}, base, m)]);
  check('clear, known address, own thread, policy and amount match: confirmed', rd({ body: 'Payment of TT$4,559.40 received for policy AP APG 1234.' }).state === 'confirmed');
  check('an automatic receipt: not an answer', rd({ subject: 'Automatic reply: ' + base.subject, body: 'We have received your email.' }).state === 'none');
  check('from an unknown address: held', rd({ from: 'someone@myguardiangroup.com', body: 'Payment of TT$4,559.40 received for policy AP APG 1234.' }).state === 'held');
  check('not on the desk\'s own thread: not taken', rd({ subject: 'Payment received', body: 'Payment of TT$4,559.40 received for policy AP APG 1234.' }).state === 'none');
  check('the amount does not match: held', rd({ body: 'Payment of TT$1,000.00 received for policy AP APG 1234.' }).state === 'held');
  check('declined or not received: held', rd({ body: 'Payment not received for policy AP APG 1234.' }).state === 'held' && rd({ body: 'The payment for AP APG 1234 was declined.' }).state === 'held');
  check('unclear ("we are checking"): held', rd({ body: 'We are checking on AP APG 1234 and will revert.' }).state === 'held');
  C2.tMsCreds_ = () => true; C2.girSearchPol_ = () => [Object.assign({ id: 'p1' }, base, { preview: 'Payment of TT$4,559.40 received for policy AP APG 1234.' })]; C2.girGraph_ = () => ({ body: { content: 'Payment of TT$4,559.40 received for policy AP APG 1234.' } });
  W2.clear(); const pt = C2.girPayConfirmTick_(W2.row(KEY), { key: KEY, policy: 'AP APG 1234', client: 'Test Client', ren: REN }, '2026-12-22', 10, new Date());
  check('test mode: a confirmation is logged, Paid is not recorded', pt === 'confirmed' && !W2.row(KEY).Paid && W2.logs.some(l => /Paid would be recorded/.test(l)), { pt, l: W2.logs });
}

/* 22. is it in the car: printed in colour and in the car, or in the car after delivery; capped; stops at yes */
{
  const { W2, C2, a, first, t, rem, setRem } = mk();
  first();
  const r0 = { key: KEY, policy: 'AP APG 1234', client: 'Test Client', ren: REN };
  C2.girSave_(KEY, { Stage: 'done', Paid: 'x', 'Client answer': JSON.stringify({ delivery: { how: 'print' } }) });
  setRem(x => { x.cert = { ok: true, ymd: '2026-12-21' }; x.receipt = { ok: true }; });
  W2.clear(); C2.girWaAfter_(W2.row(KEY), r0, 'done', '2026-12-21', new Date());
  check('printed: not the same day', !t().some(n => /incar/.test(n)), t());
  W2.clear(); C2.girWaAfter_(W2.row(KEY), r0, 'done', '2026-12-22', new Date());
  check('printed: the working day after, asks printed in colour and in the car', t().join() === 'rrb_certificate_incar' && C2.GIR_WA.INCAR.join() === 'Colour, in my car,Not in my car yet,Not printed yet' && /printed in colour and in your car/.test(C2.GIR_WA_TPL.rrb_certificate_incar.body) && !/\$/.test(C2.GIR_WA_TPL.rrb_certificate_incar.body), t());
  const n1 = a('incar', { ack: 'not in my car yet' });
  check('partial answer: printed in colour kept; the fine named once, no amount', rem().incar.colour && !rem().incar.yes && /You can be fined/.test(n1.note) && !/\$/.test(n1.note), n1.note);
  const n2 = a('incar', { ack: 'not yet' });
  check('the fine is not repeated', !/fined/.test(n2.note), n2.note);
  W2.clear(); C2.girWaAfter_(W2.row(KEY), r0, 'done', '2026-12-24', new Date());
  check('two working days later: not yet (every 3)', t().length === 0, t());
  W2.clear(); C2.girWaAfter_(W2.row(KEY), r0, 'done', '2026-12-25', new Date());
  check('after a partial answer, only the car is asked', t().join() === 'rrb_certificate_incar_car', t());
  a('incar', { ack: 'in my car' });
  check('a yes stops it, kept with the date and time', rem().incar.yes && W2.logs.some(l => /certificate printed in colour and in the car/.test(l)));
  W2.clear(); C2.girWaAfter_(W2.row(KEY), r0, 'done', '2027-01-15', new Date());
  check('after the yes: never asked again', t().length === 0, t());
  // one tap for both
  setRem(x => { delete x.incar; });
  a('incar', { ack: 'colour, in my car' });
  check('one tap confirms both', rem().incar.yes && rem().incar.colour);
  // the cap
  setRem(x => { x.incar = { n: 3, ymd: '2026-12-21' }; });
  W2.clear(); C2.girWaAfter_(W2.row(KEY), r0, 'done', '2027-01-15', new Date());
  check('capped at GIR_INCAR_MAX (3)', t().length === 0 && C2.GIR_SET.GIR_INCAR_MAX === '3', t());
  // delivered by hand: the car only, after the delivery is logged
  setRem(x => { delete x.incar; delete x.handed; });
  C2.girSave_(KEY, { 'Client answer': JSON.stringify({ delivery: { how: 'deliver', where: '1 Test Street' } }), Delivered: '' });
  W2.clear(); C2.girWaAfter_(W2.row(KEY), r0, 'done', '2026-12-28', new Date());
  check('delivered: nothing until the delivery is logged', t().length === 0, t());
  C2.girSave_(KEY, { Delivered: '28 Dec 2026 · Pawan' });
  W2.clear(); C2.girWaAfter_(W2.row(KEY), r0, 'done', '2026-12-28', new Date());
  W2.clear(); C2.girWaAfter_(W2.row(KEY), r0, 'done', '2026-12-29', new Date());
  check('delivered: the working day after, the car only', t().join() === 'rrb_certificate_incar_car', t());
  a('incar', { ack: 'in my car' });
  check('delivered: "It\'s in my car" stops it', rem().incar.yes);
  // no consent: never
  setRem(x => { delete x.incar; x.consent = { yes: false }; x.handed = '2026-12-28'; });
  W2.clear(); C2.girWaAfter_(W2.row(KEY), r0, 'done', '2026-12-30', new Date());
  check('no yes to WhatsApp: never asked', t().length === 0, t());
}

/* 23. the lost client, the day 7 late premium, and Pawan's tap */
{
  const { W2, C2, a, first, t, x, rem } = mk();
  first();
  const l0 = a('lost', { said: 'what is going on' });
  check('lost client, switch off: a person takes it, as today', /handover|agent|Ricky|team/i.test(JSON.stringify(l0)) && !x().some(s => /Our Receptionist will take you/.test(s)), l0);
  W2.props.GIR_WA_LOST = 'on'; W2.clear();
  const l1 = a('lost', { said: 'what is going on' });
  const sentOrder = W2.sent.map(s => /\/comment$/.test(s.url) ? 'comment' : s.body && s.body.message && s.body.message.type === 'text' ? 'text' : /assignee/.test(s.url) ? 'assign' : 'other');
  check('lost client: the approved line goes first (the chat\'s last message is ours), then the note; test mode does not move the chat', l1.lost && sentOrder[0] === 'text' && sentOrder.includes('comment') && !sentOrder.includes('assign') && x()[0] === 'Sorry, Alex, I didn\u2019t quite get that. Our Receptionist will take you to the right desk from here. Your renewal stays open, so we can pick up right where we left off.', { sentOrder, x: x() });
  W2.clear(); const l2 = a('lost', { said: 'still lost' });
  check('lost a second time: a person takes it', !l2.lost, l2);
  // day 7, the premium late (letter not out)
  const { W2: W3, C2: C3, first: f3, t: t3, rem: rem3 } = mk();
  f3(); C3.girSave_(KEY, { Stage: 'notice' });
  W3.clear(); C3.girWaLate7_(W3.row(KEY), { key: KEY, policy: 'AP APG 1234', client: 'Test Client', ren: REN }, 'notice', '2026-12-28', new Date());
  check('day 7, no premium yet: one short message (rrb_renewal_late)', t3().join() === 'rrb_renewal_late' && rem3().late7, t3());
  W3.clear(); C3.girWaLate7_(W3.row(KEY), { key: KEY, policy: 'AP APG 1234', client: 'Test Client', ren: REN }, 'notice', '2026-12-29', new Date());
  check('and only once', t3().length === 0);
  const pw = C2.girWa_({ key: KEY, sig: C2.girRateSig_(KEY), act: 'pawan', tap: 'Delivered', receipt: 'R1' });
  check('Pawan\'s tap is logged; it does not record Paid (a person does)', pw.ok && !W2.row(KEY).Paid && /team records the payment/.test(pw.said), pw);
  W2.props.GIR_PAWAN = 'on';
  const tell = C2.girPawanTell_(W2.row(KEY), { policy: 'AP APG 1234', client: 'Test Client' }, { how: 'cash', day: '2026-12-22', slot: 'afternoon', address: '1 Test Street' }, 4559.4, PH);
  check('Pawan told on the client\'s chat as a comment that mentions him (never takes the chat), with the amount and address', tell.ok && comments(W2).some(c => /COLLECTION · cash TT\$4,559\.40/.test(c) && /1 Test Street/.test(c) && /\{\{@user\.76280575\}\}/.test(c)), comments(W2));
}

/* 24. the team in the loop: a copy of each renewal message, tagging Pawan, Sasha and Azariah; Pawan told on the first reply */
{
  const { W2, C2, a, t } = mk();
  C2.girWaFirstRun_('2026-12-21', new Date());
  check('team copy off by default: no comment when the first notice goes', comments(W2).length === 0, comments(W2));
  W2.props.GIR_TEAM_COPY = 'on'; W2.props.GIR_FIRST_LAST = '';
  const st = W2.row(KEY), r0 = { key: KEY, policy: 'AP APG 1234', client: 'Test Client', ren: REN };
  W2.clear(); C2.girWaSend_(st, r0, 'rrb_renewal_comp', ['Alex', 'Axio', 'AP APG 1234', 'TT$120,000', 'TT$108,000', 'None', 'Not financed', '4 Jan 2027', 'TT$4,200.00']);
  const cm = comments(W2);
  check('team copy on: the message as sent, in the client\'s chat, tagging Pawan, Sasha and Azariah; the chat is never assigned to them', cm.length === 1 && /SENT TO THE CLIENT · rrb_renewal_comp/.test(cm[0]) && /TT\$108,000 proposed/.test(cm[0]) && /\{\{@user\.76280575\}\} \{\{@user\.76264126\}\} \{\{@user\.76264124\}\}/.test(cm[0]) && !W2.sent.some(s => /assignee/.test(s.url) && s.body && [76280575, 76264126, 76264124].includes(s.body.assignee)), cm);
  W2.clear(); C2.girWa_({ key: KEY, sig: C2.girRateSig_(KEY), phone: PH, act: 'tap', tap: 'Yes, renew it' });
  check('the client\'s first reply: Pawan tagged once', comments(W2).length === 1 && /CLIENT REPLIED/.test(comments(W2)[0]) && /\{\{@user\.76280575\}\}/.test(comments(W2)[0]) && !/76264126/.test(comments(W2)[0]), comments(W2));
  W2.clear(); C2.girWa_({ key: KEY, sig: C2.girRateSig_(KEY), phone: PH, act: 'tap', tap: 'Something changed' });
  check('later taps on the same message: not again (GIR_TEAM_REPLY first)', comments(W2).length === 0, comments(W2));
  check('no link to the chat is guessed', C2.GIR_SET.GIR_CHAT_LINK === '');
}

/* 25. third party on the new chat, and the payment follow-up after 2 working days */
{
  const tpFix = () => Object.assign(fixture(), { items: [{ id: 'a1', vehicle: 'PDK 1234', year: '2010', make: 'Nissan', model: 'Tiida', coverage: 'Private Third Party', value: 0, cover: 0, total: 1850, windscreen: 0, assignee: '' }], lastPremium: 1850 });
  const W4 = createWorld({ today: '2026-12-21', fixtures: [tpFix()], props: { GIR_WA_NEW: ALLT, GIR_WA_LOOK: 'v2' } });
  const C4 = W4.ctx, a4 = (q, m) => C4.girWa_(Object.assign({ key: KEY, sig: C4.girRateSig_(KEY), phone: PH, act: 'ask', ask: q }, m || {}));
  C4.girWaFirstRun_('2026-12-21', new Date()); a4('consent', { ack: 'yes' }); W4.clear();
  const c = a4('cover'), q4 = () => (qr(W4)[0] || { title: '', replies: [] });
  check('third party: what it covers, last year, "It does not fix or replace your own vehicle", new look', c.ask === 'tpcover' && /Cover: Third party/.test(q4().title) && /It does not fix or replace your own vehicle/.test(q4().title) && /🛡️ _Your cover_/.test(q4().title) && q4().replies.join() === '👍 I understand,📘 My key benefits,🛡️ Get more cover', q4());
  W4.clear(); a4('limits');
  check('third party limits, the standard line', /TT\$2 million for one person/.test(q4().title) && /standard limits/.test(q4().title));
  Object.keys(W4.cache).forEach(k => delete W4.cache[k]); W4.clear(); let c2 = a4('cover'), g = 0;
  while (/^ws(body|cam)$/.test(c2.ask) && g++ < 4) { W4.clear(); c2 = a4(c2.ask, { n: c2.options[0].n, ack: c2.ask === 'wsbody' ? 'car' : 'no' }); }
  check('third party windscreen: front and back glass, Pick an amount', /front and back glass/.test(q4().title) && /Third party does not pay for your own glass/.test(q4().title), q4().title);
  W4.clear(); a4('wsamount', { n: '1' });
  check('the amounts TT$1,500 to TT$10,000, with TT$2,500', q4().replies.join() === 'TT$1,500,TT$2,500,TT$3,500,TT$5,000,TT$7,500,TT$10,000,Not this year' && /Which amount suits you best/.test(q4().title), q4());
  // payment follow-up after 2 working days (was 3)
  C4.girSave_(KEY, { Stage: 'approved', 'Client answer': JSON.stringify({ decision: 'approve', pay: { how: 'online', on: '2026-12-21' } }) });
  W4.W.today = '2026-12-22'; W4.clear(); C4.girTick_({ force: true }); const n1 = JSON.parse(W4.row(KEY).Reminders).pay;
  W4.W.today = '2026-12-23'; W4.clear(); C4.girTick_({ force: true }); const n2 = JSON.parse(W4.row(KEY).Reminders).pay;
  check('unpaid: the follow-up after 2 working days, not before', !n1 && !!n2, { n1, n2 });
}

/* 26. the premium check (GIR_PREM_CHECK): like with like, tax included; only what does not line up goes to the team */
{
  const { W2, C2, a, first, q, rem, setRem, clr } = mk({ more: { GIR_WA_LOOK: 'v2', GIR_PREM_CHECK: 'on' } });
  first();
  const setN = (n, extra) => C2.girSave_(KEY, Object.assign({ Stage: 'sent', Premium: '', Notice: JSON.stringify(n) }, extra || {}));
  setRem(x => { x.wa = { s2: { val: true, vals: { 1: 108000, 2: 29700 }, ws: { 1: { ans: 'keep' }, 2: { ans: 'no' } }, assist: 'included', done: 'x', tp: true } }; });
  const v0 = JSON.parse(W2.row(KEY)['Client view']); v0.total = 4268.69; v0.tax = 241.62; v0.policy = 'AP APG 1234'; C2.girSave_(KEY, { 'Client view': JSON.stringify(v0) });
  setN({ policy: 'AP APG 1234', total: 4268.69, tax: 241.62, items: [{ reg: 'PDK 1234', value: 108000 }, { reg: 'TCX 99', value: 29700 }] });
  clr(); let c = a('card');
  check('premium check, a normal change from last year (TT$4,200 to TT$4,268.69): straight to the client, last year beside it', !c.held && /Premium: TT\$4,268\.69 \(last year TT\$4,200\.00\)/.test(q().title), { c: c.note, t: q().title });
  C2.girPremSf_ = () => 4268.69; clr(); c = a('card');
  check('premium check, notice and Salesforce agree: shown', !c.held);
  C2.girPremSf_ = () => 4524.81; clr(); c = a('card');
  check('premium check, notice and Salesforce 6% apart: held, "the notice looks before tax"', c.held === 'premium' && /6% apart: the notice looks before tax/.test(c.why) && !qr(W2).length, c);
  C2.girPremSf_ = () => 0;
  v0.tax = 0; C2.girSave_(KEY, { 'Client view': JSON.stringify(v0) }); setN({ policy: 'AP APG 1234', total: 3305.26, tax: 0, items: [] });
  clr(); c = a('card');
  check('premium check, no tax line on the notice: held, never quoted without tax (and 6% is never added unseen)', c.held && !qr(W2).length && !/3,503|3,305/.test(JSON.stringify(W2.sent)), c);
  v0.tax = 241.62; v0.total = 6000; C2.girSave_(KEY, { 'Client view': JSON.stringify(v0) }); setN({ policy: 'AP APG 1234', total: 6000, tax: 339.62, items: [] });
  clr(); c = a('card');
  check('premium check, more than 15% from last year: held for the team', c.held === 'premium' && /more than 15%/.test(c.why), c);
  v0.total = 4268.69; C2.girSave_(KEY, { 'Client view': JSON.stringify(v0) }); setN({ policy: 'AP APG 1234', total: 4268.69, tax: 241.62, items: [{ reg: 'PDK 1234', value: 120000 }, { reg: 'TCX 99', value: 29700 }] });
  clr(); c = a('card');
  check('premium check, the client chose another value: last year\'s paid only, the new premium to follow', !c.held && /Last year you paid: TT\$4,200\.00/.test(q().title) && /will confirm this year\u2019s premium for the value you chose/.test(q().title) && !/Total to pay/.test(q().title), q().title);
  v0.years = []; v0.lastPremium = 0; v0.total = 4268.69; C2.girSave_(KEY, { 'Client view': JSON.stringify(v0) });
  setN({ policy: 'AP APG 1234', total: 4268.69, tax: 241.62, items: [{ reg: 'PDK 1234', value: 108000 }, { reg: 'TCX 99', value: 29700 }] });
  clr(); c = a('card');
  check('premium check, no last-year record: the line is left out, nothing asked', !c.held && !/last year/i.test(q().title) && /Premium: TT\$4,268\.69\n/.test(q().title), q().title);
}

/* 27. an unclear message, as the Receptionist's rule: one short question with taps, no guess, then a person */
{
  const { W2, C2, a, first, q, clr } = mk({ more: { GIR_WA_LOOK: 'v2' } });
  first();
  C2.girSave_(KEY, { Premium: JSON.stringify({ total: 4559.4 }), Stage: 'sent' });
  clr(); const u1 = a('pay', { said: 'hmm not sure about all this' });
  check('unclear once: the same question again as taps, nothing guessed, nothing recorded', u1.sentToChat && !u1.pending && /Please tap one of these/.test(q().title) && q().replies[0] === '⚡ MyGG Online' && !JSON.parse(W2.row(KEY)['Client answer'] || '{}').pay, { t: q().title, n: u1.note });
  clr(); const u2 = a('pay', { said: 'whatever' });
  check('unclear twice: a person takes over, nothing guessed', u2.handover === true && /Ask handover/.test(u2.note), u2);
  clr(); const u3 = a('cert', { said: 'print it please' });
  check('clear but typed: it asks to confirm before taking it', !!u3.pending && /Just to confirm/.test(u3.question) && /with sorry = 1/.test(u3.note), u3);
}
/* 28. test mode: Pawan's own WhatsApp never reads as a real collection */
{
  const { W2, C2, first } = mk({ more: { GIR_PAWAN: 'on', GIR_PAWAN_PHONE: '8685550099' } });
  first();
  C2.girPawanTell_(W2.row(KEY), { policy: 'AP APG 1234', client: 'Test Client' }, { how: 'cash', day: '2026-12-22', slot: 'morning', address: '1 Test Street' }, 100, PH);
  const toP = W2.sent.filter(s => /8685550099/.test(decodeURIComponent(s.url)));
  check('test mode: the message to Pawan says TEST, nothing to collect', toP.length === 1 && /^TEST, nothing to collect/.test(toP[0].body.message.title), toP.map(s => s.body.message.title));
}

/* 29. Ricky's five approved lines (30 Dec 2026, 3:53 PM): a trip to another desk midway, back again at the same step,
   our mistake, a question we cannot answer, and "didn't follow" only after one short question with taps */
{
  const { W2, C2, a, first, q, rem, clr, x } = mk({ more: { GIR_WA_LOOK: 'v2' } });
  first();
  a('early', { why: 'Nothing has changed.' });
  clr(); a('cover'); a('valcheck', { n: '1', ack: 'use' });   // the first vehicle's value is chosen; now on the second
  check('midway: the place is the second vehicle\'s value', rem().wa.at && rem().wa.at.ask === 'valcheck' && rem().wa.at.n === '2', rem().wa.at);
  const aw = a('away', { why: 'claim' });
  check('changes the subject: the approved line, the renewal kept, then Route To', /^Send: \*Of course, Alex\. Let\u2019s sort that out first\. Your renewal will be here when you\u2019re ready\.\*/.test(aw.note) && /Route To/.test(aw.note) && aw.kept && aw.kept.n === '2', aw.note);
  clr(); const back = a('resume');
  check('comes back: the approved line with where they were, and a tap to carry on', back.question === 'Welcome back, Alex. We were choosing your car\u2019s value. Shall we carry on?' && q().replies.join() === '✅ Carry on,🙋 Speak to my agent' && rem().wa.at.ask === 'valcheck', { qq: back.question, r: q().replies });
  clr(); const go = a('resume', { ack: 'carry on' });
  check('carry on: the very question they had reached (the second vehicle), nothing asked twice', go.ask === 'valcheck' && /Honda Fit/.test(q().title) && !/Toyota Axio/.test(q().title) && !qr(W2).some(m => /Has anything changed|May we send you updates/.test(m.title)), q().title.slice(0, 200));
  check('the first vehicle\'s answer is kept', rem().wa.s2.vals['1'] === 108000);
  const steps = Object.keys(C2.GIR_WA_V2.STEP);
  check('comes back: a short phrase for every step the desk asks', ['firstchange', 'review', 'valcheck', 'tpcover', 'wsoffer', 'card', 'pay', 'collect', 'paidonline', 'paylater', 'cert', 'permit', 'incar'].every(k => steps.includes(k)) && Object.values(C2.GIR_WA_V2.STEP).every(p => p.split(' ').length <= 7));
  W2.props.GIR_WA_LOOK = 'v2'; C2.girSave_(KEY, { Premium: JSON.stringify({ total: 4559.4 }), Stage: 'sent' });
  clr(); a('pay'); const aw2 = a('away', { why: 'pending case' }); clr(); const b2 = a('resume');
  check('comes back at the payment step: "We were choosing how you\'d like to pay. Shall we carry on?"', b2.question === 'Welcome back, Alex. We were choosing how you\u2019d like to pay. Shall we carry on?', b2.question);
  clr(); const wr = a('wrong', { why: 'that is not my car' });
  check('our mistake: the approved line, then the question again from what we hold; Pawan told', /(^|\n\n)You\u2019re right, Alex, and I\u2019m sorry about that\. Here\u2019s the correct one\./.test(q().title) && wr.ask === 'pay' && comments(W2).some(c => /CLIENT SAYS WE GOT IT WRONG/.test(c) && /76280575/.test(c)), q().title.slice(0, 140));
  clr(); a('wrong', { why: 'still wrong' });
  check('sorry is said once a renewal', /(^|\n\n)You\u2019re right, Alex\. Here\u2019s the correct one\./.test(q().title) && !/sorry/i.test(q().title), q().title.slice(0, 100));
  clr(); const ca = a('cantanswer', { why: 'Does my policy cover a rental car abroad?' });
  check('can\'t answer: the approved line, and a person told (a comment that mentions Pawan)', x()[0] === 'I don\u2019t have that answer, Alex, and I don\u2019t want to guess. One of our team will reply to you here.' && comments(W2).some(c => /QUESTION TO ANSWER/.test(c) && /rental car abroad/.test(c) && /\{\{@user\.76280575\}\}/.test(c)) && /do not say when the team will reply/.test(ca.note), { x: x(), c: comments(W2) });
  clr(); a('cantanswer', { why: 'And in Tobago?' });
  check('can\'t answer: a person is told every time', comments(W2).filter(c => /QUESTION TO ANSWER/.test(c)).length === 1 && W2.logs.some(l => /could not answer/.test(l)));
  check('can\'t answer: nothing implies an instant reply (out of hours too)', !/shortly|right away|now|immediately|minutes/i.test(C2.GIR_WA_V2.CANT));
  // didn't follow: only after the one short question with taps
  W2.props.GIR_WA_LOST = 'on';
  clr(); const m1 = a('cert', { said: 'banana' });
  check('didn\'t follow, first time: one short question with taps, no hand-off', m1.sentToChat && /Please tap one of these/.test(q().title) && !x().some(t => /Our Receptionist will take you/.test(t)), m1.note);
  clr(); const m2 = a('cert', { said: 'banana again' });
  check('didn\'t follow, second time: the approved line, then the Receptionist; the renewal stays open', m2.lost && /Our Receptionist will take you to the right desk from here/.test(x()[0]) && rem().wa.at && rem().wa.at.ask === 'cert', { m2, at: rem().wa.at });
  check('it never claims to be a person', /not a person/.test(C2.GIR_WA_V2.WHO_SAY) && !/I am a person|I\u2019m a person|human/i.test(JSON.stringify(C2.GIR_WA_V2)));
}

const pass = results.filter(x => x[0] === 'PASS').length;
results.forEach(x => console.log(x[0] + '  ' + x[1] + (x[2] ? '  ← ' + x[2] : '')));
console.log('\n' + pass + ' of ' + results.length + ' passed');
process.exit(pass === results.length ? 0 : 1);
