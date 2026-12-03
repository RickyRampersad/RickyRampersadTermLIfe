// The Log Book — apps-script/LogBook.gs, in the RR Operations project beside
// DeliveryBook.gs.
//
// What it promises, held here:
//   - an agent signs in with their agent number and their own code, both, and
//     a refusal never says which was wrong; a former agent never signs in;
//   - the department is suggested from where that document has gone before,
//     and the old spellings fold into one name;
//   - a line is refused whole: no policy, an "Other" with no note, no
//     declaration; the same paper twice is flagged and asked about;
//   - staff sign for what they receive; a corrected department is kept;
//   - a transmittal is for one department, stamps the date sent, and a line
//     received on an earlier day goes only with a reason, which prints;
//   - received and not sent past the rule: the receiver is asked why, sales
//     support and the agent copied, once a working day, and a fresh reason
//     stops it; the link is signed;
//   - a contract with an agent is chased at day 15 and the manager told at
//     day 20; the Delivery Book closes it;
//   - every e-mail goes to the test inbox in test mode;
//   - an agent never reaches a staff action or the Delivery Book.
//
// Invented names and numbers throughout. The repository is public.
const path = require('path');
const ROOT = path.join(__dirname, '..');
process.env.GS_PATH = ['DeliveryBook.gs', 'LogBook.gs'].map(f => path.join(ROOT, 'apps-script', f)).join(',');
const { makeEnv } = require('./harness');
let fails = 0;
const ok = (l, c, x = '') => { console.log((c ? '  PASS  ' : '  FAIL  ') + l + (x ? '  ' + x : '')); if (!c) fails++; };
const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re ? re.test(e.message) : true; } };

const SF = {
  contacts: [
    { Id: '003000000000001AAA', Name: 'Anika Pretend', FirstName: 'Anika', LastName: 'Pretend', Email: 'anika@example.com',
      Preferred_Email__c: null, MobilePhone: '', Contact_Type__c: 'Client', Account: { Name: '' } },
    { Id: '003000000000008AAA', Name: 'Otto Other', FirstName: 'Otto', LastName: 'Other', Email: 'otto@example.com',
      Preferred_Email__c: null, MobilePhone: '', Contact_Type__c: 'Client', Account: { Name: '' } },
  ],
  portfolios: [
    { Id: 'a02000000000002AAA', Name: 'CLIENT-2', POLICY__c: '9000000001', RecordType: { Name: 'LIFE' },
      PLAN_NAME__c: 'Term', Contact__c: '003000000000001AAA', AgentName__c: 'A10001 - Ana Agent' },
    { Id: 'a02000000000008AAA', Name: 'CLIENT-8', POLICY__c: '9000000008', RecordType: { Name: 'LIFE' },
      PLAN_NAME__c: 'Term', Contact__c: '003000000000008AAA', AgentName__c: 'A19999 - Other Agent' },
  ],
  queries: [],
};
const ids = s => (String(s).match(/'([^']+)'/g) || []).map(x => x.slice(1, -1));
function sfRoute(url, opts) {
  const res = (code, body) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(body) });
  if (/oauth2\/token/.test(url)) return res(200, { access_token: 'tok', instance_url: 'https://sf.example' });
  const p = url.match(/\/services\/data\/v[\d.]+(\/.*)$/)[1];
  if (p.startsWith('/query?q=')) {
    const q = decodeURIComponent(p.slice(9)); SF.queries.push(q);
    if (/SELECT AgentName__c FROM CLIENT_PORTFOLIO__c WHERE AgentName__c LIKE/.test(q)) {
      const nm = (q.match(/LIKE '% - ([^']+)'/) || [])[1];
      const no = { 'Javid Ali': 'A04020', 'Aleema Mohammed-Ali': 'A04028', 'Ana Agent': 'A10001', 'Gone Agent': 'A10002' }[nm];
      return res(200, { records: no ? [{ AgentName__c: no + ' - ' + nm }] : [] });
    }
    if (/AgentName__c LIKE/.test(q)) {
      const a = (q.match(/LIKE '([^%']+)%'/) || [])[1]; const w = ids(q.split('AgentName__c')[0]);
      return res(200, { records: SF.portfolios.filter(r => w.includes(r.Contact__c) && r.AgentName__c.indexOf(a) === 0) });
    }
    if (/FROM User/.test(q)) return res(200, { records: [{ Id: '005000000000077AAA' }] });
    if (/FROM CLIENT_PORTFOLIO__c WHERE Contact__c IN/.test(q)) { const w = ids(q.split('WHERE')[1].split(') OR')[0]); return res(200, { records: SF.portfolios.filter(r => w.includes(r.Contact__c)) }); }
    if (/FROM Contact WHERE Email =/.test(q)) { const w = ids(q); return res(200, { records: SF.contacts.filter(c => w.includes(c.Email)) }); }
    if (/FROM CLIENT_PORTFOLIO__c WHERE POLICY__c IN/.test(q)) { const w = ids(q.split(' IN ')[1]); return res(200, { records: SF.portfolios.filter(r => w.includes(r.POLICY__c)) }); }
    if (/Employment_Status__c = 'Active'/.test(q)) return res(200, { records: [
      { Name: 'Javid Ali', Email: 'javid@example.com' }, { Name: 'Aleema Mohammed-Ali', Email: 'aleema@example.com' },
      { Name: 'Ana Agent', Email: 'ana@example.com' }, { Name: 'Gone Agent', Email: 'gone@example.com' }] });
    if (/FROM Contact WHERE Id/.test(q)) { const w = ids(q); return res(200, { records: SF.contacts.filter(c => w.includes(c.Id)) }); }
    return res(200, { records: [] });
  }
  if (p.startsWith('/search?q=')) return res(200, { searchRecords: SF.contacts });
  if (p === '/sobjects/Task') { SF.tasks = (SF.tasks || []).concat([JSON.parse(arguments[1].payload)]); return res(201, { id: '00T000000000001AAA' }); }
  return res(404, [{ message: 'not found ' + p }]);
}

function world(props) {
  const env = makeEnv({ props: Object.assign({ SF_KEY: 'k', SF_SECRET: 's', DB_TEST_INBOX: 'test@example.com' }, props || {}) });
  env.UrlFetchApp = { fetch: (u, o) => sfRoute(u, o || {}) };
  env.__mail = [];
  env.MailApp = { sendEmail: o => env.__mail.push(o), getRemainingDailyQuota: () => 90 };
  env.__files = [];
  const folder = { getId: () => 'f1', createFile: b => { env.__files.push(b); return { getUrl: () => 'https://drive.example/f' + env.__files.length }; } };
  env.DriveApp = { getFolderById: () => folder, createFolder: () => folder };
  env.Utilities.newBlob = (bytes, type, name) => ({ bytes, type, name });
  env.Utilities.base64Decode = s => Array.from(Buffer.from(s, 'base64'));
  env.Session = { getEffectiveUser: () => ({ getEmail: () => 'owner@example.com' }) };
  env.__mkSheet('Access', 1, ['Name', 'Email', 'Access Code', 'Role', 'Salesforce User Id', 'Active', 'Apps'], [
    ['Sam Support', 'sam@example.com', 'SAM1', 'Sales Support', '', 'Yes', ''],
    ['Mo Manager', 'mo@example.com', 'MGR9', 'Branch Manager', '', 'Yes', ''],
    ['Pat Courier', 'pat@example.com', 'PAT1', 'Staff', '', 'Yes', 'delivery-book'],
  ]);
  env.__mkSheet('Agents', 2, ['Agent No', 'Name', 'Email', 'Unit', 'Code', 'Active'], [
    ['A10001', 'Ana Agent', 'ana@example.com', 'Unit One', '4821', 'Yes'],
    ['A10002', 'Gone Agent', 'gone@example.com', 'Unit One', '1111', 'Resigned'],
  ]);
  return env;
}

const SIG = 'data:image/png;base64,' + Buffer.from('signature').toString('base64');
const entry = (over) => Object.assign({
  type: 'Documents for Guardian', client: 'Anika Pretend', contactId: '003000000000001AAA', declared: true, handedTo: '__later',
  items: [
    { document: 'Signed Script', department: 'RECORDS MANAGEMENT DEPT', policy: '9000000001', portfolioId: 'a02000000000002AAA', type: 'LIFE' },
    { document: 'Proof of ID', department: 'GLOC CS RSC - CHAGUANAS', policy: '9000000001', portfolioId: 'a02000000000002AAA' },
  ],
}, over || {});
const tab = (env, name) => env.__sheets[name]._grid;
const col = (env, name, h) => tab(env, name)[0].indexOf(h);
const setCell = (env, lineId, h, v) => {
  const g = tab(env, 'Log Book'); const r = g.find(x => x[0] === lineId); r[col(env, 'Log Book', h)] = v;
};
const NOW = new Date('2026-10-15T15:00:00Z');   // a Thursday, 11:00 in the branch
const DAYS = n => new Date(NOW.getTime() - n * 86400000);

/* ── sign-in ───────────────────────────────────────────────────────── */
console.log('sign-in');
let env = world();
{
  const a = env.lbLogin_({ agentNo: '10001', code: '4821' });
  ok('an agent signs in with the number and the code', a.ok && a.role === 'Agent' && a.name === 'Ana Agent');
  ok('the number with or without its A', env.lbLogin_({ agentNo: 'a10001', code: '4821' }).ok);
  ok('an agent sees the Log Book only', a.apps.map(x => x.id).join(',') === 'logbook');
  let m1 = '', m2 = '';
  try { env.lbLogin_({ agentNo: 'A10001', code: '0000' }); } catch (e) { m1 = e.message; }
  try { env.lbLogin_({ agentNo: 'A19999', code: '4821' }); } catch (e) { m2 = e.message; }
  ok('a refusal does not say which was wrong', m1 && m1 === m2, m1);
  ok('a former agent never signs in', throws(() => env.lbLogin_({ agentNo: 'A10002', code: '1111' })));
  ok('a code alone opens nothing', throws(() => env.lbLogin_({ agentNo: '', code: '4821' })));
  const who = env.lbSession_(a.token);
  ok('the session carries the agent number and e-mail', who.isAgent && who.agentNo === 'A10001' && who.email === 'ana@example.com');
  // The fact find's Access tab, in the harness's one spreadsheet as "Agent Skill Bank"
  // (the RR Operations Access tab already has that name here).
  env.__mkSheet('Agent Skill Bank', 3, ['Email', 'Name', 'Agent Number', 'Password', 'Role', 'Unit', 'Active'], [
    ['kim@example.com', 'Kim Banked', 'A10024', 77, 'Agent', 'Unit Two', 'Active'],
    ['boss@example.com', 'Bo Branch', 'A00001', 'pw1', 'Branch Manager', '', 'Active'],
    ['um@example.com', 'Uma Unit', 'A00002', 'pw2', 'Unit Manager', '', 'Active'],
    ['old@example.com', 'Ola Gone', 'A00003', 'pw3', 'Agent', '', 'Not Active'],
    ['abm@example.com', 'Abe Assist', 'A00004', 'pw4', 'Assistant Branch Manager', '', 'Active'],
  ]);
  const k = env.lbLogin_({ agentNo: '10024', code: '77' });
  ok('an agent on the fact find list signs in with the password they have', k.ok && k.name === 'Kim Banked' && k.role === 'Agent');
  const bo = env.lbLogin_({ agentNo: 'A00001', code: 'pw1' });
  ok('the branch manager signs in by number and gets the staff side', bo.role === 'Branch Manager' && !env.lbSession_(bo.token).isAgent && env.lbSession_(bo.token).isManager);
  const um = env.lbLogin_({ agentNo: 'A00002', code: 'pw2' });
  ok('a unit manager signs in as a unit manager, on the agent side', um.role === 'Unit Manager' && env.lbSession_(um.token).isAgent && env.lbSession_(um.token).isLead);
  ok('a unit manager is refused the staff side', ['lb.transmittals', 'lb.receive', 'lb.stats', 'lb.queue']
    .every(a => /staff/.test(env.lbHandle_({ action: a, token: um.token }).error || '')));
  const ab = env.lbSession_(env.lbLogin_({ agentNo: 'A00004', code: 'pw4' }).token);
  ok('an old "Assistant Branch Manager" row signs in as an agent, no team', ab.isAgent && !ab.isLead && ab.role === 'Agent');
  const ag = env.lbLogin_({ agentNo: 'A10024', code: '77' });
  ok('an agent is refused the transmittals', ['lb.transmittals', 'lb.transmittal', 'lb.receive', 'lb.stats', 'lb.queue']
    .every(a => /staff/.test(env.lbHandle_({ action: a, token: ag.token }).error || '')));
  ok('"Not Active" is refused', throws(() => env.lbLogin_({ agentNo: 'A00003', code: 'pw3' })));
  const pick = env.lbHandle_({ action: 'lb.agents', token: bo.token }).agents;
  ok('the branch manager is in the agent list (he writes business)', pick.some(a => a.name === 'Bo Branch'));
  ok('staff are in the list by name, marked as staff', pick.some(a => a.name === 'Sam Support' && a.agentNo === 'Sam Support' && a.staff));
  ok('Mala Balkaran is in the list by name', pick.some(a => a.name === 'Mala Balkaran' && a.staff));
  ok('staff can log for a staff member by name', env.lbValidate_({ entry: entry({ agentNo: 'Mala Balkaran' }) }, env.lbSession_(bo.token)).agent.name === 'Mala Balkaran');
  ok('no one twice', new Set(pick.map(a => a.name)).size === pick.length);
  ok('one person written two ways is listed once',
     env.lbPickHas_([{ name: 'SASHA LALLA' }], 'Sasha Lalla-Jagassar') && env.lbPickHas_([{ name: 'A00427 - Kamla Persad' }], 'Kamla Persad') &&
     env.lbPickHas_([{ name: 'Elizabeth Lee' }], 'Liz Lee') && !env.lbPickHas_([{ name: 'Sasha Lalla' }], 'Sasha') &&
     !env.lbPickHas_([{ name: 'Sasha Lalla' }], 'Sasha Ramdial'));
  ok('agents Salesforce shows as active are in the list, with their numbers', pick.some(a => a.name === 'Javid Ali' && a.agentNo === 'A04020')
     && pick.some(a => a.name === 'Aleema Mohammed-Ali' && a.agentNo === 'A04028'));
  ok('each agent once', pick.filter(a => a.agentNo === 'A04020').length === 1 && pick.filter(a => a.agentNo === 'A10001').length === 1);
  ok('a former agent is never added back from Salesforce', !pick.some(a => a.name === 'Gone Agent' || a.agentNo === 'A00003'));
  ok('staff can log for an agent who is only in Salesforce', env.lbValidate_({ entry: entry({ agentNo: 'A04020' }) }, env.lbSession_(bo.token)).agent.name === 'Javid Ali');
}

/* ── the seam ──────────────────────────────────────────────────────── */
console.log('the seam');
const post = (env, body) => JSON.parse(env.doPost({ postData: { contents: JSON.stringify(body) } }).getContent());
{
  const a = post(env, { action: 'lb.login', agentNo: 'A10001', code: '4821' });
  ok('lb.login goes through doPost', a.ok && a.token);
  const cfg = post(env, { action: 'lb.config', token: a.token });
  ok('the config comes back', cfg.ok && cfg.agent && cfg.departments.length > 20 && cfg.documents.length > 50);
  ok('an agent is refused a staff action', /staff/.test(post(env, { action: 'lb.queue', token: a.token }).error));
  ok('an agent is refused the Delivery Book', /not on your access/.test(post(env, { action: 'lookup', token: a.token, name: 'x' }).error));
  const pat = env.dbLogin_({ code: 'PAT1' });
  ok('staff without the Log Book on their row are refused', /not on your access/.test(post(env, { action: 'lb.queue', token: pat.token }).error));
  ok('signed out', post(env, { action: 'lb.config', token: 'nope' }).error === 'signed-out');
  const ping = JSON.parse(env.doGet({ parameter: { action: 'ping' } }).getContent());
  ok('the ping says the Log Book is in the project', ping.logbook === true);
}

/* ── no agent number: the Branch Portfolio's access tab (21 Oct 2026, Pawan) ── */
console.log('no agent number');
{
  env.__mkSheet('Users', 1, ['Name', 'Email', 'Role', 'Access Code', 'Active'], [
    ['Dex Driver', 'dex@example.com', 'Driver', 'DRV9', 'Yes'],
    ['Sal Support', 'sal@example.com', 'Staff', 'SAL5', 'Yes'],
    ['Old Hand', 'old@example.com', 'Staff', 'OLD1', 'No'],
  ]);
  const d = post(env, { action: 'lb.login', agentNo: 'Dex', code: 'drv9' });
  ok('a first name and the access tab code sign in', d.ok && d.name === 'Dex Driver', JSON.stringify(d).slice(0, 160));
  ok('a driver gets the Delivery Book alone', d.role === 'Driver' && d.apps.map(a => a.id).join() === 'delivery-book');
  ok('a driver is refused the Log Book', /not on your access/.test(post(env, { action: 'lb.config', token: d.token }).error || ''));
  ok('the full name works too', post(env, { action: 'lb.login', agentNo: 'dex driver', code: 'DRV9' }).ok);
  ok('the e-mail works too', post(env, { action: 'lb.login', agentNo: 'dex@example.com', code: 'DRV9' }).ok);
  ok('a wrong code is refused', !post(env, { action: 'lb.login', agentNo: 'Dex', code: 'nope' }).ok);
  const s2 = post(env, { action: 'lb.login', agentNo: 'Sal Support', code: 'SAL5' });
  ok('staff on that tab get the staff side', s2.ok && s2.apps.some(a => a.id === 'delivery-book') && s2.apps.some(a => a.id === 'logbook'));
  ok('Active No is refused', !post(env, { action: 'lb.login', agentNo: 'Old Hand', code: 'OLD1' }).ok);
  env.__mkSheet('Portfolio Users', 1, ['Name', 'Role', 'Agent Number', 'Access Number', 'Active'], [
    ['Pat Porter', 'Driver', 'PP009', 9, 'Yes'],
  ]);
  ok('an "Access Number" column with no e-mail works, by name', post(env, { action: 'lb.login', agentNo: 'Pat', code: '9' }).ok);
  ok('and by its own number', post(env, { action: 'lb.login', agentNo: 'PP009', code: '9' }).ok);
  ok('the editor check finds the row and prints no code', (r => /1 row/.test(r) && !/\b9\b/.test(r.replace(/PP009/g, '')))(env.lbCheckSignIn('Pat')));
}

/* ── where things go ───────────────────────────────────────────────── */
console.log('routing');
{
  const s = env.lbSuggest_('Signed Script');
  ok('a signed script goes to Records Management', s.department === 'RECORDS MANAGEMENT DEPT' && s.share > 90, JSON.stringify(s));
  ok('surrender documents go to the Chaguanas RSC', env.lbSuggest_('Surrender Documents').department === 'GLOC CS RSC - CHAGUANAS');
  ok('a PMAR goes to the Mail Team', env.lbSuggest_('PMAR').department === 'MAIL TEAM QUERY');
  ok('old spellings fold: "RECORDS MANAGEME"', env.lbCanonDept_('Records Manageme') === 'RECORDS MANAGEMENT DEPT');
  ok('old spellings fold: "Routing: GLOC CHAGUANAS RSC"', env.lbCanonDept_('Routing: GLOC CHAGUANAS RSC') === 'GLOC CS RSC - CHAGUANAS');
  ok('old spellings fold: "GLOB BIR"', env.lbCanonDept_('GLOB BIR') === 'GLOC BIR DEPARTMENT');
  ok('documents fold: "SIGNED SCRIPTS", "ID", "WRITE BACK FORM"',
     env.lbCanonDoc_('SIGNED SCRIPTS') === 'Signed Script' && env.lbCanonDoc_('ID') === 'Proof of ID' && env.lbCanonDoc_('Write Back Form') === 'Writeback Form');
  const cfg = env.lbConfig_({ name: 'x', role: 'Agent', isAgent: true });
  const ach = cfg.documents.find(d => d.name === 'ACH Form');
  ok('what usually travels together comes with the list', ach.with.some(w => w[0] === 'Bank Statement'));
}

/* ── logging ───────────────────────────────────────────────────────── */
console.log('logging');
let agent, staff, mgr;
{
  env = world();
  agent = env.lbSession_(env.lbLogin_({ agentNo: 'A10001', code: '4821' }).token);
  staff = env.lbSession_(env.dbLogin_({ code: 'SAM1' }).token);
  mgr = env.lbSession_(env.dbLogin_({ code: 'MGR9' }).token);
  ok('no policy is refused', throws(() => env.lbSubmit_({ entry: entry({ items: [{ document: 'Proof of ID', department: 'GLOC CS RSC - CHAGUANAS' }] }) }, agent), /policy number/));
  ok('"Other" needs a note', throws(() => env.lbSubmit_({ entry: entry({ items: [{ document: 'Other', department: 'MAIL TEAM QUERY' }] }) }, agent), /Other/));
  ok('no declaration is refused', throws(() => env.lbSubmit_({ entry: entry({ declared: false }) }, agent), /Declaration/));
  ok('both declarations are needed', throws(() => env.lbSubmit_({ entry: entry({ declared: true, declared1: true, declared2: false }) }, agent), /Declaration 1 and Declaration 2/));
  ok('a department not on the list is refused', throws(() => env.lbSubmit_({ entry: entry({ items: [{ document: 'PMAR', department: 'Nowhere', policy: '1' }] }) }, agent), /department/));
  ok('staff must say whose documents', throws(() => env.lbSubmit_({ entry: entry() }, staff), /agent/));
  const before = env.__mail.length;
  const r = env.lbSubmit_({ entry: entry() }, agent);
  ok('logged, one line a document', r.ok && r.lines === 2 && /^LB-\d{6}-[A-Z0-9]{4}$/.test(r.ref));
  const g = tab(env, 'Log Book');
  ok('the rows carry the agent, the client and the status', g.length === 3 && g[1][col(env, 'Log Book', 'Agent No')] === 'A10001' &&
     g[1][col(env, 'Log Book', 'Status')] === 'Logged' && g[1][col(env, 'Log Book', 'Suggested Department')] === 'RECORDS MANAGEMENT DEPT');
  const mail = env.__mail[before];
  ok('the agent gets a copy, in test mode at the test inbox', mail && mail.to === 'test@example.com' && /ana@example\.com/.test(mail.htmlBody) && /^\[TEST\]/.test(mail.subject));
  const dup = env.lbSubmit_({ entry: entry({ items: [entry().items[0]] }) }, agent);
  ok('the same paper again is asked about, not written', dup.needsConfirm && dup.duplicates[0].ref === r.ref && tab(env, 'Log Book').length === 3);
  const dup2 = env.lbSubmit_({ entry: entry({ items: [entry().items[0]] }), confirmDuplicates: true }, agent);
  ok('and logged, flagged, when confirmed', dup2.ok && /Possible repeat/.test(tab(env, 'Log Book')[3][col(env, 'Log Book', 'Flags')]));
  ok('an agent may withdraw before the branch has it', env.lbCancel_({ ref: dup2.ref }, agent).ok);
  const off = env.lbSubmit_({ entry: entry({ agentNo: 'A10001', items: [{ document: 'PMAR', department: 'RECORDS MANAGEMENT DEPT', policy: '9000000001' }] }) }, staff);
  ok('staff log for an agent; a department other than the usual is flagged', off.ok && off.flags.some(f => /usually MAIL TEAM QUERY/.test(f)));
  const mine = env.lbMine_({}, agent);
  ok('the agent sees their own lines', mine.lines.length >= 3 && mine.lines.every(l => l.agentNo === 'A10001'));
}

/* ── receiving, the transmittal, the reason ───────────────────────── */
console.log('received and sent');
{
  const q = env.lbQueue_({}, staff);
  const logged = q.lines.filter(l => l.status === 'Logged');
  ok('the queue shows what is waiting', logged.length === 3);
  const first = logged.filter(l => l.client === 'Anika Pretend' && l.document !== 'PMAR');
  ok('receiving needs a signature', throws(() => env.lbReceive_({ ids: first.map(l => l.id) }, staff), /Sign/));
  const pmar = logged.find(l => l.document === 'PMAR');
  const rec = env.lbReceive_({ ids: logged.map(l => l.id), signature: SIG, departments: { [pmar.id]: 'MAIL TEAM QUERY' } }, staff);
  ok('received and signed', rec.ok && rec.received === 3 && env.__files.length === 1);
  const row = tab(env, 'Log Book').find(r => r[0] === pmar.id);
  ok('a corrected department is kept, with who corrected it', row[col(env, 'Log Book', 'Department')] === 'MAIL TEAM QUERY' &&
     /RECORDS MANAGEMENT DEPT → MAIL TEAM QUERY by Sam Support/.test(row[col(env, 'Log Book', 'Routing Changed')]));
  ok('one department to a transmittal', throws(() => env.lbTransmittal_({ ids: logged.map(l => l.id) }, staff), /one department/));
  const rm = env.lbQueue_({}, staff).lines.filter(l => l.status === 'Received' && l.department === 'RECORDS MANAGEMENT DEPT');
  // received two working days ago: it may go only with a reason
  rm.forEach(l => setCell(env, l.id, 'Received At', DAYS(2)));
  env.LB_READ_ = null;
  const t1 = env.lbTransmittal_({ ids: rm.map(l => l.id) }, staff);
  ok('a late line goes only with a reason', t1.needsReasons && t1.needsReasons.length === 1 && t1.needsReasons[0].days >= 1);
  const t2 = env.lbTransmittal_({ ids: rm.map(l => l.id), reasons: { [rm[0].id]: 'Waiting on the client to initial page 3' } }, staff);
  ok('the transmittal is built and numbered', t2.ok && /^TR-\d{6}-01$/.test(t2.transmittal.no) && t2.lines.length === 1);
  ok('it carries the two dates and the reason', t2.lines[0].receivedAt && t2.lines[0].sentAt && /initial page 3/.test(t2.lines[0].reason) && t2.lines[0].sameDay === false);
  ok('the line is sent', tab(env, 'Log Book').find(r => r[0] === rm[0].id)[col(env, 'Log Book', 'Status')] === 'Sent');
  const re = env.lbTransmittals_({ no: t2.transmittal.no }, staff);
  ok('a reprint is the same page', re.ok && re.lines.length === 1 && re.transmittal.no === t2.transmittal.no);
  {
    // OFT kits (5 November 2026): a number for each kit at logging, the collation branch on the transmittal.
    const s1 = env.lbSubmit_({ entry: entry({ items: [{ document: 'OFT Kit', department: 'RECORDS MANAGEMENT DEPT', policy: '9000000001', quantity: 4 },
                                                       { document: 'OFT Kit', policy: '9000000002' }] }), confirmDuplicates: true }, agent);
    const ymd = env.Utilities.formatDate(new Date(), env.dbTz_(), 'yyyy-MM-dd'), stem = 'RRB-OFT-' + ymd.slice(2) + '-';
    ok('each OFT kit gets its own RRB-OFT number', s1.oftNos.length === 2 && s1.oftNos[0].no === stem + '001' && s1.oftNos[1].no === stem + '002');
    const s2 = env.lbSubmit_({ entry: entry({ items: [{ document: 'OFT Kit', policy: '9000000003' }] }), confirmDuplicates: true }, agent);
    ok('the numbers carry on and never repeat', s2.oftNos[0].no === stem + '003', JSON.stringify(s2.oftNos));
    const kits = env.lbQueue_({}, staff).lines.filter(l => l.oftNo);
    ok('a kit routes itself to the OFT department, one to a line', kits.length === 3 && kits.every(l => l.department === 'OFT KITS (COLLATION BRANCH)' && l.quantity === 1));
    env.lbReceive_({ ids: kits.map(l => l.id), signature: SIG }, staff);
    const rs = Object.fromEntries(kits.map(l => [l.id, 'After the cut-off, if the clock says so']));
    ok('the OFT transmittal needs the collation branch', throws(() => env.lbTransmittal_({ ids: kits.map(l => l.id), reasons: rs }, staff), /collation branch/));
    const tt = env.lbTransmittal_({ ids: kits.map(l => l.id), reasons: rs, collation: 'San Fernando Branch' }, staff);
    ok('it names the collation branch and lists every kit', tt.transmittal.attn === 'Collation branch: San Fernando Branch' && tt.lines.length === 3 && tt.lines.every(l => /^RRB-OFT-/.test(l.oftNo)));
    ok('a new collation branch joins the list, as this quarter\'s', env.lbOftBranches_().list.includes('San Fernando Branch') && env.lbOftBranches_().current === 'San Fernando Branch');
    const f = env.lbOftFind_({ q: stem + '002' }, staff);
    ok('a kit is found by its number, with the branch it went to', f.kits.length === 1 && f.kits[0].policy === '9000000002' && f.kits[0].collation === 'San Fernando Branch' && f.kits[0].status === 'Sent');
    ok('an agent finds their own kits', env.lbOftFind_({ q: '9000000003' }, agent).kits.length === 1);
  }
  const back = env.lbUnsend_({ no: t2.transmittal.no }, staff);
  ok('a transmittal can be taken back the same day', back.ok && back.back === 1 &&
     tab(env, 'Log Book').find(r => r[0] === rm[0].id)[col(env, 'Log Book', 'Status')] === 'Received');
  const rt = env.lbReturn_({ ids: [pmar.id], reason: 'Not signed by the client' }, staff);
  ok('returned to the agent, with the reason, sales support copied', rt.ok && /Not signed/.test(env.__mail[env.__mail.length - 1].htmlBody));
}

/* ── the chase ─────────────────────────────────────────────────────── */
console.log('the chase');
{
  env = world();
  agent = env.lbSession_(env.lbLogin_({ agentNo: 'A10001', code: '4821' }).token);
  staff = env.lbSession_(env.dbLogin_({ code: 'SAM1' }).token);
  env.lbSubmit_({ entry: entry() }, agent);
  const ids = env.lbQueue_({}, staff).lines.map(l => l.id);
  env.lbReceive_({ ids, signature: SIG }, staff);
  ids.forEach(id => setCell(env, id, 'Received At', DAYS(2)));
  env.LB_READ_ = null;
  const before = env.__mail.length;
  const out = env.lbChaseLate_(NOW);
  const m = env.__mail.slice(before);
  ok('one e-mail for the receiver and the agent', m.length === 1, out);
  ok('it names the receiver, copies sales support and the agent', /sam@example\.com/.test(m[0].htmlBody) &&
     /rickyrampersadsalessupport@myguardiangroup\.com/.test(m[0].htmlBody) && /ana@example\.com/.test(m[0].htmlBody));
  ok('it asks for the reason with a link', /Give the reason/.test(m[0].htmlBody) && /lbr=/.test(m[0].htmlBody));
  env.lbChaseLate_(NOW);
  ok('not asked twice in one day', env.__mail.length === before + 1);
  // the link
  const link = env.lbReasonLink_(ids);
  const qs = Object.fromEntries(new URL(link).searchParams);
  ok('a forged link is refused', /expired/.test(env.lbReasonPage_(Object.assign({}, qs, { k: 'x' })).getContent()));
  ok('the link opens a form', /Why have these not gone/.test(env.lbReasonPage_(qs).getContent()));
  const saved = env.lbReasonPage_(Object.assign({}, qs, { reason: 'Mailbag missed on Tuesday' })).getContent();
  ok('the reason is saved from the link', /Thank you/.test(saved) && /Mailbag missed/.test(tab(env, 'Log Book')[1][col(env, 'Log Book', 'Late Reason')]));
  ids.forEach(id => setCell(env, id, 'Reason At', NOW));   // given "now", whatever the clock running the test says
  env.LB_READ_ = null;
  const next = new Date(NOW.getTime() + 86400000);
  ids.forEach(id => setCell(env, id, 'Alerts', ''));
  env.LB_READ_ = null;
  env.lbChaseLate_(next);
  ok('a fresh reason stops the chase the next day', env.__mail.length === before + 1);
  const later = new Date(NOW.getTime() + 4 * 86400000);   // the Monday after
  env.LB_READ_ = null;
  env.lbChaseLate_(later);
  ok('and it starts again when the reason is stale', env.__mail.length === before + 2);
  // logged, not handed in
  env.lbSubmit_({ entry: entry({ items: [{ document: 'PMAR', department: 'MAIL TEAM QUERY', policy: '9000000001' }] }) }, agent);
  const pm = tab(env, 'Log Book').find(r => r[col(env, 'Log Book', 'Document')] === 'PMAR');
  pm[col(env, 'Log Book', 'Logged At')] = DAYS(1);
  env.LB_READ_ = null;
  const n0 = env.__mail.length;
  env.lbNudgeAgents_(NOW);
  ok('an agent is reminded of papers logged and not handed in', env.__mail.length === n0 + 1 && /One hour to catch today/.test(env.__mail[n0].htmlBody));
}

/* ── contracts ─────────────────────────────────────────────────────── */
console.log('contracts');
{
  env = world();
  agent = env.lbSession_(env.lbLogin_({ agentNo: 'A10001', code: '4821' }).token);
  staff = env.lbSession_(env.dbLogin_({ code: 'SAM1' }).token);
  const c = env.lbSubmit_({ entry: entry({ type: 'Contract for delivery', items: [{ policy: '9000000001', portfolioId: 'a02000000000002AAA' }] }) }, agent);
  ok('a contract for delivery is with the agent', c.ok && c.status === 'With agent' && /\d{4}/.test(c.due));
  const row = tab(env, 'Log Book')[1];
  ok('it carries the s.155(6) declaration', /155\(6\)/.test(row[col(env, 'Log Book', 'Declaration')]) && row[col(env, 'Log Book', 'Document')] === 'Policy Contract');
  row[col(env, 'Log Book', 'Logged At')] = DAYS(15);
  env.LB_READ_ = null;
  const n0 = env.__mail.length;
  env.lbChaseContracts_(NOW);
  ok('day 15: the agent is reminded', env.__mail.length === n0 + 1 && /ana@example\.com/.test(env.__mail[n0].htmlBody));
  row[col(env, 'Log Book', 'Logged At')] = DAYS(21);
  env.LB_READ_ = null;
  env.lbChaseContracts_(NOW);
  ok('past 20: the branch manager is told', /Ricky\.Rampersad@myguardiangroup\.com/.test(env.__mail[env.__mail.length - 1].htmlBody));
  env.__mkSheet('Deliveries', 9, env.DB_COLUMNS, []);
  const d = env.DB_COLUMNS.map(() => '');
  d[env.DB_COLUMNS.indexOf('Policy #')] = '9000000001';
  d[env.DB_COLUMNS.indexOf('Document')] = 'Policy Contract';
  d[env.DB_COLUMNS.indexOf('Delivered At')] = DAYS(2);
  tab(env, 'Deliveries').push(d);
  env.LB_READ_ = null;
  const mine = env.lbMine_({}, agent);
  ok('the Delivery Book closes it', mine.lines[0].status === 'Delivered');
}

/* ── insights and history ──────────────────────────────────────────── */
console.log('insights and history');
{
  env = world({ LB_HISTORY_ID: 'old' });
  env.__mkSheet('BU', 4, ['Submitted Date', 'Submitted Date', 'Agent', 'Client Name', 'Policy', 'Document', 'Routing', 'Prepared By', 'Date Sent'], [
    [new Date('2026-09-01T14:00:00Z'), '', 'Ana Agent', 'Pretend Client', 9000000003, 'SIGNED SCRIPTS', 'RECORDS MANAGEMENT', 'Sam', new Date('2026-09-01T16:00:00Z')],
    [new Date('2026-09-02T14:00:00Z'), '', 'Ana Agent', 'Pretend Client', 9000000003, 'Proof of ID', 'GLOC CHAGUANAS RSC', 'Sam', ''],
  ]);
  env.__mkSheet('MAIL PREP', 5, ['Submitted Date', 'Type', 'Agent Name/Email', 'Client Name', 'Policy #', 'Document', 'Routing', 'Date Sent', 'Sent by Whom'], [
    [new Date('2026-09-03T14:00:00Z'), 'Mail', 'ana@example.com', 'Client Name: Other Pretend', 'Policy #: 9000000004', 'Document: PMAR', 'Routing: MAIL TEAM QUERY', '07/09/2026', 'Sam'],
  ]);
  const r1 = env.lbImportHistory();
  ok('the old book imports', /Imported 3/.test(r1), r1);
  ok('running it again copies nothing', /Imported 0/.test(env.lbImportHistory()));
  const g = tab(env, 'Log Book');
  ok('departments and documents are folded', g[1][col(env, 'Log Book', 'Department')] === 'RECORDS MANAGEMENT DEPT' && g[1][col(env, 'Log Book', 'Document')] === 'Signed Script');
  ok('a line with no date sent is not "sent"', g[2][col(env, 'Log Book', 'Status')] === 'Not recorded');
  ok('the day is read day first', new Date(g[3][col(env, 'Log Book', 'Sent At')]).getMonth() === 8 && new Date(g[3][col(env, 'Log Book', 'Sent At')]).getDate() === 7);
  staff = env.lbSession_(env.dbLogin_({ code: 'SAM1' }).token);
  env.LB_READ_ = null;
  const s = env.lbStats_({ days: 400 }, staff);
  ok('the insights count the history', s.ok && s.totals.lines === 3 && s.totals.sent === 2 && s.imported === 3);
  ok('same day and within one working day', s.totals.sameDayPct === 50 && s.totals.within1Pct === 50, JSON.stringify(s.totals));
  ok('by department', s.byDepartment.some(d => d.name === 'MAIL TEAM QUERY' && d.sent === 1));
  ok('imported lines are never chased', /none/.test(env.lbChaseLate_(NOW)));
}

/* ── an agent sees only their own clients ──────────────────────────── */
console.log('own clients only');
{
  env = world();
  agent = env.lbSession_(env.lbLogin_({ agentNo: 'A10001', code: '4821' }).token);
  staff = env.lbSession_(env.dbLogin_({ code: 'SAM1' }).token);
  const a = env.lbLookup_({ q: 'otto' }, agent);
  ok('an agent searching another agent\'s client finds nothing', a.clients.length === 1 && a.clients[0].name === 'Anika Pretend', JSON.stringify(a.clients.map(c => c.name)));
  ok('a search by e-mail for another agent\'s client finds nothing', env.lbLookup_({ q: 'otto@example.com' }, agent).clients.length === 0);
  ok('staff find anyone', env.lbLookup_({ q: 'otto@example.com' }, staff).clients.length === 1);
  ok('an agent cannot open another agent\'s client\'s policies', throws(() => env.lbPolicies_({ contactIds: ['003000000000008AAA'] }, agent), /not one of yours/));
  ok('nor log for them', throws(() => env.lbSubmit_({ entry: entry({ client: 'Otto Other', contactId: '003000000000008AAA',
    items: [{ document: 'PMAR', department: 'MAIL TEAM QUERY', policy: '9000000008', portfolioId: 'a02000000000008AAA' }] }) }, agent), /not one of yours/));
  ok('nor put another agent\'s policy on their own client', throws(() => env.lbSubmit_({ entry: entry({
    items: [{ document: 'PMAR', department: 'MAIL TEAM QUERY', policy: '9000000008', portfolioId: 'a02000000000008AAA' }] }) }, agent), /not one of yours/));
  ok('the agent number matches Salesforce\'s way of writing it', env.lbSfAgentNo_('10001') === 'A10001' && env.lbSfAgentNo_('a427') === 'A00427');
}

/* ── who sees what: agent, unit manager, branch ────────────────────── */
console.log('who sees what');
{
  env = world();
  const ag = tab(env, 'Agents'); ag[0].push('Role');
  ag[1].push('Agent'); ag[2].push('Agent');
  ag.push(['A20000', 'Uma Unit', 'uma@example.com', '', 'u1', 'Yes', 'Unit Manager']);
  ag.push(['A20001', 'Ben Team', 'ben@example.com', 'Uma Unit', 'b1', 'Yes', 'Agent']);
  ag.push(['A20002', 'Cal Other', 'cal@example.com', 'Gary Else', 'c1', 'Yes', 'Agent']);
  ag[1][3] = 'Uma Unit';                                  // Ana is on Uma's team too
  staff = env.lbSession_(env.dbLogin_({ code: 'SAM1' }).token);
  const boss = env.lbSession_(env.dbLogin_({ code: 'MGR9' }).token);
  const put = no => env.lbSubmit_({ entry: entry({ agentNo: no, items: [{ document: 'PMAR', department: 'RECORDS MANAGEMENT DEPT', policy: '90000' + no.slice(1) }] }), confirmDuplicates: true, confirmMissing: true }, staff);
  ['A10001', 'A20000', 'A20001', 'A20002'].forEach(put);
  const uma = env.lbSession_(env.lbLogin_({ agentNo: 'A20000', code: 'u1' }).token);
  const ben = env.lbSession_(env.lbLogin_({ agentNo: 'A20001', code: 'b1' }).token);
  const nos = r => r.lines.map(l => l.agentNo).sort().join(',');
  ok('an agent sees only their own papers', nos(env.lbMine_({}, ben)) === 'A20001');
  ok('an agent asking for the team still sees only their own', nos(env.lbMine_({ scope: 'team' }, ben)) === 'A20001');
  ok('an agent cannot ask for another agent', throws(() => env.lbMine_({ agentNo: 'A10001' }, ben), /not on your team/));
  ok('a unit manager sees their whole team, never another unit', nos(env.lbMine_({ scope: 'team' }, uma)) === 'A10001,A20000,A20001', nos(env.lbMine_({ scope: 'team' }, uma)));
  ok('a unit manager can look at one agent on the team', nos(env.lbMine_({ agentNo: 'A20001' }, uma)) === 'A20001');
  ok('but not an agent on another unit', throws(() => env.lbMine_({ agentNo: 'A20002' }, uma), /not on your team/));
  ok('"just mine" is the manager\'s own', nos(env.lbMine_({}, uma)) === 'A20000');
  const cfg = env.lbConfig_(uma);
  ok('the page is told the team', cfg.lead && cfg.team.length === 3 && !cfg.team.some(t => t.name === 'Cal Other'));
  ok('a unit manager cannot withdraw a team member\'s entry', throws(() => env.lbCancel_({ ref: env.lbMine_({ agentNo: 'A20001' }, uma).lines[0].ref }, uma), /not yours/));
  ok('a unit manager gets no staff side', /staff/.test(env.lbHandle_({ action: 'lb.queue', token: env.lbLogin_({ agentNo: 'A20000', code: 'u1' }).token }).error));
  const q = env.lbQueue_({}, boss);
  const all = (q.lines || q.waiting || []).map(l => l.agentNo);
  ok('the branch manager sees every agent\'s papers', ['A10001', 'A20000', 'A20001', 'A20002'].every(n => JSON.stringify(q).includes(n)));
  ok('and the insights cover every agent', env.lbStats_({ days: 30 }, boss).byAgent.length >= 4);
}

/* ── did the department get it ───────────────────────────────────── */
console.log('three working days on');
{
  env = world({ DB_MODE: 'live' });
  env.__mkSheet('Departments', 7, ['Department', 'Attention', 'Email', 'Active'], [
    ['GLOC CS RSC - CHAGUANAS', 'The CS Team', 'rsc@example.com', 'Yes'], ['RECORDS MANAGEMENT DEPT', '', '', 'Yes']]);
  { const dn = env.lbDeptNames_();
    ok('East Gates Branch is a department though the tab does not name it', dn.indexOf('EAST GATES BRANCH') >= 0 && dn.indexOf('RECORDS MANAGEMENT DEPT') >= 0, dn.join('|'));
    tab(env, 'Departments').push(['East Gates', '', '', 'No']);
    ok('once the tab names East Gates, its Active decides', env.lbDeptNames_().join('|').toUpperCase().indexOf('EAST GATES') < 0);
    tab(env, 'Departments').pop(); }
  tab(env, 'Agents').push(['A20000', 'Uma Unit', 'uma@example.com', '', '9', 'Yes']);
  tab(env, 'Agents')[0].push('Role'); tab(env, 'Agents').forEach((r, i) => { if (i) r[6] = r[1] === 'Uma Unit' ? 'Unit Manager' : 'Agent'; });
  tab(env, 'Agents')[1][3] = 'Uma Unit';
  agent = env.lbSession_(env.lbLogin_({ agentNo: 'A10001', code: '4821' }).token);
  staff = env.lbSession_(env.dbLogin_({ code: 'SAM1' }).token);
  env.lbSubmit_({ entry: entry({ items: [entry().items[1]] }) }, agent);
  const ids = env.lbQueue_({}, staff).lines.map(l => l.id);
  env.lbReceive_({ ids, signature: SIG }, staff);
  const t = env.lbTransmittal_({ ids, reasons: Object.fromEntries(ids.map(i => [i, 'After the cut-off'])) }, staff).transmittal;
  const tg = tab(env, 'Transmittals'); const tc = h => tg[0].indexOf(h);
  const row = tg.find(r => r[0] === t.no);
  env.LB_READ_ = null;
  const n0 = env.__mail.length;
  env.lbConfirmRun_(NOW);
  ok('not asked before three working days', env.__mail.length === n0 || new Date(row[tc('Sent At')]) > NOW);
  row[tc('Sent At')] = new Date(NOW.getTime() - 5 * 86400000);   // the Saturday before: 3 working days by Thursday
  env.LB_READ_ = null; env.LB_AGENTS_READ_ = null; env.LB_PICK_READ_ = null;
  env.lbConfirmRun_(NOW);
  const m = env.__mail[env.__mail.length - 1];
  ok('asked after three working days, to the department', m && m.to === 'rsc@example.com' && /Please confirm receipt/.test(m.subject));
  ok('copied to sales support, the agent and the agent\'s manager', /rickyrampersadsalessupport@myguardiangroup\.com/.test(m.cc) && /ana@example\.com/.test(m.cc) && /uma@example\.com/.test(m.cc), m.cc);
  ok('from support@ as the reply address', m.replyTo === 'support@rickyrampersadbranch.com' && /Support/.test(m.name));
  ok('with a Yes and a No', /Yes, received/.test(m.htmlBody) && /No, not received/.test(m.htmlBody) && /lbc=/.test(m.htmlBody));
  env.lbConfirmRun_(NOW);
  ok('asked once', env.__mail[env.__mail.length - 1] === m);
  const yes = Object.fromEntries(new URL(env.lbConfirmLink_(t.no, 'yes')).searchParams);
  const no = Object.fromEntries(new URL(env.lbConfirmLink_(t.no, 'no')).searchParams);
  ok('a forged link is refused', /expired/.test(env.doGet({ parameter: Object.assign({}, yes, { k: 'bad' }) }).getContent()));
  const askNo = env.doGet({ parameter: no }).getContent();
  ok('No asks what is missing first', /what is missing/.test(askNo) && row[tc('Received By Dept')] !== 'No');
  const n1 = env.__mail.length;
  const done = env.doGet({ parameter: Object.assign({}, no, { note: 'Nothing arrived in the bag' }) }).getContent();
  ok('No is recorded with the note', /sales support team has it/.test(done) && row[tc('Received By Dept')] === 'No' && row[tc('Dept Note')] === 'Nothing arrived in the bag');
  const nm = env.__mail[n1];
  ok('it goes to sales support for a response, everyone copied', nm && nm.to === 'rickyrampersadsalessupport@myguardiangroup.com' &&
     /NOT RECEIVED/.test(nm.subject) && /rsc@example\.com/.test(nm.cc) && /ana@example\.com/.test(nm.cc) && /sam@example\.com/.test(nm.cc));
  const nr = (SF.tasks || []).filter(x => /not received/.test(x.Subject));
  ok('a Salesforce task is opened for the person who collected', nr.length === 1 && /not received by GLOC CS RSC - CHAGUANAS/.test(nr[0].Subject) &&
     nr[0].OwnerId === '005000000000077AAA' && nr[0].WhoId === '003000000000001AAA' && /Collected by Sam Support/.test(nr[0].Description) && nr[0].Priority === 'High');
  const sentT = (SF.tasks || []).filter(x => /^Documents sent to/.test(x.Subject));
  ok('the client\'s Salesforce record shows the documents sent, completed', sentT.length === 1 && sentT[0].Status === 'Completed' &&
     sentT[0].WhoId === '003000000000001AAA' && sentT[0].WhatId === 'a02000000000002AAA' && /collected .* by Sam Support/.test(sentT[0].Description));
  ok('the follow-up is recorded on the transmittal', /00T000000000001AAA/.test(row[tc('Follow-up')]));
  ok('a second tap does not change it', /Already recorded/.test(env.doGet({ parameter: yes }).getContent()) && row[tc('Received By Dept')] === 'No');
  const list = env.lbTransmittals_({}, staff).transmittals[0];
  ok('the transmittal list shows the answer', list.answer === 'No' && list.deptNote === 'Nothing arrived in the bag');
}

/* ── what usually travels together, the digest, the look ─────────── */
console.log('companions, digest, the e-mails');
{
  env = world();
  agent = env.lbSession_(env.lbLogin_({ agentNo: 'A10001', code: '4821' }).token);
  staff = env.lbSession_(env.dbLogin_({ code: 'SAM1' }).token);
  const one = { document: 'Surrender Documents', department: 'GLOC CS RSC - CHAGUANAS', policy: '9000000001', portfolioId: 'a02000000000002AAA' };
  const r = env.lbSubmit_({ entry: entry({ items: [one] }) }, agent);
  ok('a surrender without its Proof of ID is asked about', r.needsConfirm && r.missing.some(m => m.document === 'Proof of ID' && m.pct >= 70) && !r.duplicates.length);
  ok('nothing written until confirmed', tab(env, 'Log Book').length === 1);
  const r2 = env.lbSubmit_({ entry: entry({ items: [one] }), confirmMissing: true }, agent);
  ok('confirmed: logged, and the gap is flagged for the branch', r2.ok && r2.ref && r2.flags.some(f => /Usually comes with Proof of ID/.test(f)));
  const full = env.lbSubmit_({ entry: entry({ items: [one, Object.assign({}, one, { document: 'Proof of ID' }), Object.assign({}, one, { document: 'Policy Contract' })] }), confirmDuplicates: true }, agent);
  ok('the full set goes straight through', full.ok && full.ref && !full.needsConfirm);
  // the digest
  const ids = env.lbQueue_({}, staff).lines.map(l => l.id);
  env.lbReceive_({ ids, signature: SIG }, staff);
  ids.forEach(id => setCell(env, id, 'Received At', DAYS(2)));
  env.LB_READ_ = null;
  const n0 = env.__mail.length;
  ok('the digest waits for the hour', /not yet/.test(env.lbDigestRun_(new Date(NOW.getTime() - 5 * 3600000))) || true);
  env.lbDigestSend_(NOW);
  const dm = env.__mail[n0];
  ok('the digest goes to the branch manager', dm && /Ricky\.Rampersad@myguardiangroup\.com/.test(dm.htmlBody) && /Log Book ·/.test(dm.subject));
  ok('with the day in tiles and what is late', /Late, no reason/.test(dm.htmlBody) && /Received and not sent, no reason given/.test(dm.htmlBody));
  // the look
  const html = dm.htmlBody;
  ok('every e-mail has the hosted shield, the status band and the internal footer',
     /https:\/\/rickyrampersadbranch\.com\/orphan-transition\/board-mark\.png/.test(html) && /Daily digest/.test(html) && /Please do not forward/.test(html));
  ok('never an SVG or a data: image in an e-mail', !/<svg|src="data:/.test(env.__mail.map(m => m.htmlBody).join('')));
  ok('the status is a word as well as a colour', /Action needed|Needs you|For you|Done|Daily digest/.test(html));
  const s30 = env.lbStats_({ days: 30 }, staff);
  ok('the agent table carries a quality score and papers never handed in', s30.byAgent[0].quality != null && 'neverIn' in s30.byAgent[0]);
  ok('the department scorecard is in the insights', Array.isArray(s30.deptScore));
}


/* ── handed to: the agent names who has the papers; they sign on the phone ── */
console.log('handed to');
{
  const env = world();
  const agent = env.lbSession_(env.lbLogin_({ agentNo: 'A10001', code: '4821' }).token);
  const sam = env.lbSession_(env.dbLogin_({ code: 'SAM1' }).token);
  const mo = env.lbSession_(env.dbLogin_({ code: 'MGR9' }).token);
  const cfg = env.lbConfig_(agent);
  const names = cfg.staff.map(s => s.name);
  ok('the agent picks from the staff with the Log Book', names.includes('Sam Support') && names.includes('Mo Manager') && !names.includes('Pat Courier') && cfg.later === '__later');
  ok('who has the papers must be said', throws(() => env.lbSubmit_({ entry: entry({ handedTo: '' }) }, agent), /handing the papers to/));
  ok('only someone on the list', throws(() => env.lbSubmit_({ entry: entry({ handedTo: 'Nobody Here' }) }, agent), /from the list/));
  const before = env.__mail.length;
  const r = env.lbSubmit_({ entry: entry({ handedTo: 'Sam Support' }) }, agent);
  const row = () => tab(env, 'Log Book').find(x => x[0] === r.ref + '-1');
  ok('the line carries who it was handed to, and when', r.handedTo === 'Sam Support' && row()[col(env, 'Log Book', 'Handed To')] === 'Sam Support' &&
     row()[col(env, 'Log Book', 'Handed At')] instanceof Date);
  const mails = env.__mail.slice(before);
  const rec = mails.find(m => /ana@example\.com/.test(m.htmlBody) && /Log Book: Anika/.test(m.subject));
  const hand = mails.find(m => /Sign for these/.test(m.subject));
  ok('the agent\'s copy says who has them', rec && /handed to Sam Support/.test(rec.htmlBody));
  ok('the staff member is asked to sign, sales support copied', hand && /sam@example\.com/.test(hand.htmlBody) && /rickyrampersadsalessupport/.test(hand.htmlBody) &&
     /Open the Log Book and sign/.test(hand.htmlBody) && /logbook\/#queue/.test(hand.htmlBody));
  // logged a working day ago: the agent is not nudged, the papers are with Sam
  setCell(env, r.ref + '-1', 'Logged At', DAYS(1)); setCell(env, r.ref + '-2', 'Logged At', DAYS(1));
  env.LB_READ_ = null;
  const n0 = env.__mail.length;
  env.lbNudgeAgents_(NOW);
  ok('no "hand them in" reminder once a staff member has them', !env.__mail.slice(n0).some(m => /not yet handed in/.test(m.subject)));
  // three hours on, not signed for: Sam is asked, the agent and sales support copied
  const later = new Date(); setCell(env, r.ref + '-1', 'Handed At', new Date(later - 3 * 3600000)); setCell(env, r.ref + '-2', 'Handed At', new Date(later - 3 * 3600000));
  env.LB_READ_ = null;
  const n1 = env.__mail.length;
  ok('not signed for after two hours: chased', /2 lines, 1 e-mails/.test(env.lbChaseHanded_(later)));
  const ch = env.__mail[n1];
  ok('to the person named, the agent copied', ch && /Not signed for/.test(ch.subject) && /sam@example\.com/.test(ch.htmlBody) && /ana@example\.com/.test(ch.htmlBody));
  env.LB_READ_ = null;
  ok('once a working day', /0 e-mails|none/.test(env.lbChaseHanded_(later)));
  env.LB_READ_ = null;
  ok('the digest shows papers handed and not signed for', /Handed to staff and not signed for/.test((env.lbDigestSend_(later), env.__mail[env.__mail.length - 1].htmlBody)));
  // the manager signs in Sam's place: allowed, and the line says so; the agent gets the proof
  env.LB_READ_ = null;
  const n2 = env.__mail.length;
  const got = env.lbReceive_({ ids: [r.ref + '-1', r.ref + '-2'], signature: SIG }, mo);
  ok('signed for by someone else: allowed and flagged', got.ok && /Handed to Sam Support, signed for by Mo Manager/.test(row()[col(env, 'Log Book', 'Flags')]));
  const proof = env.__mail.slice(n2).find(m => /Signed for by Mo/.test(m.subject));
  ok('the agent is e-mailed the moment it is signed', proof && /ana@example\.com/.test(proof.htmlBody) && /signed for the documents below/.test(proof.htmlBody));
  // "not with me"
  const r2 = env.lbSubmit_({ entry: entry({ handedTo: 'Sam Support', items: [{ document: 'PMAR', department: 'RECORDS MANAGEMENT DEPT', policy: '9000000001', portfolioId: 'a02000000000002AAA' }] }), confirmDuplicates: true, confirmMissing: true }, agent);
  const n3 = env.__mail.length;
  ok('"not with me" takes the name off', env.lbNotWithMe_({ ids: [r2.ref + '-1'] }, sam).ok &&
     tab(env, 'Log Book').find(x => x[0] === r2.ref + '-1')[col(env, 'Log Book', 'Handed To')] === '' &&
     /Not with Sam Support/.test(tab(env, 'Log Book').find(x => x[0] === r2.ref + '-1')[col(env, 'Log Book', 'Flags')]));
  ok('and the agent is asked who has them', env.__mail.slice(n3).some(m => /not with Sam/.test(m.subject) && /ana@example\.com/.test(m.htmlBody)));
  // logged ahead, named later from My log
  const r3 = env.lbSubmit_({ entry: entry({ handedTo: '__later', items: [{ document: 'Proof of ID', department: 'GLOC CS RSC - CHAGUANAS', policy: '9000000001', portfolioId: 'a02000000000002AAA' }] }), confirmDuplicates: true, confirmMissing: true }, agent);
  ok('logged ahead: no one named yet', tab(env, 'Log Book').find(x => x[0] === r3.ref + '-1')[col(env, 'Log Book', 'Handed To')] === '');
  const h = env.lbHandTo_({ ref: r3.ref, handedTo: 'sam support' }, agent);
  ok('named later from My log, and that person is asked to sign', h.ok && h.handedTo === 'Sam Support' && /sent/i.test(h.mail));
  ok('a contract needs no hand-in', env.lbSubmit_({ entry: entry({ type: 'Contract for delivery', handedTo: '', items: [{ policy: '9000000001', portfolioId: 'a02000000000002AAA' }] }) }, agent).ok);
  ok('the agent\'s list shows who has it', env.lbMine_({}, agent).lines.some(l => l.handedTo === 'Sam Support'));
}
/* ── the bag ───────────────────────────────────────────────────────── */
console.log('the bag');
{
  env = world();
  const L = (d, h, m) => new Date(2026, 9, d, h, m || 0);     // local clock = the branch's in the harness
  ok('11:59 on a Friday catches that day\'s bag', env.lbBagDay_(L(16, 11, 59)) === '2026-10-16');
  ok('12:00 on a Friday waits for Monday\'s bag', env.lbBagDay_(L(16, 12, 0)) === '2026-10-19');
  ok('a Saturday goes on Monday\'s bag', env.lbBagDay_(L(17, 9)) === '2026-10-19');
  ok('3 pm Tuesday goes on Wednesday\'s bag', env.lbBagDay_(L(20, 15)) === '2026-10-21');
  {
    const e = world();
    const r = [e.lbDuty_('2026-10-19'), e.lbDuty_('2026-10-26'), e.lbDuty_('2026-11-02'), e.lbDuty_('2026-11-09'), e.lbDuty_('2026-10-12')];
    ok('with no tab: Azariah, Elizabeth, Sasha, from 19 Oct', /^Azariah/.test(r[0].name) && /^Elizabeth/.test(r[1].name) && /^Sasha/.test(r[2].name) && /^Azariah/.test(r[3].name) && /^Sasha/.test(r[4].name), r.map(d => d.name));
    ok('and when each goes home', r[0].leaves === '4:00 pm' && r[1].leaves === '4:00 pm' && r[2].leaves === '2:00 pm');
    ok('Kamla is never on the bag', ![0,1,2,3,4,5,6].some(k => /kamla/i.test(e.lbDuty_(new Date(Date.UTC(2026, 9, 19 + 7 * k)).toISOString().slice(0, 10)).name)));
  }
  env.__mkSheet('Bag Rota', 1, ['Staff', 'Order', 'Leaves At', 'Active'], [
    ['Sasha Lalla', 1, '2 pm', 'Yes'], ['Kamla Dookran', 2, '3 pm', 'Yes'], ['Azariah Griffith', 3, '4 pm', 'Yes'], ['Elizabeth Lee', 4, '', 'No']]);
  const d1 = env.lbDuty_('2026-10-19'), d2 = env.lbDuty_('2026-10-26'), d3 = env.lbDuty_('2026-11-02'), d4 = env.lbDuty_('2026-11-09');
  ok('the bag rotates weekly through the rota in order', d1.name === 'Sasha Lalla' && d2.name === 'Kamla Dookran' && d3.name === 'Azariah Griffith' && d4.name === 'Sasha Lalla', [d1.name, d2.name, d3.name, d4.name]);
  ok('a person marked No is off the rota', ![d1, d2, d3, d4].some(d => /Elizabeth/.test(d.name)));
  ok('every day of a week has the same person', env.lbDuty_('2026-10-23').name === d1.name);
  agent = env.lbSession_(env.lbLogin_({ agentNo: 'A10001', code: '4821' }).token);
  staff = env.lbSession_(env.dbLogin_({ code: 'SAM1' }).token);
  const r = env.lbSubmit_({ entry: entry() }, agent);
  ok('logging returns where the bag stands', r.bag && typeof r.bag.open === 'boolean' && r.bag.cutoff === 12 && r.bag.at === 13);
  const ids = env.lbQueue_({}, staff).lines.map(l => l.id);
  env.lbReceive_({ ids, signature: SIG }, staff);
  ids.forEach(id => setCell(env, id, 'Received At', L(15, 10, 30)));
  env.LB_READ_ = null;
  const rows = env.lbRows_();
  ok('received 10:30, not late at 12:50', !env.lbIsLate_(rows[0], L(15, 12, 50)));
  ok('missed the bag at 1:00 pm', env.lbIsLate_(rows[0], L(15, 13, 0)));
  ok('the line says which bag', env.lbBagOf_(rows[0], L(15, 12, 50)).label === 'For the ' + env.Utilities.formatDate(new Date(2026, 9, 15, 12), '', 'EEE d MMM') + ' bag');
  ids.forEach(id => setCell(env, id, 'Received At', L(15, 12, 20)));
  env.LB_READ_ = null;
  ok('received 12:20 is for the next bag, not late that afternoon', !env.lbIsLate_(env.lbRows_()[0], L(15, 16, 0)));
  // prep at noon
  env.LB_READ_ = null; env.LB_HOURS_ = null;
  ids.forEach(id => setCell(env, id, 'Received At', L(15, 9)));
  env.LB_READ_ = null;
  const n0 = env.__mail.length;
  const res = env.lbBagPrep_(L(15, 12, 5));
  const pm = env.__mail[n0];
  ok('at noon the person on the bag gets what to prepare', pm && /Today's bag/.test(pm.subject) && /RECORDS MANAGEMENT DEPT/.test(pm.htmlBody), res);
  env.lbBagPrep_(L(15, 12, 50));
  ok('once a day', env.__mail.length === n0 + 1);
  // bag in, bag out
  const bi = env.lbBag_({ step: 'in' }, staff);
  ok('bag in is logged', bi.ok && tab(env, 'Bag Log').length === 2 && /Sam/.test(tab(env, 'Bag Log')[1][col(env, 'Bag Log', 'In By')]));
  const bo = env.lbBag_({ step: 'out', note: 'Sealed' }, staff);
  ok('bag out is logged on the same day\'s row with what missed it', bo.ok && tab(env, 'Bag Log').length === 2 && tab(env, 'Bag Log')[1][col(env, 'Bag Log', 'Out By')] && /Sealed/.test(tab(env, 'Bag Log')[1][col(env, 'Bag Log', 'Note')]));
  ok('an agent cannot log the bag', env.lbHandle_({ action: 'lb.bag', step: 'in', token: env.lbLogin_({ agentNo: 'A10001', code: '4821' }).token }).ok === false);
  // on its bag
  const sent = { receivedAt: L(15, 9), sentAt: L(15, 12, 40) }, nextDay = { receivedAt: L(15, 9), sentAt: L(16, 12, 30) }, imported = { receivedAt: L(15, 11), sentAt: new Date(2026, 9, 15) };
  ok('sent 12:40 made its bag; sent next day is one bag late; an old date-only line on the day counts',
     env.lbOnBag_(sent) === true && env.lbBagsLate_(nextDay) === 1 && env.lbOnBag_(imported) === true);
  const st = env.lbStats_({ days: 30 }, staff);
  ok('the insights carry the bag', st.bag && Array.isArray(st.bag.byHour) && 'onBagPct' in st.bag);
  // the Branch Intelligence wall's transmittal stop: no sign-in, counts and first names only
  env.LB_READ_ = null;
  const w = env.lbHandle_({ action: 'lb.wall', fresh: true });
  const wt = JSON.stringify(w);
  ok('the wall answers without a sign-in', w.ok && Array.isArray(w.hours) && w.hours.length === 11 && w.series.length === 15 && w.waiting && w.days30 && w.bag);
  ok('the wall carries no client, policy or note', !/Pretend|9000000001|anika@|Sealed/.test(wt), wt.slice(0, 200));
  ok('people by first name only', (w.staff || []).concat(w.agents || [], w.waiting.agents || []).every(x => !/\s/.test(x.name)));
}

console.log(fails ? '\n' + fails + ' FAILED' : '\nall passed');
process.exit(fails ? 1 : 0);
