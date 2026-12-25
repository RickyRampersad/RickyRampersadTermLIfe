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

/* 4. back to an open renewal: the YES path */
C.girSave_(KEY, { Stage: 'sent', Reminders: JSON.stringify({ consent: { yes: true } }), 'TP only': '' }); w.W.today = '2026-12-21';
w.clear(); r = ask('card');
const card = q0();
check('card: both premiums, cover, agent, underwriter, three taps', card && /Last year you paid/.test(card.title) && /Cover: \*Comprehensive/.test(card.title) && /Your agent: \*Jordan Agent/.test(card.title) && /Underwritten by Guardian General/.test(card.title) && card.replies.length === 3, card);
w.clear(); r = ask('valcheck');
check('value check: first vehicle, Keep TT$108,000 / Update value', q0() && /Keep TT\$108,000/.test(q0().replies[0]) && /Then ask valcheck with n = 2/.test(r.options[0].then), q0());
w.clear(); r = ask('valcheck', { n: 2 });
check('value check: second vehicle, then the add-ons', /Honda Fit/.test(q0().title) && /ask addons/.test(r.options[0].then), r.options);
w.clear(); r = ask('pay');
check('payment: online first as the fastest, five ways, bank details with policy as reference on transfer', r.options.length === 5 && /Online \(fastest\)/.test(r.options[0].tap) && /Online is the fastest/.test(q0().title) && /No paywhen/.test(r.options[0].then) && /Test Bank, account 000-000 · Reference: AP APG 1234/.test(r.options[1].then), r.options.map(o => o.tap));
w.clear(); r = ask('paywhen');
check('pay by when: taps carry a date before the renewal', r.options.every(o => /^\d{4}-\d{2}-\d{2}$/.test(o.day) && o.day < REN), r.options);
r = wa({ act: 'ai', decision: 'approve', values: '1=108000;2=29700', pay: 'transfer', payWhen: r.options[0].day, delivery: 'copy' });
const ans = JSON.parse(w.row(KEY)['Client answer'] || '{}');
check('Renewal answer: approve taken, bank transfer recorded', r.ok && ans.pay && ans.pay.how === 'transfer', { r, pay: ans.pay });
check('Renewal answer: when they will pay is on the note', /Will pay by bank transfer/.test(ans.comment || ''), ans.comment);
w.clear(); r = ask('proof');
check('proof of payment asked: Send proof now / later', q0().replies.join() === '📎 Send proof now,⏰ I\'ll send it later', q0());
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

/* 6. third party only, in writing */
C.girSave_(KEY, { Stage: 'sent', Paid: '', 'TP only': 'TCX 99=2100', Reminders: JSON.stringify({ consent: { yes: true } }) });
w.clear(); r = ask('card');
check('TP only: warning comes before the card', r.ask === 'tponly' && /third party cover only/.test(q0().title) && q0().replies.join() === 'Accept third party,Ask about options,Speak to my agent', q0());
w.clear(); r = ask('card', { ack: 'Accept third party' });
 check('TP only accepted: confirmed in writing, then the card', /Confirmed in writing/.test(texts(w).join()) && /third party only/.test(q0().title) && w.logs.some(l => /in writing/.test(l)), { t: texts(w), l: w.logs });
w.clear(); r = ask('valcheck');
check('value check skips the vehicle now on third party', !/Honda/.test(q0().title), q0().title);

/* 7. typed answers */
w.clear(); r = ask('pay', { said: 'erm whatever is easiest' });
check('typed unclear once: asked again in fewer words, same taps', r.sentToChat && /Please tap one of these/.test(q0().title) && !r.handover, r);
w.clear(); r = ask('pay', { said: 'banana' });
check('typed unclear twice: handed to a person', r.handover === true && /handover/.test(r.note), r);
w.clear(); r = ask('pay');
w.clear(); r = ask('pay', { said: 'I will do a bank transfer' });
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
try { console.log('DBG', C.girClientEmail_(), w.props.GIR_CLIENT_EMAIL, C.girClientNote_(w.row(KEY), { policy: 'X', client: 'A' }, 's', 'b')); } catch (e) { console.log('DBG ERR', e.message); } check('after STOP, the day -5 reminder goes by e-mail, not WhatsApp', tpl(w).length === 0 && w.mails.some(m => /Reminder: your renewal/.test(m)), { t: tpl(w), m: w.mails });

/* 11. add-ons (windscreen, Motor Assist) and third party in plain words: silent until the words come */
{
  const fresh = () => { C.girSave_(KEY, { Stage: 'sent', 'TP only': '', Reminders: JSON.stringify({ consent: { yes: true } }) }); Object.keys(w.cache).forEach(k => delete w.cache[k]); w.clear(); };
  fresh(); delete w.props.GIR_WA_ADDONS; r = ask('addons');
  check('add-ons: silent while their words are empty (nothing sent, on to anychange)', /No add-on to offer\. Ask anychange/.test(r.note) && !qr(w).length, r);
  const SAMPLE = { windscreen: { benefit: 'TEST WS BENEFIT comprehensive.', benefitTp: '', amounts: [{ maxAge: 10, amount: 4000 }, { maxAge: 30, amount: 2500 }] },
    assist: { benefit: 'TEST ASSIST BENEFIT.' }, thirdParty: { covers: 'TEST TP COVERS.', yourShare: 'TEST TP SHARE.', limits: 'TEST TP LIMITS.' } };
  w.props.GIR_WA_ADDONS = JSON.stringify(SAMPLE);
  fresh(); r = ask('addons');
  check('windscreen: asked only for the vehicle without it (Honda, not the Axio with windscreen)', r.kind === 'windscreen' && r.n === 2 && /Windscreen cover for your 2009 Honda Fit/.test(q0().title) && !/Axio/.test(q0().title), q0());
  check('windscreen: benefit stated, approximate amount by age (17 years: TT$2,500), price confirmed first', /TEST WS BENEFIT/.test(q0().title) && /about \*TT\$2,500\*/.test(q0().title) && /confirm the price with you before anything is added/.test(q0().title) && q0().replies.join() === '✅ Yes, add it,No, thank you', q0());
  w.clear(); r = ask('windscreen', { n: '2', ack: 'yes' });
  check('windscreen yes: a request to price it, client told nothing is added yet', /to be priced/.test(r.note) && /Nothing changes until you say yes/.test(r.note) && JSON.parse(w.row(KEY).Reminders).wa.addons.ws['2'] === 'yes' && w.logs.some(l => /wants it, to be priced/.test(l)), r);
  w.clear(); r = ask('addons');
  check('Motor Assist: asked next, benefit stated, three taps', r.kind === 'assist' && /Motor Assist/.test(q0().title) && /TEST ASSIST BENEFIT/.test(q0().title) && q0().replies.join() === '✅ Yes, add it,No, thank you,Already have it', q0());
  w.clear(); r = ask('addons', { said: 'yes please add it' });
  check('Motor Assist typed "yes please add it": confirmed back as Yes, add it', r.pending && /Yes, add it/.test(r.pending.tap), r);
  w.clear(); r = ask('assist', { ack: 'have' });
  check('Motor Assist "Already have it": noted for the team to check, not asked again', /already on the policy, to check/.test(r.note) && /ask addons/i.test(r.note), r);
  w.clear(); r = ask('addons');
  check('add-ons all answered: on to anychange', /Ask anychange/.test(r.note) && !qr(w).length, r);
  w.props.GIR_WA_ADDONS = JSON.stringify(Object.assign({}, SAMPLE, { windscreen: Object.assign({}, SAMPLE.windscreen, { amounts: [] }) }));
  fresh(); r = ask('addons');
  check('windscreen with no amount for the vehicle: stays silent, Motor Assist still asked', r.kind === 'assist', r.kind || r.note);
  w.props.GIR_WA_ADDONS = JSON.stringify(SAMPLE);
  fresh(); C.girSave_(KEY, { 'TP only': 'TCX 99=2100' }); r = ask('tponly');
  check('third party warning: extended with what is covered, the client\'s share and the limits, in one message', qr(w).length === 1 && /What third party cover means/.test(q0().title) && /TEST TP COVERS/.test(q0().title) && /TEST TP SHARE/.test(q0().title) && /TEST TP LIMITS/.test(q0().title), q0());
  w.clear(); r = ask('card', { ack: 'Accept third party' });
  check('written confirmation carries the limits', /TEST TP LIMITS/.test(texts(w).join()), texts(w));
  check('card for a third party vehicle explains third party cover', /What third party cover means/.test(q0().title) && q0().title.length <= 1000 && r.thirdPartyExplained, q0().title.length);
  w.clear(); r = ask('addons');
  check('windscreen not asked on third party while its words are empty', r.kind !== 'windscreen', r.kind || r.note);
  delete w.props.GIR_WA_ADDONS;
}

/* 12. online payment first, "did it go through?", no receipt; third party sees only its own steps */
{
  const R = Object.assign(fixture(), {});
  C.girSave_(KEY, { Stage: 'confirmed', Paid: '', 'TP only': '', 'Client answer': JSON.stringify({ pay: { how: 'online', on: '2026-12-21' } }), Reminders: JSON.stringify({ consent: { yes: true } }) });
  Object.keys(w.cache).forEach(k => delete w.cache[k]); w.props.GIR_WA_NEW = ALLT + ',rrb_renewal_premium_online'; w.clear();
  let wp = C.girWaPremium_(w.row(KEY), R, 4560.5);
  const tm = w.sent.filter(x => x.body && x.body.message && x.body.message.type === 'whatsapp_template').map(x => x.body.message.template)[0] || {};
  const params = JSON.stringify(tm.components || tm);
  check('confirmed premium and the MyGG Online link in one message, with "did it go through" taps', tm.name === 'rrb_renewal_premium_online' && params.includes(C.GIR.PAY.ONLINE) && params.includes('TT$4,560.50') && /I have paid/.test(params) && /Make a Custom Payment/.test(C.GIR_WA_TPL.rrb_renewal_premium_online.body), { name: tm.name });
  check('the online premium message names the underwriter, says no receipt, offers STOP and COMPLAINT, buttons fit', /Guardian General Insurance Limited/.test(C.GIR_WA_TPL.rrb_renewal_premium_online.body) && /No receipt needed/.test(C.GIR_WA_TPL.rrb_renewal_premium_online.body) && /STOP/.test(C.GIR_WA_TPL.rrb_renewal_premium_online.footer) && C.GIR_WA.PAIDQ.length <= 3 && C.GIR_WA.PAIDQ.every(b => b.length <= 20));
  w.props.GIR_WA_NEW = ALLT; w.clear(); wp = C.girWaPremium_(w.row(KEY), R, 4560.5);
  const tm2 = w.sent.filter(x => x.body && x.body.message && x.body.message.type === 'whatsapp_template').map(x => x.body.message.template)[0] || {};
  check('until that template is approved, the approved premium message carries the link', tm2.name === 'rrb_renewal_premium' && JSON.stringify(tm2).includes(C.GIR.PAY.ONLINE), tm2.name);
  w.props.GIR_WA_NEW = ALLT + ',rrb_renewal_premium_online';
  w.clear(); r = ask('paidonline');
  check('"Did your payment go through?" as taps', /Did your payment go through on MyGG Online/.test(q0().title) && q0().replies.length === 3, q0());
  w.clear(); r = ask('paidonline', { ack: 'yes' });
  const remY = JSON.parse(w.row(KEY).Reminders);
  check('went through: no receipt asked, told we confirm with Guardian General', /No receipt needed: we will confirm your payment with Guardian General/.test(r.note) && /PAID ONLINE, TO CONFIRM/.test(r.note), r.note);
  check('their yes is not a confirmed payment: Paid stays empty, a confirm task (test: logged), the payment chase gives way', !w.row(KEY).Paid && remY.wa.paidSaid && remY.pay && remY.pay.said === 'online' && w.logs.some(l => /TEST: would create the confirm task/.test(l)), { paid: w.row(KEY).Paid, pay: remY.pay });
  tick('2026-12-26');
  check('no receipt or certificate message on their word alone', !tpl(w).some(t => /payment_received|certificate_ready/.test(t)), tpl(w));
  C.girSave_(KEY, { Stage: 'confirmed' }); w.clear(); C.girWaToday_(w.row(KEY), R);
  check('renewal-day note says we are confirming their payment, not "please pay"', /confirming your payment with Guardian General/.test(JSON.stringify(w.sent)) && !/please pay today/.test(JSON.stringify(w.sent)), '');
  C.girSave_(KEY, { Reminders: JSON.stringify({ consent: { yes: true } }) }); w.clear(); r = ask('paidonline', { ack: 'no' });
  check('did not go through: offered another try, another way or a person', /Ask payretry/.test(r.note), r.note);
  w.clear(); r = ask('payretry');
  check('retry taps: Try again (with the link), Another way to pay, Speak to someone', q0().replies.join() === '🔁 Try again,💳 Another way to pay,📞 Speak to someone' && r.options[0].then.includes(C.GIR.PAY.ONLINE) && /ask pay/i.test(r.options[1].then) && /handover/.test(r.options[2].then), r.options);
  C.girSave_(KEY, { Stage: 'sent', 'Client answer': '', Reminders: JSON.stringify({ consent: { yes: true } }) }); w.clear(); r = ask('lower');
  check('comprehensive: the change list keeps excess, value and third party', r.options.length === 9, r.options.map(o => o.tap));
  C.girSave_(KEY, { Reminders: JSON.stringify({ consent: { yes: true }, wa: { tp: { choice: 'Accept third party', vehicles: [1, 2] } } }) }); w.clear(); r = ask('lower');
  check('third party: no excess, value or third party options', r.options.length === 6 && !r.options.some(o => /excess|value|Third party only/i.test(o.tap)), r.options.map(o => o.tap));
  w.clear(); r = ask('valcheck');
  check('third party: no value check, straight to the add-ons', /Ask addons/.test(r.note), r.note);
}

const pass = results.filter(x => x[0] === 'PASS').length;
results.forEach(x => console.log(x[0] + '  ' + x[1] + (x[2] ? '  ← ' + x[2] : '')));
console.log('\n' + pass + ' of ' + results.length + ' passed');
process.exit(pass === results.length ? 0 : 1);
