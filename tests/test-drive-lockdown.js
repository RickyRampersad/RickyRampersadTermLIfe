// Drive lockdown (28 Nov 2026): the report changes nothing; apply makes every file Restricted except KEEP, leaves
// people shared by name alone, and carries on when run again. Run: node tests/test-drive-lockdown.js
const fs = require('fs'), path = require('path'), vm = require('vm');
let fails = 0, passes = 0;
const ok = (l, c, x = '') => { console.log((c ? '  PASS  ' : '  FAIL  ') + l + (x && !c ? '  ' + x : '')); c ? passes++ : fails++; };
function world(files) {
  const iter = (l) => { let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; };
  const open = () => files.filter(f => f.access !== 'PRIVATE');
  const wrap = (f) => ({ getId: () => f.id, getName: () => f.name, getMimeType: () => f.mime, getSharingAccess: () => f.access, getSharingPermission: () => f.perm,
    isTrashed: () => false, setSharing: (a, p) => { if (f.fail) throw new Error('refused'); f.access = a; f.perm = p; f.changed = (f.changed || 0) + 1; } });
  const sheet = { rows: [] };
  const sb = { console: { log: () => {} }, Date, String, JSON, Math, Object, Array,
    DriveApp: { Access: { PRIVATE: 'PRIVATE' }, Permission: { NONE: 'NONE' },
      searchFiles: () => iter(open().filter(f => f.mime !== 'folder').map(wrap)), searchFolders: () => iter(open().filter(f => f.mime === 'folder').map(wrap)),
      getFilesByName: () => iter([]) },
    SpreadsheetApp: { create: () => ({ getUrl: () => 'url', getSheets: () => [{ clear: () => { sheet.rows = []; }, getRange: () => ({ setValues: (v) => { sheet.rows = v; }, setFontWeight: () => {} }), setFrozenRows: () => {} }] }), openById: () => null } };
  vm.createContext(sb); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'DriveLockdown.gs'), 'utf8'), sb);
  return { sb, sheet };
}
const files = [
  { id: 'PORTFOLIO', name: 'Branch Portfolio', mime: 'application/vnd.google-apps.spreadsheet', access: 'ANYONE_WITH_LINK', perm: 'EDIT', named: ['ricky.rampersad@'] },
  { id: 'SIG1', name: 'client_signature.png', mime: 'image/png', access: 'ANYONE_WITH_LINK', perm: 'VIEW' },
  { id: '1ussQe5wrQ7MSGAKcCMq5jpfjWBYqrZTKAZFsjNfvLxM', name: 'Branch Trading League — Live Prices', mime: 'application/vnd.google-apps.spreadsheet', access: 'ANYONE_WITH_LINK', perm: 'VIEW' },
  { id: 'FOLDER', name: 'MEETINGS', mime: 'folder', access: 'ANYONE_WITH_LINK', perm: 'VIEW' },
  { id: 'NOPE', name: 'Refuses', mime: 'image/png', access: 'ANYONE_WITH_LINK', perm: 'VIEW', fail: true }];
const w = world(files);
const rep = w.sb.lockdownReport();
ok('the report lists every open file and changes nothing', w.sheet.rows.length === 6 && files.every(f => !f.changed), rep);
ok('it counts the ones anyone can EDIT', /1 of them EDITABLE/.test(rep));
ok('it marks the market prices sheet as kept open, with the reason', w.sheet.rows.some(r => /Live Prices/.test(r[0]) && r[3] === 'kept open' && /market/.test(r[4])));
const app = w.sb.lockdownApply();
ok('apply makes every other file Restricted, folders included', ['PORTFOLIO', 'SIG1', 'FOLDER'].every(id => files.find(f => f.id === id).access === 'PRIVATE'), app);
ok('the kept file stays open', files.find(f => f.id === '1ussQe5wrQ7MSGAKcCMq5jpfjWBYqrZTKAZFsjNfvLxM').access === 'ANYONE_WITH_LINK');
ok('people shared by name are not touched (only General access changes)', files[0].named.length === 1);
ok('a file Google refuses is named, for doing by hand', /Refuses/.test(app));
const again = w.sb.lockdownReport();
ok('run again, only the kept file and the refused one are left', /^2 file\(s\)/.test(again), again);
console.log('\n' + passes + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
