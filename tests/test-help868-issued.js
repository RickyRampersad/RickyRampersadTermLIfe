// HELP 868: issued on Guardian's record, still on the pending list (29 November 2026).
// Pinned: a policy on the pending report is "already issued" when Ingenium (status 1), a Branch Portfolio tab (In force) or a
// Premium Due tab (billed) says so, and every source that agrees is named; Ingenium codes other than 1 and the pending P-codes,
// and "Not in force" on the portfolio, are "closed"; a pending P-code alone is still pending. Penny leaves those policies out of
// the chase list and names them apart; a case look-up says there is nothing to send; an agent's own report of an item on such a
// policy clears; the daily pass keeps the "HELP868 Issued Still Pending" tab, sends nothing until HELP868_ISSUED_TO is set, then
// e-mails head office once, asks again only after three working days, and marks a policy cleared once it leaves the report.
// Subjects carry no time. Nothing at the weekend. Every policy, client and agent here is invented.
process.env.GS_PATH = __dirname + '/../apps-script/Help868.gs';
const { makeEnv } = require('./harness');
let fails = 0;
const ok = (l, c, x = '') => { console.log((c ? '  PASS  ' : '  FAIL  ') + l + (x ? '  ' + x : '')); if (!c) fails++; };
const env = makeEnv();
function sheet(name, rows) {
  const s = { rows: rows.map(r => r.slice()) };
  return Object.assign(s, {
    getName: () => name, getLastRow: () => s.rows.length, getLastColumn: () => Math.max(0, ...s.rows.map(r => r.length)),
    getDataRange: () => ({ getValues: () => s.rows.map(r => r.slice()) }),
    appendRow: r => { s.rows.push(r.slice()); },
    getRange: (r, c, nr, nc) => ({
      getValues: () => Array.from({ length: nr || 1 }, (_, i) => Array.from({ length: nc || 1 }, (_, j) => { const row = s.rows[r - 1 + i] || []; return row[c - 1 + j] == null ? '' : row[c - 1 + j]; })),
      setValues: vs => vs.forEach((v, i) => v.forEach((x, j) => { while (s.rows.length < r + i) s.rows.push([]); s.rows[r - 1 + i][c - 1 + j] = x; })),
      setValue: v => { while (s.rows.length < r) s.rows.push([]); s.rows[r - 1][c - 1] = v; }
    })
  });
}
const RH = ['POLICY', 'application_number', 'Agent Name', 'REQUIREMENT_CODE', 'requirement_name', 'WHO_ACTS_NEXT', 'RAG_STATUS', 'REQUIREMENT_STATUS', 'DAYS_SINCE_SUBMISSION', 'Client Name', 'REQUIREMENT_DATE', 'FEED_LATEST_POLICY_UPDATE', 'INGENIUM_STATUS_CODE', 'INGENIUM_ISSUE_DATE', 'INGENIUM_STATUS_CHANGE_DATE'];
const row = (pol, code, name, ing, iss) => [pol, '', 'Neil Ramnanan', code, name, 'Agent', 'Amber', 'Ordered - awaiting receipt', 10, 'Sam Sample', '2026-11-20', '2026-11-26', ing, iss, iss];
const report = sheet('Branch Pendings_2026-11-29-1307', [RH,
  row('5000000101', 'AGEAD', 'Proof of identity', '1', '2026-11-27'),      // issued: Ingenium, portfolio and premium due all agree
  row('5000000102', 'PRADD', 'Proof of address', 'PCRU', ''),             // pending P-code, but the portfolio says in force
  row('5000000103', 'FINQ', 'Financial questionnaire', 'PCCU', ''),       // pending P-code, but premium due bills it
  row('5000000104', 'MEDEX', 'Medical exam', 'C', '2026-05-06'),          // closed in Ingenium
  row('5000000105', 'FACTF', 'Fact find form', 'PERU', ''),               // genuinely pending
  row('5000000106', 'AGEAD', 'Proof of identity', 'PECU', '')]);          // pending P-code, portfolio says Not in force
const chase = sheet('Pendings Chase', [['Policy', 'Agent', 'Task', 'Owner', 'Due', 'Open tasks', 'Overdue', 'Last note at', 'Last note by', 'Last note', 'Earlier notes', 'Updated'],
  ...['5000000101', '5000000102', '5000000103', '5000000104', '5000000105', '5000000106'].map(p => [p, 'Neil Ramnanan', '', '', '', 0, 0, '', '', '', '[]', '29 Nov 2026, 1:10 PM'])]);
const portfolio = sheet('Branch Portfolio_2026-11-29-1244', [['POLICY_ID', 'PORTFOLIO_STATUS', 'STATUS_CODE', 'PLAN_CODE', 'ISSUE_DATE'],
  ['5000000101', 'In force', '1', 'ECT651', '2026-11-27'], ['5000000102', 'In force', '1', 'CR3RP1', '2026-11-25'], ['5000000106', 'Not in force', 'B', 'CR3RP1', '2026-01-10'], ['5000009999', 'In force', '1', 'LIFEV1', '2020-01-01']]);
const dues = sheet('Premium Due_2026-11-29-1255', [['PREMIUM_DUE_STATUS', 'NEXT_INSTALLMENT_DUE_DATE', 'POLICY_ID', 'ISSUE_DATE'],
  ['Due in next 30 days', '2026-12-27', '5000000101', '2026-11-27'], ['Due in next 30 days', '2026-12-24', '5000000103', '2026-11-24']]);
const agents = sheet('HELP868 Agents', [['Agent no.', 'Name', 'WhatsApp number', 'Active', 'Pendings'], ['', 'Neil Ramnanan', '+1 (868) 555-0101', 'Yes', '']]);
const tabs = [agents, chase, report, portfolio, dues];
const ss = { getSheets: () => tabs, getSheetByName: n => tabs.find(t => t.getName() === n) || null, insertSheet: n => { const s = sheet(n, []); tabs.push(s); return s; } };
env.ss_ = () => ss; env.SpreadsheetApp.openById = () => ss; env.tBookId_ = () => 'BOOK'; env.tTz_ = () => 'America/Port_of_Spain'; env.log_ = () => {};
env.tReportTabs_ = (sheets, prefix) => { const want = prefix.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/s$/, ''); return sheets.filter(s => s.getName().toLowerCase().replace(/[^a-z0-9]+/g, ' ').indexOf(want) === 0 && !/chase/i.test(s.getName())); };
const realFmt = env.Utilities.formatDate;
env.Utilities.formatDate = (d, tz, f) => { const p2 = n => ('0' + n).slice(-2), y = d.getFullYear();
  if (f === 'yyMMdd') return p2(y % 100) + p2(d.getMonth() + 1) + p2(d.getDate());
  if (f === 'yyyy-MM-dd HH:mm') return y + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  if (f === 'yyyy-MM-dd') return y + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  return realFmt(d, tz, f); };
const mails = []; env.svcMailSend_ = o => { mails.push(o); }; env.tMsSend_ = (to, subject, html, o) => { mails.push({ to, subject, htmlBody: html, o }); }; env.tMsCreds_ = () => true;
env.TRANSITION = { CC: ['boss@example.com'], MS_FROM: 'support@example.com' };
env.tTeam_ = () => ({ people: [{ name: 'Neil Ramnanan', no: 'A10024', email: 'neil@example.com', role: 'agent', active: true }] });
env.gcmAiKey_ = () => ''; env.tSfOn_ = () => false;
const props = env.PropertiesService.getScriptProperties();
const KEY = 'k'.repeat(24), base = { key: KEY, phone: '+18685550101' }, route = p => env.help868Route_(p);
props.setProperty('HELP868_KEY', KEY);

// what the check finds
const iss = env.help868Issued_(true), m = iss.map;
ok('all three sources are found by their headings', iss.sources.ingenium === true && /Branch Portfolio/.test(iss.sources.portfolio) && /Premium Due/.test(iss.sources.premiumDue), JSON.stringify(iss.sources));
ok('Ingenium, portfolio and premium due agreeing are all named', m['5000000101'] && m['5000000101'].kind === 'issued' && m['5000000101'].by.join() === 'Ingenium,Branch Portfolio,Premium Due' && m['5000000101'].issued === '2026-11-27', JSON.stringify(m['5000000101']));
ok('the portfolio alone is enough', m['5000000102'] && m['5000000102'].kind === 'issued' && m['5000000102'].by.join() === 'Branch Portfolio');
ok('premium due alone is enough', m['5000000103'] && m['5000000103'].kind === 'issued' && m['5000000103'].by.join() === 'Premium Due');
ok('an Ingenium code other than 1 or a P-code is closed', m['5000000104'] && m['5000000104'].kind === 'closed' && /code C/.test(m['5000000104'].shows));
ok('not in force on the portfolio is closed', m['5000000106'] && m['5000000106'].kind === 'closed');
ok('a pending P-code alone stays pending', !m['5000000105']);
ok('a policy not on the pending report is never listed', !m['5000009999']);
ok('the open requirement is carried with its code and name', m['5000000101'].open.join() === 'AGEAD Proof of identity');

// sign Neil in
route({ ...base, action: 'help868.code', agentNo: 'A10024' });
const code = (/letter-spacing:4px[^>]*>(\d{6})</.exec((mails[mails.length - 1] || {}).htmlBody || '') || [])[1];
ok('signed in for the tests', route({ ...base, action: 'help868.verify', code }).verified === true);
mails.length = 0;

const pend = route({ ...base, action: 'help868.pendings' });
ok('pendings: only the genuinely pending policy is in the chase list and the count', pend.total === 1 && pend.cases.length === 1 && pend.cases[0].policy === '5000000105', JSON.stringify(pend.cases));
ok('pendings: the issued and closed ones are listed apart, with what Guardian\'s record shows', (pend.alreadyIssued || []).length === 5 && pend.alreadyIssued.every(x => x.says && x.confirmedBy.length) && /nothing needs to be sent/.test(pend.alreadyIssued.find(x => x.policy === '5000000101').says));
ok('pendings: Penny is told not to count or chase them', /NOT pending/.test(pend.note));

const kase = route({ ...base, action: 'help868.case', policy: '0101' });
ok('case: says it is already issued, and the requirements are left over', kase.found && kase.alreadyIssued && kase.alreadyIssued.issued === '2026-11-27' && kase.requirementsAreStale === true && kase.stall.reason === 'already_issued' && /do not ask the agent to send them/.test(kase.note), JSON.stringify(kase.stall));
const live = route({ ...base, action: 'help868.case', policy: '0105' });
ok('case: a genuinely pending policy is untouched', live.found && !live.alreadyIssued && !live.requirementsAreStale && live.stall && live.stall.reason !== 'already_issued');

// the ping: true or false only
const ping = route({ action: 'help868.ping' }).issuedCheck;
ok('ping: the check is reported as true or false only', ping && Object.values(ping).every(v => typeof v === 'boolean') && ping.portfolioTab && ping.premiumDueTab && ping.anyOnList && ping.toHeadOffice === false, JSON.stringify(ping));

// the daily pass
const MON = new Date('2026-11-30T09:00:00'), TUE = new Date('2026-12-01T09:00:00'), FRI = new Date('2026-12-04T09:00:00'), SAT = new Date('2026-12-05T09:00:00');
ok('pass: nothing at the weekend', env.help868IssuedPass_(SAT).weekend === true);
let p1 = env.help868IssuedPass_(MON);
const tab = tabs.find(t => t.getName() === 'HELP868 Issued Still Pending'), H = env.H868I.HEAD, ci = k => H.indexOf(k);
ok('pass: with no head office address, the tab is kept and nothing is sent', p1.added === 5 && p1.sent === false && mails.length === 0 && tab && tab.rows.length === 6, JSON.stringify(p1));
props.setProperty('HELP868_ISSUED_TO', 'newbusiness@example.com'); props.setProperty('HELP868_ISSUED_CC', 'anika@example.com');
let p2 = env.help868IssuedPass_(MON);
const mail = mails[0];
ok('pass: once the address is set, head office gets one e-mail with every policy', p2.sent === true && mails.length === 1 && mail.to === 'newbusiness@example.com' && mail.cc === 'anika@example.com' &&
  ['5000000101', '5000000102', '5000000103', '5000000104', '5000000106'].every(p => mail.htmlBody.indexOf(p) > -1) && mail.htmlBody.indexOf('5000000105') < 0, JSON.stringify(p2));
ok('pass: the subject names what it is about and carries no time or deadline', /^Pending list: 5 policies already issued or closed/.test(mail.subject) && !/\d{1,2}:\d{2}|noon|\bam\b|\bpm\b|by \d|today|urgent/i.test(mail.subject), mail.subject);
ok('pass: the body asks for the action and a reply to all, with no clock on it', /Please action this and reply to all with:/.test(mail.htmlBody) && !/\d{1,2}:\d{2}|noon/i.test(mail.htmlBody));
ok('pass: each row records that head office was told', tab.rows.slice(1).every(r => r[ci('Told head office')] === '2026-11-30'));
mails.length = 0;
ok('pass: the next day, nothing is sent again', env.help868IssuedPass_(TUE).sent === false && mails.length === 0);
// head office clears two of them: they leave the report
report.rows = report.rows.filter(r => r[0] !== '5000000101' && r[0] !== '5000000104');
let p3 = env.help868IssuedPass_(FRI);
ok('pass: a policy that has left the report is marked cleared', p3.cleared === 2 && tab.rows.find(r => r[0] === '5000000101')[ci('Cleared')] === '2026-12-04', JSON.stringify(p3));
ok('pass: three working days on, the rest are asked again under "still showing"', p3.sent === true && mails.length === 1 && /Still showing from earlier/.test(mails[0].htmlBody) && mails[0].htmlBody.indexOf('5000000101') < 0 && /on this list since 2026-11-30/.test(mails[0].htmlBody) && /^Pending list: 3 policies/.test(mails[0].subject), mails[0] && mails[0].subject);

// the watch: an item the agent reported on an issued policy clears
const SH = env.H868S.HEAD, sub = sheet('HELP868 Submissions', [SH, SH.map(k => ({ Reference: 'H8S-261128-001', When: '2026-11-28 10:00', Agent: 'Neil Ramnanan', Policy: '5000000102', Items: 'Proof of address', Status: 'Sent to underwriting', Due: '2026-11-30 10:00', Codes: 'PRADD' })[k] || '')]);
tabs.push(sub);
env.help868Issued_(true);
const w = env.help868WatchPass_(MON);
ok('watch: an agent-reported item on an issued policy is cleared, naming the record', w.cleared === 1 && /^Cleared: issued 2026-11-25 \(Branch Portfolio\)/.test(sub.rows[1][SH.indexOf('Status')]), sub.rows[1][SH.indexOf('Status')]);

console.log(fails ? '\n' + fails + ' FAILED' : '\nall passed');
process.exit(fails ? 1 : 0);
