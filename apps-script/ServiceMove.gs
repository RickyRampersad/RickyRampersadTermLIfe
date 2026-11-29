/**
 * ============================================================
 *  SERVICE MOVE: the Service Questionnaire moves to the branch's Workspace (28 November 2026)
 *  Ricky Rampersad Branch · added to the project for the move, deleted from the new one once it is done
 * ============================================================
 *
 *  Ricky, 28 Nov 2026: "ok let move and do away with what we dont use again so to clean up". The group side went to
 *  support002@rickyrampersadbranch.com on 26 November; the Service Questionnaire follows it, so the reviews, the orphan
 *  campaign, the quote forms and HELP 868 run under the Workspace's allowance (about 1,500 mail recipients and six hours
 *  of timed jobs a day, against about 100 and 90 minutes on a personal account), and the client records sit in an
 *  account the branch can recover.
 *
 *  The project is bound to its sheet, so the sheet itself has to be OWNED by the new account: support002@ makes a copy
 *  (File → Make a copy) and the copy brings the code. A copy brings none of the Script properties, none of the timed
 *  jobs and none of the web deployments, and the old address keeps answering. This file carries the rest:
 *
 *  In the OLD project (the personal account), in this order:
 *    1. serviceMoveExport    writes every Script property, the settings typed into the code (TEAM_CODE and the rest) and
 *                            the timed jobs into a small sheet, shares it and every sheet and folder the project names
 *                            with the new owner, and writes the typed-in settings into this project's own properties too,
 *                            so a fresh paste of Service.gs never blanks them again.
 *    2. serviceMoveStopOld   deletes every timed job here and freezes the old address: reads still answer, anything that
 *                            writes is refused with "moving, try again shortly", so nothing lands in the old sheet after
 *                            the copy is made. Publish a New version for the freeze to reach the live address.
 *  In the NEW project (the copy's Extensions → Apps Script, as support002@):
 *    3. serviceMoveImport    finds the settings, carries them across, rebuilds only the jobs that were running here
 *                            (a job that was off stays off), checks every sheet and folder opens, and empties the sheet.
 *  Back in the OLD project:
 *    4. serviceMoveForward   takes the new /exec and from then on hands every call to it, so a page still open, an
 *                            e-mailed link or a respond.io step that holds the old address keeps working. It bins the
 *                            settings sheet, which held the secrets.
 *  serviceMoveCleanUp bins the settings sheet if the move stops half way; serviceMoveUnfreeze undoes step 2.
 *
 *  Nothing here is client data: the settings sheet holds the project's keys for the minutes the move takes, and is
 *  emptied by the import and binned by the forward. Values are written as text behind a "v:", so Sheets never turns a
 *  setting into a number or a date.
 */

var SERVICE_MOVE = {
  VERSION: '2026-11-28a',
  TO: 'support002@rickyrampersadbranch.com',
  FILE: 'Service move: settings for the new project (serviceMoveImport empties this)',
  TAB: '_move_service',
  TRIES: 3,
  /* the move's own marks and the short-lived Salesforce token: never carried */
  SKIP: { SVC_MOVE_FROZEN: 1, SVC_MOVED_TO: 1, SVC_MOVE_FILE: 1, SVC_MOVED_OUT: 1, SVC_MOVED_IN: 1, SVC_MOVE_FWD: 1, MOVE_SHEET_ID: 1, MOVE_TO_URL: 1, MOVE_TO: 1,
    SVC_SF_TOKEN: 1, SVC_SF_TOKEN_AT: 1, GROUP_MOVE_FILE: 1, GROUP_MOVED_OUT: 1, GROUP_MOVED_IN: 1, MOVE_STOPPED: 1, MOVE_IMPORTED: 1 },
  /* the group project runs its own copies of these since 26 November: written down as left behind, never rebuilt */
  GROUP_JOBS: ['gcmRefreshTick', 'gcmMondaySend', 'gcmDay1030', 'gcmRehearseTick', 'gcmWelcomeTick'],
  /* the settings typed into Service.gs: a paste of the file blanks them, so they travel as Script properties */
  CODE: ['TEAM_CODE', 'CS_EMAIL', 'AGENT_NO', 'TEAM_CC', 'ESCALATION_CC', 'CC', 'CAMPAIGN_BOOK', 'CAMPAIGN_TARGET', 'CAMPAIGN_ENDS', 'CAMPAIGN_PER_AGENT_WEEK'],
  /* GET actions that write; during the freeze only these are refused, every read keeps answering */
  GET_WRITES: /^(hit|logsend|callback|resp|feedback|assign|update|comment|h868s\.view|help868\..*|gcm\..*)$/,
  /* sheets and folders named in the code rather than in a Script property */
  NAMED: function () {
    var out = [];
    try { out.push(['folder', LETTERS.FOLDER, 'the orphan letters folder (Letters.gs)']); } catch (e) {}
    try { out.push(['folder', AGENT_DRAFTS.FOLDER, 'the agent e-mails to draft folder (AgentDrafts.gs)']); } catch (e) {}
    try { out.push(['sheet', T_PEND.LOGBOOK, 'the Log Book (Transition.gs)']); } catch (e) {}
    return out;
  }
};

/* ───────── small things ───────── */

function svcMoveTry_(label, fn) {
  var last;
  for (var i = 0; i < SERVICE_MOVE.TRIES; i++) {
    try { return fn(); }
    catch (e) { last = e; if (i < SERVICE_MOVE.TRIES - 1) { try { Utilities.sleep(1500 * (i + 1)); } catch (e2) {} } }
  }
  throw new Error(label + ' (' + String(last && last.message || last) + ')');
}
/* The message goes to the Execution log, never to a box that waits for OK: run from the editor, an alert on the sheet
   keeps the run open until someone clicks it, and on 28 Nov 2026 the export ran into the six-minute limit doing exactly that. */
function svcMoveSay_(msg) {
  console.log(msg);
  try { SpreadsheetApp.getActiveSpreadsheet().toast(String(msg).slice(0, 300), 'Service move', 20); } catch (e) {}
  return msg;
}
/** A line in the Execution log as each step starts, so a slow step is named. */
function svcMoveStep_(what) { try { console.log('· ' + what); } catch (e) {} }
function svcMoveProps_() { return PropertiesService.getScriptProperties(); }
/** The account the project moves to: the MOVE_TO Script property, else SERVICE_MOVE.TO. On 28 Nov 2026 sharing with
 *  support002@ hung until the six-minute limit; the branch's Workspace account on every branch sheet is another, so the
 *  owner is a setting, never a guess written into the code. */
function svcMoveTo_() { var v = ''; try { v = String(svcMoveProps_().getProperty('MOVE_TO') || '').trim(); } catch (e) {} return /@/.test(v) ? v : SERVICE_MOVE.TO; }
function svcMoveId_(v) { var s = String(v || '').trim(), m = /\/d\/([A-Za-z0-9_-]{20,})/.exec(s) || /\/folders\/([A-Za-z0-9_-]{20,})/.exec(s); return m ? m[1] : s; }
function svcMoveLooksId_(v) { return /^[A-Za-z0-9_-]{25,}$/.test(svcMoveId_(v)); }
function svcMoveDomain_(mail) { var m = /@(.+)$/.exec(String(mail || '')); return m ? m[1].toLowerCase() : ''; }
function svcMoveMe_() { try { return Session.getEffectiveUser().getEmail() || ''; } catch (e) { return ''; } }

/** The settings typed into the code, as Script property name → value; only the ones that are filled in. */
function svcMoveCodeValues_() {
  var out = {}, list = function (a) { return (a || []).filter(Boolean).join(', '); };
  if (typeof SVC !== 'object' || !SVC) return out;
  var c = SVC.CAMPAIGN || {};
  var v = { TEAM_CODE: SVC.TEAM_CODE, CS_EMAIL: SVC.CS_EMAIL, AGENT_NO: SVC.AGENT_NO, TEAM_CC: list(SVC.TEAM_CC), ESCALATION_CC: list(SVC.ESCALATION_CC),
    CC: list(SVC.CC), CAMPAIGN_BOOK: c.book || '', CAMPAIGN_TARGET: c.target || '', CAMPAIGN_ENDS: c.endsOn || '', CAMPAIGN_PER_AGENT_WEEK: c.perAgentWeek || '' };
  Object.keys(v).forEach(function (k) { var s = String(v[k] == null ? '' : v[k]).trim(); if (s && s !== '0') out[k] = s; });
  return out;
}

/** Every sheet and folder the project can be pointed at: [kind, id, label]. Kind is a guess for a property ('any'). */
function svcMoveNamed_(props) {
  var out = SERVICE_MOVE.NAMED(), seen = {};
  Object.keys(props).forEach(function (k) {
    if (SERVICE_MOVE.SKIP[k] || !/(_ID|_IDS|FOLDER|SHEET)$/.test(k)) return;
    String(props[k] || '').split(/[,\s]+/).forEach(function (x) { if (svcMoveLooksId_(x)) out.push(['any', svcMoveId_(x), 'the ' + k + ' Script property']); });
  });
  return out.filter(function (x) { var id = svcMoveId_(x[1]); if (!id || seen[id]) return false; seen[id] = 1; x[1] = id; return true; });
}

/** Opens a sheet or a folder by its ID; true when this account can. */
/* Drive says what the item is before anything opens it. SpreadsheetApp.openById on a folder does not fail where it is
   called: "Service Spreadsheets failed while accessing document" surfaces later, outside any try, and ends the run
   (28 Nov 2026, the import, on the group forms folder). So a spreadsheet is opened only when Drive says it is one. */
function svcMoveOpens_(kind, id) {
  var mime = '';
  try { mime = String(DriveApp.getFileById(id).getMimeType() || ''); } catch (e) {}
  if (!mime) { try { DriveApp.getFolderById(id).getName(); return true; } catch (e) { return false; } }
  if (/folder$/.test(mime)) return true;
  if (/spreadsheet$/.test(mime)) { try { SpreadsheetApp.openById(id).getName(); SpreadsheetApp.flush(); return true; } catch (e) { return false; } }
  return true;
}

/** Gives the new owner edit rights on a sheet, folder or file; '' when done, else why not. */
function svcMoveShare_(id, to) {
  var why = '';
  try { DriveApp.getFileById(id).addEditor(to); return ''; } catch (e) { why = String(e && e.message || e); }
  try { DriveApp.getFolderById(id).addEditor(to); return ''; } catch (e) { why = String(e && e.message || e); }
  return why.slice(0, 120);
}

/* ───────── 1. the old project: write it all down ───────── */

function serviceMoveExport() {
  try {
    var store = svcMoveProps_(), me = svcMoveMe_(), to = svcMoveTo_();
    if (me && me.toLowerCase() === to.toLowerCase()) return svcMoveSay_('This project already runs as ' + to + '. serviceMoveExport runs in the old project.');
    svcMoveStep_('moving to ' + to);
    svcMoveStep_('reading the settings');
    var props = svcMoveTry_('reading the Script properties', function () { return store.getProperties(); });
    var code = svcMoveCodeValues_();
    /* the typed-in settings become this project's own properties too: a paste of Service.gs never blanks them again */
    Object.keys(code).forEach(function (k) { if (!String(props[k] || '').trim()) { try { store.setProperty(k, code[k]); props[k] = code[k]; } catch (e) {} } });
    /* the morning digest goes to the owner when DIGEST_TO is blank: keep it going to the same person after the move */
    if (typeof TRANSITION === 'object' && TRANSITION && !String(TRANSITION.DIGEST_TO || '').trim() && me && !String(props.DIGEST_TO || '').trim()) {
      try { store.setProperty('DIGEST_TO', me); props.DIGEST_TO = me; } catch (e) {}
    }
    var keys = Object.keys(props).filter(function (k) { return !SERVICE_MOVE.SKIP[k]; }).sort();
    svcMoveStep_('reading the timed jobs');
    var jobs = svcMoveTry_('reading the timed jobs', function () {
      var out = [];
      ScriptApp.getProjectTriggers().forEach(function (t) { var fn = t.getHandlerFunction(); if (out.indexOf(fn) < 0) out.push(fn); });
      return out.sort();
    });
    var sqId = svcMoveTry_('reading this sheet\'s ID', function () { return SpreadsheetApp.getActiveSpreadsheet().getId(); });
    var tz = ''; try { tz = Session.getScriptTimeZone() || ''; } catch (e) {}
    var rows = [['Kind', 'Key', 'Value'],
      ['meta', 'exported', 'v:' + new Date().toISOString()], ['meta', 'sheet', 'v:' + sqId], ['meta', 'script', 'v:' + ScriptApp.getScriptId()],
      ['meta', 'version', 'v:' + SERVICE_MOVE.VERSION], ['meta', 'timeZone', 'v:' + tz], ['meta', 'fromDomain', 'v:' + svcMoveDomain_(me)], ['meta', 'to', 'v:' + to]];
    keys.forEach(function (k) { rows.push(['prop', k, 'v:' + String(props[k])]); });
    jobs.forEach(function (fn) { rows.push(['job', fn, 'v:']); });

    /* every sheet and folder the project names, shared with the new owner; the settings sheet last */
    var named = svcMoveNamed_(props), shared = [], notShared = [];
    svcMoveStep_('sharing ' + named.length + ' sheets and folders with ' + to);
    named.forEach(function (x) { svcMoveStep_('sharing ' + x[2]); var why = svcMoveShare_(x[1], to); (why ? notShared : shared).push(x[2] + (why ? ' (' + why + ')' : '')); });
    svcMoveStep_('writing the settings sheet');
    var where = svcMoveWrite_(rows, to);

    var live = jobs.filter(function (j) { return SERVICE_MOVE.GROUP_JOBS.indexOf(j) < 0; });
    return svcMoveSay_('Ready. ' + keys.length + ' settings and ' + live.length + ' timed job' + (live.length === 1 ? '' : 's') + ' (' + (live.join(', ') || 'none') + ') are written down ' +
      (where.file ? 'in a small sheet in your Drive' + (where.unshared ? ' (NOT shared with ' + to + ': ' + where.unshared + '. Share it by hand, or check that account exists)' : ', shared with ' + to) + '.' : 'on the hidden tab "' + SERVICE_MOVE.TAB + '" of this sheet, which the copy carries.') +
      (jobs.length > live.length ? ' The group\'s jobs still here (' + jobs.filter(function (j) { return live.indexOf(j) < 0; }).join(', ') + ') are left behind: the group project runs its own.' : '') + '\n\n' +
      (Object.keys(code).length ? 'The settings typed into the code (' + Object.keys(code).join(', ') + ') are now Script properties as well.\n\n' : '') +
      'Shared with ' + to + ': ' + (shared.length ? shared.join('; ') : 'nothing needed sharing') + '.' +
      (notShared.length ? '\nCould NOT share (do it by hand in Drive, as an editor): ' + notShared.join('; ') + '.' : '') + '\n\n' +
      'This project runs on the time zone ' + (tz || '(unknown)') + '. The copy keeps it.\n\n' +
      'Next: run serviceMoveStopOld here, then Deploy → Manage deployments → pencil → New version.' +
      (where.file ? '\n\nIf the new project cannot find the settings by itself, it needs MOVE_SHEET_ID = ' + where.file : ''));
  } catch (e) {
    return svcMoveSay_('Stopped while ' + String(e && e.message || e) + '. Nothing was stopped: every timed job still runs. Run serviceMoveExport again in a few minutes.');
  }
}

/** A small sheet of its own, shared with the new owner; failing that, a hidden tab here, which the copy carries. */
function svcMoveWrite_(rows, to) {
  var why = '';
  try {
    svcMoveBinFiles_();
    var f = svcMoveTry_('making the settings sheet in your Drive', function () { return SpreadsheetApp.create(SERVICE_MOVE.FILE, rows.length + 5, 3); });
    try {
      svcMoveTry_('writing the settings sheet', function () {
        var sh = f.getSheets()[0];
        sh.setName(SERVICE_MOVE.TAB);
        var range = sh.getRange(1, 1, rows.length, 3);
        range.setNumberFormat('@');
        range.setValues(rows);
        SpreadsheetApp.flush();
      });
    } catch (e) { svcMoveBin_(f.getId()); throw e; }
    try { svcMoveProps_().setProperty('SVC_MOVE_FILE', f.getId()); } catch (e) {}
    svcMoveStep_('sharing the settings sheet with ' + to);
    var why2 = svcMoveShare_(f.getId(), to);
    return { file: f.getId(), unshared: why2 };
  } catch (e) { why = String(e && e.message || e); }
  svcMoveTry_('writing the hidden tab here, after ' + why, function () {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ss.getSheetByName(SERVICE_MOVE.TAB) || ss.insertSheet(SERVICE_MOVE.TAB);
    sh.clear();
    var range = sh.getRange(1, 1, rows.length, 3);
    range.setNumberFormat('@');
    range.setValues(rows);
    try { sh.hideSheet(); } catch (e) {}
  });
  return { tab: true };
}
function svcMoveBin_(id) {
  try { SpreadsheetApp.openById(id).getSheets().forEach(function (sh) { try { sh.clear(); } catch (e) {} }); } catch (e) {}
  try { DriveApp.getFileById(id).setTrashed(true); return true; } catch (e) { return false; }
}
function svcMoveBinFiles_() {
  var n = 0;
  try { var it = DriveApp.getFilesByName(SERVICE_MOVE.FILE); while (it.hasNext()) { var f = it.next(); try { if (!f.isTrashed() && svcMoveBin_(f.getId())) n++; } catch (e) {} } } catch (e) {}
  return n;
}
function svcMoveExported_() {
  if (String(svcMoveProps_().getProperty('SVC_MOVE_FILE') || '')) return true;
  try { var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SERVICE_MOVE.TAB); return !!sh && sh.getLastRow() >= 2; } catch (e) { return false; }
}

/* ───────── 2. the old project: stop and freeze ───────── */

function serviceMoveStopOld() {
  if (!svcMoveExported_()) return svcMoveSay_('Run serviceMoveExport first: it writes the timed jobs down before they are deleted.');
  try {
    var n = svcMoveTry_('deleting the timed jobs', function () {
      var k = 0; ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); k++; }); return k;
    });
    var store = svcMoveProps_(), at = new Date().toISOString();
    store.setProperty('SVC_MOVE_FROZEN', at);
    store.setProperty('SVC_MOVED_OUT', at);
    return svcMoveSay_('Stopped: ' + n + ' timed job' + (n === 1 ? '' : 's') + ' deleted. The address is frozen: pages can still read, but a review, a tap or an ' +
      'assignment is refused with "moving, try again shortly", so nothing lands in this sheet after the copy is made.\n\n' +
      'Next: Deploy → Manage deployments → pencil → New version, so the live address carries the freeze. Then, signed in as ' + svcMoveTo_() +
      ' alone, open this sheet and File → Make a copy.');
  } catch (e) {
    return svcMoveSay_('Stopped while ' + String(e && e.message || e) + '. Run serviceMoveStopOld again: a job it already deleted stays deleted.');
  }
}

/** Undo the freeze if the move is called off tonight; the timed jobs come back with setupService and transitionSetup. */
function serviceMoveUnfreeze() {
  var store = svcMoveProps_();
  store.deleteProperty('SVC_MOVE_FROZEN'); store.deleteProperty('SVC_MOVED_TO');
  return svcMoveSay_('Unfrozen: this address answers everything again. Run setupService (and transitionSetup, lettersSetup if they were on) to bring the timed jobs back.');
}

/* ───────── the gate: Service.gs asks it first, on every call ───────── */

/** null to carry on as normal. Frozen: a write is refused, a read answers. Moved: everything goes to the new address. */
function svcMoveGate_(e, how) {
  var store, to, frozen;
  try { store = svcMoveProps_(); to = String(store.getProperty('SVC_MOVED_TO') || '').trim(); frozen = store.getProperty('SVC_MOVE_FROZEN'); }
  catch (x) { return null; }
  if (!to && !frozen) return null;
  var action = '';
  if (how === 'get') action = String(((e && e.parameter) || {}).action || '');
  else { try { action = String(JSON.parse((e && e.postData && e.postData.contents) || '{}').action || ''); } catch (x) {} }
  if (action === 'svc.moveStatus') return svcMoveOut_(svcMoveStatus_());
  if (to) return svcMoveForward_(e, how, to, action);
  if (action === 'ping' || (how === 'get' && !SERVICE_MOVE.GET_WRITES.test(action))) return null;
  return svcMoveOut_({ ok: false, moving: true, error: 'The branch system is moving to its new home. Please try again in half an hour.' });
}
function svcMoveOut_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/** Hands a call to the new address and gives back its answer. A page (h868s.view) gets a link to the same page there. */
function svcMoveForward_(e, how, to, action) {
  svcMoveCount_();
  var qs = String((e && e.queryString) || '');
  if (how === 'get' && action === 'h868s.view') {
    var url = to + (qs ? '?' + qs : '');
    return HtmlService.createHtmlOutput('<meta name="viewport" content="width=device-width,initial-scale=1"><div style="font:15px/1.55 Arial,sans-serif;max-width:640px;margin:32px auto;padding:0 16px">' +
      '<p>This page has moved to the branch\'s new system.</p><p><a href="' + url.replace(/"/g, '&quot;') + '" target="_top" style="display:inline-block;background:#1F2430;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:700">Open it there</a></p></div>');
  }
  if (how === 'get' && !action) return null;   // someone on the bare address: the old project's own redirect to the form
  try {
    var r = how === 'get'
      ? UrlFetchApp.fetch(to + (qs ? '?' + qs : ''), { followRedirects: true, muteHttpExceptions: true })
      : UrlFetchApp.fetch(to, { method: 'post', contentType: 'text/plain', payload: String((e && e.postData && e.postData.contents) || ''), followRedirects: true, muteHttpExceptions: true });
    var code = r.getResponseCode(), text = r.getContentText();
    if (code >= 200 && code < 300) return ContentService.createTextOutput(text).setMimeType(ContentService.MimeType.JSON);
    return svcMoveOut_({ ok: false, error: 'The branch system did not answer (' + code + '). Please try again shortly.' });
  } catch (x) {
    return svcMoveOut_({ ok: false, error: 'The branch system could not be reached. Please try again shortly.' });
  }
}
/** How many calls are still coming to the old address, by day: the sign of when it can be switched off. */
function svcMoveCount_() {
  try {
    var day = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'America/Port_of_Spain', 'yyyy-MM-dd');
    var cache = CacheService.getScriptCache(), k = 'svcfwd_' + day, n = Number(cache.get(k) || 0) + 1;
    cache.put(k, String(n), 21600);
    if (n === 1 || n % 10 === 0) {
      var store = svcMoveProps_(), log = {};
      try { log = JSON.parse(store.getProperty('SVC_MOVE_FWD') || '{}'); } catch (x) {}
      log[day] = Math.max(Number(log[day] || 0), n);
      var days = Object.keys(log).sort().slice(-30), keep = {}; days.forEach(function (d) { keep[d] = log[d]; });
      store.setProperty('SVC_MOVE_FWD', JSON.stringify(keep));
    }
  } catch (x) {}
}
/** The old address's own answer to svc.moveStatus: never an address, only the state and the counts. */
function svcMoveStatus_() {
  var store = svcMoveProps_(), log = {};
  try { log = JSON.parse(store.getProperty('SVC_MOVE_FWD') || '{}'); } catch (x) {}
  var to = String(store.getProperty('SVC_MOVED_TO') || '');
  return { ok: true, project: 'old', frozen: !!store.getProperty('SVC_MOVE_FROZEN'), forwarding: !!to,
    forwardsTo: to ? to.replace(/^https:\/\/script\.google\.com\/macros\/s\/([A-Za-z0-9_-]{6})[A-Za-z0-9_-]*\/exec$/, '…$1…') : '', forwardedByDay: log };
}

/* ───────── 3. the new project: carry it in ───────── */

function serviceMoveImport() {
  var store = svcMoveProps_(), me = svcMoveMe_();
  var found = svcMoveFind_();
  if (found && found.err) return svcMoveSay_(found.err);
  var m = found ? svcMoveRead_(found.sh) : null;
  if (!m) return svcMoveSay_('The settings from the old project were not found. Run serviceMoveExport there first. If it did run, add the Script property ' +
    'MOVE_SHEET_ID here, with the ID its message named, and run serviceMoveImport again.');
  if (m.meta.script && m.meta.script === ScriptApp.getScriptId()) return svcMoveSay_('This is the old project. serviceMoveImport runs in the copy\'s own project.');
  var want = String(m.meta.to || svcMoveTo_());
  /* The same domain is the same Workspace: support002@ and ricky.rampersad@ on rickyrampersadbranch.com are one Google
     account (28 Nov 2026: Drive gives both the same user id), so the account can answer to either address. */
  if (me && want && svcMoveDomain_(me) !== svcMoveDomain_(want)) {
    return svcMoveSay_('Stopped before anything was changed: this project runs as another account, not ' + want + '. Make the copy while signed in as ' +
      want + ' alone, and run this from that copy.');
  }
  var here = ''; try { here = Session.getScriptTimeZone() || ''; } catch (e) {}
  if (m.meta.timeZone && here && here !== m.meta.timeZone) {
    return svcMoveSay_('Stopped before anything was changed: this project runs on ' + here + ', the old one on ' + m.meta.timeZone + '. The 8am follow-up and the digests ' +
      'would run at the wrong hour.\n\nFix: Project Settings (the cog) → tick "Show appsscript.json manifest file in editor" → open appsscript.json → change "timeZone" to "' +
      m.meta.timeZone + '" → Save. Then run serviceMoveImport again.');
  }

  var props = {};
  Object.keys(m.props).forEach(function (k) { if (!SERVICE_MOVE.SKIP[k]) props[k] = m.props[k]; });
  try { store.setProperties(props, false); }
  catch (e) { Object.keys(props).forEach(function (k) { try { store.setProperty(k, props[k]); } catch (e2) {} }); }
  try { if (typeof svcFromProps_ === 'function') svcFromProps_(); } catch (e) {}

  /* the jobs that ran there, rebuilt here with the project's own installers; a job that was off stays off */
  var made = [], left = [], byHand = [];
  m.jobs.forEach(function (fn) {
    if (SERVICE_MOVE.GROUP_JOBS.indexOf(fn) > -1) { left.push(fn); return; }
    try { made.push(svcMoveRebuild_(fn)); } catch (e) { byHand.push(fn + ' (' + String(e && e.message || e).slice(0, 120) + ')'); }
  });
  /* the 8am follow-up carries the lifetime promise (a review every six months and every birthday month): it is switched on
     here even if it was off in the old project, because off is a fault there, never a choice (28 Nov 2026: it was off) */
  if (m.jobs.indexOf('dailyServiceFollowUp') < 0) {
    try { installTriggers_(); made.push('the 8am follow-up, which was OFF in the old project and is now on'); } catch (e) { byHand.push('dailyServiceFollowUp: run setupService'); }
  }

  var named = svcMoveNamed_(store.getProperties()), bad = [];
  named.forEach(function (x) { if (!svcMoveOpens_(x[0], x[1])) bad.push(x[2]); });
  store.setProperty('SVC_MOVED_IN', new Date().toISOString());
  var gone = svcMoveForget_(found);

  var lines = [];
  lines.push(Object.keys(props).length + ' settings carried across' + (props.TEAM_CODE ? ', the branch code among them' : ' (no branch code came across: add TEAM_CODE by hand if the wall needs one)') + '.');
  lines.push('Timed jobs rebuilt here: ' + (made.join(', ') || 'none') + '.');
  if (left.length) lines.push('Left behind on purpose (the group project runs its own): ' + left.join(', ') + '.');
  if (byHand.length) lines.push('Not rebuilt, do by hand: ' + byHand.join('; ') + '.');
  lines.push(bad.length ? 'This account cannot open: ' + bad.join('; ') + '. Share each with ' + (me || SERVICE_MOVE.TO) + ' as an editor, then run serviceMoveCheck.'
                        : 'Every sheet and folder the project names opens (' + named.length + ').');
  lines.push(gone);
  lines.push('Next: Deploy → New deployment → Web app, Execute as: Me, Who has access: Anyone. Send the new /exec address to Claude to be wired into the pages.');
  return svcMoveSay_(lines.join('\n\n'));
}

/** One job, rebuilt by its own installer at its own hour, never twice. Returns what it rebuilt. */
function svcMoveRebuild_(fn) {
  var drop = function (h) { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === h) ScriptApp.deleteTrigger(t); }); };
  switch (fn) {
    case 'dailyServiceFollowUp': installTriggers_(); return 'the 8am follow-up (reviews, birthdays, chases, the HELP 868 watch)';
    case 'transitionDigest':
      drop(fn); TRANSITION.DIGEST_HOURS.forEach(function (h) { ScriptApp.newTrigger('transitionDigest').timeBased().inTimezone(tTz_()).atHour(h).everyDays(1).create(); });
      return 'the digest at ' + TRANSITION.DIGEST_HOURS.join(' and ') + ':00';
    case 'transitionInbox': drop(fn); ScriptApp.newTrigger(fn).timeBased().everyMinutes(5).create(); return 'the replies, every five minutes';
    case 'transitionReceipts': drop(fn); ScriptApp.newTrigger(fn).timeBased().everyMinutes(5).create(); return 'the receipts and the desk, every five minutes';
    case 'transitionWeekly': drop(fn); tWeeklyTrigger_(); return 'the Monday report';
    case 'transitionBuildClientBook': drop(fn); tBookTrigger_(); return 'the Client Book\'s morning build';
    case 'transitionSendBatch': tSendTrigger_(); return 'the letters\' send';
    case 'transitionFindings': drop(fn); ScriptApp.newTrigger(fn).timeBased().everyDays(1).atHour(T_FIND.HOUR).inTimezone(tTz_()).create(); return 'the daily findings';
    case 'lettersAttachTick': drop(fn); ScriptApp.newTrigger(fn).timeBased().everyMinutes(LETTERS.EVERY_MIN).create(); return 'the letters attach, every ' + LETTERS.EVERY_MIN + ' minutes';
  }
  throw new Error('no installer known for it');
}

function svcMoveFind_() {
  var store = svcMoveProps_(), id = svcMoveId_(store.getProperty('MOVE_SHEET_ID'));
  var pick = function (f) { return f.getSheetByName(SERVICE_MOVE.TAB) || f.getSheets()[0]; };
  if (id) {
    try { var f = SpreadsheetApp.openById(id); return { sh: pick(f), fileId: id }; }
    catch (e) { return { err: 'The sheet in MOVE_SHEET_ID could not be opened (' + String(e && e.message || e).slice(0, 120) + '): check the ID, and that it is shared with this account.' }; }
  }
  try {
    /* a sheet shared by another account is found by a search; getFilesByName is the fallback */
    var it, best = null;
    try { it = DriveApp.searchFiles('title = "' + SERVICE_MOVE.FILE.replace(/"/g, '\\"') + '" and trashed = false'); } catch (e) { it = DriveApp.getFilesByName(SERVICE_MOVE.FILE); }
    while (it.hasNext()) { var x = it.next(); if (x.isTrashed()) continue; if (!best || x.getDateCreated() > best.getDateCreated()) best = x; }
    if (best) { var b = SpreadsheetApp.openById(best.getId()); return { sh: pick(b), fileId: best.getId() }; }
  } catch (e) {}
  /* the fallback: the hidden tab the copy carried */
  try { var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss && ss.getSheetByName(SERVICE_MOVE.TAB); if (sh && sh.getLastRow() >= 2) return { sh: sh, ss: ss }; } catch (e) {}
  return null;
}
function svcMoveRead_(sh) {
  if (!sh || sh.getLastRow() < 2) return null;
  var v = sh.getRange(1, 1, sh.getLastRow(), 3).getValues(), out = { meta: {}, props: {}, jobs: [] };
  v.slice(1).forEach(function (r) {
    var kind = String(r[0] || ''), key = String(r[1] || ''), val = String(r[2] == null ? '' : r[2]).replace(/^v:/, '');
    if (!key) return;
    if (kind === 'meta') out.meta[key] = val; else if (kind === 'prop') out.props[key] = val; else if (kind === 'job' && out.jobs.indexOf(key) < 0) out.jobs.push(key);
  });
  return out.meta.version ? out : null;
}
/** The settings held the secrets. The new owner is only an editor of the sheet, so it empties it; the forward bins it. */
function svcMoveForget_(found) {
  try { svcMoveProps_().deleteProperty('MOVE_SHEET_ID'); } catch (e) {}
  if (found && found.fileId) {
    try { SpreadsheetApp.openById(found.fileId).getSheets().forEach(function (sh) { sh.clear(); }); return 'The settings sheet, which held the secrets, is emptied. serviceMoveForward in the old project bins it.'; }
    catch (e) { return 'The settings sheet could not be emptied: delete "' + SERVICE_MOVE.FILE + '" from the old account\'s Drive.'; }
  }
  try { if (found && found.ss && found.sh) { found.ss.deleteSheet(found.sh); return 'The "' + SERVICE_MOVE.TAB + '" tab, which held the settings, is deleted from this copy.'; } }
  catch (e) { return 'Delete the hidden "' + SERVICE_MOVE.TAB + '" tab from this sheet by hand: it holds the settings.'; }
  return '';
}

function serviceMoveCheck() {
  var named = svcMoveNamed_(svcMoveProps_().getProperties()), bad = [];
  named.forEach(function (x) { if (!svcMoveOpens_(x[0], x[1])) bad.push(x[2]); });
  return svcMoveSay_(bad.length ? 'Still cannot open: ' + bad.join('; ') + '.' : 'Every sheet and folder the project names opens (' + named.length + ').');
}

/* ───────── 4. the old project: hand everything on ───────── */

function serviceMoveForward(url) {
  var to = String(url || svcMoveProps_().getProperty('MOVE_TO_URL') || '').trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,}\/exec$/.test(to)) {
    return svcMoveSay_('First add the Script property MOVE_TO_URL (Project Settings → Script properties) with the new project\'s /exec address, then run serviceMoveForward again.');
  }
  try { if (to === ScriptApp.getService().getUrl()) return svcMoveSay_('That is this project\'s own address. Use the one the new project\'s deployment gave.'); } catch (e) {}
  var store = svcMoveProps_();
  var ping = '';
  try {
    var r = UrlFetchApp.fetch(to + '?action=ping', { followRedirects: true, muteHttpExceptions: true });
    var j = JSON.parse(r.getContentText() || '{}');
    if (!j.ok || j.service !== 'Service Questionnaire') return svcMoveSay_('That address did not answer as the Service Questionnaire. Nothing was changed.');
    ping = j.movedIn ? ' It answers, and says it was moved in on ' + String(j.movedIn).slice(0, 10) + '.' : ' It answers.';
  } catch (e) { return svcMoveSay_('That address could not be reached (' + String(e && e.message || e).slice(0, 120) + '). Nothing was changed.'); }
  store.setProperty('SVC_MOVED_TO', to);
  store.deleteProperty('SVC_MOVE_FROZEN');
  store.deleteProperty('MOVE_TO_URL');
  var id = String(store.getProperty('SVC_MOVE_FILE') || ''), binned = false;
  if (id) { binned = svcMoveBin_(id); if (binned) store.deleteProperty('SVC_MOVE_FILE'); }
  svcMoveBinFiles_();
  return svcMoveSay_('Forwarding.' + ping + ' From now on every call to this old address is handed to the new one, so a page still open or an old link keeps working. ' +
    (binned ? 'The settings sheet is emptied and in the bin. ' : '') + 'Check how many calls still arrive here with ?action=svc.moveStatus on the old address.\n\n' +
    'No Publish is needed for this step: the forward is a setting, and the live address already carries the code that reads it.');
}

/** If the move stops half way: bins the settings sheet and deletes the hidden tab, and so the secrets on them. */
function serviceMoveCleanUp() {
  var said = [], store = svcMoveProps_();
  var id = String(store.getProperty('SVC_MOVE_FILE') || '');
  var n = svcMoveBinFiles_() + (id && svcMoveBin_(id) ? 1 : 0);
  store.deleteProperty('SVC_MOVE_FILE');
  said.push(n ? 'The settings sheet is emptied and in the bin.' : 'There was no settings sheet in this account\'s Drive.');
  try { var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(SERVICE_MOVE.TAB); if (sh) { ss.deleteSheet(sh); said.push('The "' + SERVICE_MOVE.TAB + '" tab is deleted.'); } } catch (e) {}
  return svcMoveSay_(said.join(' '));
}
