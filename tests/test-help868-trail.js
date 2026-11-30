// HELP 868: check the trail before asking, ask the one question that moves the case, hold the answer to its date, and say when
// support last followed up in Salesforce (30 November 2026). Pinned: an item the agent reported, logged or e-mailed is marked
// onTrail and never asked for again; e-mail words are matched but never shown; askNext asks the agent's own item first, then the
// client's, else says nothing is needed; a promise with a date goes on HELP868 Commitments and becomes the due date, and a missed
// one says so; help or "cannot reach the client" e-mails the support person; the action engine names the last Salesforce note
// (date, who, how long ago) and counts support with none in 3+ working days, and groups head-office cases by underwriter.
// Every person and policy here is invented.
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
const RH = ['POLICY', 'application_number', 'Agent Name', 'Client Name', 'REQUIREMENT_CODE', 'requirement_name', 'REQUIREMENT_STATUS', 'WHO_ACTS_NEXT', 'DAYS_SINCE_SUBMISSION', 'DAYS_SINCE_LAST_ACTIVITY', 'FEED_LATEST_POLICY_UPDATE', 'underwriter_id', 'INGENIUM_STATUS_CODE'];
const r = (pol, name, who, uw) => [pol, '', 'Neil Ramnanan', 'PAT SAMPLE', 'X', name, 'Ordered - awaiting receipt', who, 30, 20, '2026-11-27', uw || 'UW1', 'PERU'];
const report = sheet('Branch Pendings_2026-11-30-0800', [RH,
  r('5000000701', 'Proof of address', 'Agent'), r('5000000701', 'Annual Returns Owner', 'Agent'),
  r('5000000702', 'Medical exam', 'Client (attend exam)'),
  r('5000000703', 'Doctor report', 'Doctor / Third Party', 'UW1'), r('5000000704', 'Doctor report', 'Doctor / Third Party', 'UW2')]);
const chase = sheet('Pendings Chase', [['Policy', 'Agent', 'Task', 'Owner', 'Due', 'Open tasks', 'Overdue', 'Last note at', 'Last note by', 'Last note', 'Earlier notes', 'Updated'],
  ['5000000701', 'Neil Ramnanan', 'x', 'Azariah Griffith', '', 1, 0, '19 Nov, 9:00 AM', 'Azariah Griffith', 'secret words', '[]', ''],
  ['5000000702', 'Neil Ramnanan', 'x', 'Azariah Griffith', '', 1, 0, '27 Nov, 3:00 PM', 'Azariah Griffith', 'secret', '[]', ''],
  ['5000000703', 'Neil Ramnanan', 'x', 'Sasha Lalla', '', 1, 0, '', '', '', '[]', '']]);
const SH = env.H868S.HEAD, subs = sheet('HELP868 Submissions', [SH, SH.map(k => ({ Reference: 'H8S-261126-001', When: '2026-11-26 10:00', Agent: 'Neil Ramnanan', Policy: '5000000701', Items: 'utility bill', How: 'Log Book' })[k] || '')]);
const agents = sheet('HELP868 Agents', [['Agent no', 'Name', 'WhatsApp number', 'Active', 'Pendings'], ['A10024', 'Neil Ramnanan', '868 555 0001', 'Yes', 'Yes']]);
const tabs = [agents, chase, report, subs];
const ss = { getSheets: () => tabs, getSheetByName: n => tabs.find(t => t.getName() === n) || null, insertSheet: n => { const s = sheet(n, []); tabs.push(s); return s; } };
env.ss_ = () => ss; env.SpreadsheetApp.openById = () => ss; env.tBookId_ = () => 'BOOK'; env.tTz_ = () => 'America/Port_of_Spain'; env.log_ = () => {};
env.tReportTabs_ = (sheets, prefix) => sheets.filter(s => /^branch pendings/i.test(s.getName()));
env.tTeam_ = () => ({ people: [{ name: 'Neil Ramnanan', no: 'A10024', email: 'neil@example.com', role: 'agent', active: true }, { name: 'Ricky Rampersad', no: 'A00427', email: 'ricky@example.com', role: 'bm', active: true }, { name: 'Azariah Griffith', no: 'S1', email: 'azariah@example.com', role: 'staff', active: true }] });
env.tSameClient_ = (a, b) => String(a).toLowerCase() === String(b).toLowerCase(); env.tSupportFor_ = () => ({ name: 'Azariah Griffith' });
env.help868LogBook_ = p => p === '5000000702' ? [] : []; env.help868Mailbox_ = p => p === '5000000701' ? [{ day: '2026-11-27', gist: 'Annual returns for the owner attached, confidential note' }] : [];
env.gcmAiKey_ = () => ''; env.tSfOn_ = () => false;
const realFmt = env.Utilities.formatDate;
env.Utilities.formatDate = (d, tz, f) => { const p2 = n => ('0' + n).slice(-2); if (f === 'yyyy-MM-dd') return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); if (f === 'yyMMdd') return String(d.getFullYear()).slice(2) + p2(d.getMonth() + 1) + p2(d.getDate()); if (f === 'yyyy-MM-dd HH:mm') return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); return realFmt(d, tz, f); };
const mails = []; env.tMsSend_ = (to, subject, html, o) => mails.push({ to: [].concat(to).join(','), subject, html }); env.svcMailSend_ = o => mails.push({ to: o.to, subject: o.subject, html: o.htmlBody });
const props = env.PropertiesService.getScriptProperties(); const KEY = 'k'.repeat(24); props.setProperty('HELP868_KEY', KEY); props.setProperty('HELP868_FRESH_TO', 'ricky@example.com');
const call = (action, extra) => env.help868Route_({ key: KEY, phone: '8685550001', action, ...(extra || {}) });

const c1 = call('help868.case', { policy: '0701' });
const addr = c1.requirements.find(q => q.name === 'Proof of address'), ret = c1.requirements.find(q => q.name === 'Annual Returns Owner');
ok('what the agent reported is on the trail and not asked for again', /told HELP 868 it was sent: utility bill/.test(addr.onTrail || ''), JSON.stringify(c1.requirements));
ok('a support@ e-mail naming the item counts, its words never shown', /a support@ e-mail of 2026-11-27 names this policy/.test(ret.onTrail || '') && !/confidential|attached/.test(JSON.stringify(c1)), ret.onTrail);
ok('both done: nothing is asked, it is with underwriting', c1.askNext.kind === 'none' && /Nothing is needed from you/.test(c1.askNext.note) && /onTrail/.test(c1.note));
ok('the case says when support last followed up in Salesforce, no words', c1.task && c1.task.lastFollowUp && /^20\d\d-11-19$/.test(c1.task.lastFollowUp) && !/secret/.test(JSON.stringify(c1)), c1.task && c1.task.lastFollowUp);
const c2 = call('help868.case', { policy: '0702' });
ok('a client item: the question is about the client, with options', c2.askNext.kind === 'client' && /Has Pat done the Medical exam\?/.test(c2.askNext.question) && c2.askNext.options.length === 3, JSON.stringify(c2.askNext));
// promises
ok('a promise needs a date', /date/.test(call('help868.commit', { policy: '0702', item: 'Medical exam', kind: 'client_booked' }).error || ''));
const cm = call('help868.commit', { policy: '0702', item: 'Medical exam', kind: 'client_booked', by: '2026-12-02' });
ok('a promise is filed with a reference and its date', cm.ok && /^H8C-/.test(cm.ref) && cm.by === '2026-12-02' && /booked for \*Wed 2 Dec\*/.test(cm.message), JSON.stringify(cm));
const help = call('help868.commit', { policy: '0701', item: 'Annual returns', kind: 'cannot_reach', note: 'client abroad' });
ok('cannot reach the client: the support person is e-mailed', help.ok && mails.some(m => m.to === 'azariah@example.com' && /cannot reach the client/.test(m.html)));
// the action engine: the promise is the due date; Salesforce follow-up; underwriters
mails.length = 0;
const run = env.help868ActionRun_(new Date('2026-12-03T07:00:00'));
const tab = tabs.find(t => t.getName() === 'HELP868 Actions'), H = env.H868X.HEAD, ci = k => H.indexOf(k), row = p => tab.rows.find(x => x[0] === p);
ok('a missed promise is the due date and says so', row('5000000702')[ci('Due')] === '2026-12-02' && /promised client booked for 2026-12-02, not on the trail yet/.test(row('5000000702')[ci('Why')]), row('5000000702')[ci('Why')]);
ok('the last Salesforce note: date, who, how long ago', /last Salesforce note 20\d\d-11-19 by Azariah \(\d+ working days ago\)/.test(row('5000000701')[ci('Salesforce follow-up')]) && /support last noted it in Salesforce \d+ working days ago \(Azariah\)/.test(row('5000000701')[ci('Why')]), row('5000000701')[ci('Salesforce follow-up')]);
ok('a task with no Chatter note, and no task at all, are both named', /no Chatter note/.test(row('5000000703')[ci('Salesforce follow-up')]) && /no open Salesforce Pendings task/.test(row('5000000704')[ci('Salesforce follow-up')]));
ok('the summary counts support with no Salesforce follow-up, and head office by underwriter', run.supportQuiet['Azariah Griffith'] >= 1 && run.underwriters.some(u => u.uw === 'UW1') && mails.some(m => m.to === 'ricky@example.com' && /No Salesforce follow-up in 3\+ working days/.test(m.html) && /by underwriter/.test(m.html)), JSON.stringify({ q: run.supportQuiet, u: run.underwriters }));

console.log(fails ? '\n' + fails + ' FAILED' : '\nall passed');
process.exit(fails ? 1 : 0);
