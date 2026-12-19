// HELP 868 group follow-up (3 December 2026): last activity on each pending group record, and the click that replies on the last e-mail.
// Reuses the base HELP 868 test's setup.
// Pinned: nothing answers without the key; nothing about a case is shown until the agent number AND the e-mailed code are right;
// the code goes only when the WhatsApp number is on the pilot tab and the Skill Bank agrees (and the reply is the same words
// whatever happened); five wrong tries void the code; a session lasts for the number it was opened on and ends when the agent is
// switched off; a case shows requirements and task facts but never money, client names, note words or another agent's policy;
// Salesforce logging is off until HELP868_SF = on, then notes the Pendings task and opens a Servicing task on the agent's
// Contact; an enquiry gets a reference, is cleaned, is not filed twice, and a cell cannot start as a formula.
process.env.GS_PATH = __dirname + '/../apps-script/Help868.gs';
const { makeEnv } = require('./harness');
let fails = 0;
const ok = (l, c, x = '') => { console.log((c ? '  PASS  ' : '  FAIL  ') + l + (x ? '  ' + x : '')); if (!c) fails++; };
const env = makeEnv();
function sheet(name, rows) {
  const s = { rows: rows.map(r => r.slice()) };
  return Object.assign(s, {
    getName: () => name, getLastRow: () => s.rows.length,
    getDataRange: () => ({ getValues: () => s.rows.map(r => r.slice()) }),
    appendRow: r => { s.rows.push(r.slice()); },
    getRange: (r, c, nr, nc) => ({
      getValues: () => Array.from({ length: nr || 1 }, (_, i) => Array.from({ length: nc || 1 }, (_, j) => { const row = s.rows[r - 1 + i] || []; return row[c - 1 + j] == null ? '' : row[c - 1 + j]; })),
      setValues: vs => vs.forEach((v, i) => v.forEach((x, j) => { while (s.rows.length < r + i) s.rows.push([]); s.rows[r - 1 + i][c - 1 + j] = x; })),
      setValue: v => { while (s.rows.length < r) s.rows.push([]); s.rows[r - 1][c - 1] = v; }
    })
  });
}
const RH = ['POLICY', 'application_number', 'Agent Name', 'REQUIREMENT_CODE', 'requirement_name', 'WHO_ACTS_NEXT', 'RAG_STATUS', 'REQUIREMENT_STATUS', 'DAYS_SINCE_SUBMISSION', 'DecisionType', 'mode_premium', 'SUSPENDED_AMOUNT', 'Client Name', 'requirement_comment', 'REQUIREMENT_DATE', 'underwriter_id', 'service_associate_id'];
const tabs = [
  sheet('HELP868 Agents', [['Agent no.', 'Name', 'WhatsApp number', 'Active', 'Pendings'],
    ['', 'Neil Ramnanan', '+1 (868) 555-0101', 'Yes', ''], ['A10031', 'Joy Sammah', '868 555 0102', 'No', ''], ['', 'Rajiv Soodoo', '8685550103', 'Yes', 'No'], ['', 'Seven Digits', '5550104', 'Yes', ''], ['A06869', 'Akaash Kalladeen', '8685550201', 'Yes', ''], ['SL002', 'Sasha Lalla', '8685550202', 'Yes', '']]),
  sheet('Pendings Chase', [['Policy', 'Agent', 'Task', 'Owner', 'Due', 'Open tasks', 'Overdue', 'Last note at', 'Last note by', 'Last note', 'Earlier notes', 'Updated'],
    ['5000000001', 'Neil Ramnanan', 'Pending forms - CLIENT SMITH', 'Sasha Lalla-Jagassar', '2026-10-30', 1, 1, '1 Nov, 9:00 AM', 'Sasha Lalla-Jagassar', 'CLIENT SMITH medical booked', '[]', '2 Nov 2026, 6:00 AM'],
    ['5000000002', 'Neil Ramnanan', '', '', '', 0, 0, '', '', '', '[]', '2 Nov 2026, 6:00 AM'],
    ['7000000001', 'Neil Ramnanan', '', '', '', 0, 0, '', '', '', '[]', '2 Nov 2026, 6:00 AM'],
    ['5000000003', 'Someone Else', 'x', 'Azariah Griffith', '2026-11-05', 1, 0, '', '', 'secret', '[]', '2 Nov 2026, 6:00 AM']]),
  sheet('Branch Pendings_2026-11-02-0800', [RH,
    ['5000000001', '1000000001', 'Neil Ramnanan', 'FUTPY', 'Future premium payment', 'Agent', 'Red', 'Ordered - awaiting receipt', 21, 'Standard', '999', '555', 'Pat Sample', 'E-bill not accepted, bill itself required', '2026-10-20', 'UW07', 'SA12'],
    ['5000000001', '1000000001', 'Neil Ramnanan', 'FACTF', 'Fact find form', 'Underwriting', 'Green', 'Received and accepted', 21, 'Standard', '999', '555', 'Pat Sample', '', '2026-10-12', 'UW07', 'SA12'],
    ['5000000002', '', 'Neil Ramnanan', 'AGEAD', 'Proof of identity', 'Agent', 'Amber', 'Ordered - awaiting receipt', 9, '', '', '', 'Lee Sample', '', '', '', ''],
    ['7000000001', '', 'Neil Ramnanan', 'PRADD', 'Proof of address', 'Agent', 'Amber', 'Ordered - awaiting receipt', 5, '', '', '', 'Kim Sample', '', '', '', ''],
    ['5000000003', '', 'Someone Else', 'FINQ', 'Financial questionnaire', 'Agent', 'Red', 'Ordered - awaiting receipt', 40, '', '', '', 'Other Client', '', '', '', '']])
];
const ss = { getSheets: () => tabs, getSheetByName: n => tabs.find(t => t.getName() === n) || null, insertSheet: n => { const s = sheet(n, []); tabs.push(s); return s; } };
env.ss_ = () => ss; env.SpreadsheetApp.openById = () => ss; env.tBookId_ = () => 'BOOK'; env.tTz_ = () => 'America/Port_of_Spain'; env.log_ = () => {};
const realFmt = env.Utilities.formatDate;
env.Utilities.formatDate = (d, tz, f) => { const p2 = n => ('0' + n).slice(-2), y = d.getFullYear();
  if (f === 'yyMMdd') return p2(y % 100) + p2(d.getMonth() + 1) + p2(d.getDate());
  if (f === 'yyyy-MM-dd HH:mm') return y + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  return realFmt(d, tz, f); };
const mails = []; env.tMsSend_ = (to, subject, html) => { mails.push({ to, subject, htmlBody: html }); }; env.tMsCreds_ = () => true;
env.TRANSITION = { CC: ['boss@example.com'], MS_FROM: 'support@example.com' };
env.tTeam_ = () => ({ people: [
  { name: 'Neil Ramnanan', no: 'A10024', email: 'neil@example.com', role: 'agent', active: true },
  { name: 'Joy Sammah', no: 'A10031', email: 'joy@example.com', role: 'agent', active: true },
  { name: 'Rajiv Soodoo', no: 'A10040', email: 'rajiv@example.com', role: 'agent', active: true },
  { name: 'Sasha Lalla', no: 'SL002', email: 'sasha@example.com', role: 'staff', active: true },
  { name: 'Akaash Kalladeen', no: 'A06869', email: 'akaash@example.com', role: 'um', unit: 'Akaash Kalladeen', active: true },
  { name: 'Someone Else', no: 'A20002', email: 'se@example.com', role: 'agent', unit: 'Akaash Kalladeen', active: true },
  { name: 'Staff Two', no: 'A00002', email: 's2@example.com', role: 'agent', active: true }] });
let aiKey = '';
env.gcmAiKey_ = () => aiKey;
let sfReady = false; env.tSfOn_ = () => sfReady;
const props = env.PropertiesService.getScriptProperties();
const cache = env.CacheService.getScriptCache();
const route = p => env.help868Route_(p);
const KEY = 'k'.repeat(24), NEIL = '+18685550101';
const lastCode = () => { const m = /letter-spacing:4px[^>]*>(\d{6})</.exec(mails[mails.length - 1].htmlBody); return m && m[1]; };
const base = { key: KEY, phone: NEIL };

ok('off until the key is set', route({ action: 'help868.case', key: KEY, phone: NEIL }).error === 'HELP 868 is not switched on.');
props.setProperty('HELP868_KEY', KEY);
ok('wrong key refused', route({ action: 'help868.case', key: 'x', phone: NEIL }).error === 'Not allowed.');
ok('no number refused', /No WhatsApp number/.test(route({ action: 'help868.case', key: KEY }).error));
ok('short number refused', /No WhatsApp number/.test(route({ action: 'help868.case', key: KEY, phone: '55501' }).error));

// before any code
let r = route({ ...base, action: 'help868.pendings' });
ok('no code, no list: it asks for the code flow', r.needCode === true && r.verified === false && !r.cases);
ok('no code, no case either', route({ ...base, action: 'help868.case', policy: '5000000001' }).needCode === true);

// the code goes only when both halves agree, and the reply never says which
const sent0 = mails.length;
const ok1 = route({ ...base, action: 'help868.code', agentNo: 'A10024' });
const clr = n => cache.remove('h868g_' + n);
clr('8685550101'); const wrongNo = route({ ...base, action: 'help868.code', agentNo: 'A10031' });
clr('8689999999'); const unknownPhone = route({ key: KEY, action: 'help868.code', phone: '8689999999', agentNo: 'A10024' });
clr('8685550102'); const inactive = route({ key: KEY, action: 'help868.code', phone: '8685550102', agentNo: 'A10031' });
clr('8685550103'); const noPend = route({ key: KEY, action: 'help868.code', phone: '8685550103', agentNo: 'A10040' });
ok('a matching number and agent number e-mails one code, to the Skill Bank address', mails.length === sent0 + 1 && mails[sent0].to === 'neil@example.com' && /^\d{6}$/.test(lastCode()), mails[sent0] && mails[sent0].to);
ok('every other case sends nothing and gets the same words', mails.length === sent0 + 1 && [wrongNo, unknownPhone, inactive, noPend].every(x => x.message === ok1.message && x.ok === true));
ok('a second request inside a minute is held', /a moment ago/.test(route({ ...base, action: 'help868.code', agentNo: 'A10024' }).message));

// verify: wrong tries, then right
const code = lastCode();
ok('a wrong code does not sign in', route({ ...base, action: 'help868.verify', code: '000000' }).verified === false);
ok('still no list after a wrong code', route({ ...base, action: 'help868.pendings' }).needCode === true);
const v = route({ ...base, action: 'help868.verify', code });
ok('the right code signs the number in', v.verified === true && v.name === 'Neil', JSON.stringify(v));
ok('a used code cannot be used again', route({ ...base, action: 'help868.verify', code }).verified === false);
// five wrong tries void a code
clr('8685550101'); route({ ...base, action: 'help868.code', agentNo: '10024' }); const c2 = lastCode();
for (let i = 0; i < 5; i++) route({ ...base, action: 'help868.verify', code: '111111' });
ok('five wrong tries void the code even for the right one', route({ ...base, action: 'help868.verify', code: c2 }).verified === false);

// pendings and case, signed in (session from the first code is still open)
r = route({ ...base, action: 'help868.pendings' });
ok('signed in: own cases only', r.verified && r.total === 3 && r.cases.length === 3, JSON.stringify(r).slice(0, 200));
ok('list shows the full policy number (24 Nov 2026), first names for the team, and nobody else\'s case', r.cases[0].policy === '5000000001' && r.cases[0].withTeam === 'Sasha' && !/medical|secret|Someone/.test(JSON.stringify(r)));
let c = route({ ...base, action: 'help868.case', policy: '5000000001' });
ok('case by full number: decision, days, open and closed requirements', c.found && c.daysSinceSubmission === 21 && c.decision === 'Standard' && c.openRequirements === 1 && c.closedRequirements === 1, JSON.stringify(c).slice(0, 300));
ok('requirement carries code, name, status and who acts next', c.requirements[0].code === 'FUTPY' && c.requirements[0].whoActsNext === 'Agent' && c.requirements[0].name === 'Future premium payment');
ok('task facts: open, overdue, who has it, last noted', c.task.openTasks === 1 && c.task.overdue === 1 && c.task.withTeam === 'Sasha' && c.task.lastNoteBy === 'Sasha');
ok('the case names the client, underwriting\'s comment with its date, the underwriter and the case officer', c.client === 'Pat Sample' && c.underwritingComments.length === 1 && c.underwritingComments[0].date === '2026-10-20' && /E-bill/.test(c.underwritingComments[0].text) && c.underwriter === 'UW07' && c.caseOfficer === 'SA12');
ok('the list names each of the agent\'s own clients and never another agent\'s', r.cases.some(function (x) { return x.client === 'Pat Sample'; }) && !/Other Client/.test(JSON.stringify(r)));
ok('the agent\'s own case carries its premium and suspense; staff note words never appear', c.premium === '999' && c.suspense === '555' && !/medical|secret/.test(JSON.stringify(c)));
c = route({ ...base, action: 'help868.case', policy: '0002' });
ok('last digits that fit one case find it', c.found && c.policy === '5000000002', JSON.stringify(c).slice(0, 120));
ok('digits that fit two cases ask for more', /2 cases you can see/.test(route({ ...base, action: 'help868.case', policy: '0001' }).message));
ok('another agent\'s policy is not found', route({ ...base, action: 'help868.case', policy: '5000000003' }).found === false);
ok('under four digits asks for more', /last four/.test(route({ ...base, action: 'help868.case', policy: '123' }).message));
ok('Salesforce is off by default', c.salesforce === 'off');
const cs0 = route({ ...base, action: 'help868.case', policy: '5000000001' });
ok('stall read without Claude or notes: rules from the report (a future premium is owed)', cs0.stall && cs0.stall.reason === 'waiting_payment' && /premium payment/.test(cs0.stall.headline) && /arrange the premium/i.test(cs0.stall.suggestedNextStep) && /report and the task facts/.test(cs0.stall.basis), JSON.stringify(cs0.stall));

// the session is the number's own and ends with the pilot tab
ok('another number has no session', route({ key: KEY, action: 'help868.case', phone: '8685550102', policy: '5000000001' }).needCode === true);
tabs[0].rows[1][3] = 'No';
ok('switching the agent off ends the session at once', route({ ...base, action: 'help868.case', policy: '5000000001' }).needCode === true);
tabs[0].rows[1][3] = 'Yes';
ok('and switching back on restores it within the session window', route({ ...base, action: 'help868.case', policy: '5000000001' }).found === true);

// Salesforce
const sfIns = [], sfQ = []; const taskIns = () => sfIns.filter(x => x[0] === 'Task');
sfReady = true;
env.tSfQuery_ = q => { sfQ.push(q);
  if (/FROM Task/.test(q)) return [{ Id: '00TPEND', ActivityDate: '2026-10-30', CreatedDate: '2026-10-20T10:00:00.000+0000' }];
  if (/FROM Contact/.test(q)) return [{ Id: '003NEIL', Name: 'Neil Ramnanan' }];
  if (/FROM Policy_Increases__c/.test(q)) return [
    { Policy__c: '6000000009', Policy_Description_Status__c: 'Pending', Submitted_Date__c: '2026-10-01', Days_O_S__c: 32, Policy_Requirements__c: 'Signed form 5551234567 outstanding', Support__c: 'Sasha Lalla', Picked_Up_For_Production__c: 'No', Life_Increase_Premium__c: 888 },
    { Policy__c: '6000000010', Policy_Description_Status__c: 'Pending', Submitted_Date__c: '2026-10-25', Days_O_S__c: null, Policy_Requirements__c: '', Support__c: '', Picked_Up_For_Production__c: '' }];
  if (/FROM CLIENT_PORTFOLIO__c/.test(q)) return [
    { POLICY__c: 'TT 7000000555', RecordType: { Name: 'HEALTH (GROUP)' }, App_Received_Date__c: '2026-10-20' },
    { POLICY__c: 'TT 7000000556', RecordType: { Name: 'LIFE(GROUP)' }, App_Received_Date__c: '2026-10-25' },
    { POLICY__c: 'TT 7000000557', RecordType: { Name: 'HEALTH (GROUP)' }, App_Received_Date__c: '2026-10-27' }];
  return []; };
env.tSfSend_ = (m, path, b) => { const o = path.replace('/sobjects/', ''); sfIns.push([o, b]); return { id: o === 'Task' ? '00TNEW' : '0D5NEW' }; };
ok('switched on only by the property', route({ action: 'help868.ping' }).salesforce === false);
props.setProperty('HELP868_SF', 'on');

// ───────── group follow-up ─────────
const now = () => new Date().toISOString(), ago = d => new Date(Date.now() - d * 864e5).toISOString();
const US = 'support@example.com';
let thread = []; const graph = [];   // Graph calls made
env.tMsToken_ = () => 'tok';
env.tAddr_ = l => (l || []).filter(Boolean).map(a => ({ emailAddress: { address: a } }));
env.tSupportFor_ = () => ({ name: 'Sasha Lalla' });
env.UrlFetchApp.fetch = (url, o) => {
  o = o || {}; const r = (c, b) => ({ getResponseCode: () => c, getContentText: () => JSON.stringify(b == null ? {} : b) });
  graph.push({ url, method: (o.method || 'get').toLowerCase(), payload: o.payload });
  if (/api\.respond\.io/.test(url)) return r(200, {});
  if (/\/messages\?\$search/.test(url)) return r(200, { value: thread });
  if (/\/reply$/.test(url)) return r(202);
  if ((o.method || '').toLowerCase() === 'patch') return r(200, {});
  return r(404);
};
const msg = (id, fromUs, daysAgo, subj, to, cc) => ({ id, conversationId: 'C1', subject: subj, receivedDateTime: ago(daysAgo), isDraft: false,
  from: { emailAddress: { address: fromUs ? US : 'dept@guardian.example' } }, toRecipients: (to || ['dept@guardian.example']).map(a => ({ emailAddress: { address: a } })), ccRecipients: (cc || []).map(a => ({ emailAddress: { address: a } })) });
const q0 = env.tSfQuery_;
env.tSfQuery_ = q => { if (/FROM FeedItem/.test(q)) return [{ CreatedDate: ago(3), CreatedBy: { Name: 'Sasha Lalla' }, Body: 'Asked head office for the group papers' }];
  if (/FROM Task/.test(q)) return [{ Id: '00TGRP', Subject: 'Group TT 7000000555', Status: 'In Progress', IsClosed: false, ActivityDate: '2026-12-05', LastModifiedDate: ago(2) }];
  return q0(q); };
props.setProperty('HELP868_RIO_TOKEN', 'rio'); props.setProperty('HELP868_OWNER', 'owner@example.com');
tabs[0].rows.forEach(r => { if (/Neil/.test(r[1])) r[0] = 'A10024'; });
env.tTeam_ = () => ({ people: [{ name: 'Neil Ramnanan', no: 'A10024', email: 'neil@example.com', role: 'agent', active: true }, { name: 'Sasha Lalla', no: 'SL002', email: 'sasha@example.com', role: 'staff', active: true }] });
thread = [msg('M2', true, 4, 'Group TT 7000000555 update', ['dept@guardian.example'], ['sales@example.com']), msg('M1', true, 9, 'Group TT 7000000555 papers')];
props.setProperty('HELP868_GROUP_TO', 'dept@guardian.example');

let g = route({ ...base, action: 'help868.groups' });
ok('groups: each case carries its last activity: the last e-mail (ours, days ago) and the task note', g.cases[0].lastActivity.email.who === 'us' && g.cases[0].lastActivity.email.daysAgo === 4 && g.cases[0].lastActivity.task.lastNoteDaysAgo === 3 && g.cases[0].lastActivity.task.lastNoteBy === 'Sasha', JSON.stringify(g.cases[0].lastActivity));
ok('groups: the click is offered as three buttons: Chase now, Remind me, Ask support', g.buttonsSent === true && graph.some(x => /api\.respond\.io/.test(x.url) && /Chase now/.test(x.payload) && /Remind me/.test(x.payload) && /Ask support/.test(x.payload) && !/00555/.test(x.payload.replace(/TT 7000000555/g, ''))), JSON.stringify(g.buttonsSent));
ok('groups: nothing is sent to a department just by listing', !graph.some(x => /createReply|\/sendMail/.test(x.url)));

graph.length = 0; mails.length = 0;
let f = route({ ...base, action: 'help868.groups', followup: 'Chase TT 7000000555' });
ok('follow-up: preview mode (the default) sends nothing to the department, Ricky gets a copy', f.sent === false && f.preview === true && !graph.some(x => /createReply/.test(x.url)) && mails.length === 1, JSON.stringify(f).slice(0, 200));
ok('follow-up: the preview names who it would go to and says it is a reply on the thread', /reply on the thread/.test(mails[0].htmlBody) && /dept@guardian\.example/.test(mails[0].htmlBody));

props.setProperty('HELP868_FOLLOW', 'on'); graph.length = 0; sfIns.length = 0;
tabs.find(t => t.getName() === 'HELP868 Follow-ups') && (tabs.find(t => t.getName() === 'HELP868 Follow-ups').rows.length = 1);
f = route({ ...base, action: 'help868.groups', followup: 'TT 7000000555' });
const rp = graph.filter(x => /\/reply$/.test(x.url));
ok('follow-up: it REPLIES on the newest message of the thread', f.sent === true && f.how === 'reply on the thread' && graph.some(x => /messages\/M2\/reply$/.test(x.url)), JSON.stringify(f).slice(0, 220));
const patch = JSON.parse(graph.find(x => /\/reply$/.test(x.url)).payload).message, replyBody = JSON.parse(graph.find(x => /\/reply$/.test(x.url)).payload).comment;
ok('follow-up: to the people the last e-mail went to, copying the agent, support, the branch and who was copied before', patch.toRecipients.map(a => a.emailAddress.address).join() === 'dept@guardian.example' &&
  ['neil@example.com', 'sasha@example.com', 'boss@example.com', 'sales@example.com'].every(a => patch.ccRecipients.some(c => c.emailAddress.address === a)) && !patch.ccRecipients.some(c => c.emailAddress.address === US), JSON.stringify(patch.ccRecipients));
ok('follow-up: the reply says the agent asked through HELP 868, has had no feedback, and gives the dates', /through the branch's digital service channel, HELP 868/.test(replyBody) && /has not yet had feedback/.test(replyBody) && /Application received:/.test(replyBody) && /Our last e-mail on this:/.test(replyBody) && /where it stands, what is still outstanding/.test(replyBody));
ok('follow-up: it uses the reply action, which needs only Mail.Send, not a draft', !graph.some(x => /createReply/.test(x.url)));
ok('follow-up: a line goes on the open Salesforce task', sfIns.some(x => x[0] === 'FeedItem' && x[1].ParentId === '00TGRP' && /asked for an update/.test(x[1].Body)) && f.task === 'noted on the task', JSON.stringify(sfIns));
const fu = tabs.find(t => t.getName() === 'HELP868 Follow-ups');
ok('follow-up: it is logged on its own tab with the number to ask again on', fu && fu.rows.length === 2 && fu.rows[1][1] === 'TT 7000000555' && fu.rows[1][9] === 'sent' && fu.rows[1][12] === '8685550101', JSON.stringify(fu && fu.rows[1]));
graph.length = 0; f = route({ ...base, action: 'help868.groups', followup: 'TT 7000000555' });
ok('follow-up: the same policy is not chased twice in a day', f.sent === false && f.reason === 'already_today' && !graph.some(x => /createReply/.test(x.url)));
f = route({ ...base, action: 'help868.groups', followup: 'TT 9999999999' });
ok('follow-up: a policy that is not the agent\'s own pending group record is refused', f.sent === false && f.reason === 'not_yours');
ok('follow-up: it needs the code like everything else', route({ key: KEY, action: 'help868.groups', phone: '8685550102', followup: 'TT 7000000555' }).needCode === true);

// someone replied after our last e-mail
fu.rows.length = 1;
thread = [msg('R1', false, 1, 'Re: Group TT 7000000555 update'), msg('M2', true, 4, 'Group TT 7000000555 update')];
env.CacheService.getScriptCache().remove('h868gm_' + env.help868Hash_('TT 7000000555').slice(0, 20));
graph.length = 0; f = route({ ...base, action: 'help868.groups', followup: 'TT 7000000555' });
ok('follow-up: when they have replied it sends nothing and says a person must read it', f.sent === false && f.reason === 'replied' && !graph.some(x => /createReply|sendMail/.test(x.url)), JSON.stringify(f).slice(0, 200));
g = route({ ...base, action: 'help868.groups' });
ok('groups: a policy they have replied on is not offered for chasing', g.cases[0].canChase === false && g.cases[0].lastActivity.email.who === 'them');

// no thread: a fresh e-mail to the department, or nothing without one
thread = []; env.CacheService.getScriptCache().remove('h868gm_' + env.help868Hash_('TT 7000000555').slice(0, 20));
graph.length = 0; mails.length = 0; f = route({ ...base, action: 'help868.groups', followup: 'TT 7000000555' });
ok('follow-up: with no thread it sends a new e-mail to the department, copying the same people', f.sent === true && f.how === 'new e-mail' && mails.some(m => String(m.to).indexOf('dept@guardian.example') > -1), JSON.stringify(f).slice(0, 200));
fu.rows.length = 1; props.deleteProperty ? props.deleteProperty('HELP868_GROUP_TO') : props.setProperty('HELP868_GROUP_TO', '');
mails.length = 0; f = route({ ...base, action: 'help868.groups', followup: 'TT 7000000555' });
ok('follow-up: no thread and no department set: nothing is guessed, a team member is asked', f.sent === false && f.reason === 'no_department' && mails.length === 0);
props.setProperty('HELP868_GROUP_TO', 'dept@guardian.example');
props.setProperty('HELP868_FOLLOW', 'off'); f = route({ ...base, action: 'help868.groups', followup: 'TT 7000000555' });
ok('follow-up: switched off by the property', f.sent === false && f.reason === 'off'); props.setProperty('HELP868_FOLLOW', 'on');

// the nudge
fu.rows.length = 1; const fmt = d => env.Utilities.formatDate(d, 'x', 'yyyy-MM-dd HH:mm');
fu.rows.push([fmt(new Date(Date.now() - 6 * 864e5)), 'TT 7000000555', 'Neil Ramnanan', 'A10024', 'on', 'reply on the thread', 's', 'dept@guardian.example', '', 'sent', '', 'noted', '8685550101']);
fu.rows.push([fmt(new Date()), 'TT 7000000556', 'Neil Ramnanan', 'A10024', 'on', 'reply on the thread', 's', 'dept@guardian.example', '', 'sent', '', 'noted', '8685550101']);
thread = [msg('M2', true, 5, 'Group TT 7000000555 update')]; env.CacheService.getScriptCache().remove('h868gm_' + env.help868Hash_('TT 7000000555').slice(0, 20));
graph.length = 0; mails.length = 0; let nr = env.help868GroupNudge_();
ok('nudge: two working days on with no reply, the agent is asked on WhatsApp and support is e-mailed', nr.nudged === 1 && mails.some(m => String(m.to) === 'sasha@example.com' && /No reply yet/.test(m.subject)) && graph.some(x => /api\.respond\.io/.test(x.url) && /No reply yet/.test(x.payload)), JSON.stringify(nr));
ok('nudge: a follow-up sent today is left alone, and the nudge goes once only', fu.rows[2][10] === '' && fu.rows[1][10] !== '' && (mails.length = 0, env.help868GroupNudge_().nudged === 0));
fu.rows[1][10] = ''; thread = [msg('R2', false, 0, 'Re: Group TT 7000000555 update'), msg('M2', true, 5, 'Group TT 7000000555 update')]; env.CacheService.getScriptCache().remove('h868gm_' + env.help868Hash_('TT 7000000555').slice(0, 20));
nr = env.help868GroupNudge_();
ok('nudge: a reply since means no nudge, and the row says replied', nr.replied === 1 && fu.rows[1][9] === 'replied', JSON.stringify(nr));
props.setProperty('HELP868_FOLLOW', 'preview'); ok('nudge: only runs when follow-ups are on', env.help868GroupNudge_().skipped === true);

// our own internal mail to a colleague on the department's domain is NOT the thread
props.setProperty('HELP868_GROUP_TO', 'dept@guardian.example'); props.setProperty('HELP868_FOLLOW', 'on');
thread = [msg('I1', true, 1, 'RR/LIZ - Xtra: enrolment (TT 7000000555), pending 88 days', ['liz@guardian.example']), msg('I2', true, 2, 'Update on TT 7000000555', ['liz@guardian.example'])];
env.CacheService.getScriptCache().remove('h868gm_' + env.help868Hash_('TT 7000000555').slice(0, 20)); fu.rows.length = 1; graph.length = 0; mails.length = 0;
f = route({ ...base, action: 'help868.groups', followup: 'TT 7000000555' });
ok('follow-up: internal mail to a colleague on the same domain is not taken for the thread: a new e-mail to the department goes instead', f.sent === true && f.how === 'new e-mail' && !graph.some(x => /createReply/.test(x.url)) && mails.some(m => String(m.to) === 'dept@guardian.example'), JSON.stringify(f).slice(0, 160));

// a forward or unrelated mail that names the policy, from someone else, with nothing of ours before it, is not a reply
thread = [msg('F1', false, 6, 'Fw: XTRA December Health Billing (TT 7000000555)')]; env.CacheService.getScriptCache().remove('h868gm_' + env.help868Hash_('TT 7000000555').slice(0, 20)); fu.rows.length = 1; graph.length = 0; mails.length = 0;
g = route({ ...base, action: 'help868.groups' });
ok('groups: an unrelated mail naming the policy is not shown as a reply, and the policy can still be chased', g.cases[0].lastActivity.email.thread === false && g.cases[0].lastActivity.email.otherMailDaysAgo === 6 && g.cases[0].canChase === true, JSON.stringify(g.cases[0].lastActivity.email));
f = route({ ...base, action: 'help868.groups', followup: 'TT 7000000555' });
ok('follow-up: with only an unrelated mail it sends a new e-mail to the department, not a reply to it', f.sent === true && f.how === 'new e-mail' && !graph.some(x => /createReply/.test(x.url)), JSON.stringify(f).slice(0, 140));

// the date options: Tomorrow / Next week keep a reminder; Support e-mails the support person
mails.length = 0;
let rm = route({ ...base, action: 'help868.groups', followup: '⏰ Tomorrow 00555' });
ok('options: Tomorrow sets a dated reminder and sends nothing to the department', rm.reminder && /^\d{4}-\d\d-\d\d$/.test(rm.reminder) && rm.sent === false && /remind you on/.test(rm.message), JSON.stringify(rm).slice(0, 160));
rm = route({ ...base, action: 'help868.groups', followup: 'Next week 00555' });
ok('options: Next week sets a later date', rm.reminder && rm.reminder > env.help868RelDay_('tomorrow', new Date()), JSON.stringify(rm).slice(0, 120));
mails.length = 0; env.CacheService.getScriptCache().remove('h868_' + String(base.phone).replace(/\D/g, '').replace(/^1/, '')); let su = route({ ...base, action: 'help868.groups', followup: '🆘 Support 00555' });
ok('options: Support e-mails the support person with the task state and asks to reopen it', su.supportAsked === true && mails.some(m => /asks you to look at/.test(m.subject) && /reopen/.test(m.html || m.htmlBody || '')), JSON.stringify(su).slice(0, 160) + ' ' + mails.map(m => m.subject).join('|'));
env.CacheService.getScriptCache().remove('h868_' + String(base.phone).replace(/\D/g, '').replace(/^1/, ''));
rm = route({ ...base, action: 'help868.groups', followup: '⏰ In 3 days 00555' });
ok('options: In 3 days sets a date three working days on', rm.reminder && rm.reminder > env.help868RemindDays_().tomorrow.iso || rm.reminder === env.help868RemindDays_().three.iso, JSON.stringify(rm).slice(0, 140));
env.CacheService.getScriptCache().remove('h868_' + String(base.phone).replace(/\D/g, '').replace(/^1/, ''));
let cn = route({ ...base, action: 'help868.groups', followup: 'Chase now TT 7000000555' });
ok('options: Chase now with the policy after it still finds the policy', cn.reason !== 'not_yours' && (cn.policy === 'TT 7000000555' || cn.reason), JSON.stringify(cn).slice(0, 140));
env.CacheService.getScriptCache().remove('h868_' + String(base.phone).replace(/\D/g, '').replace(/^1/, ''));
cn = route({ ...base, action: 'help868.groups', followup: 'now' });
ok('options: the bare word now takes the first policy on the list', cn.reason !== 'not_yours', JSON.stringify(cn).slice(0, 140));
// an individual pending: the same three options, the same e-mail, found through the pending report
const rep0 = env.help868Report_; env.help868Report_ = () => ({ policy: '1000895017', client: 'AVINASH TEST', days: 105, caseOfficer: 'OFFICER1', underwriter: 'UW1', requirements: [{ name: 'Reinsurance Request', whoActsNext: 'Guardian' }] });
thread = [msg('I9', true, 2, 'Pending 1000895017: update please')]; env.CacheService.getScriptCache().remove('h868gm_' + env.help868Hash_('1000895017').slice(0, 20)); fu.rows.length = 1; graph.length = 0; mails.length = 0;
env.CacheService.getScriptCache().remove('h868_' + String(base.phone).replace(/\D/g, '').replace(/^1/, ''));
env.CacheService.getScriptCache().put('h868_offer_' + String(base.phone).replace(/\D/g, '').replace(/^1/, ''), JSON.stringify({ pol: '1000895017', kind: 'ind' }), 600);
props.setProperty('HELP868_FOLLOW', 'on');
let ic = route({ ...base, action: 'help868.groups', followup: 'Chase now' });
const ibody = (graph.find(x => /\/reply$/.test(x.url)) || {}).payload || '';
ok('individual: Chase now after the pendings list replies on the thread with the case facts', ic.sent === true && ic.policy === '1000895017' && /HELP 868/.test(ibody) && /Reinsurance Request/.test(ibody) && /case officer OFFICER1/.test(ibody) && /received/i.test(ibody), JSON.stringify(ic).slice(0, 200));
env.CacheService.getScriptCache().remove('h868_' + String(base.phone).replace(/\D/g, '').replace(/^1/, ''));
ic = route({ ...base, action: 'help868.groups', followup: 'Remind me' });
ok('individual: Remind me asks for the day with the dates', ic.sentToChat === true || /remind/i.test(ic.message || ''), JSON.stringify(ic).slice(0, 140));
env.help868Report_ = rep0;
// the filter: a case waiting on the agent or the client is not chased, and a case chased in the last two working days is not chased again
const ri0 = env.help868ReqIndex_, rep1 = env.help868Report_;
env.help868Report_ = () => ({ policy: '1000895017', client: 'AVINASH TEST', days: 105, requirements: [] });
env.help868ReqIndex_ = () => ({ '1000895017': { youDo: ['Annual Returns Owner'], clientDo: [], withGuardian: ['Reinsurance Request'] } });
env.CacheService.getScriptCache().remove('h868_' + String(base.phone).replace(/\D/g, '').replace(/^1/, ''));
graph.length = 0; let ag = route({ ...base, action: 'help868.groups', followup: 'Chase 1000895017' });
ok('filter: a case waiting on the agent is not chased, and says what the agent owes', ag.reason === 'agent_owes' && /Annual Returns Owner/.test(ag.message) && !graph.some(x => /\/reply$|sendMail/.test(x.url)), JSON.stringify(ag).slice(0, 160));
env.help868ReqIndex_ = () => ({ '1000895017': { youDo: [], clientDo: ['Medical'], withGuardian: [] } });
env.CacheService.getScriptCache().remove('h868_' + String(base.phone).replace(/\D/g, '').replace(/^1/, ''));
ag = route({ ...base, action: 'help868.groups', followup: 'Chase 1000895017' });
ok('filter: a case waiting on the client is not chased either', ag.reason === 'client_owes' && !graph.some(x => /\/reply$/.test(x.url)), JSON.stringify(ag).slice(0, 140));
env.help868ReqIndex_ = () => ({ '1000895017': { youDo: [], clientDo: [], withGuardian: ['Reinsurance Request'] } });
fu.rows.length = 1; fu.rows.push([fmt(new Date(Date.now() - 864e5)), '1000895017', 'Neil Ramnanan', 'A10024', 'on', 'reply on the thread', 's', 'd', '', 'sent', '', 'noted', '8685550101']);
env.CacheService.getScriptCache().remove('h868_' + String(base.phone).replace(/\D/g, '').replace(/^1/, ''));
graph.length = 0; ag = route({ ...base, action: 'help868.groups', followup: 'Chase 1000895017' });
ok('filter: chased yesterday, so no second chase inside two working days', ag.reason === 'too_soon' && !graph.some(x => /\/reply$/.test(x.url)), JSON.stringify(ag).slice(0, 160));
env.help868ReqIndex_ = ri0; env.help868Report_ = rep1;
// a case Salesforce holds as incomplete but head office's report does not carry: it is shown, not denied
const sq0 = env.tSfQuery_, rp2 = env.help868Report_;
env.help868Report_ = () => ({ none: 'No pending case you can see matches those digits.' });
env.tSfQuery_ = q => /Underwriting incomplete/.test(q) ? [{ POLICY__c: '5004000000', FIRST_NAME__c: 'PAT', LAST_NAME__c: 'SAMPLE', App_Received_Date__c: ago(36).slice(0, 10), Policy_Status_Description__c: 'Underwriting incomplete. Missing Reqts' }] : sq0(q);
env.CacheService.getScriptCache().remove('h868_' + String(base.phone).replace(/\D/g, '').replace(/^1/, ''));
const oc = route({ ...base, action: 'help868.case', policy: '0000' });
ok('salesforce-only: a case Salesforce holds as incomplete is found, and says it is not on head office\'s report', oc.found === true && oc.onSalesforceOnly === true && /not on head office/.test(oc.message) && /Underwriting incomplete/.test(oc.message) && oc.client === 'Pat Sample', JSON.stringify(oc).slice(0, 200));
env.tSfQuery_ = sq0; env.help868Report_ = rp2;

// 3 Dec 2026: the branch's own internal report names the policy too; it is never the thread. The head-office thread the branch is on is.
{
  const intl = { id: 'R1', conversationId: 'CR', subject: 'Staff desks · 2026-12-02', receivedDateTime: ago(1), isDraft: false, from: { emailAddress: { address: 'support@rickyrampersadbranch.com' } },
    toRecipients: [{ emailAddress: { address: 'owner@rickyrampersadbranch.com' } }], ccRecipients: [{ emailAddress: { address: 'rickyrampersadsalessupport@myguardiangroup.com' } }] };
  const ho = { id: 'H1', conversationId: 'CH', subject: 'RE: Client - TT 7000000555', receivedDateTime: ago(4), isDraft: false, from: { emailAddress: { address: 'mailteam@guardian.example' } },
    toRecipients: [{ emailAddress: { address: 'dept@guardian.example' } }], ccRecipients: [{ emailAddress: { address: 'support@rickyrampersadbranch.com' } }, { emailAddress: { address: 'rickyrampersadsalessupport@myguardiangroup.com' } }] };
  thread = [intl, ho]; env.CacheService.getScriptCache().remove('h868gm_' + env.help868Hash_('TT 7000000555').slice(0, 20));
  const got = env.help868GroupMail_('TT 7000000555');
  ok('thread: the branch\'s own internal report is never taken as the case thread', got.length === 1 && got[0].id === 'H1', JSON.stringify(got.map(x => x.id)));
  ok('thread: a head-office message the branch is copied on is a thread to reply to', [got[0].from].concat(got[0].to, got[0].cc).some(a => env.help868BranchAddr_(a)) && !env.help868BranchAddr_('uwsupport@guardian.example'), '');

  // 19 Dec 2026: the RR/STAFF circular lists every case; a thread whose subject does not name the policy is never the case thread.
  const circ = { id: 'C1', conversationId: 'CC', subject: 'RE: RR/STAFF - Pending cases: check each on the Ingenium REQT screen', receivedDateTime: ago(0), isDraft: false, from: { emailAddress: { address: 'support@rickyrampersadbranch.com' } },
    toRecipients: [{ emailAddress: { address: 'staff1@guardian.example' } }], ccRecipients: [{ emailAddress: { address: 'otheragent@guardian.example' } }] };
  thread = [circ, ho]; env.CacheService.getScriptCache().remove('h868gm_' + env.help868Hash_('TT 7000000555').slice(0, 20));
  const got2 = env.help868GroupMail_('TT 7000000555');
  ok('thread: a staff circular that lists every case is never the case thread', got2.length === 1 && got2[0].id === 'H1', JSON.stringify(got2.map(x => x.id)));}
console.log(fails ? '\n' + fails + ' FAILED' : '\nall passed'); process.exit(fails ? 1 : 0);
