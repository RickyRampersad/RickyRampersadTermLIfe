// HELP 868: the pending report is read once, slim and cached (30 November 2026: an agent's "1" timed out at 7 to 9 seconds).
// Pinned: a pendings list, a case and the client look-up together read the report's full range once; the copy keeps only the
// columns HELP 868 uses; a second execution (memo cleared) is served from the script cache without reading the sheet; a new
// report (another row) is read afresh; dates come back as ISO text. Every policy here is invented.
process.env.GS_PATH = __dirname + '/../apps-script/Help868.gs';
const { makeEnv } = require('./harness');
let fails = 0;
const ok = (l, c, x = '') => { console.log((c ? '  PASS  ' : '  FAIL  ') + l + (x ? '  ' + x : '')); if (!c) fails++; };
const env = makeEnv();
let reads = 0;
function sheet(name, rows, count) {
  const s = { rows: rows.map(r => r.slice()) };
  return Object.assign(s, { getName: () => name, getLastRow: () => s.rows.length, getLastColumn: () => Math.max(0, ...s.rows.map(r => r.length)),
    getDataRange: () => ({ getValues: () => { if (count) reads++; return s.rows.map(r => r.slice()); } }), appendRow: r => { s.rows.push(r.slice()); },
    getRange: (r, c, nr, nc) => ({ getValues: () => Array.from({ length: nr || 1 }, (_, i) => Array.from({ length: nc || 1 }, (_, j) => { const row = s.rows[r - 1 + i] || []; return row[c - 1 + j] == null ? '' : row[c - 1 + j]; })),
      setValue: v => { while (s.rows.length < r) s.rows.push([]); s.rows[r - 1][c - 1] = v; } }) });
}
const extra = Array.from({ length: 150 }, (_, i) => 'UNUSED_' + i);
const RH = ['POLICY', 'Agent Name', 'Client Name', 'REQUIREMENT_CODE', 'requirement_name', 'REQUIREMENT_STATUS', 'WHO_ACTS_NEXT', 'DAYS_SINCE_SUBMISSION', 'REQUIREMENT_DATE', 'CLIENT_CELL_PHONE', 'INGENIUM_STATUS_CODE'].concat(extra);
const row = (pol, phone) => [pol, 'Neil Ramnanan', 'SAM SAMPLE', 'FACTF', 'Fact find form', 'Ordered - awaiting receipt', 'Agent', 12, new Date('2026-11-20T10:00:00'), phone, 'PERU'].concat(extra.map(() => 'x'));
const report = sheet('Branch Pendings_2026-11-30-0800', [RH, row('5000000601', '868-555-0601'), row('5000000602', '868-555-0602')], true);
const chase = sheet('Pendings Chase', [['Policy', 'Agent', 'Task', 'Owner', 'Due', 'Open tasks', 'Overdue', 'Last note at', 'Last note by', 'Last note', 'Earlier notes', 'Updated'],
  ['5000000601', 'Neil Ramnanan', '', '', '', 1, 0, '', '', '', '[]', ''], ['5000000602', 'Neil Ramnanan', '', '', '', 1, 0, '', '', '', '[]', '']]);
const agents = sheet('HELP868 Agents', [['Agent no.', 'Name', 'WhatsApp number', 'Active', 'Pendings'], ['A10024', 'Neil Ramnanan', '868 555 0001', 'Yes', 'Yes']]);
const tabs = [agents, chase, report];
const ss = { getSheets: () => tabs, getSheetByName: n => tabs.find(t => t.getName() === n) || null, insertSheet: n => { const s = sheet(n, []); tabs.push(s); return s; } };
env.ss_ = () => ss; env.SpreadsheetApp.openById = () => ss; env.tBookId_ = () => 'BOOK'; env.tTz_ = () => 'America/Port_of_Spain'; env.log_ = () => {};
env.tReportTabs_ = (sheets, prefix) => sheets.filter(s => /^branch pendings/i.test(s.getName()));
env.tTeam_ = () => ({ people: [{ name: 'Neil Ramnanan', no: 'A10024', email: 'n@example.com', role: 'agent', active: true }] });
env.gcmAiKey_ = () => ''; env.tSfOn_ = () => false;
const props = env.PropertiesService.getScriptProperties(); const KEY = 'k'.repeat(24); props.setProperty('HELP868_KEY', KEY);
const call = (phone, action, extra) => env.help868Route_({ key: KEY, phone, action, ...(extra || {}) });

const p = call('8685550001', 'help868.pendings'); const c = call('8685550001', 'help868.case', { policy: '0601' }); const m = call('8685550601', 'help868.mine');
ok('a list, a case and a client look-up read the report once', reads === 1 && p.total === 2 && c.found && m.found, 'reads ' + reads);
const g = env.help868ReportGrid_(report);
ok('the copy keeps only the columns HELP 868 uses', g[0].length === 11 && g[0].indexOf('UNUSED_0') < 0, g[0].length);
ok('dates come back as ISO text', /^2026-11-20T/.test(String(g[1][g[0].indexOf('REQUIREMENT_DATE')])) && c.requirements[0].since === '2026-11-20', c.requirements[0] && c.requirements[0].since);
for (const k of Object.keys(env.h868GridMemo_)) delete env.h868GridMemo_[k];
call('8685550001', 'help868.pendings');
ok('the next execution is served from the cache, not the sheet', reads === 1, 'reads ' + reads);
report.appendRow(row('5000000603', '868-555-0603'));
ok('a changed report is read afresh', call('8685550001', 'help868.pendings').total >= 2 && reads === 2, 'reads ' + reads);

console.log(fails ? '\n' + fails + ' FAILED' : '\nall passed');
process.exit(fails ? 1 : 0);
