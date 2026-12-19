/* Test bench: runs the real GIRenewals.gs in a sandbox with Apps Script, the sheet, Salesforce and respond.io mocked.
   Nothing leaves this machine. Usage: node bench.js <GIRenewals.gs> <GroupClients.gs> <Transition.gs> */
const fs = require('fs'), vm = require('vm'), crypto = require('crypto');
const path = require('path'), AS = path.join(__dirname, '..', 'apps-script');
const [GIR, GCM, TR] = (process.argv.length > 4 ? process.argv.slice(2, 5) : ['GIRenewals.gs', 'GroupClients.gs', 'Transition.gs'].map(f => path.join(AS, f))).map(p => fs.readFileSync(p, 'utf8'));
function pick(src, names) { // copy named top-level functions out of a file
  return names.map(n => { const i = src.search(new RegExp('^function ' + n.replace(/\$/g, '\\$') + '\\(', 'm')); if (i < 0) throw new Error('no ' + n);
    let d = 0, j = src.indexOf('{', i); for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}') { d--; if (!d) break; } } return src.slice(i, j + 1); }).join('\n');
}
const TZ = 'America/Port_of_Spain';
function fmt(d, tz, f) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short' }).formatToParts(d).map(x => [x.type, x.value]));
  const mon = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(p.month) - 1];
  const H = Number(p.hour) % 24, h12 = H % 12 || 12, ap = H < 12 ? 'AM' : 'PM';
  if (f === 'yyyy-MM-dd') return `${p.year}-${p.month}-${p.day}`;
  if (f === 'H') return String(H); if (f === 'm') return String(Number(p.minute));
  if (f === 'u') return String(['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].indexOf(p.weekday) + 1);
  if (f === 'd MMM yyyy, h:mm a') return `${Number(p.day)} ${mon} ${p.year}, ${h12}:${p.minute} ${ap}`;
  return d.toISOString();
}
function makeSheetStore() {
  const sheets = {};
  function sheet(name) {
    const rows = []; // rows[r-1][c-1]
    const ensure = (r, c) => { while (rows.length < r) rows.push([]); rows.forEach(x => { while (x.length < c) x.push(''); }); };
    const api = {
      getLastRow: () => rows.length, getLastColumn: () => rows.reduce((m, r) => Math.max(m, r.length), 0),
      getRange: (r, c, nr = 1, nc = 1) => ({
        setValues: v => { ensure(r + nr - 1, c + nc - 1); v.forEach((row, i) => row.forEach((x, j) => { rows[r - 1 + i][c - 1 + j] = x; })); return { setFontWeight() {} }; },
        getValues: () => { ensure(r + nr - 1, c + nc - 1); return rows.slice(r - 1, r - 1 + nr).map(x => x.slice(c - 1, c - 1 + nc)); },
        setValue: x => { ensure(r, c); rows[r - 1][c - 1] = x; }, setFontWeight() { return this; }
      }),
      getDataRange: () => ({ getValues: () => rows.map(r => r.slice()) }),
      setFrozenRows() {}, _rows: rows
    };
    return api;
  }
  return { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = sheet(n)), _sheets: sheets };
}
function createWorld(opts = {}) {
  const props = Object.assign({ GIR_WA: 'on', RESPOND_TOKEN: 'test-token-not-real', GIR_WA_TEST: '+18685550000', GIR_RATE_SECRET: 'bench-secret' }, opts.props || {});
  const cache = {}, sent = [], mails = [], logs = [], sf = [];
  const ss = makeSheetStore();
  const ctx = {
    console, JSON, Math, Date, Object, String, Number, Array, RegExp, Error, isNaN, encodeURIComponent, decodeURIComponent, parseInt, parseFloat,
    Utilities: { formatDate: fmt, getUuid: () => crypto.randomUUID(),
      computeHmacSha256Signature: (v, k) => [...crypto.createHmac('sha256', k).update(v).digest()].map(b => b > 127 ? b - 256 : b) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); } }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Session: { getScriptTimeZone: () => TZ },
    UrlFetchApp: { fetch: (url, o) => { sent.push({ url, method: o.method, body: o.payload ? JSON.parse(o.payload) : null }); return { getResponseCode: () => 200, getContentText: () => '{}' }; } }
  };
  vm.createContext(ctx);
  vm.runInContext(pick(GCM, ['gcmText_', 'gcmYes_', 'gcmYmd_', 'gcmDays_', 'gcmDow_', 'gcmAddDays_', 'gcmRows_', 'gcmIn_', 'gcmEmailOk_', 'gcmWhen_', 'gcmId15_']) + '\n' +
    pick(TR, ['tDmy_', 'tEsc_']) + '\nvar T_MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];', ctx);
  vm.runInContext(GIR, ctx, { filename: 'GIRenewals.gs' });
  // the world outside the script
  const W = { today: opts.today || '2026-12-19', fixtures: opts.fixtures || [], soql: opts.soql || (() => []) };
  Object.assign(ctx, {
    gcmSS_: () => ss, tTz_: () => TZ, gcmToday_: () => W.today, svcSoqlLit_: s => String(s).replace(/'/g, "\\'"),
    tSfOn_: () => false, gcmQuery_: q => { sf.push(q); return W.soql(q); }, tSfSend_: (m, p, b) => { sf.push(m + ' ' + p); return { id: 'SFID' }; },
    gblWorkingDay_: ymd => ctx.gcmDow_(ymd) <= 5, gblCacheGet_: () => null, gblCachePut_() {},
    tTeam_: () => ({ people: [{ active: true, email: 'manager@branch.test', role: 'bm', name: 'Branch Manager' }] }), gcmIsBma_: () => false,
    girInternal_: (to, subject) => { mails.push(to + ' :: ' + subject); }, girMail_: (to, subject) => { mails.push('CLIENT ' + to + ' :: ' + subject); return true; },
    girClientNote_: (st, r, subject) => { mails.push('CLIENT NOTE :: ' + subject); return true; }, girFeed_: () => '', tLegal_: () => '',
    girMonthList_: ym => W.fixtures.filter(r => r.ren.slice(0, 7) === ym), girFind_: () => null,
    girHistory_: () => ({ years: [{ premium: 4200, paidOn: '2026-01-03', from: '2026-01-02', to: '2027-01-01' }], vehicles: [] }), girClaims_: () => []
  });
  const realLog = ctx.girLog_; ctx.girLog_ = function (key, r, step, by, detail) { logs.push(step + (detail ? ' · ' + detail : '')); };
  return { ctx, props, cache, sent, mails, logs, sf, ss, W,
    rows: () => ctx.girRows_('GI Renewals'), row: key => ctx.girState_()[key],
    clear() { sent.length = 0; mails.length = 0; logs.length = 0; } };
}
module.exports = { createWorld };
