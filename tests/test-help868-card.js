// HELP 868: the agent's case card builds intelligence from the file and never shows the raw underwriter note, underwriter or case
// officer (1 December 2026). Full policy number, each item with its date, what the note means, how to clear it, the 90-day line,
// cash held, a quiet file; it fits WhatsApp's 1,024 characters and always ends on the question. Every person and policy is invented.
process.env.GS_PATH = __dirname + '/../apps-script/Help868.gs';
const { makeEnv } = require('./harness');
let fails = 0;
const ok = (l, c, x = '') => { console.log((c ? '  PASS  ' : '  FAIL  ') + l + (x ? '  ' + x : '')); if (!c) fails++; };
const env = makeEnv(); env.tTz_ = () => 'America/Port_of_Spain';
const realFmt = env.Utilities.formatDate;
env.Utilities.formatDate = (d, tz, f) => { const M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'], W = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  if (f === 'd MMM') return d.getDate() + ' ' + M[d.getMonth()]; if (f === 'EEE d MMM') return W[d.getDay()] + ' ' + d.getDate() + ' ' + M[d.getMonth()]; return realFmt(d, tz, f); };
const now = new Date('2026-12-01T09:00:00');
const x = { days: 136, oneAway: true, cash: 1719.18, cashRisk: true, quiet: 21, slower: 0, uw: '2830000', officer: '8850000', decision: 'Referred',
  items: { 'Verify Information': { since: '2026-08-10', note: 'Kindly verify client\'s full name as the case was data entered as "Sam Sample" however ID submitted differs from same (surname stated as "Other").' } } };
const picked = { left: [{ item: 'Verify Information', who: 'you' }], done: [] };
const card = env.help868CaseCard_('5000000777', x, 'Sam Sample', picked, 'Pat Support', '2026-11-20', 'When will you send the Verify Information?', now);
ok('the full policy number and the client', /\*Sam Sample, 5000000777\*/.test(card), card);
ok('never the underwriter id, the case officer or the decision code', !/2830000|8850000|Referred|Underwriter/.test(card));
ok('never the underwriter\'s note as written', !/data entered as|Kindly verify/.test(card));
ok('what the note means, in plain words', /name on the ID does not match the application/.test(card));
ok('the item with the day it was ordered and its age', /Verify Information\*, since 10 Aug \(113 days\)/.test(card));
ok('the 90-day line, passed', /Past 90 days: head office can now ask for a DCI/.test(card));
ok('the client\'s cash held', /TT\$1,719\.18 of the client's money is held/.test(card));
ok('a quiet file', /No movement on the file for 21 days/.test(card));
ok('support and the last note', /Pat has the Salesforce task; last note/.test(card));
ok('ends on the question', /\*When will you send the Verify Information\?\*$/.test(card));
ok('fits WhatsApp (1,024)', card.length <= 1000, card.length);
const soon = env.help868CaseCard_('5000000778', Object.assign({}, x, { days: 80, cash: 0, cashRisk: false, quiet: 2, items: {} }), 'Sam Sample', picked, '', '', 'Q?', now);
ok('crosses 90 days soon: the date it does', /Crosses 90 days on Fri 11 Dec/.test(soon), soon);
ok('a rated note reads as accept and pay', /rated the case: the client must accept/.test(env.help868Insight_('New premium is $609.25 to be paid')));
ok('a first-premium note reads as the only thing missing', /Only the first premium is missing/.test(env.help868Insight_('1ST PREM')));
ok('owner forms read as signed by the owner', /signed by the policy OWNER/.test(env.help868Insight_('All must be completely signed and filled out by the owner of the policy')));
const many = { left: Array.from({ length: 6 }, (_, i) => ({ item: 'Fact Find Form ' + i, who: 'you' })), done: [] };
const big = env.help868CaseCard_('5000000779', Object.assign({}, x, { items: {} }), 'Sam Sample', many, 'Pat Support', '', 'When will you send them?', now);
ok('a long case still fits and keeps the question', big.length <= 1000 && /\*When will you send them\?\*$/.test(big), big.length);
console.log(fails ? '\n' + fails + ' FAILED' : '\nALL PASS'); process.exit(fails ? 1 : 0);
