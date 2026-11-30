// HELP 868: signed in by the WhatsApp number, own cases first, and "needs my attention" (29 November 2026).
// Pinned: a number on the HELP868 Agents tab with an agent number the Skill Bank holds for the same person is signed in with no
// code; a row with no agent number still needs the code; everyone's list is their own cases first, with what THEY must do and a
// menu, and a manager is told what more they can see; "needs my attention" is scoped: the branch for the BM, the unit (and his own)
// for a unit manager, their own for an agent; it counts escalations to the Branch Manager, cases one requirement from settlement,
// cash held, what the agent must do, issued-but-listed apart; from the portfolio the save window (with agents who left), clawback
// at risk and large suspense, each inside that scope. Every person and policy here is invented.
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
const RH = ['POLICY', 'Agent Name', 'Client Name', 'REQUIREMENT_CODE', 'requirement_name', 'REQUIREMENT_STATUS', 'WHO_ACTS_NEXT', 'ESCALATION_LEVEL', 'SETTLEMENT_READINESS', 'DAYS_SINCE_SUBMISSION', 'SUSPENDED_AMOUNT', 'FEED_LATEST_POLICY_UPDATE', 'INGENIUM_STATUS_CODE', 'INGENIUM_ISSUE_DATE'];
const r = (pol, agent, name, who, esc, ready, days, susp, ing) => [pol, agent, 'SAM SAMPLE', 'X', name, 'Ordered - awaiting receipt', who, esc, ready, days, susp, '2026-11-27', ing || 'PERU', ''];
const report = sheet('Branch Pendings_2026-11-30-0800', [RH,
  r('5000000401', 'Neil Ramnanan', 'Proof of address', 'Agent', 'Branch Manager', 'No - multiple requirements open', 120, '0'),
  r('5000000402', 'Daniel Bhagwandas', 'Medical exam', 'Client (attend exam)', 'Agent follow-up', 'One requirement from settlement', 30, '850.50'),
  r('5000000403', 'Akaash Kalladeen', 'Fact find form', 'Agent', 'Agent follow-up', 'One requirement from settlement', 12, '0'),
  r('5000000404', 'Neil Ramnanan', 'Proof of identity', 'Agent', 'Branch Manager', 'No - multiple requirements open', 60, '0', '1')]);
const chase = sheet('Pendings Chase', [['Policy', 'Agent', 'Task', 'Owner', 'Due', 'Open tasks', 'Overdue', 'Last note at', 'Last note by', 'Last note', 'Earlier notes', 'Updated'],
  ...[['5000000401', 'Neil Ramnanan'], ['5000000402', 'Daniel Bhagwandas'], ['5000000403', 'Akaash Kalladeen'], ['5000000404', 'Neil Ramnanan'], ['5000000405', 'Ricky Rampersad']].map(([p, a]) => [p, a, '', '', '', 1, 0, '', '', '', '[]', '30 Nov 2026, 8:10 AM'])]);
const PH = ['POLICY_ID', 'PORTFOLIO_STATUS', 'DAYS_PAST_PAID_TO_DATE', 'ANNUALIZED_PREMIUM', 'WRITING_AGENT_NAME', 'WRITING_AGENT_STATUS', 'CLAWBACK_RISK', 'COMMISSION_AT_RISK_ESTIMATE', 'PREMIUM_SUSPENSE_AMOUNT'];
const portfolio = sheet('Branch Portfolio_2026-11-29-1244', [PH,
  ['6000000001', 'In force', 75, 12000, 'Neil Ramnanan', 'A', 'Outside chargeback window', 0, 0],
  ['6000000002', 'In force', 90, 6000, 'Gary Sookdeo', 'V', 'At risk: overdue inside chargeback window', 2500, 0],
  ['6000000003', 'In force', 70, 3000, 'Daniel Bhagwandas', 'A', 'At risk: overdue inside chargeback window', 900, 15000],
  ['6000000004', 'In force', 200, 9000, 'Daniel Bhagwandas', 'A', 'Outside chargeback window', 0, 0],
  ['6000000005', 'Not in force', 80, 9000, 'Neil Ramnanan', 'A', 'Lapsed inside chargeback window', 0, 0]]);
const agents = sheet('HELP868 Agents', [['Agent no', 'Name', 'WhatsApp Number', 'Active', 'Pendings'],
  ['A00427', 'Ricky Rampersad', '868 555 0001', 'Yes', 'Yes'], ['A06869', 'Akaash Kalladeen', '868 555 0002', 'Yes', 'Yes'], ['A13682', 'Daniel Bhagwandas', '868 555 0003', 'Yes', 'Yes'], ['', 'Neil Ramnanan', '868 555 0004', 'Yes', 'Yes']]);
const tabs = [agents, chase, report, portfolio];
const ss = { getSheets: () => tabs, getSheetByName: n => tabs.find(t => t.getName() === n) || null, insertSheet: n => { const s = sheet(n, []); tabs.push(s); return s; } };
env.ss_ = () => ss; env.SpreadsheetApp.openById = () => ss; env.tBookId_ = () => 'BOOK'; env.tTz_ = () => 'America/Port_of_Spain'; env.log_ = () => {};
env.tReportTabs_ = (sheets, prefix) => { const n = s => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), want = n(prefix).replace(/s$/, ''); return sheets.filter(s => n(s.getName()).indexOf(want) === 0 && !/chase/i.test(s.getName())); };
env.tTeam_ = () => ({ people: [
  { name: 'Ricky Rampersad', no: 'A00427', email: 'r@example.com', role: 'bm', active: true },
  { name: 'Akaash Kalladeen', no: 'A06869', email: 'a@example.com', role: 'um', unit: 'Akaash Kalladeen', active: true },
  { name: 'Daniel Bhagwandas', no: 'A13682', email: 'd@example.com', role: 'agent', unit: 'Akaash Kalladeen', active: true },
  { name: 'Neil Ramnanan', no: 'A10024', email: 'n@example.com', role: 'agent', active: true }] });
env.tMsSend_ = () => {}; env.tMsCreds_ = () => true; env.gcmAiKey_ = () => ''; env.tSfOn_ = () => false;
const props = env.PropertiesService.getScriptProperties(); const KEY = 'k'.repeat(24); props.setProperty('HELP868_KEY', KEY);
const call = (phone, action, extra) => env.help868Route_({ key: KEY, phone, action, ...(extra || {}) });

// signed in by the number
const bmList = call('8685550001', 'help868.pendings');
ok('the BM is signed in by his WhatsApp number, no code (headings matched loosely: "Agent no" without the full stop)', bmList.verified === true && !bmList.needCode, JSON.stringify(bmList).slice(0, 120));
ok('a row with no agent number still needs the code', call('8685550004', 'help868.pendings').needCode === true);
ok('a number not on the tab gets nothing', call('8685559999', 'help868.pendings').needCode === true);
// own cases first, with what they must do, and the menu
ok('the BM sees his own cases first, and is told he can see the branch', bmList.total === 1 && bmList.cases[0].policy === '5000000405' && bmList.canSeeMore === 'branch' && bmList.menu[0] === 'Needs my attention', JSON.stringify(bmList.cases));
const dl = call('8685550003', 'help868.pendings');
ok('an agent sees only theirs, with what the client must do', dl.total === 1 && dl.cases[0].clientDo.join() === 'Medical exam' && !dl.canSeeMore && dl.menu.includes('I sent something'), JSON.stringify(dl.cases));
ok('the BM can ask for the branch', call('8685550001', 'help868.pendings', { scope: 'all' }).byAgent.length >= 3);

// needs my attention: the branch
const bm = call('8685550001', 'help868.attention');
ok('BM: branch scope, issued kept apart', bm.scope === 'branch' && bm.pending.cases === 3 && bm.pending.issuedStillListed.length === 1 && bm.pending.issuedStillListed[0].policy === '5000000404' && bm.pending.issuedStillListed[0].client === 'Sam Sample', JSON.stringify(bm.pending && bm.pending.issuedStillListed));
ok('BM: escalated to the Branch Manager, one from settlement, cash held', bm.pending.escalatedToBranchManager.count === 1 && bm.pending.escalatedToBranchManager.top[0].policy === '5000000401' && bm.pending.escalatedToBranchManager.top[0].client === 'Sam Sample' && bm.pending.oneFromSettlement.count === 2 && bm.pending.cashHeld.count === 1 && bm.pending.cashHeld.total === 851, JSON.stringify(bm.pending).slice(0, 300));
ok('BM: what agents must do', bm.pending.agentMustDo.count === 2);
ok('BM: save window 61 to 120 days, in force only, with agents who left', bm.portfolio.saveWindow.count === 3 && bm.portfolio.saveWindow.annualPremium === 21000 && bm.portfolio.saveWindow.withAgentsWhoLeft === 1 && bm.portfolio.saveWindow.topAgents[0].agent === 'Neil Ramnanan', JSON.stringify(bm.portfolio.saveWindow));
ok('BM: clawback at risk and large suspense', bm.portfolio.clawbackAtRisk.count === 2 && bm.portfolio.clawbackAtRisk.commission === 3400 && bm.portfolio.largeSuspense.count === 1, JSON.stringify(bm.portfolio));
// the unit
const um = call('8685550002', 'help868.attention');
ok('Akaash: his own and his unit, nobody else', um.scope === 'unit' && um.pending.cases === 2 && um.pending.escalatedToBranchManager.count === 0 && um.portfolio.saveWindow.count === 1 && um.portfolio.clawbackAtRisk.count === 1, JSON.stringify({ p: um.pending.cases, s: um.portfolio.saveWindow.count }));
ok('Akaash: Neil and Gary are not in it', !/Neil|Gary|0401|0404/.test(JSON.stringify(um)));
// an agent
const ag = call('8685550003', 'help868.attention');
ok('an agent: only their own', ag.scope === 'own' && ag.pending.cases === 1 && ag.pending.oneFromSettlement.count === 1 && ag.portfolio.saveWindow.count === 1 && !/Akaash|Neil|Gary/.test(JSON.stringify(ag)), JSON.stringify(ag).slice(0, 200));
ok('needs a sign-in', call('8685550004', 'help868.attention').needCode === true);

console.log(fails ? '\n' + fails + ' FAILED' : '\nall passed');
process.exit(fails ? 1 : 0);
