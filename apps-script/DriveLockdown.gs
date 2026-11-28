/**
 * ============================================================
 *  DRIVE LOCKDOWN: no branch file open to "anyone with the link" (28 November 2026)
 *  Ricky Rampersad Branch · a project of its own, run once by the account that owns the files
 * ============================================================
 *
 *  Ricky, 28 Nov 2026: "want to ensure I don't have any data leaks". Found that evening in the personal Drive:
 *  the Branch Portfolio and the LOG & DELIVERY BOOK editable by anyone with the link, with their IDs in the public
 *  repository; about 80 signature images (client, advisor, manager) and a dozen more sheets readable by anyone with
 *  the link. No branch system needs a link to be open: every script opens its files as the account that owns or edits
 *  them. The one exception is KEEP below.
 *
 *  What it changes: only the "General access" of each file, from "Anyone with the link" to "Restricted". Every person
 *  the file is shared with by name keeps exactly what they had. Nothing is deleted, moved or renamed.
 *
 *  SET UP (signed in as the account that owns the files, the personal Gmail):
 *   1. script.google.com > New project. Name it "Drive Lockdown". Replace the code with this file. Save.
 *   2. Run lockdownReport. Allow it (Select all). It writes a sheet "Drive lockdown report" in your Drive listing
 *      every file open to anyone, and what will happen to it. Nothing is changed. Read it.
 *   3. Run lockdownApply. Each file not on KEEP is made Restricted. Run it again until it says nothing is left
 *      (it stops itself before Google's six-minute limit and carries on where it left off).
 *   4. Run lockdownReport once more: only the KEEP files should be listed.
 */
var LOCKDOWN = {
  /* files that must stay open to anyone with the link, and why */
  KEEP: {
    '1ussQe5wrQ7MSGAKcCMq5jpfjWBYqrZTKAZFsjNfvLxM': 'Branch Trading League — Live Prices: the market page reads it from the web (market/index.html)',
    '1lpOZD0hv31dyd9EtD_vrqEPg7Gm78AsUtwezXeCUe2o': 'Petty Cash Transactions: left open by the branch manager\'s decision (28 Nov 2026), anyone with the link can edit'
  },
  REPORT: 'Drive lockdown report',
  QUERY: "(visibility = 'anyoneWithLink' or visibility = 'anyoneCanFind') and 'me' in owners and trashed = false",
  BUDGET_MS: 4.5 * 60 * 1000
};

function lockdownFind_() {
  var out = [], it = DriveApp.searchFiles(LOCKDOWN.QUERY);
  while (it.hasNext()) {
    var f = it.next(), access = '', perm = '';
    try { access = String(f.getSharingAccess()); perm = String(f.getSharingPermission()); } catch (e) {}
    out.push({ f: f, id: f.getId(), name: f.getName(), type: String(f.getMimeType()).replace(/^application\/vnd\.google-apps\./, ''),
      access: access, perm: perm, keep: LOCKDOWN.KEEP[f.getId()] || '' });
  }
  var folders = DriveApp.searchFolders(LOCKDOWN.QUERY);
  while (folders.hasNext()) {
    var d = folders.next(), a2 = '', p2 = '';
    try { a2 = String(d.getSharingAccess()); p2 = String(d.getSharingPermission()); } catch (e) {}
    out.push({ f: d, id: d.getId(), name: d.getName(), type: 'folder', access: a2, perm: p2, keep: LOCKDOWN.KEEP[d.getId()] || '' });
  }
  return out;
}

/** Lists every file open to anyone, in a sheet. Changes nothing. */
function lockdownReport() {
  var list = lockdownFind_();
  var rows = [['Name', 'Type', 'Anyone can', 'Will become', 'Why kept', 'Link', 'ID']];
  list.sort(function (a, b) { return (a.type === 'png' || /image/.test(a.type)) - (b.type === 'png' || /image/.test(b.type)) || a.name.localeCompare(b.name); })
    .forEach(function (x) {
      rows.push([x.name, x.type, x.perm === 'EDIT' ? 'EDIT' : x.perm === 'COMMENT' ? 'comment' : 'view', x.keep ? 'kept open' : 'Restricted', x.keep,
        'https://drive.google.com/open?id=' + x.id, x.id]);
    });
  var ss = lockdownSheet_(), sh = ss.getSheets()[0];
  sh.clear();
  sh.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  sh.getRange(1, 1, 1, rows[0].length).setFontWeight('bold');
  sh.setFrozenRows(1);
  var edit = list.filter(function (x) { return x.perm === 'EDIT' && !x.keep; }).length;
  var msg = list.length + ' file(s) open to anyone with the link: ' + edit + ' of them EDITABLE by anyone. ' +
    list.filter(function (x) { return x.keep; }).length + ' kept open on purpose. The list is in "' + LOCKDOWN.REPORT + '": ' + ss.getUrl() +
    (list.length ? '\nNext: run lockdownApply.' : '\nNothing to do.');
  console.log(msg);
  return msg;
}

/** Makes every file on the list Restricted, except KEEP. People shared by name keep their access. Safe to run again. */
function lockdownApply() {
  var t0 = Date.now(), list = lockdownFind_(), done = 0, failed = [], left = 0;
  list.forEach(function (x) {
    if (x.keep) return;
    if (Date.now() - t0 > LOCKDOWN.BUDGET_MS) { left++; return; }
    try { x.f.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE); done++; }
    catch (e) { failed.push(x.name + ' (' + String(e && e.message || e).slice(0, 80) + ')'); }
  });
  var msg = 'Restricted: ' + done + '.' + (left ? ' Not reached yet: ' + left + ' — run lockdownApply again.' : '') +
    (failed.length ? '\nCould not change (do these by hand: Share > General access > Restricted): ' + failed.join('; ') : '') +
    (!left && !failed.length ? '\nDone. Run lockdownReport once more to confirm only the kept file(s) remain.' : '');
  console.log(msg);
  return msg;
}

function lockdownSheet_() {
  var it = DriveApp.getFilesByName(LOCKDOWN.REPORT);
  while (it.hasNext()) { var f = it.next(); if (!f.isTrashed()) return SpreadsheetApp.openById(f.getId()); }
  return SpreadsheetApp.create(LOCKDOWN.REPORT);
}
