// HELP 868: is every tab of the Branch Portfolio current? (29 November 2026)
// Pinned: the older premium-dues tab is "behind" when it shows as pending a policy that a newer record (the Branch Portfolio
// export, Premium Due billing, Ingenium on the pending report) shows in force; a tab more than one working day old is behind
// (the pending report by its feed date, an export by the date in its name); the branch is e-mailed once a day, with no time in
// the subject, to HELP868_FRESH_TO or else HELP868_OWNER; nothing at the weekend; Penny's lists and cases carry a dataWarning
// while the books are behind and none once they are current; the ping says booksCurrent as true or false.
// Every policy here is invented.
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
const RH = ['POLICY', 'Agent Name', 'REQUIREMENT_CODE', 'requirement_name', 'REQUIREMENT_STATUS', 'Client Name', 'FEED_LATEST_POLICY_UPDATE', 'INGENIUM_STATUS_CODE', 'INGENIUM_ISSUE_DATE'];
const report = sheet('Branch Pendings_2026-11-30-0800', [RH,
  ['5000000201', 'Neil Ramnanan', 'AGEAD', 'Proof of identity', 'Ordered - awaiting receipt', 'Sam Sample', '2026-11-27', '1', '2026-11-27'],
  ['5000000205', 'Neil Ramnanan', 'FACTF', 'Fact find form', 'Ordered - awaiting receipt', 'Lee Sample', '2026-11-27', 'PERU', '']]);
const chase = sheet('Pendings Chase', [['Policy', 'Agent', 'Task', 'Owner', 'Due', 'Open tasks', 'Overdue', 'Last note at', 'Last note by', 'Last note', 'Earlier notes', 'Updated'],
  ['5000000205', 'Neil Ramnanan', '', '', '', 0, 0, '', '', '', '[]', '30 Nov 2026, 8:10 AM']]);
const portfolio = sheet('Branch Portfolio_2026-11-29-1244', [['POLICY_ID', 'PORTFOLIO_STATUS', 'STATUS_CHANGE_DATE', 'ISSUE_DATE'],
  ['5000000202', 'In force', '2026-11-27', '2026-11-27'], ['5000000203', 'In force', '2026-11-27', '2026-11-20'], ['5000000209', 'In force', '2020-01-01', '2020-01-01']]);
const dues = sheet('Premium Due_2026-11-29-1255', [['PREMIUM_DUE_STATUS', 'POLICY_ID', 'ISSUE_DATE'], ['Due in next 30 days', '5000000204', '2026-11-24']]);
const old = sheet('Branch Portfolio', [['Agent', 'Number', 'Client', 'Status', 'Status(2)', 'Status Description', 'Issue Date'],
  ['Neil Ramnanan', '5000000201', 'Sam Sample', '3', 'Pending', 'Awaiting Settlement', '2026-10-15'],
  ['Neil Ramnanan', '5000000202', 'Kim Sample', '3', 'Pending', 'Underwriting incomplete. Missing Reqts', '2026-11-20'],
  ['Neil Ramnanan', '5000000203', 'Pat Sample', '3', 'Pending', 'Underwriting incomplete', '2026-11-20'],
  ['Neil Ramnanan', '5000000204', 'Jo Sample', '3', 'Pending', 'Underwriting complete. Missing Settlement Reqts', '2026-11-24'],
  ['Neil Ramnanan', '5000000205', 'Lee Sample', '3', 'Pending', 'Underwriting incomplete', '2026-11-24'],
  ['Neil Ramnanan', '5000000209', 'Ann Sample', '0', '', 'Premium Paying', '2020-01-01']]);
const agents = sheet('HELP868 Agents', [['Agent no.', 'Name', 'WhatsApp number', 'Active', 'Pendings'], ['', 'Neil Ramnanan', '+1 (868) 555-0101', 'Yes', '']]);
const tabs = [old, agents, chase, report, portfolio, dues];
const ss = { getSheets: () => tabs, getSheetByName: n => tabs.find(t => t.getName() === n) || null, insertSheet: n => { const s = sheet(n, []); tabs.push(s); return s; } };
env.ss_ = () => ss; env.SpreadsheetApp.openById = () => ss; env.tBookId_ = () => 'BOOK'; env.tTz_ = () => 'America/Port_of_Spain'; env.log_ = () => {};
env.tReportTabs_ = (sheets, prefix) => { const n = s => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), want = n(prefix).replace(/s$/, ''); return sheets.filter(s => n(s.getName()).indexOf(want) === 0 && !/chase/i.test(s.getName())).sort((a, b) => b.getName() < a.getName() ? -1 : 1); };
const realFmt = env.Utilities.formatDate;
env.Utilities.formatDate = (d, tz, f) => { const p2 = n => ('0' + n).slice(-2), y = d.getFullYear();
  if (f === 'yyMMdd') return p2(y % 100) + p2(d.getMonth() + 1) + p2(d.getDate());
  if (f === 'yyyy-MM-dd HH:mm') return y + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  if (f === 'yyyy-MM-dd') return y + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  return realFmt(d, tz, f); };
const mails = []; env.svcMailSend_ = o => { mails.push(o); }; env.tMsSend_ = (to, subject, html) => { mails.push({ to, subject, htmlBody: html }); }; env.tMsCreds_ = () => true;
env.TRANSITION = { CC: ['boss@example.com'], MS_FROM: 'support@example.com' };
env.tTeam_ = () => ({ people: [{ name: 'Neil Ramnanan', no: 'A10024', email: 'neil@example.com', role: 'agent', active: true }] });
env.gcmAiKey_ = () => ''; env.tSfOn_ = () => false;
const props = env.PropertiesService.getScriptProperties();
const KEY = 'k'.repeat(24), base = { key: KEY, phone: '+18685550101' }, route = p => env.help868Route_(p);
props.setProperty('HELP868_KEY', KEY); props.setProperty('HELP868_OWNER', 'owner@example.com');

const MON = new Date('2026-11-30T08:00:00'), TUE = new Date('2026-12-01T08:00:00'), THU = new Date('2026-12-03T08:00:00');
env.help868Issued_(true);
let f = env.help868Fresh_(MON);
ok('the older premium-dues tab is found by its headings and checked', f.tabs.some(t => t.name === 'Branch Portfolio' && t.label === 'the premium-dues tab'), JSON.stringify(f.tabs.map(t => t.name)));
ok('pending there but in force on a newer record is a clash: export, Premium Due and Ingenium all count', f.clash.count === 4 && ['5000000201', '5000000202', '5000000203', '5000000204'].every(p => f.clash.policies.some(c => c.policy === p)), JSON.stringify(f.clash));
ok('a policy pending everywhere is no clash, and a paying one is no clash', !f.clash.policies.some(c => c.policy === '5000000205' || c.policy === '5000000209'));
ok('one working day old is still current (Friday data on Monday)', f.tabs.filter(t => t.name !== 'Branch Portfolio').every(t => t.behind === false), JSON.stringify(f.tabs));
ok('the clash is named as a problem with its count', f.problems.length === 1 && /Branch Portfolio is behind: 4 policies/.test(f.problems[0]), JSON.stringify(f.problems));

ok('pass: nothing at the weekend', env.help868FreshPass_(new Date('2026-12-05T08:00:00')).weekend === true && mails.length === 0);
let p = env.help868FreshPass_(MON);
ok('pass: the owner gets one e-mail, no time in the subject, the examples and every tab checked', p.mailed && mails.length === 1 && mails[0].to === 'owner@example.com' && /^Branch Portfolio: 1 thing to refresh$/.test(mails[0].subject) && /5000000202/.test(mails[0].htmlBody) && /Premium Due_2026-11-29-1255/.test(mails[0].htmlBody), mails[0] && mails[0].subject);
ok('pass: run again the same day, nothing more is sent', env.help868FreshPass_(MON).mailed === true && mails.length === 1);

// Penny says her data is behind
route({ ...base, action: 'help868.code', agentNo: 'A10024' });
const code = (/letter-spacing:4px[^>]*>(\d{6})</.exec(mails[mails.length - 1].htmlBody) || [])[1];
route({ ...base, action: 'help868.verify', code });
const pend = route({ ...base, action: 'help868.pendings' });
ok('Penny: the list carries a data warning while the books are behind', pend.dataWarning && /behind today/.test(pend.dataWarning.say) && pend.dataWarning.problems.length === 1);
ok('Penny: so does a case', !!route({ ...base, action: 'help868.case', policy: '0205' }).dataWarning);
ok('ping: booksCurrent is false, and true or false only', route({ action: 'help868.ping' }).booksCurrent === false);

// the older tab is refreshed: no clash. But by Thursday, Friday's exports are three working days old.
old.rows = old.rows.map((r, i) => i && r[1] !== '5000000205' && r[1] !== '5000000209' ? [r[0], r[1], r[2], '0', '', 'Premium Paying', r[6]] : r);
f = env.help868Fresh_(MON);
ok('refreshed the same Monday: no clash, nothing behind', f.clash.count === 0 && f.problems.length === 0, JSON.stringify(f.problems));
mails.length = 0; props.deleteProperty('HELP868_FRESH'); p = env.help868FreshPass_(MON);
ok('pass: all current, nothing is sent and Penny drops the warning', p.ok && mails.length === 0 && !route({ ...base, action: 'help868.pendings' }).dataWarning && route({ action: 'help868.ping' }).booksCurrent === true);
f = env.help868Fresh_(THU);
ok('Thursday: the exports and the pending report are behind, with their dates; the dateless tab is judged only by clashes', ['Branch Pendings_2026-11-30-0800', 'Branch Portfolio_2026-11-29-1244', 'Premium Due_2026-11-29-1255'].every(n => f.tabs.find(t => t.name === n).behind) && !f.tabs.find(t => t.name === 'Branch Portfolio').behind && f.problems.length === 3 && f.problems.some(x => /holds data of 2026-11-27, 4 working days old/.test(x)), JSON.stringify(f.problems));
props.setProperty('HELP868_FRESH_TO', 'kamla@example.com, owner@example.com');
p = env.help868FreshPass_(THU);
ok('HELP868_FRESH_TO overrides the owner', mails.length === 1 && mails[0].to === 'kamla@example.com,owner@example.com');

console.log(fails ? '\n' + fails + ' FAILED' : '\nall passed');
process.exit(fails ? 1 : 0);
