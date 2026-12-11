/* ───────── Morning Loader: the four Snowflake reports, written straight into the Branch Portfolio ─────────
 *
 *  Ricky, 11 Dec 2026: "on mornings I have to log in Snowflake and update the SQL and download all 4 — the pendings, branch
 *  portfolio, opportunity and clawbacks — from my desktop and upload onto the Google Sheet."
 *
 *  The Mac does the Snowflake half (tools/morning-load/morning_load.py, signed in as Ricky, at 6:30 each weekday). This file
 *  is the Google half. It is its OWN Apps Script project, not a file added to the tracker or the Service Questionnaire, so a
 *  mistake here can never take a wall or HELP 868 down, and it uses no UrlFetch (the quota the KPI wall ran out of).
 *
 *  How a report lands, so nothing ever reads half a tab:
 *    begin   makes a hidden staging tab "~loading <final name>" and writes the header.
 *    rows    writes the rows in chunks of a few thousand at a time.
 *    end     renames the staging tab to its final name ("Branch Pendings 11.12.2026"), puts it beside the last tab of the same
 *            report, removes an earlier load of the same report on the same day, and keeps only KEEP loaded tabs per report.
 *    finish  writes one line per report on "Morning Load Log" and e-mails NOTIFY_TO when something failed or the data is old.
 *    status  what landed today, for the /branch-morning skill.
 *
 *  Tab names follow the rule every reader already uses: the report's prefix and the date, newest date wins
 *  (help868Tabs_, help868FindTab_, reportTabs_). Only tabs this loader made are ever removed: each carries developer metadata
 *  "rrb-loader". A tab Ricky uploaded by hand is never touched.
 *
 *  Script properties (Project Settings → Script properties):
 *    LOADER_KEY   a long random string (24+ characters). The Mac's config.json holds the same one. Nothing answers without it.
 *    BOOK_ID      the Branch Portfolio spreadsheet's id (the part of its address between /d/ and /edit).
 *    NOTIFY_TO    who is e-mailed when a morning load has a problem (blank: the account that owns this project).
 *    KEEP         loaded tabs kept per report, default 2 (today and the day before). The workbook is near Google's
 *                 10-million-cell limit when a 36,000-row portfolio is kept for many days.
 *
 *  Deploy: Deploy → New deployment → Web app, Execute as: Me, Who has access: Anyone. Copy the /exec address into the
 *  Mac's config.json. Later changes: Manage deployments → pencil → New version, so the address stays the same.
 */
var MLOAD = { META: 'rrb-loader', STAGE: '~loading ', LOG: 'Morning Load Log', KEEP: 2, MAX_CELLS: 9500000,
  LOG_HEAD: ['Run', 'Report', 'Tab', 'Rows', 'Columns', 'Data as of', 'Days old', 'Result', 'Note'] };

function doPost(e) {
  var out;
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    out = mlRoute_(body);
  } catch (err) {
    out = { ok: false, error: String(err && err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, loader: 'RRB morning loader', keySet: mlProp_('LOADER_KEY').length >= 24 }))
    .setMimeType(ContentService.MimeType.JSON);
}

function mlRoute_(b) {
  var key = mlProp_('LOADER_KEY');
  if (key.length < 24) return { ok: false, error: 'LOADER_KEY is not set (24 characters or more).' };
  if (String(b.key || '') !== key) return { ok: false, error: 'Not allowed.' };
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    switch (String(b.action || '')) {
      case 'begin':  return mlBegin_(b);
      case 'rows':   return mlRows_(b);
      case 'end':    return mlEnd_(b);
      case 'finish': return mlFinish_(b);
      case 'status': return mlStatus_();
      default:       return { ok: false, error: 'Unknown action.' };
    }
  } finally { lock.releaseLock(); }
}

/* ───────── small things ───────── */
function mlProp_(k) { try { return String(PropertiesService.getScriptProperties().getProperty(k) || '').trim(); } catch (e) { return ''; } }
function mlBook_() {
  var id = mlProp_('BOOK_ID'); if (!id) throw new Error('BOOK_ID is not set.');
  return SpreadsheetApp.openById(id);
}
function mlTz_() { return 'America/Port_of_Spain'; }
function mlKeep_() { var n = Number(mlProp_('KEEP')); return n >= 1 && n <= 10 ? Math.floor(n) : MLOAD.KEEP; }
/** The final tab name: the prefix, then the day as the branch writes it (11.12.2026). */
function mlName_(prefix, day) {
  var p = String(prefix || '').replace(/[\[\]\*\?\/\\:]/g, ' ').replace(/\s+/g, ' ').trim();
  var d = String(day || '').trim();
  if (!p) throw new Error('No prefix was sent.');
  if (!/^\d{1,2}\.\d{1,2}\.20\d{2}$/.test(d)) throw new Error('The day must read like 11.12.2026.');
  return (p + ' ' + d).slice(0, 99);
}
function mlIsLoaderTab_(sh) {
  try { return sh.getDeveloperMetadata().some(function (m) { return m.getKey() === MLOAD.META; }); } catch (e) { return false; }
}
/** The date in a tab's name as yyyy-MM-dd, day first as the branch writes it ("11.12.2026"), or '' if none. */
function mlTabDay_(name) {
  var n = String(name || ''), m = /(20\d{2})[-_. ]?(\d{2})[-_. ]?(\d{2})/.exec(n);
  if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = /(\d{1,2})[-_. \/](\d{1,2})[-_. \/](20\d{2})/.exec(n);
  return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : '';
}
function mlKeyOf_(prefix) { return String(prefix || '').toLowerCase().replace(/[^a-z]/g, ''); }
/** Every tab whose name starts with this prefix (letters only, so "Branch Portfolio - Updated" matches "Branch Portfolio"). */
function mlSameReport_(ss, prefix) {
  var key = mlKeyOf_(prefix);
  return ss.getSheets().filter(function (s) {
    var n = String(s.getName()); if (n.indexOf(MLOAD.STAGE) === 0) return false;
    return n.toLowerCase().replace(/[^a-z]/g, '').indexOf(key) === 0;
  });
}
function mlCells_(ss) { return ss.getSheets().reduce(function (t, s) { return t + s.getMaxRows() * s.getMaxColumns(); }, 0); }

/* ───────── begin, rows, end ───────── */
function mlBegin_(b) {
  var ss = mlBook_(), name = mlName_(b.prefix, b.day), head = [].concat(b.header || []).map(String);
  if (!head.length) throw new Error('No header was sent.');
  var rows = Math.max(1, Number(b.rows) || 1), need = (rows + 1) * head.length;
  if (mlCells_(ss) + need > MLOAD.MAX_CELLS)
    return { ok: false, error: 'The Branch Portfolio is close to Google\'s 10 million cell limit. Remove old tabs, or lower KEEP, before loading ' + name + '.' };
  var stageName = MLOAD.STAGE + name, old = ss.getSheetByName(stageName);
  if (old) ss.deleteSheet(old);   // a load that died half-way yesterday or this morning
  var sh = ss.insertSheet(stageName, ss.getSheets().length);
  sh.hideSheet();
  if (sh.getMaxColumns() < head.length) sh.insertColumnsAfter(sh.getMaxColumns(), head.length - sh.getMaxColumns());
  if (sh.getMaxColumns() > head.length) sh.deleteColumns(head.length + 1, sh.getMaxColumns() - head.length);
  if (sh.getMaxRows() < rows + 1) sh.insertRowsAfter(sh.getMaxRows(), rows + 1 - sh.getMaxRows());
  sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
  sh.setFrozenRows(1);
  return { ok: true, stage: stageName, name: name };
}

function mlRows_(b) {
  var ss = mlBook_(), sh = ss.getSheetByName(String(b.stage || ''));
  if (!sh || String(b.stage).indexOf(MLOAD.STAGE) !== 0) throw new Error('No staging tab ' + b.stage + '.');
  var rows = b.rows || [], at = Number(b.at) || 0;   // at = rows already written below the header
  if (!rows.length) return { ok: true, written: 0 };
  var w = sh.getMaxColumns();
  rows = rows.map(function (r) { r = [].concat(r); while (r.length < w) r.push(''); return r.slice(0, w); });
  var last = at + 1 + rows.length;
  if (sh.getMaxRows() < last) sh.insertRowsAfter(sh.getMaxRows(), last - sh.getMaxRows());
  /* Strings are set as if typed, as a downloaded CSV is when it is uploaded by hand: "2026-12-08" becomes a date and
     "1000797317" a number, so every reader sees what it saw before. */
  sh.getRange(at + 2, 1, rows.length, w).setValues(rows);
  return { ok: true, written: rows.length, through: at + rows.length };
}

function mlEnd_(b) {
  var ss = mlBook_(), name = mlName_(b.prefix, b.day), sh = ss.getSheetByName(MLOAD.STAGE + name);
  if (!sh) throw new Error('Nothing was staged for ' + name + '.');
  var want = Number(b.rows) || 0, got = Math.max(0, sh.getLastRow() - 1);
  if (want && got !== want) {
    ss.deleteSheet(sh);
    return { ok: false, error: name + ': ' + got + ' rows arrived of ' + want + '. The load was thrown away; yesterday\'s tab is still in place.' };
  }
  if (sh.getMaxRows() > got + 1) sh.deleteRows(got + 2, sh.getMaxRows() - got - 1);

  // Where it goes: just before the newest tab of the same report, so the workbook keeps its order.
  var same = mlSameReport_(ss, b.prefix), anchor = null;
  same.forEach(function (s) { if (!anchor || mlTabDay_(s.getName()) > mlTabDay_(anchor.getName())) anchor = s; });

  // A second load of the same report on the same day replaces the first (only if the loader made it).
  var clash = ss.getSheetByName(name), replaced = false, at = anchor ? anchor.getIndex() : 1;
  if (clash) {
    if (!mlIsLoaderTab_(clash)) { ss.deleteSheet(sh); return { ok: false, error: 'A tab called ' + name + ' was made by hand. It was left alone; rename it and run again.' }; }
    at = clash.getIndex();   // the replacement takes the earlier load's place
    ss.deleteSheet(clash); replaced = true;
  }
  sh.setName(name);
  sh.addDeveloperMetadata(MLOAD.META, Utilities.formatDate(new Date(), mlTz_(), "yyyy-MM-dd'T'HH:mm"));
  sh.showSheet();
  ss.setActiveSheet(sh);
  ss.moveActiveSheet(at);

  // Keep only KEEP loaded tabs of this report, newest first. Hand-made tabs are never removed.
  var keep = mlKeep_(), mine = mlSameReport_(ss, b.prefix).filter(mlIsLoaderTab_)
    .sort(function (x, y) { return mlTabDay_(y.getName()) < mlTabDay_(x.getName()) ? -1 : 1; }), removed = [];
  mine.slice(keep).forEach(function (s) { removed.push(s.getName()); ss.deleteSheet(s); });
  return { ok: true, tab: name, rows: got, columns: sh.getLastColumn(), replaced: replaced, removed: removed };
}

/* ───────── the log and the e-mail ───────── */
function mlFinish_(b) {
  var ss = mlBook_(), log = ss.getSheetByName(MLOAD.LOG);
  if (!log) { log = ss.insertSheet(MLOAD.LOG, ss.getSheets().length); log.appendRow(MLOAD.LOG_HEAD); log.setFrozenRows(1); log.getRange(1, 1, 1, MLOAD.LOG_HEAD.length).setFontWeight('bold'); }
  var run = Utilities.formatDate(new Date(), mlTz_(), 'yyyy-MM-dd HH:mm'), reports = [].concat(b.reports || []);
  reports.forEach(function (r) {
    log.appendRow([run, r.name || '', r.tab || '', r.rows || 0, r.columns || 0, r.asOf || '', r.daysOld === undefined ? '' : r.daysOld, r.ok ? 'Loaded' : 'FAILED', r.note || '']);
  });
  var bad = reports.filter(function (r) { return !r.ok || r.stale; });
  if (b.error) bad.push({ name: 'Sign-in', ok: false, note: b.error });
  var mailed = false;
  if (bad.length) {
    var to = mlProp_('NOTIFY_TO') || Session.getEffectiveUser().getEmail();
    var e = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var html = '<div style="font:14px/1.55 Arial,sans-serif"><p>Good morning,</p><p>This morning\'s Snowflake load needs a look before the walls, HELP 868 or the branch posts are relied on:</p><ul>' +
      bad.map(function (r) {
        return '<li><b>' + e(r.name) + '</b>: ' + (r.ok ? 'loaded, but the newest date in the data is ' + e(r.asOf) + ' (' + e(r.daysOld) + ' days old). Snowflake itself has not refreshed it.' : 'not loaded. ' + e(r.note)) + '</li>';
      }).join('') + '</ul><p>Everything else loaded. The full log is on the "' + MLOAD.LOG + '" tab.</p><p>Morning loader</p></div>';
    try { MailApp.sendEmail({ to: to, subject: 'Morning load: ' + bad.length + ' report' + (bad.length === 1 ? '' : 's') + ' to check', htmlBody: html }); mailed = true; } catch (err) {}
  }
  return { ok: true, logged: reports.length, mailed: mailed };
}

function mlStatus_() {
  var ss = mlBook_(), today = Utilities.formatDate(new Date(), mlTz_(), 'yyyy-MM-dd');
  var tabs = ss.getSheets().filter(mlIsLoaderTab_).map(function (s) {
    var meta = s.getDeveloperMetadata().filter(function (m) { return m.getKey() === MLOAD.META; })[0];
    return { tab: s.getName(), day: mlTabDay_(s.getName()), rows: Math.max(0, s.getLastRow() - 1), loadedAt: meta ? meta.getValue() : '' };
  }).sort(function (a, b) { return a.day < b.day ? 1 : -1; });
  var log = ss.getSheetByName(MLOAD.LOG), last = [];
  if (log && log.getLastRow() > 1) {
    var n = Math.min(12, log.getLastRow() - 1);
    last = log.getRange(log.getLastRow() - n + 1, 1, n, MLOAD.LOG_HEAD.length).getDisplayValues().map(function (r) {
      var o = {}; MLOAD.LOG_HEAD.forEach(function (h, i) { o[h] = r[i]; }); return o;
    });
  }
  return { ok: true, today: today, loadedToday: tabs.filter(function (t) { return t.day === today; }).length, tabs: tabs, log: last, cells: mlCells_(ss) };
}

/** From the editor, once, after setting the properties: proves the book opens and the key is set. */
function mlCheck() {
  var ss = mlBook_();
  console.log(JSON.stringify({ book: ss.getName(), tabs: ss.getSheets().length, cells: mlCells_(ss), keySet: mlProp_('LOADER_KEY').length >= 24, keep: mlKeep_() }));
}
