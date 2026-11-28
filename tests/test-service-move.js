// The Service Questionnaire moves to the Workspace (28 November 2026): apps-script/ServiceMove.gs and
// tools/move/repoint-service.py. Checks, in order:
//   1. the project loads with the move file, and the settings typed into Service.gs are read from Script properties
//      when the code's own is blank (so a paste never blanks TEAM_CODE again);
//   2. serviceMoveExport writes every setting, the typed-in ones and the timed jobs down, shares the sheet and every
//      named sheet and folder with the new owner, and keeps the digest going to the same person;
//   3. serviceMoveStopOld deletes every job and freezes: reads answer, writes are refused, ping answers;
//   4. serviceMoveImport in the copy refuses the wrong account and the wrong clock, then carries everything, rebuilds
//      only the jobs that ran (never the group's), and empties the settings sheet;
//   5. serviceMoveForward hands every call to the new address and bins the settings sheet;
//   6. repoint-service.py finds every page that holds the old address and nothing in tests/ or apps-script/.
// Run: node tests/test-service-move.js
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const ROOT = path.join(__dirname, '..'), AS = path.join(ROOT, 'apps-script');
let fails = 0, passes = 0;
const ok = (l, c, x = '') => { console.log((c ? '  PASS  ' : '  FAIL  ') + l + (x && !c ? '  ' + x : '')); if (!c) fails++; else passes++; };

const FILES = ['Service.gs', 'Transition.gs', 'ServiceSalesforce.gs', 'StrategicMeeting.gs', 'Quotes.gs', 'Help868.gs', 'Letters.gs', 'AgentDrafts.gs',
  'GroupKeep.gs', 'ServiceMove.gs'].filter(f => fs.existsSync(path.join(AS, f)));
const src = {}; FILES.forEach(f => { src[f] = fs.readFileSync(path.join(AS, f), 'utf8'); });
const OLD_EXEC = 'https://script.google.com/macros/s/AKfycbxdW5mVcK6DZbq4qnCj1l1cJvjsTYWZ9UMH91H6yC_NrElNYpGd1vRyJH1W_1mcu61woQ/exec';
const NEW_EXEC = 'https://script.google.com/macros/s/AKfycbNEWSERVICEPROJECTADDRESS0123456789abcdef/exec';
const TO = 'support002@rickyrampersadbranch.com', OWNER = 'owner@gmail.com';

/* ── a sandbox: Apps Script made of nothing ─────────────────────── */
function world(opts) {
  const props = Object.assign({}, opts.props || {});
  const triggers = (opts.triggers || []).map(fn => ({ fn }));
  const newTab = (name) => {
    const t = { name, rows: [], hidden: false, fmt: null,
      getName: () => t.name, getLastRow: () => t.rows.length, getLastColumn: () => (t.rows[0] || []).length,
      clear: () => { t.rows = []; }, hideSheet: () => { t.hidden = true; }, setName: (n) => { t.name = n; },
      getRange: (r, c, nr, nc) => ({
        setNumberFormat: (f) => { t.fmt = f; },
        setValues: (vals) => { vals.forEach((row, i) => { t.rows[r - 1 + i] = row.slice(); }); },
        getValues: () => t.rows.slice(r - 1, r - 1 + nr).map(row => row.slice(c - 1, c - 1 + nc))
      }) };
    return t;
  };
  const sheet = opts.sheet || { id: 'SQ-SHEET-ID-0123456789abcdefghij', tabs: {} };
  const ss = { getId: () => sheet.id, getName: () => 'Service Questionnaires', getSpreadsheetTimeZone: () => 'America/Port_of_Spain',
    getSheetByName: (n) => sheet.tabs[n] || null, getSheets: () => Object.values(sheet.tabs),
    insertSheet: (n) => (sheet.tabs[n] = newTab(n)), deleteSheet: (t) => { delete sheet.tabs[t.name]; } };
  const drive = opts.drive || { files: {}, n: 0, shared: {} };
  const me = opts.me || OWNER;
  const fileOf = (id) => drive.files[id] || null;
  const asSs = (f) => ({ getId: () => f.id, getName: () => f.name, getSheets: () => Object.values(f.tabs), getSheetByName: (n) => f.tabs[n] || null });
  const asFile = (f) => ({ getId: () => f.id, getName: () => f.name, getMimeType: () => 'application/vnd.google-apps.spreadsheet', isTrashed: () => f.trashed, getDateCreated: () => new Date(2026, 10, 28, 0, f.created),
    setTrashed: (v) => { if (f.owner !== me) throw new Error('Only the owner can trash it'); f.trashed = !!v; },
    addEditor: (who) => { (drive.shared[f.id] = drive.shared[f.id] || []).push(who); } });
  const canSee = (id) => { const f = fileOf(id); return f && (f.owner === me || (drive.shared[id] || []).includes(me)); };
  const builder = (fn) => { const b = { timeBased: () => b, everyHours: () => b, everyMinutes: () => b, onWeekDay: () => b, atHour: () => b, nearMinute: () => b, everyDays: () => b, inTimezone: () => b,
    create: () => { triggers.push({ fn }); return {}; } }; return b; };
  const store = { getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, getProperties: () => Object.assign({}, props),
    setProperties: (o) => { Object.assign(props, o); }, deleteProperty: (k) => { delete props[k]; } };
  const cacheStore = {}, fetched = [];
  const sb = {
    console: { log: () => {}, error: () => {}, warn: () => {} }, Date, Math, JSON, String, Number, Object, Array, RegExp, Error, Boolean, parseInt, parseFloat, isNaN, isFinite,
    encodeURIComponent, decodeURIComponent, Set, Map, Promise,
    PropertiesService: { getScriptProperties: () => store, getUserProperties: () => store, getDocumentProperties: () => store },
    CacheService: { getScriptCache: () => ({ get: k => cacheStore[k] || null, put: (k, v) => { cacheStore[k] = String(v); }, remove: k => { delete cacheStore[k]; }, getAll: () => ({}), putAll: () => {}, removeAll: () => {} }) },
    ScriptApp: { getProjectTriggers: () => triggers.map(t => ({ getHandlerFunction: () => t.fn, __t: t })), deleteTrigger: (x) => { const i = triggers.indexOf(x.__t); if (i > -1) triggers.splice(i, 1); },
      newTrigger: (fn) => builder(fn), getScriptId: () => opts.scriptId || 'SCRIPT-OLD', WeekDay: { MONDAY: 'MONDAY' }, getService: () => ({ getUrl: () => opts.url || OLD_EXEC }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, openById: (id) => { if (id === sheet.id) return ss; if (canSee(id)) return asSs(fileOf(id)); if ((opts.openIds || []).includes(id)) return { getId: () => id, getName: () => 'sheet' }; throw new Error('not found'); },
      create: (name) => { const id = 'MOVE-FILE-' + (++drive.n) + '-0123456789abcdefghij'; const f = drive.files[id] = { id, name, tabs: {}, trashed: false, created: drive.n, owner: me };
        f.tabs.Sheet1 = newTab('Sheet1'); const t = f.tabs.Sheet1; t.setName = (n) => { delete f.tabs[t.name]; t.name = n; f.tabs[n] = t; }; return asSs(f); },
      flush: () => {}, getUi: () => { throw new Error('no ui'); } },
    Session: { getEffectiveUser: () => ({ getEmail: () => me }), getActiveUser: () => ({ getEmail: () => me }), getScriptTimeZone: () => opts.tz || 'America/Port_of_Spain' },
    Utilities: { formatDate: (d, tz, f) => { const x = new Date(d); return f === 'yyyy-MM-dd' ? x.toISOString().slice(0, 10) : f === 'u' ? String(((x.getUTCDay() + 6) % 7) + 1) : x.toISOString(); },
      sleep: () => {}, getUuid: () => 'uuid-0000', computeDigest: () => [1, 2, 3], computeHmacSha256Signature: () => [1, 2, 3], base64Encode: (b) => Buffer.from(String(b)).toString('base64'),
      base64EncodeWebSafe: (b) => Buffer.from(String(b)).toString('base64'), newBlob: () => ({}), DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 } },
    ContentService: { createTextOutput: (t) => ({ text: t, setMimeType: function () { return this; } }), MimeType: { JSON: 'json' } },
    HtmlService: { createHtmlOutput: (h) => ({ html: h, setTitle: function () { return this; }, setXFrameOptionsMode: function () { return this; }, addMetaTag: function () { return this; } }), XFrameOptionsMode: {} },
    DriveApp: { getFolderById: (id) => { if ((opts.folders || []).includes(id) || drive.folderOwner === me || (drive.shared[id] || []).includes(me)) return { getName: () => 'folder', addEditor: (who) => { (drive.shared[id] = drive.shared[id] || []).push(who); } }; throw new Error('no folder'); },
      searchFiles: (q) => { const n = (/title = "(.*)" and/.exec(q) || [])[1]; const l = Object.values(drive.files).filter(f => f.name === n && !f.trashed && canSee(f.id)); let i = 0; return { hasNext: () => i < l.length, next: () => asFile(l[i++]) }; },
      getFilesByName: (n) => { const l = Object.values(drive.files).filter(f => f.name === n && canSee(f.id)); let i = 0; return { hasNext: () => i < l.length, next: () => asFile(l[i++]) }; },
      getFileById: (id) => {
        if ((opts.openIds || []).includes(id)) return { getMimeType: () => 'application/vnd.google-apps.spreadsheet', getName: () => 'sheet' };
        if ((opts.folders || []).includes(id)) return { getMimeType: () => 'application/vnd.google-apps.folder', getName: () => 'folder' };
        if (!canSee(id)) throw new Error('not found'); return asFile(fileOf(id)); } },
    UrlFetchApp: { fetch: (url, o) => { fetched.push({ url, o: o || {} }); const r = (opts.answer || (() => ({ code: 200, text: '{"ok":true}' })))(url, o || {}); return { getResponseCode: () => r.code, getContentText: () => r.text }; } },
    LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock: () => {}, releaseLock: () => {} }) },
    MailApp: { sendEmail: () => {}, getRemainingDailyQuota: () => 100 }, GmailApp: {}, Logger: { log: () => {} }
  };
  sb.globalThis = sb;
  vm.createContext(sb);
  for (const f of FILES) vm.runInContext(src[f], sb, { filename: f });
  if (opts.code) Object.assign(sb.SVC, opts.code);
  return { sb, props, triggers, sheet, drive, fetched };
}
const J = (out) => JSON.parse(out.text);
const get = (w, q) => w.sb.doGet({ parameter: q, queryString: Object.keys(q).map(k => k + '=' + encodeURIComponent(q[k])).join('&') });
const post = (w, body) => w.sb.doPost({ postData: { contents: JSON.stringify(body), type: 'text/plain' } });

/* ── 1. loads, and the typed-in settings come from properties ───── */
let w0;
try { w0 = world({}); ok('the Service Questionnaire project loads with ServiceMove.gs', true); }
catch (e) { ok('the Service Questionnaire project loads with ServiceMove.gs', false, String(e && e.stack || e).split('\n').slice(0, 3).join(' ')); process.exit(1); }
ok('the ping answers as before, and says which domain it runs on (never the address)', (() => { const p = J(get(w0, { action: 'ping' })); return p.ok && p.service === 'Service Questionnaire' && p.runsOn === 'gmail.com' && !/@/.test(JSON.stringify(p)); })());
ok('with no move under way the gate is out of the way', w0.sb.svcMoveGate_({ parameter: { action: 'resp' } }, 'get') === null);
const w1 = world({ props: { TEAM_CODE: 'BRANCH-CODE', TEAM_CC: 'a@x.com, b@y.com', CAMPAIGN_TARGET: '400', CAMPAIGN_ENDS: '2027-03-31' } });
ok('a blank TEAM_CODE in the code is read from the Script property', w1.sb.SVC.TEAM_CODE === 'BRANCH-CODE');
ok('so are the copy lists and the campaign numbers', w1.sb.SVC.TEAM_CC.length === 2 && w1.sb.SVC.CAMPAIGN.target === 400 && w1.sb.SVC.CAMPAIGN.endsOn === '2027-03-31');
ok('the digest goes to the DIGEST_TO property when the code leaves it blank', world({ props: { DIGEST_TO: 'ricky@example.com' } }).sb.tDigestTo_() === 'ricky@example.com');

/* ── 2. export ──────────────────────────────────────────────────── */
const OLD_PROPS = { MS_TENANT: 't', MS_CLIENT: 'c', MS_SECRET: 's3cret', ANTHROPIC_API_KEY: 'sk-test', BOOK_SHEET_ID: 'BOOK-SHEET-ID-0123456789abcdefghij',
  LOGBOOK_SHEET_ID: 'https://docs.google.com/spreadsheets/d/LOGB-SHEET-ID-0123456789abcdefghij/edit', SVC_SF_TOKEN: 'short-lived', GROUP_MOVE_FILE: 'x', transition_live: 'yes' };
const OLD_JOBS = ['dailyServiceFollowUp', 'transitionDigest', 'transitionDigest', 'transitionInbox', 'transitionReceipts', 'transitionWeekly', 'lettersAttachTick', 'gcmRefreshTick', 'gcmMondaySend'];
const sqSheet = { id: 'SQ-SHEET-ID-0123456789abcdefghij', tabs: {} };
const drive = { files: {}, n: 0, shared: {}, folderOwner: OWNER };
const wo = world({ props: OLD_PROPS, triggers: OLD_JOBS, sheet: sqSheet, drive, code: { TEAM_CODE: 'BRANCH-CODE', CS_EMAIL: '' } });
ok('serviceMoveStopOld refuses before the export has written the jobs down', /serviceMoveExport first/.test(wo.sb.serviceMoveStopOld()) && wo.triggers.length === OLD_JOBS.length);
const saidE = wo.sb.serviceMoveExport();
const moveFile = Object.values(drive.files).find(f => !f.trashed);
const rows = moveFile ? moveFile.tabs._move_service.rows : [];
ok('serviceMoveExport writes the settings to a small sheet of its own and says Ready', !!moveFile && /^Ready\./.test(saidE), saidE.slice(0, 200));
ok('it shares that sheet with the new owner', !!moveFile && (drive.shared[moveFile.id] || []).includes(TO));
ok('every value is written as text', rows.length > 3 && moveFile.tabs._move_service.fmt === '@' && rows.slice(1).every(r => /^v:/.test(r[2])));
ok('it carries every setting and the secrets, but not the move\'s marks or the short-lived token',
  rows.some(r => r[1] === 'MS_SECRET' && r[2] === 'v:s3cret') && !rows.some(r => r[1] === 'SVC_SF_TOKEN' || r[1] === 'GROUP_MOVE_FILE'));
ok('the branch code typed into the code travels as TEAM_CODE, and is now a property here too', rows.some(r => r[1] === 'TEAM_CODE' && r[2] === 'v:BRANCH-CODE') && wo.props.TEAM_CODE === 'BRANCH-CODE');
ok('the digest keeps going to the old owner: DIGEST_TO is written down', wo.props.DIGEST_TO === OWNER && rows.some(r => r[1] === 'DIGEST_TO'));
ok('it writes down every timed job once, the group\'s included, and the time zone',
  rows.filter(r => r[0] === 'job').length === new Set(OLD_JOBS).size && rows.some(r => r[1] === 'timeZone' && r[2] === 'v:America/Port_of_Spain'));
ok('it names the group\'s jobs as left behind', /left behind/.test(saidE) && /gcmRefreshTick/.test(saidE));
ok('it shares the sheets and folders the project names with the new owner (the Branch Portfolio, the Log Book, the letters folder)',
  ['BOOK-SHEET-ID-0123456789abcdefghij', 'LOGB-SHEET-ID-0123456789abcdefghij'].every(id => (drive.shared[id] || []).includes(TO) || /BOOK_SHEET_ID|LOGBOOK_SHEET_ID/.test(saidE)) &&
  (drive.shared['1wk35YtWIrJEKUFJnWsssCSy2XJQEWVEU'] || []).includes(TO), saidE);
ok('the export\'s message never prints a secret', !/s3cret|sk-test/.test(saidE));
ok('nothing is stopped by the export: every job still runs', wo.triggers.length === OLD_JOBS.length);

ok('MOVE_TO names another owner: the export shares with it, and the import takes an alias on the same domain', (() => {
  const d4 = { files: {}, n: 90, shared: {}, folderOwner: OWNER }, other = 'ricky.rampersad@rickyrampersadbranch.com';
  const wa = world({ props: { MOVE_TO: other }, drive: d4, sheet: { id: 'S6-SHEET-ID-0123456789abcdefghij', tabs: {} } });
  const s = wa.sb.serviceMoveExport(); const f = Object.values(d4.files)[0];
  const wrong = world({ me: TO, scriptId: 'SCRIPT-NEW', drive: Object.assign(d4, { shared: Object.assign(d4.shared, { [f.id]: (d4.shared[f.id] || []).concat([TO]) }) }), sheet: { id: 'S7-SHEET-ID-0123456789abcdefghij', tabs: {} } }).sb.serviceMoveImport();
  return (d4.shared[f.id] || []).includes(other) && /shared with ricky\.rampersad@/.test(s) && !/another account/.test(wrong);
})());
ok('a share that fails is reported, and the export still finishes', (() => {
  const d5 = { files: {}, n: 95, shared: {} };
  const wa = world({ drive: d5, sheet: { id: 'S8-SHEET-ID-0123456789abcdefghij', tabs: {} } });
  wa.sb.DriveApp.getFileById = () => ({ addEditor: () => { throw new Error('No such user'); }, setTrashed: () => {}, getName: () => 'x' });
  const s = wa.sb.serviceMoveExport(); return /^Ready\./.test(s) && /NOT shared with/.test(s) && !!wa.props.SVC_MOVE_FILE;
})());

/* ── 3. stop and freeze ─────────────────────────────────────────── */
const saidS = wo.sb.serviceMoveStopOld();
ok('serviceMoveStopOld deletes every timed job and freezes the address', wo.triggers.length === 0 && !!wo.props.SVC_MOVE_FROZEN && /New version/.test(saidS));
ok('frozen: the ping still answers', J(get(wo, { action: 'ping' })).service === 'Service Questionnaire');
ok('frozen: a read (the wall) is not refused', !J(get(wo, { action: 'wall' })).moving);
ok('frozen: a client\'s tap is refused with "moving"', J(get(wo, { action: 'resp', t: 'x' })).moving === true);
ok('frozen: a review POST is refused with "moving"', J(post(wo, { action: 'service', name: 'x' })).moving === true);
ok('frozen: HELP 868 and the assignment board\'s writes are refused', J(post(wo, { action: 'help868.ping' })).moving === true && J(get(wo, { action: 'assign' })).moving === true);
ok('svc.moveStatus says frozen, not forwarding', (() => { const s = J(get(wo, { action: 'svc.moveStatus' })); return s.frozen === true && s.forwarding === false; })());

/* ── 4. import, in the copy ─────────────────────────────────────── */
const copySheet = { id: 'SQ-COPY-ID-0123456789abcdefghijkl', tabs: {} };
const wWrong = world({ me: 'someone@gmail.com', scriptId: 'SCRIPT-NEW', sheet: copySheet, drive });
ok('serviceMoveImport refuses when the copy runs as another account, changing nothing',
  (() => { drive.shared[moveFile.id].push('someone@gmail.com'); const s = wWrong.sb.serviceMoveImport(); return /another account/.test(s) && !('MS_SECRET' in wWrong.props); })());
ok('it refuses to run in the old project itself', /This is the old project/.test(world({ me: TO, scriptId: 'SCRIPT-OLD', sheet: copySheet, drive }).sb.serviceMoveImport()));
ok('it stops, changing nothing, on another time zone, and says how to fix it',
  (() => { const wz = world({ me: TO, scriptId: 'SCRIPT-NEW', sheet: copySheet, drive, tz: 'America/New_York' }); const s = wz.sb.serviceMoveImport(); return /appsscript\.json/.test(s) && !('MS_SECRET' in wz.props); })());
const wn = world({ me: TO, scriptId: 'SCRIPT-NEW', sheet: copySheet, drive, url: NEW_EXEC,
  openIds: ['BOOK-SHEET-ID-0123456789abcdefghij', 'LOGB-SHEET-ID-0123456789abcdefghij', '1EAc0X0648Im2HQJMB-jTVNZFWr5Y1hKh9Ok2a_472uo'], folders: ['1wk35YtWIrJEKUFJnWsssCSy2XJQEWVEU', '1cfOSrSI2WBnLB5AAADqMdBm1F7MkSciv'] });
const saidI = wn.sb.serviceMoveImport();
ok('it finds the shared settings sheet by itself and carries the settings', /settings carried across/.test(saidI), saidI.slice(0, 300));
ok('every setting and secret arrives; the freeze and the move\'s marks do not', wn.props.MS_SECRET === 's3cret' && wn.props.TEAM_CODE === 'BRANCH-CODE' && wn.props.DIGEST_TO === OWNER &&
  !('SVC_MOVE_FROZEN' in wn.props) && !('SVC_MOVE_FILE' in wn.props) && !('SVC_SF_TOKEN' in wn.props));
ok('the branch code is live in the copy at once', wn.sb.SVC.TEAM_CODE === 'BRANCH-CODE');
const jobs = wn.triggers.map(t => t.fn).sort();
ok('it rebuilds the jobs that ran, once each, with the digest at both its hours',
  ['dailyServiceFollowUp', 'transitionInbox', 'transitionReceipts', 'transitionWeekly', 'lettersAttachTick'].every(j => jobs.filter(x => x === j).length === 1) &&
  jobs.filter(x => x === 'transitionDigest').length === wn.sb.TRANSITION.DIGEST_HOURS.length, jobs.join(','));
ok('a job that was off stays off: no letters send, no findings, no Client Book build', !jobs.includes('transitionSendBatch') && !jobs.includes('transitionFindings') && !jobs.includes('transitionBuildClientBook'));
ok('the group\'s jobs are not rebuilt here', !jobs.some(j => /^gcm/.test(j)) && /Left behind on purpose/.test(saidI));
ok('it reports every named sheet and folder opens', /Every sheet and folder the project names opens/.test(saidI), saidI);
ok('it empties the settings sheet, which held the secrets', Object.values(moveFile.tabs).every(t => !t.rows.length));
ok('the ping says the day it moved in and the Workspace domain', (() => { const p = J(get(wn, { action: 'ping' })); return /^\d{4}-\d{2}-\d{2}$/.test(p.movedIn) && p.runsOn === 'rickyrampersadbranch.com' && p.automation === true; })());
ok('in the copy the gate is out of the way: a review POST is not refused', !J(post(wn, { action: 'nothing' })).moving);
ok('an unshared sheet is named in the report', (() => {
  const d2 = { files: {}, n: 50, shared: {} }; const wa = world({ props: { BOOK_SHEET_ID: 'BOOK-SHEET-ID-0123456789abcdefghij' }, drive: d2, sheet: { id: 'S2-SHEET-ID-0123456789abcdefghij', tabs: {} } });
  wa.sb.serviceMoveExport(); const f = Object.values(d2.files)[0];
  const wb = world({ me: TO, scriptId: 'SCRIPT-NEW', drive: d2, sheet: { id: 'S3-SHEET-ID-0123456789abcdefghij', tabs: {} } });
  return !!f && /cannot open: [^\n]*the BOOK_SHEET_ID Script property/.test(wb.sb.serviceMoveImport());
})());

ok('the 8am follow-up is switched on in the copy even when it was off in the old project', (() => {
  const d3 = { files: {}, n: 70, shared: {} }; const wa = world({ triggers: ['transitionInbox'], drive: d3, sheet: { id: 'S4-SHEET-ID-0123456789abcdefghij', tabs: {} } });
  wa.sb.serviceMoveExport();
  const wb = world({ me: TO, scriptId: 'SCRIPT-NEW', drive: d3, sheet: { id: 'S5-SHEET-ID-0123456789abcdefghij', tabs: {} }, folders: ['1wk35YtWIrJEKUFJnWsssCSy2XJQEWVEU', '1cfOSrSI2WBnLB5AAADqMdBm1F7MkSciv'] });
  const s = wb.sb.serviceMoveImport(); return wb.triggers.some(t => t.fn === 'dailyServiceFollowUp') && /was OFF in the old project/.test(s);
})());

ok('a folder named in a Script property is never opened as a spreadsheet', (() => {
  const wq = world({ me: TO, folders: ['FOLDER-ID-0123456789abcdefghijklmn'] }); let opened = 0;
  const o = wq.sb.SpreadsheetApp.openById; wq.sb.SpreadsheetApp.openById = (id) => { if (id === 'FOLDER-ID-0123456789abcdefghijklmn') opened++; return o(id); };
  return wq.sb.svcMoveOpens_('any', 'FOLDER-ID-0123456789abcdefghijklmn') === true && opened === 0;
})());

/* ── 5. forward ─────────────────────────────────────────────────── */
const answer = (url, o) => /action=ping/.test(url) ? { code: 200, text: JSON.stringify({ ok: true, service: 'Service Questionnaire', movedIn: '2026-11-28' }) }
  : { code: 200, text: JSON.stringify({ ok: true, from: 'new', url, method: o.method || 'get', payload: o.payload || '' }) };
const wf = world({ props: Object.assign({}, wo.props), sheet: sqSheet, drive, answer });
ok('serviceMoveForward without an address says to set MOVE_TO_URL, changing nothing', /MOVE_TO_URL/.test(wf.sb.serviceMoveForward()) && !wf.props.SVC_MOVED_TO);
ok('it refuses an address that does not answer as the Service Questionnaire',
  /did not answer as the Service Questionnaire/.test(world({ props: { SVC_MOVE_FROZEN: 'x' }, answer: () => ({ code: 200, text: '{"ok":true,"project":"group"}' }) }).sb.serviceMoveForward(NEW_EXEC)));
wf.props.MOVE_TO_URL = NEW_EXEC;
const saidF = wf.sb.serviceMoveForward();
ok('with MOVE_TO_URL set it forwards, lifts the freeze and bins the settings sheet', /^Forwarding\./.test(saidF) && wf.props.SVC_MOVED_TO === NEW_EXEC && !wf.props.SVC_MOVE_FROZEN && !wf.props.MOVE_TO_URL && moveFile.trashed, saidF);
const g = J(get(wf, { action: 'status', ref: 'R-1', code: 'abc' }));
ok('a GET is handed to the new address with its query intact', g.from === 'new' && g.url === NEW_EXEC + '?action=status&ref=R-1&code=abc', JSON.stringify(g));
const pz = J(post(wf, { action: 'service', name: 'x' }));
ok('a POST is handed on with its body intact', pz.from === 'new' && pz.method === 'post' && JSON.parse(pz.payload).action === 'service');
ok('the ping is answered by the new project too', J(get(wf, { action: 'ping' })).movedIn === '2026-11-28');
ok('Azariah\'s review page gets a link to the same page at the new address', (() => { const h = get(wf, { action: 'h868s.view', ref: 'H8S-1', t: 'tok' }); return h.html && h.html.includes(NEW_EXEC + '?action=h868s.view&amp;ref=H8S-1&amp;t=tok') || (h.html || '').includes(NEW_EXEC + '?action=h868s.view&ref=H8S-1&t=tok'); })());
ok('when the new address fails, the caller is told to try again, never shown an error page', (() => {
  const wx = world({ props: { SVC_MOVED_TO: NEW_EXEC }, answer: () => ({ code: 500, text: '<html>' }) }); const r = J(get(wx, { action: 'wall' })); return r.ok === false && /try again/.test(r.error);
})());
ok('svc.moveStatus counts what still arrives, and never prints the whole new address', (() => { const s = J(get(wf, { action: 'svc.moveStatus' })); return s.forwarding === true && !s.forwardsTo.includes(NEW_EXEC) && Object.values(s.forwardedByDay)[0] >= 1; })());

/* ── 5b. every e-mail from support@ ────────────────────────────── */
ok('with Microsoft 365 set up, a MailApp-shaped e-mail goes from support@, its name, cc, reply-to and body kept', (() => {
  const graph = [];
  const wm = world({ props: { MS_TENANT: 't', MS_CLIENT: 'c', MS_SECRET: 's' }, answer: (url, o) => {
    if (/oauth2/.test(url)) return { code: 200, text: JSON.stringify({ access_token: 'tok', expires_in: 3600 }) };
    if (/sendMail/.test(url)) { graph.push(JSON.parse(o.payload).message); return { code: 202, text: '' }; }
    return { code: 200, text: '{}' }; } });
  let google = 0; wm.sb.MailApp.sendEmail = () => { google++; };
  wm.sb.svcMailSend_({ to: 'client@example.com', cc: 'a@x.com,b@y.com', name: 'Ricky Rampersad', replyTo: 'r@x.com', subject: 'Your review', htmlBody: '<p>Hi</p>' });
  wm.sb.svcMailSend_('staff@example.com', 'Digest', 'plain <text>', { name: 'Ricky Rampersad Branch' });
  const m = graph[0] || {}, m2 = graph[1] || {};
  return google === 0 && graph.length === 2 && m.from.emailAddress.address === 'support@rickyrampersadbranch.com' && m.from.emailAddress.name === 'Ricky Rampersad' &&
    m.ccRecipients.length === 2 && m.replyTo[0].emailAddress.address === 'r@x.com' && m.body.content === '<p>Hi</p>' && /plain &lt;text&gt;/.test(m2.body.content);
})());
ok('without Microsoft 365, or when it refuses, the e-mail still goes through Google', (() => {
  const w1 = world({}); let g1 = 0; w1.sb.MailApp.sendEmail = () => { g1++; }; w1.sb.svcMailSend_({ to: 'x@example.com', subject: 's', htmlBody: 'h' });
  const w2 = world({ props: { MS_TENANT: 't', MS_CLIENT: 'c', MS_SECRET: 's' }, answer: () => ({ code: 500, text: '{}' }) }); let g2 = 0;
  w2.sb.MailApp.sendEmail = () => { g2++; }; w2.sb.svcMailSend_('x@example.com', 's', 'b', {});
  return g1 === 1 && g2 === 1;
})());
ok('no MailApp.sendEmail is left in the project outside that one function', ['Service.gs', 'Quotes.gs', 'Transition.gs', 'Help868.gs'].every(f =>
  (src[f].replace(/function svcMailSend_[\s\S]*?\n}\n/, '').match(/MailApp\.sendEmail\(/g) || []).length === 0));

/* ── 6. the pages ───────────────────────────────────────────────── */
let rp = { status: 1, out: '' };
try { rp = { status: 0, out: cp.execFileSync('python3', [path.join(ROOT, 'tools/move/repoint-service.py'), NEW_EXEC, '--check'], { cwd: ROOT, encoding: 'utf8' }) }; }
catch (e) { rp = { status: e.status, out: String(e.stdout || '') }; }
const listed = (rp.out.match(/^\s+\d+\s{2}(\S+)/gm) || []).map(l => l.trim().split(/\s+/)[1]);
const holders = cp.execFileSync('git', ['grep', '-l', '-F', 'AKfycbxdW5mVcK6DZbq4qnCj1l1cJvjsTYWZ9UMH91H6yC_NrElNYpGd1vRyJH1W_1mcu61woQ'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean)
  .filter(f => !/^(tests|apps-script)\//.test(f) && !/^tools\/move\/repoint-(group|service)\.py$/.test(f));
/* before the move the pages hold the old address and the check lists them; after it (28 Nov 2026) none does */
const movedPages = holders.length === 0;
ok('repoint-service.py finds every file that holds the old address, the split one in build-forms.py included' + (movedPages ? ' (moved: none is left)' : ''),
  rp.status === 0 && (movedPages ? listed.length === 0 : holders.every(f => listed.includes(f)) && listed.includes('tools/forms/build-forms.py')), rp.out.split('\n').slice(-2).join(' | '));
if (movedPages) ok('every page that held the old address now holds the new one', ['service/index.html', 'donthaveanagent/review.html', 'orphan-transition/assign.html', 'quote/property/index.html']
  .every(f => fs.readFileSync(path.join(ROOT, f), 'utf8').includes('AKfycbxyyMDTSrkJsA1uy5l_iXrNfvjc6XIZ2Eyb-qH03Rm1eBpVoi3WgRtt603brdlFavhz-w')));
ok('and nothing in tests/ or apps-script/', !listed.some(f => /^(tests|apps-script)\//.test(f)));
ok('it refuses the group project\'s address', (() => { try { cp.execFileSync('python3', [path.join(ROOT, 'tools/move/repoint-service.py'), 'https://script.google.com/macros/s/AKfycbyITAN6ag-eh8ahB1TZOMTcRHT6JeMMxoBja6Btm7VgXTemWjyLDsNFmo80GVnTq9Vc/exec', '--check'], { cwd: ROOT, encoding: 'utf8', stdio: 'pipe' }); return false; } catch (e) { return e.status !== 0; } })());

console.log('\n' + passes + ' passed, ' + fails + ' failed');
process.exit(fails ? 1 : 0);
