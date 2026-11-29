// HELP 868: a client asks where their own application stands (29 November 2026).
// Pinned: the WhatsApp number is the proof: only applications whose client phone on the newest pending report (cell, second
// cell, home or business, seven-digit numbers read as 868) is that number are shown; open requirements are sorted into what is
// needed from the client, what is with their agent and what is with Guardian, closed ones are left out; nothing about money,
// comments or another client's policy comes back; an issued policy says so; last digits narrow it to one; no match is found
// false (the assistant logs the normal ticket); the key is still required. Every client and policy here is invented.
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
      setValue: v => { while (s.rows.length < r) s.rows.push([]); s.rows[r - 1][c - 1] = v; } }) });
}
const RH = ['POLICY', 'Agent Name', 'Client Name', 'REQUIREMENT_CODE', 'requirement_name', 'REQUIREMENT_STATUS', 'WHO_ACTS_NEXT', 'DAYS_SINCE_SUBMISSION', 'FEED_LATEST_POLICY_UPDATE', 'mode_premium', 'SUSPENDED_AMOUNT', 'requirement_comment', 'CLIENT_CELL_PHONE', 'CLIENT_CELL_PHONE_2', 'CLIENT_HOME_PHONE', 'CLIENT_BUSINESS_PHONE', 'INGENIUM_STATUS_CODE', 'INGENIUM_ISSUE_DATE'];
const r = (pol, client, name, st, who, days, cell, cell2, ing) => [pol, 'Neil Ramnanan', client, 'X', name, st, who, days, '2026-11-27', '450.00', '1200.00', 'underwriter note: secret', cell, cell2 || '', '', '', ing || 'PERU', ''];
const report = sheet('Branch Pendings_2026-11-30-0800', [RH,
  r('5000000301', 'PAT SAMPLE', 'Medical exam', 'Ordered - awaiting receipt', 'Client (attend exam)', 21, '868-555-0301'),
  r('5000000301', 'PAT SAMPLE', 'Proof of address', 'Ordered - awaiting receipt', 'Agent', 21, '868-555-0301'),
  r('5000000301', 'PAT SAMPLE', 'Doctor report', 'Ordered - awaiting receipt', 'Doctor / Third Party', 21, '868-555-0301'),
  r('5000000301', 'PAT SAMPLE', 'Fact find form', 'Received and accepted', 'Agent', 21, '868-555-0301'),
  r('5000000302', 'PAT SAMPLE', 'Signed acceptance', 'Ordered - awaiting receipt', 'Client (sign acceptance)', 9, '', '5550301'),
  r('5000000303', 'PAT SAMPLE', 'Proof of identity', 'Ordered - awaiting receipt', 'Agent', 4, '868 555 0301', '', '1'),
  r('5000000399', 'KIM OTHER', 'Medical exam', 'Ordered - awaiting receipt', 'Client (attend exam)', 30, '868-555-0399')]);
const tabs = [report];
const ss = { getSheets: () => tabs, getSheetByName: n => tabs.find(t => t.getName() === n) || null, insertSheet: n => { const s = sheet(n, []); tabs.push(s); return s; } };
env.ss_ = () => ss; env.SpreadsheetApp.openById = () => ss; env.tBookId_ = () => 'BOOK'; env.tTz_ = () => 'America/Port_of_Spain'; env.log_ = () => {};
env.tReportTabs_ = (sheets, prefix) => sheets.filter(s => /^branch pendings/i.test(s.getName()));
const props = env.PropertiesService.getScriptProperties();
const KEY = 'k'.repeat(24); props.setProperty('HELP868_KEY', KEY);
const route = p => env.help868Route_(p);

ok('the key is still required', route({ action: 'help868.mine', key: 'x', phone: '8685550301' }).error === 'Not allowed.');
const me = route({ action: 'help868.mine', key: KEY, phone: '+1 (868) 555-0301' });
ok('found by the WhatsApp number: cell, second cell (seven digits read as 868), all three', me.found && me.applications.length === 3, JSON.stringify(me.applications && me.applications.map(a => a.policy)));
const a1 = me.applications.find(a => a.policy === '...0301');
ok('sorted by who acts: the client, the agent, Guardian; received ones left out', a1.neededFromYou.join() === 'Medical exam' && a1.withYourAgent.join() === 'Proof of address' && a1.withGuardian.join() === 'Doctor report' && a1.status === 'pending' && a1.daysSinceSubmission === 21 && a1.firstName === 'Pat' && a1.agent === 'Neil', JSON.stringify(a1));
ok('a signed acceptance is the client\'s to do', me.applications.find(a => a.policy === '...0302').neededFromYou.join() === 'Signed acceptance');
const a3 = me.applications.find(a => a.policy === '...0303');
ok('an issued policy says so and nothing more is needed', a3.status === 'issued' && /issued/.test(a3.says) && !a3.neededFromYou);
const txt = JSON.stringify(me);
ok('no money, no comments, no full policy number, no other client', !/450|1200|secret|5000000301|KIM|0399/.test(txt), txt.slice(0, 200));
ok('last digits narrow it to one', route({ action: 'help868.mine', key: KEY, phone: '8685550301', policy: '0302' }).applications.length === 1);
ok('another client sees only theirs', route({ action: 'help868.mine', key: KEY, phone: '8685550399' }).applications.map(a => a.policy).join() === '...0399');
const no = route({ action: 'help868.mine', key: KEY, phone: '8685550000' });
ok('no match: found false, and the normal ticket', no.found === false && /normal Application update ticket/.test(no.message));
ok('no sign-in is needed (the number is the proof)', me.verified === undefined && !me.needCode);

console.log(fails ? '\n' + fails + ' FAILED' : '\nall passed');
process.exit(fails ? 1 : 0);
