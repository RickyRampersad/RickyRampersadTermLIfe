// Taking a group off the platform, putting it back, and adding a group from Salesforce (9 December 2026: "yes take off the
// platform as well add to platform if possible"). The real functions out of GroupClients.gs, on a register made of
// nothing and a Salesforce that answers made-up rows.
// Run: node tests/test-group-platform.js
// Invented employers, accounts, list bills and codes only; nothing here is a real client's.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'apps-script', 'GroupClients.gs'), 'utf8');
const staff = fs.readFileSync(path.join(ROOT, 'groupclientmanagement', 'index.html'), 'utf8');

/* a function or a var out of the file: braces, skipping strings, regex literals and comments */
function block(name, kind) {
  const head = kind === 'var' ? 'var ' + name + ' = ' : 'function ' + name + '(';
  const i = src.indexOf(head);
  if (i < 0) throw new Error('missing ' + name);
  let d = 0, str = null;
  for (let k = src.indexOf('{', i); k < src.length; k++) {
    const ch = src[k];
    if (str) { if (ch === str && src[k - 1] !== '\\') str = null; continue; }
    if (ch === '/' && src[k + 1] === '*') { k = src.indexOf('*/', k + 2) + 1; continue; }
    if (ch === '/' && src[k + 1] === '/') { k = src.indexOf('\n', k); continue; }
    if (ch === "'" || ch === '"' || ch === '`') { str = ch; continue; }
    if (ch === '/' && /[(,:|=!&?]\s*$/.test(src.slice(Math.max(0, k - 3), k))) {
      const m = /^\/(?:\\.|\[(?:\\.|[^\]])*\]|[^/\\\n])+\/[a-z]*/.exec(src.slice(k));
      if (m) { k += m[0].length - 1; continue; }
    }
    if (ch === '{') d++;
    else if (ch === '}' && --d === 0) return src.slice(i, k + 1) + (kind === 'var' ? ';' : '');
  }
  throw new Error('unbalanced ' + name);
}

/* the live register's own column order, built by hand: no Off columns until a group first comes off */
const GRID = [['Group', 'Account Ids', 'List bills', 'Match words', 'Owner in Salesforce', 'Code', 'Enabled', 'Note'],
  ['HARBOUR POINT LOGISTICS LTD', '001AAAAAAAAAAAAAAA', '01_HARPO00, TGM9001', 'Harbour Point', 'Ann Example', 'HPLX-ABCD-EFGH-JKLM', 'Y', 'Kept since October.'],
  ['CEDAR GROVE BAKERY', '001BBBBBBBBBBBBBBB', 'C901', 'Cedar Grove', 'Ann Example', 'CEDG-ABCD-EFGH-JKLM', 'Y', ''],
  ['LANTERN BAY MARINE', '001CCCCCCCCCCCCCCC', 'L902', 'Lantern Bay', 'Bea Sample', 'LANB-ABCD-EFGH-JKLM', 'N', 'Off already.']];
const formats = [];
const range = (r, c, nr, nc) => ({
  getValues: () => GRID.slice(r - 1, r - 1 + (nr || 1)).map(row => Array.from({ length: nc || 1 }, (_, j) => row[c - 1 + j] === undefined ? '' : row[c - 1 + j])),
  setValue: v => { (GRID[r - 1] = GRID[r - 1] || [])[c - 1] = v; return { setFontWeight: () => {} }; },
  setNumberFormat: f => { formats.push({ r, c, f }); return range(r, c, nr, nc); },
  setValues: vals => { vals.forEach((row, i) => { GRID[r - 1 + i] = GRID[r - 1 + i] || []; row.forEach((v, j) => { GRID[r - 1 + i][c - 1 + j] = v; }); }); },
});
const SHEET = { getLastRow: () => GRID.length, getLastColumn: () => GRID[0].length, getRange: range };
const rowsOf = () => GRID.slice(1).map((row, i) => { const o = { _n: i + 2 }; GRID[0].forEach((h, j) => { o[h] = row[j] === undefined ? '' : row[j]; }); return o; });

const props = {}, cache = {}, closed = [];
let who = { ok: true, role: 'branch', name: 'Branch Boss' }, queries = [];
/* Salesforce: the three aggregate reads gcmGroupsRead_ makes, told apart by what they select */
const SF = {
  types: [
    { a: '001AAAAAAAAAAAAAAA', an: 'HARBOUR POINT LOGISTICS LTD', o: 'Ann Example', rt: 'HEALTH (GROUP)', n: 40 },
    { a: '001DDDDDDDDDDDDDDD', an: 'MANGO TREE TRADING LIMITED', o: 'Bea Sample', rt: 'HEALTH (GROUP)', n: 12 },
    { a: '001DDDDDDDDDDDDDDD', an: 'MANGO TREE TRADING LIMITED', o: 'Bea Sample', rt: 'LIFE(GROUP)', n: 3 },
    { a: '001CCCCCCCCCCCCCCC', an: 'LANTERN BAY MARINE', o: 'Bea Sample', rt: 'HEALTH (GROUP)', n: 4 },
    { a: '001EEEEEEEEEEEEEEE', an: 'SELF EMPLOYED', o: 'Nobody', rt: 'HEALTH (GROUP)', n: 9 },
  ],
  bills: [
    { a: '001DDDDDDDDDDDDDDD', an: 'MANGO TREE TRADING LIMITED', o: 'Bea Sample', rt: 'HEALTH (GROUP)', lb: '01_MANGO00', n: 10 },
    { a: '001DDDDDDDDDDDDDDD', an: 'MANGO TREE TRADING LIMITED', o: 'Bea Sample', rt: 'LIFE(GROUP)', lb: 'C901', n: 1 },
    { a: '001DDDDDDDDDDDDDDD', an: 'MANGO TREE TRADING LIMITED', o: 'Bea Sample', rt: 'LIFE(GROUP)', lb: 'CHECK - MA', n: 2 },
    { a: '001FFFFFFFFFFFFFFF', an: 'PELICAN WORKS LIMITED', o: 'Ann Example', rt: 'PENSION', lb: 'P903', n: 55 },
    { a: '001GGGGGGGGGGGGGGG', an: 'SOMEWHERE ELSE LTD', o: 'Ann Example', rt: 'PENSION', lb: 'not a bill', n: 7 },
    { a: '001HHHHHHHHHHHHHHH', an: 'PROJECTS', o: 'Ann Example', rt: 'PENSION', lb: 'Q904', n: 200 },
  ],
  pols: [
    { a: '001DDDDDDDDDDDDDDD', pol: '01_MANGO001', n: 2 },
    { a: '001DDDDDDDDDDDDDDD', pol: 'TGM 9002', n: 3 },
    { a: '001DDDDDDDDDDDDDDD', pol: 'TGM Somebody', n: 1 },
  ],
};
const ctx = {
  GCM: { TRIES: 8, MIN_CODE: 10, REGISTER: 'Group Register', QUEUE: 'Group Queue' },
  tSfOn_: () => true, tDmy_: s => s.replace(/^(\d{4})-(\d{2})-(\d{2})$/, (m, y, mo, d) => Number(d) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+mo - 1] + ' ' + y),
  gcmToday_: () => '2026-12-09', gcmWho_: () => who, gcmWhen_: () => '9 Dec 2026, 9:00 AM',
  gcmIn_: a => a.map(x => "'" + x + "'").join(', '),
  gcmQuery_: q => { queries.push(q); return /List_Bill__c lb/.test(q) ? SF.bills : /POLICY__c pol/.test(q) ? SF.pols : SF.types; },
  gcmRows_: () => rowsOf(), gcmSheet_: () => SHEET, gcmGreetsName_: () => true,
  gcmLoad_: () => ({ today: '2026-12-09', byName: { HARBOURPOINTLOGISTICSLTD: { queue: [{ status: 'queued', for: '2026-12-14' }] } } }),
  gcmQueueClose_: (g, status) => closed.push(status),
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
  Utilities: { getUuid: () => require('crypto').randomUUID() },
};
vm.createContext(ctx);
['GCM_GI', 'GCM_PLAT', 'GCM_APP'].forEach(n => vm.runInContext(block(n, 'var'), ctx));
['gcmBillKey_', 'gcmCodeKey_', 'gcmEmailOk_', 'gcmId15_', 'gcmText_', 'gcmList_', 'gcmYmd_', 'gcmRegister_', 'gcmMatchFromName_', 'gcmFreshCode_', 'gcmRegAppend_',
 'gcmRegAll_', 'gcmOffView_', 'gcmRegSet_', 'gcmPlatLog_', 'gcmPlatform_', 'gcmBillGuess_', 'gcmGroupsFind_', 'gcmGroupsRead_', 'gcmAddGroup_']
  .forEach(n => { try { vm.runInContext(block(n, 'fn'), ctx); } catch (e) { if (n !== 'gcmYmd_') throw e; } });
if (typeof ctx.gcmYmd_ !== 'function') ctx.gcmYmd_ = x => String(x);

let pass = 0, fail = 0;
function ok(cond, what) { if (cond) { pass++; console.log('  PASS ', what); } else { fail++; console.log('  FAIL ', what); } }
const cell = (row, h) => { const j = GRID[0].indexOf(h); return j < 0 ? undefined : GRID[row - 1][j]; };
const regNames = () => ctx.gcmRegister_().map(g => g.name);

/* ── a list bill read off Salesforce ────────────────────────────── */
console.log('\nA list bill read off what Salesforce holds:\n');
[['01_HARPO001', '01_HARPO00'], ['01_MANGO002', '01_MANGO00'], ['01-PELIC001', '01_PELIC00'], ['01_PREPR00', '01_PREPR00'], ['01_KENNEN', '01_KENNEN'],
 ['TGM 9002', 'TGM9002'], ['tgm9003', 'TGM9003'], ['P903', 'P903'], ['TGM Somebody', ''], ['012', ''], ['CHECK - MA', ''], ['NLE-MANGO', ''], ['8004100000', '']]
  .forEach(([a, b]) => ok(ctx.gcmBillGuess_(a) === b, '“' + a + '” reads as ' + (b ? b : 'not a list bill')));

/* ── taking a group off ─────────────────────────────────────────── */
console.log('\nTaking a group off the platform:\n');
ok(regNames().join('|') === 'HARBOUR POINT LOGISTICS LTD|CEDAR GROVE BAKERY', 'the register reads two groups on and leaves the one already off out');
who = { ok: true, role: 'staff', name: 'Staff Member' };
let r = ctx.gcmPlatform_({ group: 'HARBOUR POINT LOGISTICS LTD', on: false, why: 'No longer a client' });
ok(!r.ok && /branch manager/i.test(r.error), 'a staff member is refused: ' + r.error);
who = { ok: true, role: 'deputy', name: 'Deputy Person' };
r = ctx.gcmPlatform_({ group: 'HARBOUR POINT LOGISTICS LTD', on: false, why: 'no' });
ok(!r.ok && /why/i.test(r.error), 'a reason of under five letters is refused');
r = ctx.gcmPlatform_({ group: 'NOBODY AT ALL', on: false, why: 'No longer a client' });
ok(!r.ok && /not on the Group Register/.test(r.error), 'a group not on the register is refused');
r = ctx.gcmPlatform_({ group: 'HARBOURPOINTLOGISTICSLTD', on: false, why: 'No longer a client of the branch' });
ok(r.ok, 'the deputy (the BMA) takes a group off, by its key: ' + (r.said || r.error));
ok(cell(2, 'Enabled') === 'N', 'its Enabled cell reads N');
ok(GRID[0].slice(0, 8).join('|') === 'Group|Account Ids|List bills|Match words|Owner in Salesforce|Code|Enabled|Note', 'the register’s own columns keep their order');
ok(GRID[0].slice(8).join('|') === 'Off on|Off by|Off why', 'Off on, Off by and Off why go on the end, by name');
ok(cell(2, 'Off on') === '9 Dec 2026' && cell(2, 'Off by') === 'Deputy Person' && cell(2, 'Off why') === 'No longer a client of the branch', 'who, when and why are on the row itself');
ok(cell(2, 'Code') === 'HPLX-ABCD-EFGH-JKLM' && cell(2, 'List bills') === '01_HARPO00, TGM9001' && cell(2, 'Note') === 'Kept since October.', 'nothing else on the row moves: its code, list bills and note stay');
ok(closed.length === 1 && /taken off the platform by Deputy Person/.test(closed[0]) && r.cancelled === 1, 'the letter approved for it is cancelled, with who did it');
ok(/cannot sign in/.test(r.said) && /history is kept/.test(r.said), 'the answer says it cannot sign in and its history is kept');
ok(regNames().join('|') === 'CEDAR GROVE BAKERY', 'the register no longer reads it, so every part of the platform leaves it out');
r = ctx.gcmPlatform_({ group: 'HARBOUR POINT LOGISTICS LTD', on: false, why: 'Again, by mistake' });
ok(!r.ok && /already off/.test(r.error), 'taking it off twice is refused, with the day it came off');
const off = ctx.gcmOffView_();
ok(off.length === 2 && off[0].name === 'HARBOUR POINT LOGISTICS LTD' && off[0].why === 'No longer a client of the branch' && off[0].by === 'Deputy Person', 'the staff page lists it under Off the platform, the latest first, with who and why');
ok(off[1].name === 'LANTERN BAY MARINE' && off[1].on === '', 'a group taken off by hand on the sheet is listed too, with no date');
const log = JSON.parse(props.GCM_PLATFORM_LOG || '[]');
ok(log.length === 1 && log[0].on === false && log[0].by === 'Deputy Person', 'the change is in the platform log');

/* ── putting it back ────────────────────────────────────────────── */
console.log('\nPutting a group back:\n');
who = { ok: true, role: 'branch', name: 'Branch Boss' };
r = ctx.gcmPlatform_({ group: 'CEDAR GROVE BAKERY', on: true });
ok(!r.ok && /already on/.test(r.error), 'putting back a group that is on is refused');
r = ctx.gcmPlatform_({ group: 'HARBOUR POINT LOGISTICS LTD', on: true });
ok(r.ok && /approved/.test(r.said), 'the branch manager puts it back: ' + (r.said || r.error));
ok(cell(2, 'Enabled') === 'Y' && cell(2, 'Off on') === '' && cell(2, 'Off by') === '' && cell(2, 'Off why') === '', 'Enabled reads Y and the Off cells are cleared');
ok(cell(2, 'Note') === 'Kept since October. Back on the platform 9 Dec 2026, by Branch Boss (off since 9 Dec 2026).', 'the note keeps what it said and adds when it came back');
ok(cell(2, 'Code') === 'HPLX-ABCD-EFGH-JKLM', 'it keeps its access code');
ok(regNames().indexOf('HARBOUR POINT LOGISTICS LTD') >= 0, 'the register reads it again');
r = ctx.gcmPlatform_({ group: 'LANTERN BAY MARINE', on: true });
ok(r.ok && cell(4, 'Enabled') === 'Y', 'a group taken off by hand on the sheet is put back from the page as well');
ctx.gcmPlatform_({ group: 'LANTERN BAY MARINE', on: false, why: 'Moved to another branch or agent' });

/* ── adding a group from Salesforce ─────────────────────────────── */
console.log('\nAdding a group from Salesforce:\n');
who = { ok: true, role: 'staff', name: 'Staff Member' };
r = ctx.gcmGroupsFind_({});
ok(!r.ok && /branch manager/i.test(r.error), 'a staff member cannot list the employers to add');
who = { ok: true, role: 'branch', name: 'Branch Boss' };
r = ctx.gcmGroupsFind_({});
ok(r.ok, 'the branch manager lists the employers');
const by = {}; (r.groups || []).forEach(g => { by[g.name] = g; });
ok(queries.length === 3 && queries.every(q => /GROUP BY/.test(q)), 'Salesforce is read in three counted reads, never record by record');
ok(!by['SELF EMPLOYED'] && !by.PROJECTS, 'accounts that are not employers (self employed, projects) are left out');
ok(by['HARBOUR POINT LOGISTICS LTD'] && by['HARBOUR POINT LOGISTICS LTD'].onRegister === 'HARBOUR POINT LOGISTICS LTD', 'a group on the platform is marked as on it');
ok(by['LANTERN BAY MARINE'] && by['LANTERN BAY MARINE'].offRegister === 'LANTERN BAY MARINE' && !by['LANTERN BAY MARINE'].onRegister, 'a group taken off is marked as off, to be put back');
const mango = by['MANGO TREE TRADING LIMITED'];
ok(mango && mango.records === 15 && mango.lines['Group Health'] === 12 && mango.lines['Group Life'] === 3, 'an employer reads its group health and group life records');
ok(mango && mango.bills.map(b => b.bill).join('|') === '01_MANGO00|TGM9002|C901', 'its list bills come from its records and its own policy numbers, the commonest first, with the junk left out');
ok(mango && mango.bills.find(b => b.bill === 'C901').onGroup === 'CEDAR GROVE BAKERY', 'a list bill another group already uses is marked with that group');
ok(by['PELICAN WORKS LIMITED'] && by['PELICAN WORKS LIMITED'].lines.Pension === 55 && by['PELICAN WORKS LIMITED'].bills[0].bill === 'P903', 'a pension employer is listed by its list bill');
ok(!by['SOMEWHERE ELSE LTD'], 'a pension account whose list bill is not one is left out');
ok(!!cache['gcm-group-finds'], 'the list is kept ten minutes');

r = ctx.gcmAddGroup_({ account: '001AAAAAAAAAAAAAAA', bills: ['01_HARPO00'] });
ok(!r.ok && /already on the platform/.test(r.error), 'a group already on the platform is not added twice');
r = ctx.gcmAddGroup_({ account: '001CCCCCCCCCCCCCCC', bills: ['L902'] });
ok(!r.ok && r.offRegister === 'LANTERN BAY MARINE' && /Put it back/.test(r.error), 'a group taken off is put back instead, keeping its history and code');
r = ctx.gcmAddGroup_({ account: '001DDDDDDDDDDDDDDD', bills: ['01_MANGO00', 'C901'] });
ok(!r.ok && /C901 \(CEDAR GROVE BAKERY\)/.test(r.error), 'a list bill another group uses is refused, naming that group');
r = ctx.gcmAddGroup_({ account: '001DDDDDDDDDDDDDDD', bills: ['=HYPERLINK("x")'] });
ok(!r.ok && /does not read as a list bill/.test(r.error), 'a list bill that is not one is refused');
r = ctx.gcmAddGroup_({ account: '001ZZZZZZZZZZZZZZZ', bills: [] });
ok(!r.ok && /holds no group/.test(r.error), 'an account Salesforce did not list is refused');
who = { ok: true, role: 'staff', name: 'Staff Member' };
r = ctx.gcmAddGroup_({ account: '001DDDDDDDDDDDDDDD', bills: ['01_MANGO00'] });
ok(!r.ok && /branch manager/i.test(r.error), 'a staff member cannot add a group');
who = { ok: true, role: 'deputy', name: 'Deputy Person' };
const before = GRID.length;
r = ctx.gcmAddGroup_({ account: '001DDDDDDDDDDDDDDD', bills: ['01_MANGO00', 'tgm 9002', 'TGM9002'] });
ok(r.ok && GRID.length === before + 1, 'the deputy adds a group: ' + (r.said || r.error));
const n = GRID.length;
ok(cell(n, 'Group') === 'MANGO TREE TRADING LIMITED' && cell(n, 'Account Ids') === '001DDDDDDDDDDDDDDD', 'the row carries the employer’s name and account');
ok(cell(n, 'List bills') === '01_MANGO00, TGM 9002', 'it carries the list bills ticked, each once');
ok(cell(n, 'Match words') === 'Mango Tree', 'match words come from its name, less its suffixes');
ok(cell(n, 'Enabled') === 'Y' && /^[A-HJ-KM-NP-Z2-9]{10}$/.test(cell(n, 'Code')), 'it is enabled, with a fresh ten-character code of letters nobody mistakes');
ok(/Added from Salesforce on 9 Dec 2026 by Deputy Person/.test(cell(n, 'Note')), 'the note says who added it and when');
ok(/signs in with its list bill \(01_MANGO00\)/.test(r.said), 'the answer says what it signs in with');
ok(regNames().indexOf('MANGO TREE TRADING LIMITED') >= 0, 'the register reads it at once');
ok(!cache['gcm-group-finds'], 'the kept list is cleared, so the next read marks it as on');
r = ctx.gcmAddGroup_({ account: '001FFFFFFFFFFFFFFF', bills: [] });
ok(r.ok && /cannot sign in yet/.test(r.said) && cell(GRID.length, 'List bills') === '', 'a group added with no list bill is allowed, and told it cannot sign in yet');

/* ── the routes and the staff page ──────────────────────────────── */
console.log('\nThe routes and the staff page:\n');
ok(/case 'gcm\.platform':\s+return gcmPlatform_\(b\);/.test(src) && /case 'gcm\.addGroup':\s+return gcmAddGroup_\(b\);/.test(src), 'gcm.platform and gcm.addGroup are posted');
ok(/case 'gcm\.groupsFind':\s+return gcmGroupsFind_\(p\);/.test(src), 'gcm.groupsFind is read');
ok(/platform: 1,/.test(src), 'the ping answers platform: 1, so a browser can tell the paste went in');
ok(/canPlatform: who\.role === 'branch' \|\| who\.role === 'deputy'/.test(src) && /out\.offPlatform = gcmOffView_\(\)/.test(src), 'the board answer says who may do it and who is off');
ok(/action: 'gcm\.platform'/.test(staff) && /action: 'gcm\.addGroup'/.test(staff) && /action: 'gcm\.groupsFind'/.test(staff), 'the staff page calls all three');
ok(/Take off the platform<\/button>/.test(staff) && /id="bkOff"/.test(staff), 'each row of Every account, and each group’s own page, has Take off the platform');
ok(/platPanelHtml\(d\) \+ accountsHtml\(d\)/.test(staff) && /Off the platform<\/h2>/.test(staff) && /Add a group…/.test(staff), 'Every account carries the Off the platform list and Add a group');
ok(/if \(BOARD\.canPlatform\) acts \+=/.test(staff) && /BOARD && BOARD\.canPlatform \?/.test(staff), 'the buttons show only to the branch manager and the deputy');

console.log('\n' + pass + ' passed, ' + fail + ' failed\n');
process.exit(fail ? 1 : 0);
