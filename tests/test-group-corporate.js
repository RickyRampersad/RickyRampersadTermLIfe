// Corporate clients with general insurance on the group side (28 November 2026): the register's Kind and Policies, the
// sign-in by policy number, claims kept off by what they are, the letters' sign-in word, and adding a company.
// Run: node tests/test-group-corporate.js
// Invented companies, policy numbers and codes only; nothing here is a real client's.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'apps-script', 'GroupClients.gs'), 'utf8');
const bill = fs.readFileSync(path.join(ROOT, 'apps-script', 'GroupBilling.gs'), 'utf8');
const page = fs.readFileSync(path.join(ROOT, 'groupclientmanagement', 'client.html'), 'utf8');
const staff = fs.readFileSync(path.join(ROOT, 'groupclientmanagement', 'index.html'), 'utf8');

function block(name, kind) {
  const head = kind === 'var' ? 'var ' + name + ' = ' : 'function ' + name + '(';
  const i = src.indexOf(head);
  if (i < 0) throw new Error('missing ' + name);
  if (kind === 'var' && src[i + head.length] === '/') return src.slice(i, src.indexOf('\n', i));   // a regex on one line
  if (kind !== 'var') {   // a function: braces only, as the other group tests read them
    let d = 0;
    for (let k = src.indexOf('{', i); k < src.length; k++) {
      if (src[k] === '{') d++;
      else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1);
    }
    throw new Error('unbalanced ' + name);
  }
  // an object: braces, skipping strings and regex literals
  let d = 0, str = null;
  for (let k = src.indexOf('{', i); k < src.length; k++) {
    const ch = src[k];
    if (str) { if (ch === str && src[k - 1] !== '\\') str = null; continue; }
    if (ch === "'" || ch === '"') { str = ch; continue; }
    if (ch === '/' && /[(,:|]\s*$/.test(src.slice(Math.max(0, k - 3), k))) {
      const m = /^\/(?:\\.|\[(?:\\.|[^\]])*\]|[^/\\\n])+\/[a-z]*/.exec(src.slice(k));
      if (m) { k += m[0].length - 1; continue; }
    }
    if (ch === '{') d++;
    else if (ch === '}' && --d === 0) return src.slice(i, k + 1) + ';';
  }
  throw new Error('unbalanced ' + name);
}

const tries = {}, cache = {}, appended = [];
let regRows = [], sfRows = [], queries = 0, who = { ok: true, role: 'branch', name: 'Branch' };
const ctx = {
  GCM: { TRIES: 8, MIN_CODE: 10, REGISTER: 'Group Register' },
  tTries_: k => tries[k] || 0, tTriesAdd_: k => { tries[k] = (tries[k] || 0) + 1; }, tTriesClear_: k => { delete tries[k]; },
  tSfOn_: () => true, tDmy_: s => s, gcmToday_: () => '2026-11-28', gcmWho_: () => who,
  gcmIn_: a => a.map(x => "'" + x + "'").join(', '),
  gcmQuery_: () => { queries++; return sfRows; },
  gcmRows_: () => regRows,
  /* the live register, built by hand: its own column order, and no Kind or Policies until a company is added */
  gcmSheet_: () => SHEET,
  gcmGreetsName_: () => true,
  CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; } }) },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
  Utilities: { getUuid: () => require('crypto').randomUUID() },
};
const GRID = [['Group', 'Code', 'Account Ids', 'List bills', 'Match words', 'Enabled', 'Note', 'Owner in Salesforce']], formats = [];
const SHEET = {
  getLastRow: () => GRID.length, getLastColumn: () => GRID[0].length,
  getRange: (r, c, nr, nc) => ({
    getValues: () => GRID.slice(r - 1, r - 1 + (nr || 1)).map(row => row.slice(c - 1, c - 1 + (nc || 1))),
    setValue: v => { (GRID[r - 1] = GRID[r - 1] || [])[c - 1] = v; return { setFontWeight: () => {} }; },
    setNumberFormat: f => { formats.push({ r, f }); },
    setValues: vals => { vals.forEach((row, i) => { GRID[r - 1 + i] = GRID[r - 1 + i] || []; row.forEach((v, j) => { GRID[r - 1 + i][c - 1 + j] = v; }); }); appended.push(vals[0]); },
  }),
};
const rowsOf = () => GRID.slice(1).map((row, i) => { const o = { _n: i + 2 }; GRID[0].forEach((h, j) => { o[h] = row[j] === undefined ? '' : row[j]; }); return o; });
vm.createContext(ctx);
['GCM_PRIVATE', 'GCM_GI'].forEach(n => vm.runInContext(block(n, 'var'), ctx));
['gcmBillKey_', 'gcmCodeKey_', 'gcmEmailOk_', 'gcmId15_', 'gcmText_', 'gcmList_', 'gcmYmd_', 'gcmSignKey_', 'gcmSignMatch_', 'gcmClientAuth_',
 'gcmPrivate_', 'gcmSignId_', 'gcmSignWord_', 'gcmSignLabel_', 'gcmCategory_', 'gcmRegister_',
 'gcmCompanies_', 'gcmCompaniesRead_', 'gcmPolicyShow_', 'gcmMatchFromName_', 'gcmFreshCode_', 'gcmRegAppend_', 'gcmAddCompany_']
  .forEach(n => vm.runInContext(block(n, 'fn'), ctx));

let pass = 0, fail = 0;
function ok(cond, what) { if (cond) { pass++; console.log('  PASS ', what); } else { fail++; console.log('  FAIL ', what); } }

/* ── the register ───────────────────────────────────────────────── */
console.log('\nThe register reads Kind and Policies:\n');
regRows = [
  { _n: 2, Group: 'Harbour Point Logistics Ltd', 'Account Ids': '001A000000HARPOAAA', 'List bills': '01_HARPO00', Code: 'HARB-ABCD-EF12-GH34', Enabled: 'Y' },
  { _n: 3, Group: 'Coral Reef Muffler Works Ltd', 'Account Ids': '0011200001CORALAAD', 'List bills': '', Code: 'CRMW-PQRS-2345-TUVW', Enabled: 'Y',
    Kind: 'General', Policies: 'TT FHO 9900001, TTCPL9900002' },
  { _n: 4, Group: 'Both Kinds Co', 'Account Ids': '0011200001BOTHKAAD', 'List bills': 'TGM 9100', Code: 'BOTH-KIND-2345-ABCD', Enabled: 'Y', Policies: 'TTMOT9900003' },
];
let reg = ctx.gcmRegister_();
const by = n => reg.filter(g => g.name === n)[0];
ok(by('Coral Reef Muffler Works Ltd').kind === 'general', 'Kind "General" reads as a corporate client');
ok(by('Harbour Point Logistics Ltd').kind === '', 'a blank Kind is a group, as every row was before');
ok(JSON.stringify(by('Coral Reef Muffler Works Ltd').policies) === '["TT FHO 9900001","TTCPL9900002"]', 'its policy numbers, as written');
ok(by('Coral Reef Muffler Works Ltd').policyKeys[0] === 'TTFHO9900001', 'and as keys, spaces aside');
ok(by('Harbour Point Logistics Ltd').policies.length === 0, 'a group with no Policies has none');

/* ── signing in ─────────────────────────────────────────────────── */
console.log('\nA company signs in with a policy number:\n');
const L = { reg };
const signIn = (lb, code) => { const a = ctx.gcmClientAuth_(L, lb, code); return a.ok ? a.g.name : ''; };
ok(signIn('TT FHO 9900001', 'CRMW-PQRS-2345-TUVW') === 'Coral Reef Muffler Works Ltd', 'its first policy number, as printed');
ok(signIn('ttfho9900001', 'crmw pqrs 2345 tuvw') === 'Coral Reef Muffler Works Ltd', 'no spaces, lower case');
ok(signIn('TT-CPL-9900002', 'CRMW-PQRS-2345-TUVW') === 'Coral Reef Muffler Works Ltd', 'its second policy number, with dashes');
ok(signIn('TTFH09900001', 'CRMW-PQRS-2345-TUVW') === 'Coral Reef Muffler Works Ltd', 'a zero typed for the letter O');
ok(signIn('TTFHO99000011', 'CRMW-PQRS-2345-TUVW') === '', 'a policy number with a digit added opens nothing (the health bill’s extra 1 is for list bills only)');
ok(signIn('TTFHO9900001', 'HARB-ABCD-EF12-GH34') === '', 'the company’s policy with a group’s code opens nothing');
ok(signIn('01_HARPO00', 'CRMW-PQRS-2345-TUVW') === '', 'a group’s list bill with the company’s code opens nothing');
ok(signIn('01_HARPO00', 'HARB-ABCD-EF12-GH34') === 'Harbour Point Logistics Ltd', 'groups still sign in with their list bill');
ok(signIn('TGM9100', 'BOTH-KIND-2345-ABCD') === 'Both Kinds Co' && signIn('TTMOT9900003', 'BOTH-KIND-2345-ABCD') === 'Both Kinds Co', 'a group with both may use either');
ok(/list bill or policy number/.test(ctx.gcmClientAuth_(L, '', '').error), 'an empty sign-in asks for a list bill or policy number');

/* ── the sign-in word on the letters ─────────────────────────────── */
console.log('\nThe letters print the right sign-in:\n');
ok(ctx.gcmSignId_(by('Coral Reef Muffler Works Ltd')) === 'TT FHO 9900001' && ctx.gcmSignWord_(by('Coral Reef Muffler Works Ltd')) === 'policy number', 'a company: its first policy number');
ok(ctx.gcmSignId_(by('Harbour Point Logistics Ltd')) === '01_HARPO00' && ctx.gcmSignWord_(by('Harbour Point Logistics Ltd')) === 'list bill', 'a group: its first list bill');
ok(ctx.gcmSignLabel_(by('Both Kinds Co')) === 'List bill', 'a group with both: the list bill, as before');
ok(!/Sign in with your list bill \(/.test(src) && !/'List bill: <b>'/.test(src), 'no letter in GroupClients.gs still hard-codes the list bill');
ok(!/Sign in with your list bill \(/.test(bill) && !/'List bill: <b>'/.test(bill), 'nor the bill e-mail in GroupBilling.gs');
ok((src.match(/gcmSignWord_\(g\)/g) || []).length >= 4, 'the weekly letter, the welcome and the star reminder use the sign-in word');

/* ── claims stay off ─────────────────────────────────────────────── */
console.log('\nA claim is private by what it is, not only by its subject:\n');
ok(ctx.gcmPrivate_('Hospital claim for a member', 'Servicing', 'TRANSACTIONS__c'), 'a subject that says claim, as before');
ok(ctx.gcmPrivate_('Fleet vehicle TAA 1234: assessor booked', 'Claims/ Mat', 'Risk_Details__c'), 'a claims task whose subject never says so');
ok(ctx.gcmPrivate_('Assessor report received', 'Servicing', 'Claims_Revised__c'), 'any task on a claim record');
ok(!ctx.gcmPrivate_('Fleet renewal 2027: schedule sent', 'Renewa/PDl/Bill', 'TRANSACTIONS__c'), 'a renewal is not private');
ok(src.includes("gcmPrivate_(subject, type, (t.What || {}).Type)"), 'the refresh marks Private with it');

/* ── categories ──────────────────────────────────────────────────── */
console.log('\nA company’s items read under its own lines, and no group item moves:\n');
ok(ctx.gcmCategory_('Fleet motor renewal schedule') === 'Motor', 'motor');
ok(ctx.gcmCategory_('Commercial building fire cover endorsement') === 'Property', 'property');
ok(ctx.gcmCategory_('Public liability certificate') === 'Liability and other cover', 'liability');
ok(ctx.gcmCategory_('T- HEALTH GROUP October billing') === 'Group Health' && ctx.gcmCategory_('Member termination: J Sample') === 'Member terminations', 'group items stay where they were');
ok(ctx.gcmCategory_('Group Health renewal: vehicle allowance query') === 'Group Health', 'a group item that mentions a vehicle stays Group Health');

/* ── adding a company ────────────────────────────────────────────── */
console.log('\nThe branch manager adds a company from Salesforce:\n');
const risk = (acct, name, line, pol) => ({ Policy__c: pol, RecordType: { Name: line }, Client_Portfolio_Look_Up__r: { Account__c: acct, Account__r: { Name: name, Owner: { Name: 'Sasha Sample' } } } });
sfRows = [
  risk('0011200001CORALAAD', 'CORAL REEF MUFFLER WORKS LTD', 'Property', 'TT FHO 9900001'),
  risk('0011200001NEWCOAAD', 'BLUE MARLIN TRADING CO. LTD', 'Motor', 'TTMOT9911111'),
  risk('0011200001NEWCOAAD', 'BLUE MARLIN TRADING CO. LTD', 'Motor', 'TT MOT 9911111'),
  risk('0011200001NEWCOAAD', 'BLUE MARLIN TRADING CO. LTD', 'Public Liability', 'TTCPL9911112'),
  risk('0011200001NOPOLAAD', 'NO NUMBER LTD', 'Motor', ''),
];
let c = ctx.gcmCompanies_({});
ok(c.ok && c.companies.length === 3, 'three companies with live cover');
ok(c.companies[0].name === 'BLUE MARLIN TRADING CO. LTD' && c.companies[0].risks === 3, 'the largest first');
ok(JSON.stringify(c.companies[0].policies) === '["TTMOT9911111","TTCPL9911112"]', 'each policy once, however Salesforce spaces it');
ok(c.companies[0].lines.Motor === 2 && c.companies[0].lines.Liability === 1, 'its lines in words');
ok(c.companies.filter(x => x.name === 'CORAL REEF MUFFLER WORKS LTD')[0].onRegister === 'Coral Reef Muffler Works Ltd', 'a company already on the register says so');
ctx.gcmCompanies_({});
ok(queries === 1, 'Salesforce is read once in ten minutes');

who = { ok: true, role: 'staff', name: 'Sasha Sample' };
ok(!ctx.gcmCompanies_({}).ok && !ctx.gcmAddCompany_({ account: '0011200001NEWCOAAD' }).ok, 'the support team cannot list or add companies');
who = { ok: true, role: 'deputy', name: 'Kamla Sample' };
regRows = rowsOf().concat(regRows);   // what the register holds; the add reads it, then writes onto the sheet
const before = regRows.slice();
ctx.gcmRows_ = () => before.concat(rowsOf());
let r = ctx.gcmAddCompany_({ account: '0011200001NEWCOAAD' }); if (!r.ok) console.log('   ->', r.error);
ok(r.ok, 'the assistant branch manager adds one');
const row = rowsOf()[0];
ok(GRID[0].join('|') === 'Group|Code|Account Ids|List bills|Match words|Enabled|Note|Owner in Salesforce|Kind|Policies', 'Kind and Policies go on the end of the live register, its own order kept', GRID[0].join('|'));
ok(GRID[1][1] === row.Code && GRID[1][2] === '0011200001NEWCOAAD', 'each value lands under its own header, not GCM_HEAD’s order');
ok(formats.some(f => f.r === 2 && f.f === '@'), 'the row is written as text, so Sheets keeps a policy number and a code as typed');
ok(row && row.Kind === 'General' && row['Account Ids'] === '0011200001NEWCOAAD' && row.Policies === 'TTMOT9911111, TTCPL9911112', 'the row: General, its account, its policy numbers');
ok(row && row['Match words'] === 'Blue Marlin', 'match words from the name, suffixes and common words left out');
ok(row && /^[A-HJKMNP-Z2-9]{10}$/.test(row.Code), 'a fresh ten-character code with no O, 0, I, 1 or L');
ok(row && row.Enabled === 'Y' && /Added from Salesforce on 2026-11-28 by Kamla Sample/.test(row.Note), 'enabled, with who added it and when');
ok(!/[A-Z0-9]{10}/.test(r.said.replace(/TTMOT9911111/g, '')), 'the answer never shows the new code');
ok(!ctx.gcmAddCompany_({ account: '0011200001NEWCOAAD' }).ok, 'it cannot be added twice');
ok(/no policy number/i.test(ctx.gcmAddCompany_({ account: '0011200001NOPOLAAD' }).error || ''), 'a company with no policy number on its risks cannot be added');
ok(!ctx.gcmAddCompany_({ account: '0011200001NOTGIAAD' }).ok, 'an account with no live general insurance cannot be added');
ok(ctx.gcmMatchFromName_('THE T&T SERVICES LTD') === '', 'a name that is all common words gives no match words');
ctx.gcmRows_ = () => before.concat(rowsOf());
reg = ctx.gcmRegister_();
const added = reg.filter(g => g.name === 'BLUE MARLIN TRADING CO. LTD')[0];
ok(added && added.kind === 'general' && ctx.gcmSignId_(added) === 'TTMOT9911111', 'the new company reads back as a corporate client, signing in with its policy');

/* ── the pages ───────────────────────────────────────────────────── */
console.log('\nThe pages:\n');
ok(/List bill or policy number/.test(page), 'the service page’s sign-in asks for a list bill or policy number');
ok(/const GEN = \(\) =>/.test(page) && /if \(GEN\(\) && \['people', 'forms', 'billing'\]/.test(page), 'a corporate client is never taken to the people, forms or bills');
ok(/gcm\.companies/.test(staff) && /gcm\.addCompany/.test(staff) && /Corporate · general insurance/.test(staff), 'the staff page lists, adds and marks corporate clients');

console.log(fail ? `\n${pass} passed, ${fail} failed` : `\n${pass} passed, 0 failed`);
process.exit(fail ? 1 : 0);
