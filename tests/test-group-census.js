// Employee details from the group's own page (4 December 2026): the group reads its Group Life people with the job title
// our records hold, picks what is right and Staff, Supervisor or Manager, and saves. No income is asked (7 December 2026:
// "Ok so don't ask income"). Saved rows go on the Group Census tab; Salesforce (Occupation__c only) is written only when
// GCM_CENSUS_SF is "on".
// Run: node tests/test-group-census.js
// Invented company, people, certificates and figures only; nothing here is a real client's.
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const bill = fs.readFileSync(path.join(ROOT, 'apps-script', 'GroupBilling.gs'), 'utf8');
const clients = fs.readFileSync(path.join(ROOT, 'apps-script', 'GroupClients.gs'), 'utf8');
const page = fs.readFileSync(path.join(ROOT, 'groupclientmanagement', 'client.html'), 'utf8');
const staff = fs.readFileSync(path.join(ROOT, 'groupclientmanagement', 'index.html'), 'utf8');

let pass = 0, fail = 0;
function ok(cond, what) { if (cond) { pass++; console.log('  PASS ', what); } else { fail++; console.log('  FAIL ', what); } }

/* ── a made-up workbook ── */
const BOOK = {};
function sheet(name) {
  const g = BOOK[name] = BOOK[name] || [];
  const sh = {
    getLastRow: () => g.length, getLastColumn: () => g.reduce((m, r) => Math.max(m, r.length), 0),
    getRange: (r, c, nr, nc) => ({
      getValues: () => Array.from({ length: nr || 1 }, (_, i) => Array.from({ length: nc || 1 }, (_, j) => (g[r - 1 + i] || [])[c - 1 + j] ?? '')),
      setValues: vals => { vals.forEach((row, i) => { g[r - 1 + i] = g[r - 1 + i] || []; row.forEach((v, j) => { g[r - 1 + i][c - 1 + j] = v; }); }); return { setFontWeight: () => {} }; },
      clearContent: () => {}, setFontWeight: () => {},
    }),
    getDataRange: () => sh.getRange(1, 1, g.length, sh.getLastColumn()),
    setFrozenRows: () => {},
  };
  return sh;
}
const SS = { getSheetByName: n => BOOK[n] ? sheet(n) : null, insertSheet: n => { BOOK[n] = []; return sheet(n); }, getSpreadsheetTimeZone: () => 'America/Port_of_Spain' };

/* ── Salesforce, made up: one person on life and health, one on life only, one off the plan, one with no contact ── */
const RT = n => ({ Name: n });
const REC = (id, contact, name, rt, cert, st, occ, inc) => ({ Id: id, POLICY__c: cert.split('-')[0], Certificate__c: cert, RecordType: RT(rt), Policy_Status_Description__c: st,
  Contact__c: contact, Contact__r: contact ? { Name: name, FirstName: name.split(' ')[0], LastName: name.split(' ').slice(1).join(' ') } : null,
  FIRST_NAME__c: name.split(' ')[0], LAST_NAME__c: name.split(' ').slice(1).join(' '), Occupation__c: occ, ANNUAL_INCOME__c: inc, Account__r: { Name: 'Harbour Point Logistics Ltd' } });
let SF = [
  REC('a02AAAAAAAAAAA1AAA', '003AAAAAAAAAAA1AAA', 'PAT SAMPLE', 'LIFE(GROUP)', 'TGX0001-00001-00', 'In Force', 'STORE CLERK', 84000),
  REC('a02AAAAAAAAAAA2AAA', '003AAAAAAAAAAA1AAA', 'PAT SAMPLE', 'HEALTH (GROUP)', 'TGX0002-00001-00', 'In Force', null, null),
  REC('a02AAAAAAAAAAA3AAA', '003AAAAAAAAAAA2AAA', 'JORDAN EXAMPLE', 'LIFE(GROUP)', 'TGX0001-00002-00', 'In Force', null, 0),
  REC('a02AAAAAAAAAAA4AAA', '003AAAAAAAAAAA3AAA', 'CASEY GONE', 'LIFE(GROUP)', 'TGX0001-00003-00', 'TERMINATED', 'DRIVER', 60000),
  REC('a02AAAAAAAAAAA5AAA', '', 'ROBIN NOCONTACT', 'LIFE(GROUP)', 'TGX0001-00004-00', 'In Force', null, null),
];
let queries = [], patches = [], mails = [], props = {};
const cache = {};
const G = { key: 'HARBOURPOINT', name: 'Harbour Point Logistics Ltd', kind: '', accts: ['001AAAAAAAAAAA1'], acctsFull: ['001AAAAAAAAAAA1AAA'], bills: ['TGX 0001'], to: ['hr@harbourpoint.example'], cc: [], ownerEmail: 'owner@branch.example', assigned: 'Owner Person' };
let authOk = true;
const ctx = {
  console, Date, JSON, Math, Number, String, Object, Array, isFinite, isNaN, RegExp, Error, encodeURIComponent,
  GCM: { CHUNK: 150, TELL_CC: ['sales.support@branch.example'] },
  TRANSITION: { MS_FROM: 'support@branch.example' },
  gcmSS_: () => SS, tTz_: () => 'America/Port_of_Spain',
  gcmRows_: name => { const g = BOOK[name]; if (!g || g.length < 2) return []; const head = g[0]; return g.slice(1).map((r, i) => { const o = { _n: i + 2 }; head.forEach((h, j) => { o[h] = r[j] ?? ''; }); return o; }); },
  gcmText_: x => x === null || x === undefined ? '' : (x instanceof Date ? x.toISOString().slice(0, 10) : String(x).trim()),
  gcmCodeKey_: s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''),
  gcmId15_: s => String(s || '').slice(0, 15),
  gcmYes_: x => x === true || /^(y|yes|true|1|x)$/i.test(String(x == null ? '' : x).trim()),
  gcmYmd_: x => !x ? '' : x instanceof Date ? x.toISOString().slice(0, 10) : String(x).slice(0, 10),
  gcmIn_: a => a.map(x => "'" + x + "'").join(','),
  gcmName_: (rec, key) => { const v = rec && rec[key]; return v && typeof v === 'object' ? String(v.Name || '') : ''; },
  gcmQuery_: q => { queries.push(q); return /FROM CLIENT_PORTFOLIO__c/.test(q) ? SF : []; },
  gcmLoad_: () => ({ today: '2026-12-04', reg: [G] }),
  gcmClientAuth_: (L, lb, code) => authOk && lb === 'TGX 0001' && code === 'CODE123456' ? { ok: true, g: G } : { ok: false, error: 'That sign-in and access code do not match.' },
  tSfOn_: () => true,
  tSfSend_: (m, p, body) => { patches.push({ m, p, body }); return body.records.map(r => ({ id: r.id, success: true, errors: [] })); },
  tMsCreds_: () => true,
  tMsSend_: (to, subject, body, o) => { mails.push({ to, subject, body, cc: (o && o.cc) || [] }); },
  MailApp: { sendEmail: o => mails.push({ to: o.to, subject: o.subject, body: o.htmlBody, cc: [] }) },
  tEsc_: s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])),
  tInternal_: () => 'Internal: do not forward outside the branch.',
  tDmy_: s => s,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null }) },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; }, putAll: o => Object.assign(cache, o), getAll: ks => { const o = {}; ks.forEach(k => { o[k] = cache[k]; }); return o; } }) },
  Utilities: {
    DigestAlgorithm: { MD5: 'md5' },
    computeDigest: (alg, s) => Array.from(crypto.createHash('md5').update(String(s)).digest()),
    base64Encode: b => Buffer.from(Array.isArray(b) ? b.map(x => x & 255) : b).toString('base64'),
    formatDate: d => d.toISOString().slice(0, 7),
  },
};
vm.createContext(ctx);
vm.runInContext(bill, ctx);
const call = (fn, arg) => vm.runInContext(fn, ctx)(arg);
const read = p => call('gblClientCensus_', Object.assign({ lb: 'TGX 0001', code: 'CODE123456' }, p || {}));
const save = b => call('gblClientCensusSave_', Object.assign({ action: 'gcm.clientCensusSave', lb: 'TGX 0001', code: 'CODE123456', name: 'Lee Tester', role: 'HR Manager', authorised: 'Y' }, b));

/* ── reading ── */
console.log('\nThe group reads its people:\n');
let R = read();
ok(R.ok, 'the read answers');
ok(/Occupation__c/.test(queries[0] || '') && !/ANNUAL_INCOME__c/.test(queries[0] || ''), 'the member query asks Salesforce for Occupation__c, and not for the income');
ok(R.label === 'Group Life' && R.line === 'life', 'it lists the Group Life plan');
ok(R.people.length === 3, 'three people: the one who came off is not listed, and two records of one person are one row (' + R.people.length + ')');
const pat = R.people.find(p => p.name === 'Pat Sample'), jor = R.people.find(p => p.name === 'Jordan Example');
ok(pat && pat.job === 'Store Clerk' && pat.from === 'records', 'what Salesforce holds is shown, the title in title case');
ok(R.people.every(p => !('pay' in p)) && !/84000|salary|income/i.test(JSON.stringify(R)), 'no income reaches the page, not even what our records hold');
ok(pat && pat.lines.length === 2, 'a person on life and health shows both plans');
ok(jor && jor.job === '' && jor.from === '', 'a person with nothing on record shows empty boxes');
ok(R.people.every(p => !Object.keys(p).some(k => k.charAt(0) === '_')), 'no Salesforce record ids or internal values reach the page');
ok(R.live === false, 'test mode until GCM_CENSUS_SF is on');
ok(JSON.stringify(R.cats) === '["Staff","Supervisor","Manager"]', 'the three categories');
ok(R.summary.total === 3 && R.summary.job === 1 && R.summary.cat === 0 && !('pay' in R.summary), 'the counts: 3 people, 1 job title, no level yet, nothing about pay');
ok(!('minPay' in R) && !('maxPay' in R), 'the page is not told salary limits');
authOk = false; ok(!read().ok, 'a wrong code reads nothing'); authOk = true;
G.kind = 'general'; ok(!read().ok, 'a company with general insurance only has no employees to list'); G.kind = '';

/* ── saving: what is refused ── */
console.log('\nWhat a save refuses:\n');
ok(!save({ name: '', rows: [{ key: jor.key, job: 'Driver' }] }).ok, 'no name, no save');
ok(!save({ authorised: '', rows: [{ key: jor.key, job: 'Driver' }] }).ok, 'no tick that they may give the details, no save');
ok(!save({ rows: [] }).ok, 'nothing to save');
let r = save({ rows: [{ key: jor.key, cat: 'Boss' }] });
ok(!r.ok && /Staff, Supervisor or Manager/.test(r.error), 'a category that is not one of the three is refused');
r = save({ rows: [{ key: jor.key, pay: '96000' }] });
ok(r.ok && r.saved === 0, 'a salary sent by an older page is not taken: nothing saved');
r = save({ rows: [{ key: pat.key, job: 'Store Clerk' }] });
ok(r.ok && r.saved === 0, 'nothing changed: nothing saved');
r = save({ rows: [{ key: 'a02ZZZZZZZZZZZZ', job: 'Someone else' }] });
ok(r.ok && r.saved === 0, 'a person not on the plan is passed over');

/* ── saving in test mode ── */
console.log('\nA save in test mode:\n');
mails = []; patches = [];
r = save({ rows: [
  { key: jor.key, job: 'Warehouse Supervisor', cat: 'Supervisor', pay: 'TT$ 132,000' },
  { key: pat.key, cat: 'Staff' },
  { key: R.people.find(p => p.name === 'Robin Nocontact').key, job: 'Accountant', cat: 'manager', nameFix: 'Robyn Nocontact' },
] });
ok(r.ok && r.saved === 3 && r.test === true, 'three people saved, marked a test');
ok(patches.length === 0, 'Salesforce is not written in test mode');
const tab = BOOK['Group Census'];
ok(tab && tab.length === 4 && tab[0].join('|').indexOf('Job title|Category|Name fix') > 0 && tab[0].indexOf('Salary') < 0, 'three rows on the Group Census tab under its headers, with no salary column');
ok(!tab.some(row => row.some(v => /132/.test(String(v)))), 'the salary an older page sent is written nowhere');
const rows = ctx.gcmRows_('Group Census');
ok(rows.every(x => x.Test === 'Y' && /test mode/.test(x['SF written'])), 'each row says Test and that Salesforce was not written');
const jr = rows.find(x => x.Name === 'Jordan Example');
ok(jr && jr.Category === 'Supervisor' && jr['Job title'] === 'Warehouse Supervisor' && jr.By === 'Lee Tester', 'the category, title and who sent it');
ok(rows.find(x => x.Name === 'Robin Nocontact').Category === 'Manager', 'the category is matched without regard to capitals');
const chg = ctx.gcmRows_('Group Changes').filter(x => x.Kind === 'census');
ok(chg.length === 1 && chg[0].Status === 'test' && /3 updated/.test(chg[0].Detail), 'one Group Changes row, Kind census, Status test');
ok(mails.length === 1 && /^\[TEST\] Employee details from Harbour Point Logistics Ltd: 3 updated, 1 name correction/.test(mails[0].subject), 'the branch is told, marked TEST, with the name correction counted');
ok(mails[0].to === 'owner@branch.example' && mails[0].cc.indexOf('sales.support@branch.example') >= 0, 'to the account owner, sales support copied');
ok(/should read: Robyn Nocontact/.test(mails[0].body) && /Supervisor 1/.test(mails[0].body) && /Manager 1/.test(mails[0].body), 'the e-mail shows the correction and how many are at each level');
ok(!/TT\$|salary|average|Gross a year|income/i.test(mails[0].body), 'the e-mail carries no salary and no averages');
r = save({ rows: [{ key: jor.key, job: 'Warehouse Supervisor', cat: 'Supervisor' }] });
ok(r.ok && r.saved === 0, 'saving the same again changes nothing');

/* ── reading after the save ── */
R = read();
const jor2 = R.people.find(p => p.name === 'Jordan Example');
ok(jor2.job === 'Warehouse Supervisor' && jor2.cat === 'Supervisor' && jor2.from === 'you' && jor2.by === 'Lee Tester', 'the page reads back what the group saved');
ok(R.people.find(p => p.name === 'Robin Nocontact').nameFix === 'Robyn Nocontact', 'and the name correction');
const sup = R.summary.byCat.find(c => c.cat === 'Supervisor'), man = R.summary.byCat.find(c => c.cat === 'Manager');
ok(sup && sup.n === 1 && man && man.n === 1 && !('avg' in sup), 'how many at each level, with no average salary');
ok(R.jobs.every(j => !('avg' in j)), 'the job list carries no average salary');

/* ── the job list (7 December 2026) ── */
console.log('\nThe job list:\n');
const jobsSave = b => call('gblClientJobsSave_', Object.assign({ action: 'gcm.clientJobsSave', lb: 'TGX 0001', code: 'CODE123456', name: 'Lee Tester', role: 'HR Manager' }, b));
const jobOf = (J, t) => (J.jobs || []).find(j => j.title === t);
ok(R.starter === 'general' && Array.isArray(R.jobs), 'a group that is not a grocery gets the general starter list');
ok(jobOf(R, 'Warehouse Supervisor') && jobOf(R, 'Warehouse Supervisor').cat === 'Supervisor' && jobOf(R, 'Warehouse Supervisor').n === 1, 'a job saved for a person is on the list, with its level and how many hold it');
ok(jobOf(R, 'Accountant') && jobOf(R, 'Accountant').cat === 'Manager', 'a title typed for a person takes the level the group gave that person');
ok(jobOf(R, 'Store Clerk') && jobOf(R, 'Store Clerk').cat === 'Staff' && jobOf(R, 'Store Clerk').n === 1, 'a title from our records is on the list');
const order = R.jobs.map(j => j.cat);
ok(order.lastIndexOf('Staff') < order.indexOf('Supervisor') && order.lastIndexOf('Supervisor') < order.indexOf('Manager'), 'the list runs Staff, then Supervisor, then Manager');
G.name = 'Harbour Point Foods Ltd';
let RG = read();
ok(RG.starter === 'grocery' && /grocery/.test(RG.starterLabel), 'a food group gets the grocery starter list');
ok(jobOf(RG, 'Cashier').cat === 'Staff' && jobOf(RG, 'Shelf Packer').cat === 'Staff' && jobOf(RG, 'Front End Supervisor').cat === 'Supervisor' && jobOf(RG, 'Store Manager').cat === 'Manager' && jobOf(RG, 'Assistant Store Manager').cat === 'Manager',
  'grocery jobs: Cashier and Shelf Packer are staff, Front End Supervisor a supervisor, Store Manager and Assistant Store Manager managers');
ok(jobOf(RG, 'Cashier').n === 0 && jobOf(RG, 'Cashier').mine === false, 'a starter job nobody holds is marked as a suggestion');
ok(vm.runInContext("gblCensusGuess_('Head Cashier')", ctx) === 'Supervisor' && vm.runInContext("gblCensusGuess_('Assistant Manager')", ctx) === 'Manager' && vm.runInContext("gblCensusGuess_('Packer')", ctx) === 'Staff', 'a first guess at a level from the words of a title');
ok(vm.runInContext("gblCensusJobTitle_('pharmacy   assistant')", ctx) === 'Pharmacy Assistant' && vm.runInContext("gblCensusJobTitle_('HR MANAGER')", ctx) === 'HR Manager' && vm.runInContext("gblCensusJobTitle_('McDonald Liaison')", ctx) === 'McDonald Liaison', 'titles typed in one case read in title case; a title typed with care is kept');
r = jobsSave({ op: 'add', title: '', cat: 'Staff' }); ok(!r.ok, 'no title, nothing added');
r = jobsSave({ op: 'add', title: 'Pharmacy Assistant', cat: '' }); ok(!r.ok && /Staff, Supervisor or Manager/.test(r.error), 'a title with no level is refused');
r = jobsSave({ op: 'jump', title: 'Pharmacy Assistant', cat: 'Staff' }); ok(!r.ok, 'an unknown change is refused');
authOk = false; ok(!jobsSave({ op: 'add', title: 'Pharmacy Assistant', cat: 'Staff' }).ok, 'a wrong code changes nothing'); authOk = true;
r = jobsSave({ op: 'add', title: 'pharmacy assistant', cat: 'Staff' });
ok(r.ok && jobOf(r, 'Pharmacy Assistant') && jobOf(r, 'Pharmacy Assistant').mine === true && /on your list as a staff job/.test(r.said), 'a title is added, in title case, and the page gets the new list back');
const jrow = ctx.gcmRows_('Group Jobs').slice(-1)[0];
ok(jrow && jrow['Job title'] === 'Pharmacy Assistant' && jrow.Category === 'Staff' && jrow.Action === 'add' && jrow.By === 'Lee Tester' && jrow.Test === 'Y', 'a row on the Group Jobs tab, with who added it, marked Test');
r = jobsSave({ op: 'add', title: 'Pharmacy Assistant', cat: 'Staff' }); ok(r.ok && /already on your list/.test(r.said), 'adding it twice writes nothing more');
r = jobsSave({ op: 'cat', title: 'Cashier', cat: 'Supervisor' }); ok(r.ok && jobOf(r, 'Cashier').cat === 'Supervisor', 'a job\'s level is changed');
r = jobsSave({ op: 'cat', title: 'Cashier', cat: 'Staff' }); ok(r.ok && jobOf(r, 'Cashier').cat === 'Staff', 'and changed back: the newest row wins');
r = jobsSave({ op: 'remove', title: 'Baker' }); ok(r.ok && !jobOf(r, 'Baker'), 'a job nobody holds is taken off');
r = jobsSave({ op: 'remove', title: 'Warehouse Supervisor' }); ok(!r.ok && /1 of your people has the job Warehouse Supervisor/.test(r.error), 'a job someone holds cannot be taken off');
RG = read(); ok(!jobOf(RG, 'Baker') && jobOf(RG, 'Pharmacy Assistant'), 'the page reads the list back as changed');
G.name = 'Harbour Point Logistics Ltd';

/* ── live ── */
console.log('\nWith GCM_CENSUS_SF on:\n');
props.GCM_CENSUS_SF = 'on'; patches = []; mails = [];
const RL = read();
ok(RL.live === true, 'the page is told it is live');
G.name = 'Harbour Point Foods Ltd'; ok(!jobOf(read(), 'Pharmacy Assistant') && jobOf(read(), 'Baker'), 'once live, the trial run\'s job list changes are passed over too'); G.name = 'Harbour Point Logistics Ltd';
ok(RL.people.find(p => p.name === 'Jordan Example').job === '' && RL.people.find(p => p.name === 'Robin Nocontact').nameFix === '', 'once live, the trial run\'s rows are passed over: the page starts from our records');
r = save({ rows: [{ key: pat.key, job: 'Senior Store Clerk', pay: '90000' }, { key: jor.key, cat: 'Manager' }] });   // the pay is an older page's, and is ignored
ok(r.ok && r.test === false, 'saved live');
ok(patches.length === 1 && patches[0].m === 'patch' && patches[0].p === '/composite/sobjects', 'one composite update');
const recs = patches[0].body.records;
const patRecs = recs.filter(x => /^a02AAAAAAAAAAA[12]/.test(x.id));
ok(patRecs.length === 2 && patRecs.every(x => x.Occupation__c === 'SENIOR STORE CLERK'), 'both of Pat\'s plan records get the job title in capitals');
ok(recs.every(x => !('ANNUAL_INCOME__c' in x)), 'the income is never written to Salesforce');
ok(!recs.some(x => /^a02AAAAAAAAAAA4/.test(x.id)), 'a record that is off the plan is never written');
ok(recs.every(x => !('Name' in x) && !('FIRST_NAME__c' in x) && !('LAST_NAME__c' in x)), 'a name is never written to Salesforce');
ok(patches[0].body.allOrNone === false, 'allOrNone false, so one refusal never stops the rest');
const last = ctx.gcmRows_('Group Census').slice(-2);
ok(last.find(x => x.Name === 'Pat Sample')['SF written'] === 'yes' && last.every(x => x.Test === ''), 'the rows say Salesforce was written and are not tests');
ok(!recs.some(x => x.id === 'a02AAAAAAAAAAA3AAA'), 'what was typed in the trial run never reaches Salesforce: a category alone has nothing to write');
ok(last.find(x => x.Name === 'Jordan Example')['SF written'] === 'nothing to write', 'and the row says so');
ok(mails.length === 1 && !/TEST/.test(mails[0].subject), 'the e-mail is not marked TEST');

/* ── the routes and the page ── */
console.log('\nThe routes and the page:\n');
ok(/case 'gcm\.clientCensus':\s*return typeof gblClientCensus_ === 'function'/.test(clients), 'gcm.clientCensus is routed');
ok(/case 'gcm\.clientCensusSave':\s*return typeof gblClientCensusSave_ === 'function'/.test(clients), 'gcm.clientCensusSave is routed (POST)');
ok(/case 'gcm\.clientJobsSave':\s*return typeof gblClientJobsSave_ === 'function'/.test(clients), 'gcm.clientJobsSave is routed (POST)');
ok(/data-fj="1"/.test(page) && /action: 'gcm\.clientJobsSave'/.test(page) && /Other: type a job not on the list/.test(page), 'the page gives each person a job drop-down and saves the job list');
ok(/census: typeof gblClientCensus_ === 'function'/.test(clients), 'the ping says whether it is in, and test or live');
ok(/gcm\.clientCensus&lb=/.test(page) && /action: 'gcm\.clientCensusSave'/.test(page), 'the page reads and saves');
ok(/DETAILS_LINK = \/\(\^\|\[\?&\]\)\(form\|view\)=details/.test(page), 'a link with ?form=details opens Employee details');
ok(/views\.push\(\['details', 'Employee details'/.test(page), 'Your people has an Employee details view');
ok(/sessionStorage\.setItem\(cenKey\(\)/.test(page) && !/localStorage\.setItem\(cenKey\(\)/.test(page), 'unsaved changes are kept for the tab only, never left in localStorage');
const cenPart = page.slice(page.indexOf('const CEN = {'), page.indexOf('/* help: WhatsApp first'));
ok(cenPart.length > 1000 && !/salar|income|data-f="pay"|Gross a year|TT\$/i.test(cenPart.replace(/\/\*[\s\S]*?\*\//g, '')), 'the Employee details page asks no salary and shows none');
ok(!/gross salary/i.test(staff), 'the staff page\'s link to copy does not mention a salary');
ok(/client\.html\?form=details/.test(staff), 'the staff page offers the link to copy');
const bump = /var GBL_BUILD = '(\d{4}-\d{2}-\d{2})[a-z]'/.exec(bill);
ok(bump && bump[0] >= "var GBL_BUILD = '2026-12-07b'", 'GBL_BUILD moved');

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
