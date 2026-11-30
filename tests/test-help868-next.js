// HELP 868: work my list (30 November 2026): one case at a time with the client's full name and the full policy number, the trail
// first, one question, the answer held to its date; a date moved twice goes to the unit manager; "I already sent it" copies the
// Salesforce task owner. Every person and policy here is invented.
// (from test-help868-actions.js) the action engine (29 November 2026). Every pending case gets one owner, one action and a due date; the agent's part
// on the trail sends it to head office underwriting, not back to the agent; preview mode (the default) sends only to the branch
// manager, saying who it would have gone to; "on" e-mails agents and support, puts the head-office pack in support@ Drafts (or
// sends it when HELP868_UW_DIRECT = yes); asked twice with no movement copies Ellen; once a working day; cleared cases are timed;
// the scorecard counts what each holder has past due. Every person and policy here is invented.
process.env.GS_PATH = __dirname + '/../apps-script/Help868.gs';
const { makeEnv } = require('./harness');
let fails = 0;
const ok = (l, c, x = '') => { console.log((c ? '  PASS  ' : '  FAIL  ') + l + (x ? '  ' + x : '')); if (!c) fails++; };
const env = makeEnv();
function sheet(name, rows) {
  const s = { rows: rows.map(r => r.slice()) };
  return Object.assign(s, { getName: () => name, getLastRow: () => s.rows.length, getLastColumn: () => Math.max(0, ...s.rows.map(r => r.length)),
    getDataRange: () => ({ getValues: () => s.rows.map(r => r.slice()) }), appendRow: r => { s.rows.push(r.slice()); },
    getRange: (r, c, nr, nc) => ({ getValues: () => Array.from({ length: nr || 1 }, (_, i) => Array.from({ length: nc || 1 }, (_, j) => { const row = s.rows[r - 1 + i] || []; return row[c - 1 + j] == null ? '' : row[c - 1 + j]; })),
      setValues: vs => vs.forEach((v, i) => v.forEach((x, j) => { while (s.rows.length < r + i) s.rows.push([]); s.rows[r - 1 + i][c - 1 + j] = x; })),
      setValue: v => { while (s.rows.length < r) s.rows.push([]); s.rows[r - 1][c - 1] = v; } }) });
}
const RH = ['POLICY', 'Agent Name', 'Client Name', 'requirement_name', 'REQUIREMENT_STATUS', 'WHO_ACTS_NEXT', 'ESCALATION_LEVEL', 'SETTLEMENT_READINESS', 'DAYS_SINCE_SUBMISSION', 'DAYS_SINCE_LAST_ACTIVITY', 'CASH_COMPLAINT_RISK', 'SUSPENDED_AMOUNT', 'FOLLOWUP_OVERDUE', 'PACE_VS_TYPE', 'DAYS_VS_TYPE_AVERAGE', 'REQUIREMENT_CATEGORY', 'FEED_LATEST_POLICY_UPDATE', 'INGENIUM_STATUS_CODE', 'INGENIUM_ISSUE_DATE'];
const r = (pol, agent, name, who, o) => [pol, agent, 'SAM SAMPLE', name, 'Ordered - awaiting receipt', who, (o && o.esc) || 'Agent follow-up', (o && o.one) ? 'One requirement from settlement' : 'No - multiple requirements open', (o && o.days) || 20, (o && o.quiet) || 5, (o && o.cash) ? 'Yes - held 60+ days' : 'No', (o && o.cash) || 0, 'No', (o && o.slow) ? 'Slower than typical' : 'Within typical', (o && o.slow) || -2, 'Forms & Declarations', '2026-11-27', (o && o.ing) || 'PERU', ''];
const report = sheet('Branch Pendings_2026-11-30-0800', [RH,
  r('5000000501', 'Neil Ramnanan', 'Proof of address', 'Agent', { days: 70, quiet: 21 }),
  r('5000000502', 'Neil Ramnanan', 'Fact find form', 'Agent'),
  r('5000000503', 'Daniel Bhagwandas', 'Doctor report', 'Doctor / Third Party', { slow: 30 }),
  r('5000000504', 'Daniel Bhagwandas', 'Medical exam', 'Client (attend exam)', { one: true }),
  r('5000000505', 'Neil Ramnanan', 'Proof of identity', 'Agent', { ing: '1' }),
  r('5000000506', 'Daniel Bhagwandas', 'Signed acceptance', 'Agent', { cash: 34706 })]);
const chase = sheet('Pendings Chase', [['Policy', 'Agent', 'Task', 'Owner', 'Due', 'Open tasks', 'Overdue', 'Last note at', 'Last note by', 'Last note', 'Earlier notes', 'Updated'],
  ['5000000501', 'Neil Ramnanan', 'x', 'Azariah Griffith', '', 1, 0, '', '', '', '[]', ''], ['5000000503', 'Daniel Bhagwandas', 'x', 'Sasha Lalla', '', 1, 0, '', '', '', '[]', '']]);
const SH = env.H868S.HEAD, subs = sheet('HELP868 Submissions', [SH, SH.map(k => ({ Reference: 'H8S-261126-001', When: '2026-11-26 10:00', Agent: 'Neil Ramnanan', Policy: '5000000501', Items: 'Proof of address (utility bill)', How: 'Log Book', Status: 'Sent to underwriting' })[k] || '')]);
const allow = sheet('HELP868 Agents', [['Agent no', 'Name', 'WhatsApp number', 'Active', 'Pendings'], ['A00427', 'Ricky Rampersad', '8680000001', 'Yes', 'Yes'], ['A10024', 'Neil Ramnanan', '8680000002', 'Yes', 'Yes'], ['A13682', 'Daniel Bhagwandas', '8680000003', 'Yes', 'Yes'], ['S1', 'Azariah Griffith', '8680000004', 'Yes', 'Yes']]);
const port = sheet('Branch Portfolio 2026-12-06', [['POLICY_ID', 'PORTFOLIO_STATUS', 'ANNUALIZED_PREMIUM', 'DAYS_PAST_PAID_TO_DATE', 'WRITING_AGENT_NAME'], ['5000000999', 'In force', '1', '0', 'Someone Else']]);
const tabs = [chase, report, subs, allow, port];
const ss = { getSheets: () => tabs, getSheetByName: n => tabs.find(t => t.getName() === n) || null, insertSheet: n => { const s = sheet(n, []); tabs.push(s); return s; } };
env.ss_ = () => ss; env.SpreadsheetApp.openById = () => ss; env.tBookId_ = () => 'BOOK'; env.tTz_ = () => 'America/Port_of_Spain'; env.log_ = () => {};
env.tReportTabs_ = (sheets, prefix) => sheets.filter(s => /^branch pendings/i.test(s.getName()));
env.tTeam_ = () => ({ people: [
  { name: 'Ricky Rampersad', no: 'A00427', email: 'ricky@example.com', role: 'bm', active: true }, { name: 'Neil Ramnanan', no: 'A10024', email: 'neil@example.com', role: 'agent', active: true },
  { name: 'Daniel Bhagwandas', no: 'A13682', email: 'daniel@example.com', role: 'agent', active: true }, { name: 'Azariah Griffith', no: 'S1', email: 'azariah@example.com', role: 'staff', active: true },
  { name: 'Sasha Lalla', no: 'S2', email: 'sasha@example.com', role: 'staff', active: true }] });
env.tSameClient_ = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
env.tSupportFor_ = n => ({ name: /Daniel/.test(n) ? 'Sasha Lalla' : 'Azariah Griffith' });
env.help868LogBook_ = () => []; env.help868Mailbox_ = p => p === '5000000506' ? [{ day: '2026-11-25', gist: 'Signed acceptance attached for review' }] : [];
const realFmt = env.Utilities.formatDate;
env.Utilities.formatDate = (d, tz, f) => { const p2 = n => ('0' + n).slice(-2); if (f === 'yyyy-MM-dd') return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); if (f === 'd MMM') return d.getDate() + ' ' + ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()]; return realFmt(d, tz, f); };
const mails = [], drafts = []; env.tMsSend_ = (to, subject, html, o) => mails.push({ to: [].concat(to).join(','), subject, html, o }); env.help868MsDraft_ = (to, subject, html, o) => drafts.push({ to: [].concat(to).join(','), subject, html, o });
const props = env.PropertiesService.getScriptProperties(); props.setProperty('HELP868_FRESH_TO', 'ricky@example.com');
const MON = new Date('2026-11-30T07:00:00'), TUE = new Date('2026-12-01T07:00:00'), THU = new Date('2026-12-03T07:00:00'), FRI = new Date('2026-12-04T07:00:00'), SAT = new Date('2026-12-05T07:00:00');


env.help868FreshWarning_ = () => ''; env.help868Notes_ = () => []; env.help868PendTask_ = () => null; env.svcMailSend_ = o => mails.push({ to: o.to, subject: o.subject, html: o.htmlBody });
env.tTeam_ = (orig => () => { const t = orig(); t.people.find(p => p.name === 'Neil Ramnanan').unit = 'Akaash Kalladeen'; t.people.push({ name: 'Akaash Kalladeen', no: 'A06869', email: 'akaash@example.com', role: 'um', active: true }); return t; })(env.tTeam_);
const NEIL = '8680000002', call = (action, extra) => env.help868Route_(Object.assign({ key: 'k', phone: NEIL, action }, extra || {}));
env.help868On_ = () => true; env.help868KeyOk_ = () => true; env.help868Rate_ = () => true;
let n = call('help868.case', { policy: '' });
ok('One case with no policy is the next case: 502, the client in full, the full policy number', n.found && n.case.policy === '5000000502' && n.case.client === 'Sam Sample', JSON.stringify(n));
ok('the part already on the trail (501) is not asked: it is support\'s to push', n.remainingAfterThis === 0 && n.case.policy !== '5000000501');
ok('one question, tap options with what each means, no numbers', n.ask.question === 'When will you send the Fact find form?' && n.ask.options[0] === '📅 Today' && n.ask.options.includes('✅ Already sent') && /will_send/.test(n.ask.answers['📅 Tomorrow']) && n.ask.options.every(o => [...o].length <= 20 && !/^\d/.test(o)));
ok('without the respond.io token nothing is sent and she asks in words', n.sentToChat === false && /never numbers/.test(n.note));
ok('the issued policy (505) is never asked about', !JSON.stringify(n).includes('5000000505'));
let c = call('help868.commit', { policy: '0502', item: 'Fact find form', kind: 'will_send', by: '3 Dec 2030' });
ok('the answer is a promise with its date, read back as a day', c.ok && c.by === '2030-12-03' && /send it by \*\w{3} 3 Dec\*/.test(c.message), JSON.stringify(c));
n = call('help868.next');
ok('with every case dated or on the trail, the list is finished', n.found === false && n.waitingOnADate === 1 && n.agentPartDone === 1 && /Every case of yours has a date/.test(n.message), JSON.stringify(n));
// a date that has come: "has it gone?"
const ct = tabs.find(t => t.getName() === 'HELP868 Commitments'); ct.rows[1][6] = '2020-01-02'; ct.rows[1][1] = '2020-01-01 09:00';
n = call('help868.next');
ok('the date he gave has come: he is asked whether it has gone', n.found && n.ask.kind === 'promise' && /would go by 2 Jan\. Has it gone\?/.test(n.ask.question) && n.ask.options[0] === "✅ Yes, it's sent", JSON.stringify(n.ask));
// he moves it again, and again: the unit manager is told
mails.length = 0;
c = call('help868.commit', { policy: '0502', item: 'Fact find form', kind: 'will_send', by: '5 Dec 2030' });
ok('first move: the old date marked missed, no manager yet', c.datesMissed === 1 && !c.managerTold && ct.rows[1][8] === 'Missed' && !mails.some(m => /moved the date/.test(m.subject)), JSON.stringify(c));
ct.rows[2][6] = '2020-01-09';
c = call('help868.commit', { policy: '0502', item: 'Fact find form', kind: 'will_send', by: '8 Dec 2030' });
const mv = mails.find(m => /has moved the date on 5000000502 2 times/.test(m.subject));
ok('second move: Akaash is told, Neil copied, asked to call him, no clock in the subject', c.datesMissed === 2 && c.managerTold === 'Akaash' && mv && /akaash@example.com/.test(mv.to) && /Please action this and reply to all with:/.test(mv.html) && /date number 3/.test(c.message), JSON.stringify(c));
// "I already sent it": support is held to it, the Salesforce task owner copied
props.setProperty('HELP868_APPROVER', 'kamla@example.com'); mails.length = 0;
const sub = call('help868.submitted', { policy: '0501', items: 'Proof of address', how: 'Log Book', to: 'front desk', on: '28 Nov' });
const hand = mails.find(m => /reports 5000000501 done/.test(m.subject));
ok('"already sent": support has it with a due date, the task owner (Azariah) and Akaash copied', sub.ok && sub.salesforceOwner === 'Azariah' && hand && hand.o && /azariah@example.com/.test(hand.o.cc.join(",")) && /akaash@example.com/.test(hand.o.cc.join(",")), JSON.stringify(sub) + ' ' + JSON.stringify(hand && hand.o));

// the branch manager's 6am post for the group: first names and the last four only
const post = env.help868GroupPost_(new Date('2026-12-01T05:45:00'));
ok('the group post: dated headline, by agent, first name and last four only, the issued one left out', /^\*Branch Pending · Tue 1 Dec\*/.test(post) && /\*Neil\* \(1\): Sam ·0502 fact find form \(date given: \d+ [A-Z][a-z]{2}\)/.test(post) && !/0501/.test(post) && /2 are with the branch and head office/.test(post) && /Sam ·0504 medical exam \(one from settlement\)/.test(post) && !/5000000/.test(post) && !/0505/.test(post) && !/Sample/.test(post), post);
ok('the group post: where to take a concern, and an ask', /Message HELP 868 and say \*work my list\*/.test(post) && /Reply here with the one case you are closing today\.$/.test(post));
const fetched = []; env.UrlFetchApp.fetch = (url, o) => { fetched.push({ url, body: JSON.parse(o.payload) }); return { getResponseCode: () => 200 }; };
props.setProperty('HELP868_RIO_TOKEN', 'tok'); mails.length = 0;
const bp = env.help868BmPost(new Date('2026-12-01T05:45:00'));
ok('at 5:45 the post goes to the branch manager on WhatsApp as text, and by e-mail', bp.whatsapp && bp.mailed && fetched.some(f => /phone:%2B18680000001\/message$/.test(f.url) && f.body.message.type === 'text' && /Branch Pending/.test(f.body.message.text)) && mails.some(m => m.subject === 'Branch Pending post for the group'), JSON.stringify(bp));
ok('not at the weekend', env.help868BmPost(new Date('2026-12-05T05:45:00')).weekend === true);
const ap = env.help868Route_({ key: 'k', phone: '8680000001', action: 'help868.attention', post: 'yes' }), an = env.help868Route_({ key: 'k', phone: NEIL, action: 'help868.attention', post: 'yes' });
ok('"post" from the branch manager returns the group post; an agent gets the normal view', /^\*Branch Pending/.test(ap.post) && !an.post && an.scope === 'own');

// support: "needs my attention" leads with what is theirs
props.deleteProperty('HELP868_ACTIONS_DAY'); env.help868ActionRun_(new Date('2026-12-02T07:00:00'));
const az = env.help868Route_({ key: 'k', phone: '8680000004', action: 'help868.attention' });
ok('staff: their own Salesforce cases first, with the full policy, and what agents say they sent waiting on them', az.yours && az.yours.cases >= 1 && az.yours.top.some(x => x.policy === '5000000501') && az.yours.agentSaysSent.some(x => x.policy === '5000000501' && x.agent === 'Neil'), JSON.stringify(az.yours));

// tap buttons on WhatsApp once the respond.io token is set
props.setProperty('HELP868_RIO_TOKEN', 'tok'); const qr = []; env.UrlFetchApp.fetch = (url, o) => { qr.push({ url, body: JSON.parse(o.payload) }); return { getResponseCode: () => 200 }; };
ct.rows.forEach((r, i) => { if (i) { r[8] = 'Done'; r[1] = '2020-01-01 09:00'; } });
n = call('help868.next');
const q1 = qr.find(x => x.body.message.type === 'quick_reply');
ok('the case goes to the chat as tap buttons: full name and policy in the text, the answers as buttons', n.sentToChat === true && q1 && /phone:%2B18680000002\/message$/.test(q1.url) && /\*Sam Sample, 5000000502\*/.test(q1.body.message.title) && /When will you send the Fact find form\?/.test(q1.body.message.title) && q1.body.message.replies.length === 6 && /ALREADY in the chat/.test(n.note), JSON.stringify(q1 && q1.body));
qr.length = 0; const hb = call('help868.case', { buttons: 'how' });
ok('"already sent": how it went in, as buttons', hb.sentToChat && qr[0].body.message.replies.join('|') === '📘 Log Book|✉️ E-mail|🤝 By hand');
c = call('help868.commit', { policy: '0502', item: 'Fact find form', kind: 'will_send', by: '📅 Tomorrow' });
ok('a tapped "Tomorrow" is the next working day', c.ok && /^\d{4}-\d\d-\d\d$/.test(c.by), JSON.stringify(c));
ok('the relative days', env.help868RelDay_('📅 Later this week', new Date('2026-12-01T09:00:00')) === '2026-12-04' && env.help868RelDay_('Next week', new Date('2026-12-01T09:00:00')) === '2026-12-09' && env.help868RelDay_('later this week', new Date('2026-12-04T09:00:00')) === '2026-12-08');
props.deleteProperty('HELP868_RIO_TOKEN');

// a name declared twice in one Apps Script project overwrites the first (30 Nov 2026: a second H868W broke the watch)
const src = require('fs').readFileSync(__dirname + '/../apps-script/Help868.gs', 'utf8'), names = [...src.matchAll(/^(?:var|function)\s+([A-Za-z0-9_$]+)/gm)].map(m => m[1]);
ok('no name is declared twice in Help868.gs', names.length === new Set(names).size, names.filter((x, i) => names.indexOf(x) !== i).join(', '));

console.log(fails ? '\n' + fails + ' FAILED' : '\nall passed');
process.exit(fails ? 1 : 0);
