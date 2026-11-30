// HELP 868: settled and can settle, the morning WhatsApp, the Friday report (30 November 2026). Built on the action engine's test data.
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
const allow = sheet('HELP868 Agents', [['Agent no', 'Name', 'WhatsApp number', 'Active', 'Pendings'], ['A00427', 'Ricky Rampersad', '8680000001', 'Yes', 'Yes'], ['A10024', 'Neil Ramnanan', '8680000002', 'Yes', 'Yes'], ['A13682', 'Daniel Bhagwandas', '8680000003', 'Yes', 'Yes']]);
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
env.Utilities.formatDate = (d, tz, f) => { const p2 = n => ('0' + n).slice(-2); if (f === 'yyyy-MM-dd') return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); return realFmt(d, tz, f); };
const mails = [], drafts = []; env.tMsSend_ = (to, subject, html, o) => mails.push({ to: [].concat(to).join(','), subject, html, o }); env.help868MsDraft_ = (to, subject, html, o) => drafts.push({ to: [].concat(to).join(','), subject, html, o });
const props = env.PropertiesService.getScriptProperties(); props.setProperty('HELP868_FRESH_TO', 'ricky@example.com');
const MON = new Date('2026-11-30T07:00:00'), TUE = new Date('2026-12-01T07:00:00'), THU = new Date('2026-12-03T07:00:00'), FRI = new Date('2026-12-04T07:00:00'), SAT = new Date('2026-12-05T07:00:00');

const noTime = s => !/\d{1,2}:\d{2}|noon|\bam\b|\bpm\b|by \d|today|urgent!/i.test(s);
env.help868FreshWarning_ = () => '';
const calls = []; env.UrlFetchApp.fetch = (url, o) => { calls.push({ url, o, body: JSON.parse(o.payload) }); return { getResponseCode: () => 200 }; };
// Monday: preview
let run = env.help868ActionRun_(MON);
const tab = tabs.find(t => t.getName() === 'HELP868 Actions'), H = env.H868X.HEAD, ci = k => H.indexOf(k);
ok('the Actions tab carries the Outcome heading', tab.rows[0][ci('Outcome')] === 'Outcome');
ok('preview: the morning WhatsApp is listed for the branch manager, nothing sent', run.whatsapp >= 2 && run.whatsappSent === 0 && calls.length === 0 && mails.some(m => /WhatsApp this morning/.test(m.html) && /Good morning Neil/.test(m.html)), JSON.stringify(run));
const neil = env.help868Nudges_(MON, 'preview').find(x => x.name === 'Neil'), ricky = env.help868Nudges_(MON, 'preview').find(x => x.name === 'Ricky');
ok('an agent\'s message names what needs them and what waits on head office', /1 case needs something from you or your client/.test(neil.text) && /waiting only on head office/.test(neil.text) && /First: Sam Sample, 5000000502: send Fact find form\./.test(neil.text) && !/\n/.test(neil.text), neil.text);
ok('the branch manager\'s message adds the branch line', ricky && /The branch: 0 settled this week, \d+ can settle now/.test(ricky.text), ricky && ricky.text);
// the settle view, as Neil and as Ricky
const asNeil = env.help868Settle_({}, '8680000002'), asRicky = env.help868Settle_({}, '8680000001');
ok('Neil sees his own: 501 can settle now (his part on the trail), the issued 505 listed as settled already', asNeil.scope === 'own' && asNeil.canSettleNow.top.some(x => x.policy === '5000000501' && x.waitingOn === 'Head office underwriting') && asNeil.issuedStillListed.some(x => x.policy === '5000000505') && !asNeil.canSettleNow.top.some(x => /0503|0504|0506/.test(x.policy)), JSON.stringify(asNeil));
ok('Neil\'s close list: 502 settles when he sends the fact find', asNeil.close.top.some(x => x.policy === '5000000502' && x.next === 'Fact find form' && x.who === 'the agent'));
ok('Ricky sees the branch: 504 one requirement away by the client, by agent and past due', asRicky.scope === 'branch' && asRicky.oneAway.top.some(x => x.policy === '5000000504' && x.item === 'Medical exam' && x.who === 'the client') && asRicky.byAgent.length === 2 && asRicky.pastDue);
ok('the agent sees his own client in full and the full policy number; no internal field leaks', asNeil.close.top[0].client === 'Sam Sample' && asNeil.close.top[0].policy === '5000000502' && !/agentName/.test(JSON.stringify(asRicky)));
ok('an unknown number is asked to sign in', env.help868Settle_({}, '8689999999').needCode === true);
ok('the route answers help868.settle', /help868\.settle/.test(env.help868Route_.toString()));
// Tuesday: on, with the token: one template message per person
props.setProperty('HELP868_ACTIONS', 'on'); props.setProperty('HELP868_RIO_TOKEN', 'tok'); env.ScriptApp.getService = () => ({ getUrl: () => 'https://x/exec' }); mails.length = 0;
run = env.help868ActionRun_(TUE);
const toNeil = calls.find(c => /phone:%2B18680000002\/message$/.test(c.url));
ok('on: the approved template goes to each person, by phone, with the token', run.whatsappSent >= 2 && toNeil && toNeil.o.headers.Authorization === 'Bearer tok' && toNeil.body.channelId === 573325 && toNeil.body.message.template.name === 'help868_morning_pendings', JSON.stringify(run));
ok('on: the template carries the first name and one line', toNeil.body.message.template.components[0].parameters[0].text === 'Neil' && !/\n/.test(toNeil.body.message.template.components[0].parameters[1].text));
// a case settles and one closes: the outcome is recorded, the premium comes from the portfolio
report.rows = report.rows.filter(x => x[0] !== '5000000503' && x[0] !== '5000000502'); port.rows.push(['5000000503', 'In force', '12000', '0', 'Daniel Bhagwandas']);   // issued: off the pending list, on the portfolio
props.deleteProperty('HELP868_ACTIONS_DAY');
run = env.help868ActionRun_(new Date('2026-12-07T07:00:00'));
const row = p => tab.rows.find(x => x[0] === p);
ok('cleared: on the portfolio in force is Settled; not on it is left the report', row('5000000503')[ci('Outcome')] === 'Settled' && row('5000000502')[ci('Outcome')] === 'Left the pending report', row('5000000503') + ' / ' + row('5000000502'));
const wk = env.help868Settle_({}, '8680000001');
ok('settled this week: counted with its premium; the unconfirmed one flagged', wk.settledThisWeek.count === 2 && wk.settledThisWeek.premium === 12000 && wk.settledThisMonth.notYetConfirmed === 1 && wk.settledThisWeek.top.some(x => x.policy === '5000000503' && x.confirmed && x.premium === 12000), JSON.stringify(wk.settledThisWeek));
// Friday report
props.setProperty('HELP868_ACTIONS', 'preview'); mails.length = 0;
env.tTeam_ = (orig => () => { const t = orig(); t.people.push({ name: 'Akaash Kalladeen', no: 'A06869', email: 'akaash@example.com', role: 'um', active: true }); t.people.find(p => p.name === 'Daniel Bhagwandas').unit = 'Akaash Kalladeen'; return t; })(env.tTeam_);
const w = env.help868Weekly(new Date('2026-12-11T14:00:00'));
const bmMail = mails.find(m => /^The branch:/.test(m.subject)), umMail = mails.find(m => /would go to akaash@example.com/.test(m.subject));
ok('Friday preview: the branch report to the branch manager, the unit report shown as a preview', bmMail && umMail && w.sent.includes('preview:akaash@example.com') && mails.every(m => m.to === 'ricky@example.com'), JSON.stringify(w));
ok('the branch report: settled with premium, can settle now, by agent, who holds what', /Settled this week: 2<\/b> \(TT\$12,000/.test(bmMail.html) && /this month: <b>2<\/b> \(TT\$12,000\)/.test(bmMail.html) && /By agent/.test(bmMail.html) && /Who holds what/.test(bmMail.html), bmMail.html.slice(0, 600));
ok('the unit report holds only the unit (Daniel), not Neil', /Daniel/.test(umMail.html) && !/Neil/.test(umMail.html));
const g = env.help868GroupText_(env.help868SettleData_(null, new Date('2026-12-07T15:00:00')));
ok('the group message: bold headline, names on it, an ask, under 120 words, no hard wraps', /^\*2 policies settled this week\. TT\$12,000 of premium is on the books\.\*/.test(g) && /your names are on it/.test(g) && /Reply with the one case you are closing on Monday\.$/.test(g) && g.split(/\s+/).length < 120 && g.split('\n\n').every(p => !/\n/.test(p)) && /1 is one requirement away/.test(g), g);
ok('no subject carries a time', mails.every(m => noTime(m.subject)));
ok('off does nothing on Friday', (props.setProperty('HELP868_ACTIONS', 'off'), env.help868Weekly(new Date('2026-12-11T14:00:00')).off === true));

// speed: once warmed, no answer reads the Branch Portfolio sheet (30 Nov 2026: 34 s live)
props.setProperty('HELP868_ACTIONS', 'preview'); env.help868Warm();
env.h868PortMemo_ = null; let portReads = 0; const gr = port.getRange; port.getRange = (...a) => { portReads++; return gr(...a); };
env.help868Settle_({}, '8680000001'); env.help868Route_ && env.help868Attention_({}, '8680000001'); env.help868Settle_({}, '8680000002');
ok('warmed: Settled and Needs my attention read the portfolio from the cache, not the sheet', portReads === 0, String(portReads));
port.getRange = gr;

console.log(fails ? '\n' + fails + ' FAILED' : '\nall passed');
process.exit(fails ? 1 : 0);
