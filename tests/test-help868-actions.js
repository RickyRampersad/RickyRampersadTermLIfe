// HELP 868: the action engine (29 November 2026). Every pending case gets one owner, one action and a due date; the agent's part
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
const tabs = [chase, report, subs];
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
env.Utilities.formatDate = (d, tz, f) => { const p2 = n => ('0' + n).slice(-2); if (f === 'yyyy-MM-dd') return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); return realFmt(d, tz, f); };
const mails = [], drafts = []; env.tMsSend_ = (to, subject, html, o) => mails.push({ to: [].concat(to).join(','), subject, html, o }); env.help868MsDraft_ = (to, subject, html, o) => drafts.push({ to: [].concat(to).join(','), subject, html, o });
const props = env.PropertiesService.getScriptProperties(); props.setProperty('HELP868_FRESH_TO', 'ricky@example.com');
const MON = new Date('2026-11-30T07:00:00'), TUE = new Date('2026-12-01T07:00:00'), THU = new Date('2026-12-03T07:00:00'), FRI = new Date('2026-12-04T07:00:00'), SAT = new Date('2026-12-05T07:00:00');
const noTime = s => !/\d{1,2}:\d{2}|noon|\bam\b|\bpm\b|by \d|today|urgent!/i.test(s);

ok('nothing at the weekend', env.help868ActionRun_(SAT).weekend === true);
props.setProperty('HELP868_ACTIONS', 'off'); ok('off does nothing', env.help868ActionRun_(MON).off === true); props.deleteProperty('HELP868_ACTIONS');
let run = env.help868ActionRun_(MON);
const tab = tabs.find(t => t.getName() === 'HELP868 Actions'), H = env.H868X.HEAD, ci = k => H.indexOf(k), row = p => tab.rows.find(x => x[0] === p);
ok('preview by default: every case on the tab, the issued one left out', run.mode === 'preview' && run.cases === 5 && tab.rows.length === 6 && !row('5000000505'), JSON.stringify(run));
ok('the agent\'s part on the trail sends it to head office, with the proof', row('5000000501')[ci('Owner role')] === 'head office' && /Review what was sent and settle: Proof of address/.test(row('5000000501')[ci('Action')]) && /told HELP 868 it was sent/.test(row('5000000501')[ci('Proof')]) && row('5000000501')[ci('Accountable')] === 'Azariah Griffith');
ok('nothing on the trail: the agent sends it', row('5000000502')[ci('Owner role')] === 'agent' && row('5000000502')[ci('Action')] === 'Send: Fact find form');
ok('only Guardian left: head office, accountable from Salesforce', row('5000000503')[ci('Owner role')] === 'head office' && row('5000000503')[ci('Accountable')] === 'Sasha Lalla' && /slower than usual/.test(row('5000000503')[ci('Why')]));
ok('client owes it, one from settlement: the agent gets the client to, urgent, due today', row('5000000504')[ci('Action')] === 'Get the client to complete: Medical exam' && row('5000000504')[ci('Urgent')] === 'Yes' && row('5000000504')[ci('Due')] === '2026-11-30');
ok('cash held with a support@ e-mail: head office, urgent, the e-mail as proof', row('5000000506')[ci('Owner role')] === 'head office' && row('5000000506')[ci('Urgent')] === 'Yes' && /a support@ e-mail of 2026-11-25 names this policy/.test(row('5000000506')[ci('Proof')]) && /client cash held \(TT\$34,706\)/.test(row('5000000506')[ci('Why')]));
ok('preview: only the branch manager got anything, each saying who it was for', mails.length >= 4 && mails.every(m => m.to === 'ricky@example.com') && drafts.length === 0 && mails.some(m => /^Preview · would go to GLOC_UnderwritingSup@myguardiangroup.com/.test(m.subject)) && mails.some(m => /would go to neil@example.com/.test(m.subject)), mails.map(m => m.subject).join(' | '));
ok('the branch manager\'s summary counts it, and says preview', mails.some(m => /^Pendings to action: 5 cases, 2 urgent/.test(m.subject) && /Preview mode/.test(m.html)));
ok('no subject carries a time', mails.every(m => noTime(m.subject)));
ok('once a working day', env.help868ActionRun_(MON).alreadyRan === '2026-11-30');

// on
props.setProperty('HELP868_ACTIONS', 'on'); mails.length = 0; env.ScriptApp.getService = () => ({ getUrl: () => 'https://x/exec' });
run = env.help868ActionRun_(TUE);
const packs = tabs.find(t => t.getName() === 'HELP868 Packs'), PH = env.H868P.HEAD, pk = packs && packs.rows[1], pc = k => PH.indexOf(k);
ok('on: the head-office pack waits behind a button, to underwriting, the branch manager copied, nothing sent yet', run.pack && pk && /GLOC_UnderwritingSup@myguardiangroup.com, GlocClientAcquisitionQueryTeam@myguardiangroup.com/.test(pk[pc('To')]) && /ricky@example.com/.test(pk[pc('Cc')]) && /5000000501/.test(pk[pc('Html')]) && /Already done: told HELP 868/.test(pk[pc('Html')]) && !/5000000502/.test(pk[pc('Html')]) && !mails.some(m => /GLOC_UnderwritingSup/.test(m.to)), JSON.stringify(run));
ok('on: the pack asks for action and a reply, with no clock', /Please action this and reply to all with:/.test(pk[pc('Html')]) && noTime(pk[pc('Subject')]));
ok('on: each agent gets only theirs', mails.some(m => m.to === 'neil@example.com' && /5000000502/.test(m.html) && !/5000000504/.test(m.html)) && mails.some(m => m.to === 'daniel@example.com' && /5000000504/.test(m.html)));
ok('on: each support person gets what they are accountable for', mails.some(m => m.to === 'azariah@example.com' && /5000000501/.test(m.html)) && mails.some(m => m.to === 'sasha@example.com' && /5000000503/.test(m.html)));
ok('on: the summary carries the Send to underwriting button', mails.some(m => m.to === 'ricky@example.com' && /Send to underwriting \(\d+\)/.test(m.html) && /action=h868s.view&amp;ref=H8P-/.test(m.html)));
env.HtmlService = { createHtmlOutput: h => ({ html: h, setTitle() { return this; } }) };
const tok = pk[pc('Token')], ref = pk[pc('Reference')];
ok('the button page shows the e-mail and sends nothing on opening', /Send to underwriting/.test(env.help868SubmitPage_({ ref, t: tok }).html) && !mails.some(m => /GLOC_UnderwritingSup/.test(m.to)));
ok('a wrong token shows nothing and sends nothing', /not valid/.test(env.help868SubmitPage_({ ref, t: 'nope' }).html) && env.help868SubmitSend(ref, 'nope', '').ok === false);
const sent1 = env.help868SubmitSend(ref, tok, 'Ellen, these three are the priority.');
ok('one click sends it to underwriting, the line added, the branch manager copied', sent1.ok && mails.some(m => /GLOC_UnderwritingSup/.test(m.to) && /these three are the priority/.test(m.html) && m.o.cc.includes('ricky@example.com')) && packs.rows[1][pc('Sent by')] === 'button');
ok('a second click sends nothing', /Already sent/.test(env.help868SubmitSend(ref, tok, '').message) && mails.filter(m => /GLOC_UnderwritingSup/.test(m.to)).length === 1);
// asked twice, nothing moved, past due: Ellen copied
props.deleteProperty('HELP868_ACTIONS_DAY'); drafts.length = 0; mails.length = 0;
run = env.help868ActionRun_(FRI);
ok('asked twice with no movement: Ellen is copied and it is marked escalated', run.escalated >= 1 && /Ellen.Plaza@myguardiangroup.com/.test(packs.rows[packs.rows.length - 1][pc('Cc')]) && row('5000000501')[ci('Escalated')] === '2026-12-04', JSON.stringify(run));
props.setProperty('HELP868_UW_DIRECT', 'yes'); props.deleteProperty('HELP868_ACTIONS_DAY'); drafts.length = 0; mails.length = 0;
// a case clears
report.rows = report.rows.filter(x => x[0] !== '5000000503');
run = env.help868ActionRun_(new Date('2026-12-07T07:00:00'));
ok('HELP868_UW_DIRECT = yes sends the pack itself, no button', !run.pack && mails.some(m => /GLOC_UnderwritingSup/.test(m.to)));
ok('a case that left the report is cleared and timed', run.cleared === 1 && tab.rows.find(x => x[0] === '5000000503')[ci('Cleared')] === '2026-12-07' && tab.rows.find(x => x[0] === '5000000503')[ci('Days to clear')] === 7);
// scorecard
const card = env.help868Scorecard_(null, new Date('2026-12-07T09:00:00'));
ok('the scorecard: who holds what, past due, cleared this week', card.find(c => c.who === 'Head office').pastDue >= 1 && card.some(c => c.who === 'Neil Ramnanan') && card.find(c => c.who === 'Head office').clearedThisWeek === 1, JSON.stringify(card));

console.log(fails ? '\n' + fails + ' FAILED' : '\nall passed');
process.exit(fails ? 1 : 0);
