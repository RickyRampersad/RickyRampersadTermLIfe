// HELP 868: settled on Guardian's record, written into Salesforce, and the pending tasks closed (1 December 2026).
// A policy with an issue date and a premium-paying status on the production report or the portfolio gets its Salesforce record
// brought up to date and its pending tasks closed, with the reason in the Description; delivery tasks and tasks naming a policy
// still pending stay open; a backdated issue date is not used as the settled date; preview changes nothing. Every person and policy is invented.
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
      setValues: vs => vs.forEach((v, i) => v.forEach((x, j) => { while (s.rows.length < r + i) s.rows.push([]); s.rows[r - 1 + i][c - 1 + j] = x; })) }) });
}
const D = s => new Date(s + 'T12:00:00');
const prod = sheet('Branch Production_2026-12-01-0700', [['POLICY_ID', 'ISSUE_DATE', 'SETTLED_MONTH', 'POLICY_STATUS', 'WRITING_AGENT_NAME'],
  ['5000000101', D('2026-11-30'), '2026-11', '1', 'Agent One'],          // settled: record behind, two pending tasks + a delivery task
  ['5000000102', D('2026-11-27'), '2026-11', 'Premium Paying', 'Agent Two'], // settled: record already right except issue date
  ['5000000103', '', '2026-11', '1', 'Agent Three'],                    // no issue date: not settled
  ['5000000104', D('2026-11-20'), '2026-11', 'Not taken', 'Agent Four'], // status says not: not settled
  ['5000000106', D('2026-08-27'), '2026-11', '1', 'Agent Six']]);         // backdated: issue before the application
const port = sheet('Branch Portfolio 2026-12-01', [['POLICY_ID', 'PORTFOLIO_STATUS', 'ISSUE_DATE'],
  ['5000000105', 'In force', D('2026-11-30')],                           // settled from the portfolio
  ['5000000107', 'Not in force', D('2026-10-01')]]);                     // never counts
const tabs = [prod, port];
const book = { getSheets: () => tabs, getSheetByName: n => tabs.find(t => t.getName() === n) || null };
const ownTabs = []; const own = { getSheets: () => ownTabs, getSheetByName: n => ownTabs.find(t => t.getName() === n) || null, insertSheet: n => { const s = sheet(n, []); ownTabs.push(s); return s; } };
env.SpreadsheetApp.openById = () => book; env.tBookId_ = () => 'BOOK'; env.ss_ = () => own; env.tTz_ = () => 'America/Port_of_Spain'; env.log_ = () => {};
env.tReportTabs_ = (sheets, prefix) => sheets.filter(s => s.getName().toLowerCase().indexOf(prefix.toLowerCase()) === 0);
env.tSfOn_ = () => true;
const realFmt = env.Utilities.formatDate;
env.Utilities.formatDate = (d, tz, f) => { const p2 = n => ('0' + n).slice(-2); if (f === 'yyyy-MM-dd') return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); if (f === 'yyyy-MM-dd HH:mm') return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' 09:00'; return realFmt(d, tz, f); };
const RECS = [
  { Id: 'a01', POLICY__c: '5000000101', Date_Settled__c: null, ISSUE_DATE__c: null, Policy_Status_Description__c: 'Underwriting incomplete', App_Received_Date__c: '2026-10-20', AGENT__r: { Name: 'Agent One' } },
  { Id: 'a01d', POLICY__c: '5000000101-D', Date_Settled__c: null, ISSUE_DATE__c: null, Policy_Status_Description__c: null, App_Received_Date__c: '2026-10-20', AGENT__r: { Name: 'Agent Joint' } },
  { Id: 'a02', POLICY__c: '5000000102', Date_Settled__c: '2026-11-27', ISSUE_DATE__c: null, Policy_Status_Description__c: 'Premium Paying', App_Received_Date__c: '2026-11-16', AGENT__r: { Name: 'Agent Two' } },
  { Id: 'a03', POLICY__c: '5000000103', Date_Settled__c: null, ISSUE_DATE__c: null, Policy_Status_Description__c: 'Underwriting incomplete', App_Received_Date__c: '2026-11-01', AGENT__r: { Name: 'Agent Three' } },
  { Id: 'a04', POLICY__c: '5000000104', Date_Settled__c: null, ISSUE_DATE__c: null, Policy_Status_Description__c: null, App_Received_Date__c: '2026-11-01', AGENT__r: { Name: 'Agent Four' } },
  { Id: 'a05', POLICY__c: '5000000105', Date_Settled__c: null, ISSUE_DATE__c: null, Policy_Status_Description__c: null, App_Received_Date__c: '2026-11-10', AGENT__r: { Name: 'Agent Five' } },
  { Id: 'a06', POLICY__c: '5000000106', Date_Settled__c: null, ISSUE_DATE__c: null, Policy_Status_Description__c: null, App_Received_Date__c: '2026-10-28', AGENT__r: { Name: 'Agent Six' } }];
const TASKS = [
  { Id: 't1', Subject: 'Mon 30 Nov - SETTLEMENT - Sam Sample - 5000000101 - first premium', Task_Type__c: 'Pendings', WhatId: null, Description: 'Opened by the Branch Manager.', Owner: { Name: 'Staff A' } },
  { Id: 't2', Subject: 'UW - Sam Sample', Task_Type__c: '', WhatId: 'a01', Description: null, Owner: { Name: 'Staff A' } },
  { Id: 't3', Subject: 'DD - Sam Sample - 5000000101: deliver contract', Task_Type__c: 'Pendings', WhatId: null, Description: null, Owner: { Name: 'Staff A' } },
  { Id: 't4', Subject: 'SETTLEMENT - Pat Sample - 5000000105/5000000103 - confirm readings', Task_Type__c: 'Pendings', WhatId: null, Description: null, Owner: { Name: 'Staff B' } },
  { Id: 't5', Subject: 'Pending Case Feedback: 5000000106', Task_Type__c: 'Pendings', WhatId: null, Description: null, Owner: { Name: 'Staff C' } }];
const queries = [], sends = [];
env.tSfQuery_ = q => { queries.push(q); if (/FROM CLIENT_PORTFOLIO__c/.test(q)) return RECS.map(r => Object.assign({}, r));
  if (/FROM Task/.test(q)) return TASKS.filter(t => q.indexOf("'" + t.WhatId + "'") > -1 || (t.Subject.match(/\d{10}/g) || []).some(p => q.indexOf("'%" + p + "%'") > -1)); return []; };
env.tSfSend_ = (m, path, body) => { sends.push({ m, path, body }); return {}; };

// Preview: nothing written.
let r = env.help868SettleSync_(false, new Date('2026-12-01T09:00:00'));
ok('preview finds the settled policies on the record (production and portfolio), not the ones without an issue date or with a not-settled status',
  r.settledOnRecord === 4 && !r.error, JSON.stringify({ n: r.settledOnRecord, e: r.error }));
ok('preview writes nothing to Salesforce', sends.length === 0, sends.length);
ok('preview logs to the HELP868 Settled Sync tab', ownTabs.some(t => t.getName() === 'HELP868 Settled Sync' && t.rows.length > 1));

// Run.
r = env.help868SettleSync_(true, new Date('2026-12-01T09:00:00'));
const patch = id => sends.filter(s => s.path === '/sobjects/CLIENT_PORTFOLIO__c/' + id).map(s => s.body)[0];
const p1 = patch('a01');
ok('a policy behind gets the settled date, the issue date and Premium Paying (code 1)',
  p1 && p1.Date_Settled__c === '2026-11-30' && p1.ISSUE_DATE__c === '2026-11-30' && p1.Policy_Status_Description__c === 'Premium Paying' && p1.Policy_Status_Code__c === '1', JSON.stringify(p1));
ok('the joint "-D" record is brought up to date too', !!patch('a01d'));
const p2 = patch('a02');
ok('a record already settled keeps its settled date; only the blank issue date is filled', p2 && !('Date_Settled__c' in p2) && p2.ISSUE_DATE__c === '2026-11-27' && !('Policy_Status_Description__c' in p2), JSON.stringify(p2));
ok('no issue date, or a status that is not premium paying: the record is not touched', !patch('a03') && !patch('a04'));
ok('a policy settled only on the portfolio is updated', patch('a05') && patch('a05').Date_Settled__c === '2026-11-30');
const p6 = patch('a06');
ok('a backdated issue date (before the application) is not used as the settled date, and is listed for a person',
  p6 && !('Date_Settled__c' in p6) && p6.Policy_Status_Description__c === 'Premium Paying' && r.rows.some(x => x.pol === '5000000106' && /before the application/.test(x.note)), JSON.stringify(p6));
const closed = id => sends.filter(s => s.path === '/sobjects/Task/' + id).map(s => s.body)[0];
ok('the settled policy\'s pending tasks are closed, by subject and by the record they hang off', closed('t1') && closed('t2') && closed('t1').Status === 'Completed');
ok('the reason is written in the Description, after what was there', /^Opened by the Branch Manager\.\n\nClosed by the branch system, 2026-12-01: policy 5000000101 is settled \(issued 2026-11-30, premium paying, per Branch Production/.test(closed('t1').Description), closed('t1') && closed('t1').Description);
ok('a delivery task is never closed', !closed('t3'));
ok('a task that also names a policy still pending stays open, and says why', !closed('t4') && r.rows.some(x => /5000000103, still pending: left open/.test(x.note)));
ok('the backdated policy\'s pending task is still closed (it is in force)', !!closed('t5'));
ok('no Chatter post anywhere', !sends.some(s => /FeedItem/.test(s.path)));
ok('the counts add up', r.tasksClosed === 3 && r.updated === 5, JSON.stringify({ t: r.tasksClosed, u: r.updated }));

// The cap.
sends.length = 0; const MAX = env.H868Y.MAX; env.H868Y.MAX = 2;
r = env.help868SettleSync_(true, new Date('2026-12-01T09:00:00'));
ok('a run stops at the cap and says how many are left for the next run', sends.length === 2 && r.left > 0, JSON.stringify({ s: sends.length, left: r.left }));
env.H868Y.MAX = MAX;

// The route: branch manager only.
env.help868Session_ = () => ({ name: 'Agent One', role: 'agent' });
ok('an agent cannot run it', /Only the branch manager/.test(env.help868SettleSyncRoute_({}, '8680000002').error || ''));
env.help868Session_ = () => ({ name: 'Ricky Rampersad', role: 'bm' }); sends.length = 0;
r = env.help868SettleSyncRoute_({ run: '' }, '8680000001');
ok('the branch manager previews by default', r.ok && r.mode === 'preview' && sends.length === 0);
console.log(fails ? '\n' + fails + ' FAILED' : '\nALL PASS'); process.exit(fails ? 1 : 0);
