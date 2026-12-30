/**
 * ============================================================================
 * THE RENEWAL DESK — general insurance renewals, from last year to delivery
 * ============================================================================
 * Asked for on 29 October 2026: "on next month renewals … when Pawan logs in and selects the month and year, he can
 * select the risks, motor, home, pl etc … so any person can help him, then it pulls up last year and guides the renewal
 * process … build a renewal letter based on intelligence and guidance … the task is always opened on the last year
 * renewal … client … approves the cover seeing also the history since inception … comments … channelled through the
 * chatter … once proceed to renew, a new transaction is created for the current year as well the risk created with the
 * confirmed values and an open task on the transaction to follow up, the email is sent to ggrenewals team and copy
 * support and the salessupport team … if they do not respond 2 days turnaround, you are to again follow up with the
 * trail and update the chatter, also a future event is created for a document delivery to pawan".
 * The branch manager's four decisions the same day:
 *   - never renew without the client's yes: five working days from the letter to answer, one reminder, then a call and he decides;
 *   - the branch manager or the Branch Manager's Assistant approves every letter, because its recommendations are advice;
 *   - the letter goes once Guardian General's notice gives the premium, and at least 21 days before the renewal;
 *   - the client signs in with a code to their e-mail, and a group sees its renewals on its own page as well.
 *
 * WHERE IT LIVES. This file is in the Service Questionnaire project, beside GroupClients.gs, whose gcm.* routes hand it
 * the gcm.ren* actions (so Service.gs needs no paste). The staff desk is /renewaldesk/, the client's page /myrenewal/,
 * and a group's own page carries a Renewals tab. Salesforce is the record: last year's cover terms (Risk_Details__c)
 * and billing records (TRANSACTIONS__c) are read live. The desk's own workings (the notice read, the letter, the
 * approvals, the client's answer, the instruction, the chases) are one row a renewal on the GI Renewals tab of the
 * group sheet, and every step is a row on the GI Renewal Log.
 *
 * TEST MODE until girGoLive(): the letter, the client's reminders and the instruction to Guardian General go to the
 * person who pressed and to the test inbox, marked TEST. Salesforce is written only on a person's Proceed press, and in
 * test mode only when they tick that the renewal is really going ahead.
 */

/* The reconciliation. SLACK is what counts as the same figure: Guardian General round to the
   cent and we hold the same, so a dollar is generous and still catches a real difference. */
var GIR_RECON = { SLACK: 1 };
/* The government premium tax. Guardian General's notice prints its premiums BEFORE tax and adds
   the tax once at the foot; Risk_Details__c carries both (Premium_01_Cover_01__c before tax,
   Total_Premiums_Gov_t_Inclusive__c with it), and every other figure in this product — the
   history, last year's premium, the letter, the premium-rise insight — is the inclusive one.
   RATE is only a fallback: girread apportions the notice's OWN stated tax across the items, so
   a change in the tax follows from the notice itself. This copy exists because the reader runs
   in the browser and this file runs in Apps Script; keep the two in step. */
var GIR_TAX = { RATE: 0.06 };
/** A tax-inclusive figure from a tax-exclusive one, for a notice read before girread gave each item its own. */
function girIncl_(ex, notice) {
  var v = girNum_(ex);
  if (!v) return 0;
  var rate = notice && notice.taxRate ? Number(notice.taxRate) : GIR_TAX.RATE;
  if (!(rate >= 0) || rate > 0.5) rate = GIR_TAX.RATE;
  return girR_(v * (1 + rate));
}
var GIR = {
  TAB: 'GI Renewals',
  LOG: 'GI Renewal Log',
  LIVE_PROP: 'GIR_LIVE',                       // set by girGoLive(); until then client and Guardian General mail is TEST
  TEST_TO_PROP: 'GIR_TEST_TO',                 // test copies also go here (comma-separated); default TEST_TO
  TEST_TO: ['Ricky.Rampersad@myguardiangroup.com'],
  /* Guardian General's renewal desks, as the branch addresses them: personal motor and home through CRMS SAL Support,
     commercial through CRMS Commercial, every renewal to CRMS Renewals. The GIR_GG_TO property (JSON) overrides. */
  GG_TO: { personal: ['CRMSRenewals@myguardiangroup.com', 'CRMSSALSupport@myguardiangroup.com'],
           commercial: ['CRMSRenewals@myguardiangroup.com', 'CRMSCommercial@myguardiangroup.com'] },
  CC: ['support@rickyrampersadbranch.com', 'rickyrampersadsalessupport@myguardiangroup.com'],
  CHASE_WD: 2,                                 // no reply from Guardian General in two working days: follow up with the trail
  CHASE_MAX: 4,                                // after this many, the branch manager is told
  /* TIMING (3 December 2026, the branch manager: "10 days before renewals, things actually go ... 10 days, 5 days, and
     the day on the renewal. And afterwards, the day after the renewal experience, a star rating"). Four touches:
       day -10  the letter (it must be approved by then);
       day -5   one reminder to the client, and a call task for the person who has the renewal if there is no answer;
       day 0    renewed: "your cover renews today" with what happens next; not answered: their cover ends today unless
                they say yes, and the approvers are told;
       day +1   a star rating of how we handled the renewal, for a renewal that went ahead.
     Until then: 14 days, a reminder after three working days and a call after five (2 Dec); before that 21 days.
     25 Dec 2026, on WhatsApp ("So 12, 7, and 5"): day -12 the first notice (no premium), day -7 one reminder that states
     the law, then day -5 as above; the letter still goes by day -10 once Guardian General's figures are approved. */
  LETTER_BY: 10,                               // the letter goes at least this many days before the renewal
  VALUE_DAYS: 45,                              // a value check is due from this many days before
  REMIND_AT: 5,                                // the one reminder, and the call task when there is no answer
  RATE_AFTER: 1,                               // the star rating goes this many days after the renewal
  RATE_UNTIL: 7,                               // and not later than this (a long weekend or a missed run)
  RATE_LOW: 3,                                 // this many stars or fewer: why is asked, the approvers are told and a task opens (6 Dec 2026)
  REMIND: [5],                                 // kept for anything still reading it
  CALL_AT: 5,                                  // a renewal still unanswered this close is late on the desk
  /* PAYING (2 December 2026: "a choice on payment whether online, we get the card details to put through if they are
     busy, come in at a location or we can collect a cheque"). A card number is NEVER taken in writing — not on the
     page, not on WhatsApp, not by e-mail: the card choice books a call and staff key it into the machine. */
  PAY: {
    ONLINE: 'https://www.myggonline.app/',
    HOWS: ['online', 'card', 'location', 'cheque', 'transfer', 'cash'],   // cash: collected like a cheque (30 Dec 2026)   // transfer: a bank transfer, the policy number as the reference (19 Dec 2026)
    LOCATIONS: ['Our branch, Chaguanas', 'Chaguanas Service Centre', 'Port of Spain Service Centre', 'St Augustine Service Centre', 'San Fernando Service Centre', 'Head Office, Westmoorings'],
    SLOTS: ['morning', 'afternoon'],
    CHASE_WD: 3                                // no payment this many working days after their choice: a task to follow up
  },
  SUGGEST_PCT: 10,                             // a comprehensive vehicle's proposed value: last year's less this much
  PERMIT_SOON: 90,                             // a driver's permit expiring within this many days is reminded on the renewal
  DELIVER: 'Pawan',                            // the first name of the Salesforce user the delivery appointment goes to (GIR_DELIVERY overrides)
  DESK: 'https://rickyrampersadbranch.com/renewaldesk/',
  SITE: 'https://rickyrampersadbranch.com/myrenewal/',
  LOGO: 'https://rickyrampersadbranch.com/logo-mark.png',
  CODE_TRIES: 5,                               // wrong codes before the e-mail must ask for a new one
  CODE_MIN: 15,                                // a code is good for this many minutes
  SESSION_S: 21600,                            // a client's sign-in lasts six hours
  BRANCH_TELS: '(868) 226-6461, 226-6464 or 226-6465',
  DIRECT_TEL: '(868) 226-MYGG (226-6944)',
  TAX: 0.06
};
var GIR_HEAD = {
  'GI Renewals': ['Key', 'Policy', 'Line', 'Client', 'Account', 'Contact', 'E-mail', 'Renewal', 'Stage', 'Holder', 'Holder e-mail',
    'Last trans', 'Notice', 'Values', 'Letter', 'Submitted by', 'Approved by', 'Approved at', 'Sent at', 'Sent to', 'Test', 'Task',
    'Client view', 'Client answer', 'Reminders', 'Proceed by', 'Proceed at', 'GG to', 'GG subject', 'GG sent at', 'GG mail',
    'New trans', 'New risks', 'Follow task', 'Event', 'Chases', 'GG reply', 'Delivered', 'Paid', 'Outcome', 'Updated', 'Req task', 'Recon', 'Rating', 'Late', 'Premium', 'Closed', 'TP only', 'Extras', 'TP limits'],
  'GI Renewal Log': ['When', 'Key', 'Policy', 'Client', 'Step', 'By', 'Detail']
};
/* The lines, in the order the desk shows them. pre: the policy number's middle letters; rt: Salesforce's cover-term
   record type; trt: its billing record type; personal: which Guardian General desk. */
var GIR_LINES = {
  motor:     { label: 'Motor', noun: 'vehicle',                  rt: 'Motor',                trt: 'T-MOTOR', pre: /^(APG|APC|APU|AOG|ACF|APF|AST|ACC|AMC|AMP|APM)$/, personal: true },
  home:      { label: 'Home', noun: 'home',                   rt: 'Property',             trt: 'T-PROPERTY', pre: /^(FHO|FHC)$/, personal: true },
  property:  { label: 'Commercial property', noun: 'business property',    rt: 'Property',             trt: 'T-PROPERTY', pre: /^(FAR|FCP|FBP|FSB)$/ },
  liability: { label: 'Liability', noun: 'liability cover',              rt: 'Public Liability',     trt: 'T - PUBLIC LIABILITY', pre: /^(CPL|CLC|CPI|CEO|CGL)$/ },
  wc:        { label: 'Workers’ compensation', noun: 'workers’ compensation cover',  rt: 'Workers Compensation', trt: 'T- WORKMEN COMPENSATION & EMP. LIABILITY', pre: /^(CEL|CWC)$/ },
  machinery: { label: 'Machinery and plant', noun: 'machinery and plant',    rt: 'Machinery',            trt: 'T-MACHINERY', pre: /^(FSP|EAR|CAR|EMB|EEI)$/ },
  bond:      { label: 'Bond', noun: 'bond',                   rt: 'Bond',                 trt: 'Bond', pre: /^(BON|BND)$/ },
  marine:    { label: 'Marine', noun: 'marine cover',                 rt: 'MARINE',               trt: 'T - MARINE', pre: /^(MCA|MAR|MCG|MHL)$/ }
};
var GIR_LINE_ORDER = ['motor', 'home', 'property', 'liability', 'wc', 'machinery', 'bond', 'marine'];
/* Where a renewal stands, in order. */
var GIR_STAGES = {
  due:       { n: 1, label: 'Due' },
  notice:    { n: 2, label: 'Notice in' },
  drafted:   { n: 3, label: 'Letter drafted' },
  approval:  { n: 4, label: 'Waiting for approval' },
  sent:      { n: 5, label: 'Letter sent' },
  changes:   { n: 6, label: 'Client asked for changes' },
  approved:  { n: 7, label: 'Client approved' },
  instructed:{ n: 8, label: 'With Guardian General' },
  confirmed: { n: 9, label: 'Documents ready' },
  delivered: { n: 10, label: 'Delivered' },
  done:      { n: 11, label: 'Renewed and paid' },
  renewed:   { n: 11, label: 'Renewed in Salesforce' },
  lost:      { n: 12, label: 'Not renewing' }
};
var GIR_RISK_FIELDS = ['Id', 'Name', 'RecordTypeId', 'RecordType.Name', 'Policy__c', 'Vehicle__c', 'Vehicle_Make__c', 'Model__c', 'Year_of_Manufacture__c',
  'Engine__c', 'Chassis__c', 'CC__c', 'Cover1__c', 'Total_Cover__c', 'NCD__c', 'Windscreen__c', 'Asignee__c', 'Vehicle_Status__c',
  'Motor_Vehicle_Coverage_Type__c', 'Property_Coverage_Type__c', 'Property_Type__c', 'Risk_Location__c', 'Occupancy__c',
  'Stock__c', 'Improvement_Betterment__c', 'Plant_Equipment_Machinery__c', 'General_Contents__c', 'Electronic_Equipment__c',
  'Category_1__c', 'Category_2__c', 'Category_3__c', 'Category_4__c', 'Category_1_Value__c', 'Category_2_Value__c', 'Category_3_Value__c', 'Category_4_Value__c',
  'Make_Model_Category_1__c', 'Make_Model_Category_2__c', 'Make_Model_Category_3__c', 'Make_Model_Category_4__c', 'Serial_1__c', 'Serial_2__c', 'Serial_3__c', 'Serial_4__c',
  'Premium_01_Cover_01__c', 'Total_Premiums_Gov_t_Inclusive__c', 'Carrier__c', 'From__c', 'To__c', 'Next_Renewal_Date__c', 'Risk_Classification__c',
  'TRANSACTIONS__c', 'TRANSACTIONS__r.Name', 'TRANSACTIONS__r.Renewal_Date__c', 'CreatedDate', 'Client_Portfolio_Look_Up__c', 'Insured__c', 'Insured__r.Name', 'Insured__r.FirstName', 'Insured__r.Email', 'Insured__r.MobilePhone',
  'Client_Portfolio_Look_Up__r.Account__c', 'Client_Portfolio_Look_Up__r.Account__r.Name', 'Client_Portfolio_Look_Up__r.Account__r.RecordType.Name',
  'Client_Portfolio_Look_Up__r.Account__r.OwnerId', 'Client_Portfolio_Look_Up__r.Account__r.Owner.Name', 'Client_Portfolio_Look_Up__r.Account__r.Owner.Email',
  'Client_Portfolio_Look_Up__r.Account__r.Owner.IsActive', 'Client_Portfolio_Look_Up__r.Contact__c', 'Client_Portfolio_Look_Up__r.Contact__r.Name',
  'Client_Portfolio_Look_Up__r.Contact__r.FirstName', 'Client_Portfolio_Look_Up__r.Contact__r.Email', 'Client_Portfolio_Look_Up__r.Contact__r.MobilePhone',
  'Client_Portfolio_Look_Up__r.Contact__r.DP__c', 'Client_Portfolio_Look_Up__r.Contact__r.Driver_s_Permit_Expiry__c', 'Insured__r.DP__c', 'Insured__r.Driver_s_Permit_Expiry__c'];
/* The fields a new term copies from last year's, as they were. */
var GIR_COPY = ['Vehicle__c', 'Vehicle_Make__c', 'Model__c', 'Year_of_Manufacture__c', 'Engine__c', 'Chassis__c', 'CC__c', 'Windscreen__c', 'Asignee__c',
  'Motor_Vehicle_Coverage_Type__c', 'Property_Coverage_Type__c', 'Property_Type__c', 'Risk_Location__c', 'Occupancy__c',
  'Stock__c', 'Improvement_Betterment__c', 'Plant_Equipment_Machinery__c', 'General_Contents__c', 'Electronic_Equipment__c',
  'Category_1__c', 'Category_2__c', 'Category_3__c', 'Category_4__c', 'Category_1_Value__c', 'Category_2_Value__c', 'Category_3_Value__c', 'Category_4_Value__c',
  'Make_Model_Category_1__c', 'Make_Model_Category_2__c', 'Make_Model_Category_3__c', 'Make_Model_Category_4__c', 'Serial_1__c', 'Serial_2__c', 'Serial_3__c', 'Serial_4__c', 'Cover1__c'];

/* ── small helpers ─────────────────────────────────────────────────────────────────────── */
function girJ_(x, fb) { try { var v = JSON.parse(gcmText_(x) || 'null'); return v === null ? fb : v; } catch (e) { return fb; } }
function girNum_(x) { var n = Number(String(x === null || x === undefined ? '' : x).replace(/[^0-9.\-]/g, '')); return isNaN(n) ? 0 : n; }
function girR_(x) { return Math.round((Number(x) || 0) * 100) / 100; }
function girMoney_(x) { var v = girR_(x); return 'TT$' + v.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function girWhole_(x) { return 'TT$' + Math.round(Number(x) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function girPolKey_(p) { var m = /([A-Z]{2})\s*([A-Z]{3})\s*0*(\d+)/i.exec(String(p || '')); return m ? (m[1] + m[2] + m[3]).toUpperCase() : String(p || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function girPolShow_(p) { var m = /([A-Z]{2})\s*([A-Z]{3})\s*(\d+)/i.exec(String(p || '')); return m ? (m[1] + ' ' + m[2] + ' ' + m[3]).toUpperCase() : String(p || '').trim(); }
function girPolPre_(p) { var m = /[A-Z]{2}\s*([A-Z]{3})\s*\d/i.exec(String(p || '')); return m ? m[1].toUpperCase() : ''; }
function girDigits_(p) { var m = /([A-Z]{2})\s*([A-Z]{3})\s*0*(\d+)/i.exec(String(p || '')); return m ? m[3] : ''; }
function girAddYears_(ymd, n) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd || ''); if (!m) return ''; var d = new Date(Date.UTC(+m[1] + n, +m[2] - 1, +m[3])); return d.toISOString().slice(0, 10); }
function girMdy_(ymd) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd || ''); return m ? Number(m[2]) + '/' + Number(m[3]) + '/' + m[1] : ''; }
function girTitle_(s) { s = String(s || '').trim(); return s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s'&(-])([a-z])/g, function (m, p, c) { return p + c.toUpperCase(); }).replace(/\b(Ltd|Hh)\b/g, function (w) { return w === 'Hh' ? 'Household' : 'Ltd'; }) : s; }
/** The client as a person reads it: a household account "SMITH, JANE HH" is "Jane Smith"; a company keeps its name. */
function girClientName_(acct, rt, contactName) {
  var a = String(acct || '').trim();
  if (/\s+HH$/i.test(a) || /household/i.test(String(rt || ''))) {
    var b = a.replace(/\s+HH$/i, ''), m = /^([^,]+),\s*(.+)$/.exec(b);
    return girTitle_(m ? m[2] + ' ' + m[1] : b) || girTitle_(contactName);
  }
  return girTitle_(a) || girTitle_(contactName);
}
function girFirst_(s) { return String(s || '').trim().split(/\s+/)[0] || ''; }
function girStage_(k) { return GIR_STAGES[k] || GIR_STAGES.due; }
function girLive_() { try { return String(PropertiesService.getScriptProperties().getProperty(GIR.LIVE_PROP) || '') === 'on'; } catch (e) { return false; } }
function girTestTo_(who, more) {
  var extra = [];
  try { extra = String(PropertiesService.getScriptProperties().getProperty(GIR.TEST_TO_PROP) || '').split(/[,;\s]+/).filter(String); } catch (e) {}
  var list = [String(who && who.email || '')].concat(more || [], extra.length ? extra : GIR.TEST_TO), seen = {}, out = [];
  list.forEach(function (a) { a = String(a || '').trim(); var k = a.toLowerCase(); if (a && !seen[k] && /@/.test(a)) { seen[k] = 1; out.push(a); } });
  return out;
}
/** Every address a letter went to: one in live mode, the list a test letter went to in test mode. */
function girSentTo_(st) { return gcmText_(st && st['Sent to']).split(/[,;\s]+/).filter(function (a) { return /@/.test(a); }); }
function girWorking_(ymd) { return typeof gblWorkingDay_ === 'function' ? gblWorkingDay_(ymd) : gcmDow_(ymd) <= 5; }
function girNextWorking_(ymd) { var d = gcmAddDays_(ymd, 1); while (!girWorking_(d)) d = gcmAddDays_(d, 1); return d; }
function girPrevWorking_(ymd) { var d = gcmAddDays_(ymd, -1); while (!girWorking_(d)) d = gcmAddDays_(d, -1); return d; }
function girAddWorking_(ymd, n) { var d = ymd; for (var i = 0; i < n; i++) d = girNextWorking_(d); return d; }
/** Working days after a, up to and including b. */
function girWdBetween_(a, b) { if (!a || !b || b <= a) return 0; var n = 0, d = a; while (d < b) { d = gcmAddDays_(d, 1); if (girWorking_(d)) n++; } return n; }
function girMonthOk_(ym) { return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(ym || '')); }
function girMonthEnd_(ym) { var m = /^(\d{4})-(\d{2})$/.exec(ym); var d = new Date(Date.UTC(+m[1], +m[2], 0)); return d.toISOString().slice(0, 10); }
function girMonthLabel_(ym) { var m = /^(\d{4})-(\d{2})$/.exec(ym || ''); return m ? GIR_MONTHS[Number(m[2]) - 1] + ' ' + m[1] : ym; }
var GIR_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function girEsc_(s) { return tEsc_(s); }
function girJsonOf_(text) {
  var t = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  var a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b < a) return null;
  try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; }
}

/* ── the desk's own tabs ───────────────────────────────────────────────────────────────── */
function girSheet_(name) {
  var ss = gcmSS_(), sh = ss.getSheetByName(name), head = GIR_HEAD[name];
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    sh.setFrozenRows(1);
  } else if (sh.getLastColumn() < head.length) {
    var have = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(function (h) { return String(h).trim(); });
    if (have.every(function (h, i) { return !h || h === head[i]; })) sh.getRange(1, have.length + 1, 1, head.length - have.length).setValues([head.slice(have.length)]).setFontWeight('bold');
  }
  return sh;
}
function girRows_(name) { return gcmSS_().getSheetByName(name) ? gcmRows_(name) : []; }
/** Every renewal the desk has worked, by key. */
function girState_() {
  var out = {};
  girRows_(GIR.TAB).forEach(function (r) { var k = gcmText_(r.Key); if (k) out[k] = r; });
  return out;
}
function girCell_(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'object' && !(v instanceof Date)) { var s = JSON.stringify(v); return s.length > 49000 ? s.slice(0, 49000) : s; }
  if (typeof v === 'string' && v.length > 49000) return v.slice(0, 49000);
  return v;
}
/** Write fields onto a renewal's row, making it the first time. Whole rows never move: the row is found by its key. */
function girSave_(key, patch) {
  var sh = girSheet_(GIR.TAB), head = GIR_HEAD[GIR.TAB], rows = girRows_(GIR.TAB), at = 0;
  rows.forEach(function (r) { if (gcmText_(r.Key) === key) at = r._n; });
  patch = Object.assign({}, patch, { Key: key, Updated: new Date() });
  if (!at) {
    at = sh.getLastRow() + 1;
    sh.getRange(at, 1, 1, head.length).setValues([head.map(function (h) { return girCell_(patch[h]); })]);
    return;
  }
  head.forEach(function (h, i) { if (Object.prototype.hasOwnProperty.call(patch, h)) sh.getRange(at, i + 1).setValue(girCell_(patch[h])); });
}
function girLog_(key, r, step, by, detail) {
  try {
    var sh = girSheet_(GIR.LOG), head = GIR_HEAD[GIR.LOG];
    var row = { When: new Date(), Key: key, Policy: r ? r.policy || gcmText_(r.Policy) : '', Client: r ? r.client || gcmText_(r.Client) : '', Step: step, By: by || 'the desk', Detail: String(detail || '').slice(0, 2000) };
    sh.getRange(sh.getLastRow() + 1, 1, 1, head.length).setValues([head.map(function (h) { return girCell_(row[h]); })]);
  } catch (e) {}
}

/* ── the month's renewals, from Salesforce ─────────────────────────────────────────────── */
/** Which line a cover term is: by its policy number's letters when they are known, else by its record type. */
function girLineOf_(rt, policy, propType, acctRt) {
  var pre = girPolPre_(policy);
  for (var i = 0; i < GIR_LINE_ORDER.length; i++) { var k = GIR_LINE_ORDER[i]; if (pre && GIR_LINES[k].pre.test(pre)) return k; }
  rt = String(rt || '');
  if (/^Motor$/i.test(rt)) return 'motor';
  if (/^Property$/i.test(rt)) return /private/i.test(propType || '') || /household/i.test(acctRt || '') ? 'home' : 'property';
  if (/Public Liability/i.test(rt)) return 'liability';
  if (/Workers/i.test(rt)) return 'wc';
  if (/Machinery/i.test(rt)) return 'machinery';
  if (/^Bond$/i.test(rt)) return 'bond';
  if (/MARINE/i.test(rt)) return 'marine';
  return '';
}
/** When a term renews: the day after its cover ends (Salesforce's Next Renewal Date when it is within three days of the end,
 *  as the tracker reads it), or a year after it began when the end date was never entered. */
function girRenOf_(r) {
  if (r.To__c) {
    var nx = gcmYmd_(r.Next_Renewal_Date__c);
    return nx && nx >= r.To__c && gcmDays_(r.To__c, nx) <= 3 ? nx : gcmAddDays_(r.To__c, 1);
  }
  return r.From__c ? girAddYears_(r.From__c, 1) : '';
}
function girPath_(o, path) { return path.split('.').reduce(function (v, k) { return v && typeof v === 'object' ? v[k] : undefined; }, o); }
/** One cover term as the desk reads it. */
function girItem_(r) {
  var g = function (p) { var v = girPath_(r, p); return v === undefined || v === null ? '' : v; };
  var cats = [1, 2, 3, 4].map(function (i) { return { cat: g('Category_' + i + '__c'), model: g('Make_Model_Category_' + i + '__c'), serial: g('Serial_' + i + '__c'), value: girNum_(g('Category_' + i + '_Value__c')) }; })
    .filter(function (c) { return c.cat || c.model || c.value; });
  var sums = [['Stock', g('Stock__c')], ['Improvements and betterments', g('Improvement_Betterment__c')], ['Plant, machinery and equipment', g('Plant_Equipment_Machinery__c')],
    ['General contents', g('General_Contents__c')], ['Electronic equipment', g('Electronic_Equipment__c')]].filter(function (s) { return girNum_(s[1]) > 0; }).map(function (s) { return { label: s[0], value: girNum_(s[1]) }; });
  var vehicle = String(g('Vehicle__c')).trim();
  return { id: String(r.Id), name: g('Name'), rt: g('RecordType.Name'), rtId: g('RecordTypeId'), policy: girPolShow_(g('Policy__c')), vehicle: vehicle,
    make: g('Vehicle_Make__c'), model: g('Model__c'), year: g('Year_of_Manufacture__c') || '', engine: g('Engine__c'), chassis: g('Chassis__c'), cc: g('CC__c'),
    value: girNum_(g('Cover1__c')), cover: girNum_(g('Total_Cover__c')), ncd: g('NCD__c'), windscreen: girNum_(g('Windscreen__c')),
    assignee: /^(none|n\/a|-)?$/i.test(String(g('Asignee__c')).trim()) ? '' : String(g('Asignee__c')).trim(), status: g('Vehicle_Status__c'),
    coverage: g('Motor_Vehicle_Coverage_Type__c') || g('Property_Coverage_Type__c'), propType: g('Property_Type__c'), location: String(g('Risk_Location__c')).trim(), occupancy: g('Occupancy__c'),
    sums: sums, cats: cats, premium: girNum_(g('Premium_01_Cover_01__c')), total: girNum_(g('Total_Premiums_Gov_t_Inclusive__c')),
    carrier: g('Carrier__c'), from: gcmYmd_(g('From__c')), to: gcmYmd_(g('To__c')), ren: girRenOf_(r), noEnd: !g('To__c'), cls: g('Risk_Classification__c'),
    trans: g('TRANSACTIONS__c'), transName: g('TRANSACTIONS__r.Name'), transRen: gcmYmd_(g('TRANSACTIONS__r.Renewal_Date__c')), created: String(g('CreatedDate')),
    shell: g('Client_Portfolio_Look_Up__c'),
    account: g('Client_Portfolio_Look_Up__r.Account__c'), client: girClientName_(g('Client_Portfolio_Look_Up__r.Account__r.Name'), g('Client_Portfolio_Look_Up__r.Account__r.RecordType.Name'), g('Client_Portfolio_Look_Up__r.Contact__r.Name') || g('Insured__r.Name')), acctRt: g('Client_Portfolio_Look_Up__r.Account__r.RecordType.Name'),
    owner: { id: g('Client_Portfolio_Look_Up__r.Account__r.OwnerId'), name: g('Client_Portfolio_Look_Up__r.Account__r.Owner.Name'), email: String(g('Client_Portfolio_Look_Up__r.Account__r.Owner.Email')).toLowerCase(),
             active: g('Client_Portfolio_Look_Up__r.Account__r.Owner.IsActive') !== false },
    contact: { id: g('Client_Portfolio_Look_Up__r.Contact__c') || g('Insured__c'), name: g('Client_Portfolio_Look_Up__r.Contact__r.Name') || g('Insured__r.Name'),
               first: g('Client_Portfolio_Look_Up__r.Contact__r.FirstName') || g('Insured__r.FirstName'),
               email: String(g('Client_Portfolio_Look_Up__r.Contact__r.Email') || g('Insured__r.Email')).trim(),
               mobile: g('Client_Portfolio_Look_Up__r.Contact__r.MobilePhone') || g('Insured__r.MobilePhone'),
               dp: String(g('Client_Portfolio_Look_Up__r.Contact__r.DP__c') || g('Insured__r.DP__c') || '').trim(),
               dpExp: gcmYmd_(g('Client_Portfolio_Look_Up__r.Contact__r.Driver_s_Permit_Expiry__c') || g('Insured__r.Driver_s_Permit_Expiry__c')) } };
}
/** The cover terms renewing in a month (and those with no end date that began a year before it). */
function girMonthRisks_(ym) {
  var a = ym + '-01', z = girMonthEnd_(ym), types = GIR_LINE_ORDER.map(function (k) { return GIR_LINES[k].rt; }).filter(function (v, i, arr) { return arr.indexOf(v) === i; });
  var soql = 'SELECT ' + GIR_RISK_FIELDS.join(', ') + ' FROM Risk_Details__c WHERE RecordType.Name IN (' + gcmIn_(types) + ') AND ' +
    '((To__c >= ' + gcmAddDays_(a, -4) + ' AND To__c <= ' + z + ') OR (To__c = null AND From__c >= ' + gcmAddDays_(girAddYears_(a, -1), -4) + ' AND From__c <= ' + girAddYears_(z, -1) + '))';
  return gcmQuery_(soql).map(girItem_).filter(function (x) {
    return x.ren >= a && x.ren <= z && (!x.carrier || /guardian/i.test(x.carrier)) && !/sold|cancel|remov|inactive|deleted/i.test(String(x.status || ''));
  });
}
/** One renewal a policy and month: its items, last year's premium and cover, who the client is. */
function girBundle_(items, ym) {
  var by = {}, transKey = {};
  /* an item with no policy number joins the policy whose billing record it is on (a machine added to a plant policy and
     filed without the number), rather than reading as a renewal of its own; a billing record shared by two policies joins
     it to neither */
  items.slice().sort(function (a, b) { return (girPolKey_(a.policy) ? 0 : 1) - (girPolKey_(b.policy) ? 0 : 1); }).forEach(function (x) {
    var line = girLineOf_(x.rt, x.policy, x.propType, x.acctRt), joined = false;
    if (!line) return;
    var pk = girPolKey_(x.policy);
    var tk = x.trans ? transKey[gcmId15_(x.trans)] : null;
    if (!pk && tk && tk.length === 1) { pk = tk[0]; joined = true; }
    pk = pk || ('NOPOL-' + (x.shell || x.id));
    var key = pk + '|' + ym;
    var r = by[key] || (by[key] = { key: key, pk: pk, month: ym, policy: x.policy, line: line, lineLabel: GIR_LINES[line].label, items: [], trans: [], shells: [], ren: x.ren,
      client: x.client, account: x.account, acctRt: x.acctRt, owner: x.owner, contact: x.contact, noEnd: false, lastPremium: 0, lastCover: 0, assignees: [] });
    if (joined) { (r.noPol = r.noPol || []).push({ label: girIdent_(x) ? girIdent_(x).label : ([x.cats[0] && x.cats[0].model, x.make, x.model].filter(Boolean).join(' ') || 'An item'), trans: x.transName || '' }); }
    if (girPolKey_(x.policy) && x.trans) { var t15 = gcmId15_(x.trans); transKey[t15] = transKey[t15] || []; if (transKey[t15].indexOf(pk) < 0) transKey[t15].push(pk); }
    if (!r.policy && x.policy) r.policy = x.policy;
    if (x.ren < r.ren) r.ren = x.ren;
    if (!r.contact.email && x.contact.email) r.contact = x.contact;
    r.items.push(x);
    if (x.shell && r.shells.indexOf(x.shell) < 0) r.shells.push(x.shell);
    if (x.assignee && r.assignees.indexOf(x.assignee) < 0) r.assignees.push(x.assignee);
  });
  return Object.keys(by).map(function (k) {
    var r = by[k], d = girDedupe_(r.items);
    r.allIds = r.items.map(function (x) { return x.id; });
    r.items = d.keep;
    r.fixes = d.notes;
    r.items.forEach(function (x) {
      if (x.trans && r.trans.indexOf(x.trans) < 0) r.trans.push(x.trans);
      if (x.noEnd) r.noEnd = true;
      r.lastPremium = girR_(r.lastPremium + x.total);
      r.lastCover += x.cover || x.value || 0;
    });
    return r;
  });
}

/* ── one item, one term: Salesforce's double entries ───────────────────────────────────────
   Read on the real November 2026 renewals: the same vehicle entered twice for one term (one copy on last year's billing
   record), a mid-term change kept as a term of its own, and two different terms for one vehicle in one year. Each was
   counted, so last year's premium came out at twice or three times what was billed. Rows are merged only when they share
   an identity: a registration, a chassis, a serial, or an address with the same cover. Rows with none are never merged:
   four loaders that differ only by serial are four loaders, and four rows with nothing to tell them apart may be four
   people on a travel policy (the billing record then says four times the premium). Nothing in Salesforce is changed:
   each merge is named in the insights, so staff correct the record. */
var GIR_DUP = { MATCH_DAYS: 45, MID_MIN: 30, MID_END: 5, FULL: 300, OVERLAP: 180 };
function girIdent_(x) {
  var n = function (s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  if (n(x.vehicle)) return { k: 'v:' + n(x.vehicle), strong: true, label: String(x.vehicle).trim() };
  if (n(x.chassis)) return { k: 'c:' + n(x.chassis), strong: true, label: 'Chassis ' + String(x.chassis).trim() };
  var ser = (x.cats || []).map(function (c) { return n(c.serial); }).filter(String);
  if (ser.length) return { k: 's:' + ser.join('|'), strong: true, label: ((x.cats[0].model || x.cats[0].cat || 'Item') + ' (serial ' + x.cats[0].serial + ')').trim() };
  if (n(x.location)) return { k: 'l:' + n(x.location) + '|' + n(x.coverage) + '|' + n(x.propType) + '|' + Math.round(x.cover || x.value || 0), strong: false, label: String(x.location).trim().slice(0, 60) };
  return null;
}
/** Whether a term sits on the billing record of its own year (the record's renewal date within MATCH_DAYS of the term's start). */
function girTransOk_(x) { var d = x.from && x.transRen ? gcmDays_(x.from, x.transRen) : null; return d !== null && Math.abs(d) <= GIR_DUP.MATCH_DAYS; }
function girSpan_(x) { return x.from && x.to ? gcmDays_(x.from, x.to) : null; }
/** One row an item and term. Returns { keep, notes }: keep in the order given; notes say what was merged and why. */
function girDedupe_(items) {
  var groups = {}, notes = [], drop = {};
  items.forEach(function (x) { var id = girIdent_(x); if (!id) return; x._ident = id; (groups[id.k] = groups[id.k] || []).push(x); });
  var better = function (a, b) { return (girTransOk_(b) ? 1 : 0) - (girTransOk_(a) ? 1 : 0) || String(a.created || '').localeCompare(String(b.created || '')); };
  Object.keys(groups).forEach(function (k) {
    var g = groups[k], label = g[0]._ident.label;
    /* 1. the same term entered more than once */
    var same = {};
    g.forEach(function (x) { var b = (x.from || '') + '|' + (x.to || '') + '|' + Math.round(girNum_(x.total) * 100); (same[b] = same[b] || []).push(x); });
    Object.keys(same).forEach(function (b) {
      var s = same[b]; if (s.length < 2) return;
      s.sort(better);
      s.slice(1).forEach(function (x) { drop[x.id] = 1; });
      notes.push({ kind: 'dup', label: label, n: s.length, total: s[0].total, from: s[0].from, to: s[0].to, kept: s[0].transName || '',
        extra: s.slice(1).map(function (x) { return x.transName || ''; }).filter(function (v, i, a) { return v && v !== s[0].transName && a.indexOf(v) === i; }) });
    });
    var live = g.filter(function (x) { return !drop[x.id]; });
    /* 2. two different full terms for one vehicle in one year: the one on its own year's billing record wins */
    if (g[0]._ident.strong) {
      var full = live.filter(function (x) { var sp = girSpan_(x); return sp !== null && sp >= GIR_DUP.FULL; }).sort(function (a, b) { return String(a.from).localeCompare(String(b.from)); });
      var used = {};
      full.forEach(function (a, i) {
        if (used[a.id]) return;
        var cl = [a];
        full.slice(i + 1).forEach(function (b) {
          if (used[b.id]) return;
          var lo = a.from > b.from ? a.from : b.from, hi = a.to < b.to ? a.to : b.to, ov = gcmDays_(lo, hi);
          if (ov !== null && ov >= GIR_DUP.OVERLAP) cl.push(b);
        });
        if (cl.length < 2) return;
        cl.forEach(function (x) { used[x.id] = 1; });
        var ok = cl.filter(girTransOk_), pool = (ok.length ? ok : cl).slice().sort(better), win = pool[0];
        cl.forEach(function (x) { if (x !== win) drop[x.id] = 1; });
        notes.push({ kind: ok.length === 1 ? 'wrong' : 'conflict', label: label, kept: { total: win.total, from: win.from, to: win.to, trans: win.transName || '' },
          others: cl.filter(function (x) { return x !== win; }).map(function (x) { return { total: x.total, from: x.from, to: x.to, trans: x.transName || '', transYear: (x.transRen || '').slice(0, 4) }; }) });
      });
      live = g.filter(function (x) { return !drop[x.id]; });
    }
    /* 3. a mid-term change kept as a term of its own: folded into the term it changed */
    var mains = live.filter(function (x) { var sp = girSpan_(x); return sp !== null && sp >= GIR_DUP.FULL; });
    live.forEach(function (t) {
      var sp = girSpan_(t); if (sp === null || sp >= GIR_DUP.FULL) return;
      var m = mains.filter(function (x) {
        if (x === t || !t.from || !x.from) return false;
        var into = gcmDays_(x.from, t.from), end = gcmDays_(x.to, t.to);
        return into !== null && into >= GIR_DUP.MID_MIN && t.from < x.to && end !== null && Math.abs(end) <= GIR_DUP.MID_END;
      }).sort(function (a, b) { return (b.trans === t.trans ? 1 : 0) - (a.trans === t.trans ? 1 : 0); })[0];
      if (!m) return;
      drop[t.id] = 1;
      if (m.base === undefined) m.base = m.total;
      (m.mid = m.mid || []).push({ from: t.from, to: t.to, total: t.total });
      m.total = girR_(m.total + girNum_(t.total));
      notes.push({ kind: 'mid', label: label, base: m.base, add: t.total, from: t.from, total: m.total });
    });
  });
  items.forEach(function (x) { delete x._ident; });
  return { keep: items.filter(function (x) { return !drop[x.id]; }), notes: notes };
}
/** Whether a newer term is already in Salesforce for each renewal (same policy, or the same vehicle, from about the renewal). */
function girMarkRenewed_(list) {
  var shells = [], vehicles = [];
  list.forEach(function (r) { r.shells.forEach(function (s) { if (shells.indexOf(s) < 0) shells.push(s); }); r.items.forEach(function (x) { if (x.vehicle && vehicles.indexOf(x.vehicle) < 0) vehicles.push(x.vehicle); }); });
  if (!shells.length) return list;
  var since = list.reduce(function (m, r) { return !m || r.ren < m ? r.ren : m; }, '');
  var newer = [];
  try {
    for (var i = 0; i < shells.length; i += 150) {
      newer = newer.concat(gcmQuery_('SELECT Id, Policy__c, Vehicle__c, From__c, To__c, TRANSACTIONS__c, Client_Portfolio_Look_Up__c FROM Risk_Details__c WHERE Client_Portfolio_Look_Up__c IN (' +
        gcmIn_(shells.slice(i, i + 150)) + ') AND From__c >= ' + gcmAddDays_(since, -40)));
    }
  } catch (e) { return list; }
  list.forEach(function (r) {
    var mine = r.allIds || r.items.map(function (x) { return x.id; });
    var hit = newer.filter(function (n) {
      if (mine.indexOf(n.Id) >= 0 || !n.From__c) return false;
      var d = gcmDays_(r.ren, gcmYmd_(n.From__c));
      return d !== null && d >= -40 && d <= 60 && (girPolKey_(n.Policy__c) === r.pk || r.items.some(function (x) { return x.vehicle && x.vehicle === String(n.Vehicle__c || '').trim(); }));
    });
    if (hit.length) r.newer = { n: hit.length, trans: hit[0].TRANSACTIONS__c || '', from: gcmYmd_(hit[0].From__c) };
  });
  return list;
}

/* ── who is asking ─────────────────────────────────────────────────────────────────────── */
/** Staff, the Branch Manager's Assistant and the branch manager, signed in as group client management signs them in. */
function girWho_(p) {
  var w = gcmWho_(p);
  if (!w.ok) return w;
  w.approver = w.role === 'branch' || w.role === 'deputy';
  return w;
}

/* ── the month: the desk's list ─────────────────────────────────────────────────────────── */
/** gcm.renList: every renewal in a month, with where each stands, the line counts and the tiles. */
function girList_(p) {
  var who = girWho_(p);
  if (!who.ok) return who;
  if (String(p.view || '') === 'manager') return girManager_(p, who);
  if (!tSfOn_()) return { ok: false, error: 'Salesforce is not linked to this project yet, so the renewals cannot be read.' };
  var today = gcmToday_(), ym = girMonthOk_(p.month) ? String(p.month) : girAddYears_(today, 0).slice(0, 7);
  var list;
  try { list = girMonthList_(ym, gcmYes_(p.fresh)); } catch (e) { return { ok: false, error: String(e && e.message ? e.message : e).slice(0, 300) }; }
  var st = girState_(), lines = {}, tiles = { all: 0, mine: 0, noLetter: 0, waiting: 0, approved: 0, instructed: 0, done: 0, late: 0, noEmail: 0, noMobile: 0 };
  var ev = girEvents_();
  var rows = list.map(function (r) {
    var s = st[r.key] || null, stage = girStageOf_(r, s), days = gcmDays_(today, r.ren);
    var holder = s ? gcmText_(s.Holder) : '', notice = s ? girJ_(s.Notice, null) : null, answer = s ? girJ_(s['Client answer'], null) : null;
    var email = (s && gcmText_(s['E-mail'])) || r.contact.email;
    var late = ['due', 'notice', 'drafted', 'approval'].indexOf(stage) >= 0 && days !== null && days < girLetterBy_() ||
      ['sent', 'changes'].indexOf(stage) >= 0 && days !== null && days <= GIR.CALL_AT;
    var row = { key: r.key, policy: r.policy, line: r.line, lineLabel: r.lineLabel, client: r.client, ren: r.ren, days: days, n: r.items.length,
      what: girWhatShort_(r), lastPremium: r.lastPremium, newTotal: notice ? notice.total || 0 : 0, stage: stage, stageLabel: girStage_(stage).label,
      holder: holder, owner: r.owner.name || '', ownerActive: r.owner.active, email: email ? 1 : 0, mobile: girWaPhone_(r.contact.mobile || '') ? 1 : 0, noEnd: r.noEnd, late: !!late,
      mine: !!(holder && gcmSameName_(holder, who.name)) || (!holder && !!who.email && r.owner.email === String(who.email).toLowerCase()),
      answer: answer ? answer.decision : '', renewedInSf: !!r.newer };
    var du = girDutyOf_(s, stage, r.ren, ev[r.key] || {}, today);
    if (du) { row.due = { step: du.step, label: du.label, what: du.what, by: du.by, left: du.left, lateWd: du.lateWd, from: du.from, covered: du.covered, needsReason: du.needsReason, escalate: du.escalate, reason: du.reason || null }; if (du.late) row.late = true; }
    lines[r.line] = (lines[r.line] || 0) + 1;
    tiles.all++;
    if (row.mine) tiles.mine++;
    if (['due', 'notice', 'drafted', 'approval'].indexOf(stage) >= 0) tiles.noLetter++;
    if (['sent', 'changes'].indexOf(stage) >= 0) tiles.waiting++;
    if (stage === 'approved') tiles.approved++;
    if (stage === 'instructed' || stage === 'confirmed') tiles.instructed++;
    if (['delivered', 'done', 'renewed'].indexOf(stage) >= 0) tiles.done++;
    if (row.late) tiles.late++;
    if (!email) tiles.noEmail++;
    if (!row.mobile) tiles.noMobile++;
    return row;
  }).sort(function (a, b) { return String(a.ren).localeCompare(String(b.ren)) || String(a.client).localeCompare(String(b.client)); });
  return { ok: true, month: ym, monthLabel: girMonthLabel_(ym), today: today, rows: rows, lines: GIR_LINE_ORDER.map(function (k) { return { k: k, label: GIR_LINES[k].label, n: lines[k] || 0 }; }),
    tiles: tiles, me: { name: who.name, role: who.role, title: who.title, approver: who.approver }, live: girLive_(), mail: !!tMsCreds_(), ai: !!gcmAiKey_(), waOnly: !girClientEmail_(),
    myWeek: girMyWeek_(who, rows, ev, st, today) };
}
/** The signed-in person's own strip: their record over the weeks and what they owe now (6 Dec 2026). */
function girMyWeek_(who, rows, ev, st, today) {
  var sc = girScore_(ev, st, today), me = null;
  Object.keys(sc).forEach(function (k) { if (gcmSameName_(sc[k].name, who.name)) me = sc[k]; });
  var mine = rows.filter(function (x) { return x.due && (x.due.from === 'approver' ? who.approver : x.mine); });
  return { name: gblTitle_(who.name), done: me ? me.done : 0, onTime: me ? me.onTime : 0, pct: me ? me.pct : null, lateMedian: me ? me.lateMedian : null, reasons: me ? me.reasons : 0,
    weeks: me ? me.weeks : [], owe: mine.length, late: mine.filter(function (x) { return x.due.lateWd > 0; }).length, needReason: mine.filter(function (x) { return x.due.needsReason; }).length,
    today: mine.filter(function (x) { return x.due.left === 0; }).length, rules: { reasonWd: GIR_DUTY.REASON_WD, escalateWd: GIR_DUTY.ESCALATE_WD } };
}
/* ── The branch view (6 December 2026: "as the branch manager what should I tighten up on as I do need to see the data
   etc and trends", then "tighten up and create even a better interface"). One answer for the branch manager and the
   Branch Manager's Assistant: the last six months and the next two, read from Salesforce (one month at a time, kept in
   the cache) and the desk's own sheet and log. It counts, it never sends anything and never writes.
   - kept: a newer cover term in Salesforce, or the desk sent it to Guardian General or further;
   - lost: the desk recorded "not renewing", with a reason;
   - no renewal on file: more than LOST_AFTER days past the renewal date with neither, which is a loss nobody explained;
   - open: everything else. ── */
var GIR_MG = { BACK: 5, AHEAD: 2, LOST_AFTER: 30, CACHE_PAST: 21600, CACHE_NOW: 600, HOLDER_BY: 30, NOTICE_BY: 14, APPROVE_DAYS: 1,
  ANSWER_BY: 5, GG_DAYS: 2, RATE_LOW: 3, LIST: 40 };
var GIR_LOSS = { sold: 'Sold it or no longer owns it', price: 'Price', insurer: 'Went to another insurer', noanswer: 'Never answered us',
  notneeded: 'No longer needs the cover', other: 'Another reason' };
var GIR_KEPT = ['instructed', 'confirmed', 'delivered', 'done', 'renewed'];
/** Why a client did not renew: the reason chosen on the desk ("not renewing [price]: …"), else read from the words of
 *  an older entry. */
function girLossOf_(outcome) {
  var t = String(outcome || ''), m = /\[(\w+)\]/.exec(t);
  if (m && GIR_LOSS[m[1]]) return m[1];
  t = t.toLowerCase();
  if (/\bsold\b|no longer own|scrap|written off|write.?off|stolen/.test(t)) return 'sold';
  if (/price|expensive|cost|cheaper|afford|premium (?:is )?too/.test(t)) return 'price';
  if (/another insurer|other insurer|another company|competitor|went to|moved (?:it )?to|insured elsewhere|broker/.test(t)) return 'insurer';
  if (/no answer|not answer|unreachable|could not reach|no response|did not respond/.test(t)) return 'noanswer';
  if (/no longer need|not need|don.?t need|closed|migrat|left the country|deceased|passed away/.test(t)) return 'notneeded';
  return 'other';
}
/** A time as the sheet or the log holds it, in milliseconds (0 when it cannot be read). */
var GIR_MON3 = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function girMs_(x) {
  if (x instanceof Date) return x.getTime();
  var s = String(x || ''), m = /(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4}),? (\d{1,2}):(\d{2})\s*([AP]M)?/i.exec(s);
  if (m) {
    var mo = GIR_MON3.indexOf(m[2].toLowerCase()), h = Number(m[4]);
    if (m[6]) h = h % 12 + (/p/i.test(m[6]) ? 12 : 0);
    if (mo >= 0) return new Date(Number(m[3]), mo, Number(m[1]), h, Number(m[5])).getTime();
  }
  var d = new Date(s);
  return isNaN(d.getTime()) ? 0 : d.getTime();
}
function girDaysMs_(a, b) { return a && b ? Math.round((b - a) / 86400000 * 10) / 10 : null; }
function girMedian_(a) { a = a.filter(function (v) { return typeof v === 'number' && isFinite(v); }).sort(function (x, y) { return x - y; }); if (!a.length) return null; var h = Math.floor(a.length / 2); return a.length % 2 ? a[h] : Math.round((a[h - 1] + a[h]) / 2 * 10) / 10; }
/** One month's renewals from Salesforce, as little as the branch view needs. A finished month is kept six hours, the
 *  current and coming months ten minutes. */
function girMgMonth_(ym, today) {
  var key = 'gir_mg1_' + ym, hit = null;
  try { hit = gblCacheGet_(key); } catch (e) {}
  if (hit) return hit;
  var out = girMarkRenewed_(girBundle_(girMonthRisks_(ym), ym)).map(function (r) {
    return { k: r.key, c: r.client, pol: r.policy, l: r.line, r: r.ren, p: Math.round(r.lastPremium || 0), nw: r.newer ? 1 : 0,
      m: girWaPhone_(r.contact.mobile || '') ? 1 : 0, o: r.owner.name || '', n: r.items.length };
  });
  try { gblCachePut_(key, out, ym < String(today).slice(0, 7) ? GIR_MG.CACHE_PAST : GIR_MG.CACHE_NOW); } catch (e) {}
  return out;
}
/** The people the branch manager can hand a renewal to: the support team and the managers on the Agent Skill Bank. */
function girDeskPeople_() {
  var out = [];
  try { tTeam_().people.forEach(function (p) { if (p.active && p.name && ['staff', 'abm', 'bm'].indexOf(p.role) >= 0 && !out.some(function (x) { return gcmSameName_(x.name, p.name); })) out.push({ name: gblTitle_(p.name), email: p.email || '' }); }); } catch (e) {}
  return out.sort(function (a, b) { return a.name.localeCompare(b.name); });
}
/** gcm.renList with view=manager: the branch view. */
function girManager_(p, who) {
  if (!who.approver) return { ok: false, error: 'The branch view is for the branch manager and the Branch Manager\'s Assistant.' };
  if (!tSfOn_()) return { ok: false, error: 'Salesforce is not linked to this project yet, so the renewals cannot be read.' };
  var today = gcmToday_(), focus = girMonthOk_(p.month) ? String(p.month) : today.slice(0, 7), nowMs = Date.now();
  var mAdd = function (ym, n) { var m = /^(\d{4})-(\d{2})$/.exec(ym), d = new Date(Date.UTC(+m[1], +m[2] - 1 + n, 1)); return d.toISOString().slice(0, 7); };
  var months = [], gaps = [];
  for (var i = -GIR_MG.BACK; i <= GIR_MG.AHEAD; i++) months.push(mAdd(focus, i));
  var st = girState_(), steps = {};
  /* the first time each step happened, per renewal, from the log */
  var STEP = [['notice', /^notice read/], ['submit', /^sent for approval/], ['sent', /^letter sent/], ['answer', /^client (approved|asked for changes|said yes)/],
    ['proceed', /^proceed to renew/], ['gg', /^Guardian General replied/], ['delivered', /^delivered/]];
  var logRows = girRows_(GIR.LOG);
  logRows.forEach(function (x) {
    var k = gcmText_(x.Key), sp = gcmText_(x.Step), at = girMs_(x.When);
    if (!k || !at) return;
    STEP.forEach(function (d) { if (d[1].test(sp)) { var o = steps[k] = steps[k] || {}; if (!o[d[0]] || at < o[d[0]]) o[d[0]] = at; } });
  });
  var SEG = [['prep', 'Notice read to letter ready', 'notice', 'submit', 2], ['approve', 'Waiting for approval', 'submit', 'sent', GIR_MG.APPROVE_DAYS],
    ['client', 'Client answering on WhatsApp', 'sent', 'answer', GIR_MG.ANSWER_BY], ['instruct', 'Answer to Guardian General', 'answer', 'proceed', 1],
    ['gg', 'Guardian General confirming', 'proceed', 'gg', GIR_MG.GG_DAYS], ['deliver', 'Confirmation to delivery', 'gg', 'delivered', 3]];
  var segVals = {}; SEG.forEach(function (g) { segVals[g[0]] = []; });
  var lead = [], monthsOut = [], all = [], loss = {}, waSent = 0, waAns = 0, waDays = [], hist = [0, 0, 0, 0, 0, 0, 0, 0];
  var leak = { tp: 0, tpPrem: 0, cuts: 0, cutValue: 0, off: 0, list: [] }, ratings = [], people = {};
  Object.keys(GIR_LOSS).forEach(function (k) { loss[k] = { n: 0, p: 0 }; });
  var lostNoReason = { n: 0, p: 0 };
  months.forEach(function (ym) {
    var rows;
    try { rows = girMgMonth_(ym, today); } catch (e) { gaps.push(girMonthLabel_(ym) + ': ' + String(e && e.message ? e.message : e).slice(0, 120)); rows = null; }
    var m = { ym: ym, label: girMonthLabel_(ym), read: !!rows, n: 0, kept: 0, lost: 0, gone: 0, open: 0, prem: 0, premKept: 0, premLost: 0, future: ym > today.slice(0, 7) };
    (rows || []).forEach(function (x) {
      var s = st[x.k] || null, stage = s ? gcmText_(s.Stage) : '', days = gcmDays_(today, x.r);
      if (!GIR_STAGES[stage]) stage = x.nw ? 'renewed' : 'due';
      var out = x.nw || GIR_KEPT.indexOf(stage) >= 0 ? 'kept' : stage === 'lost' ? 'lost' : days !== null && days < -GIR_MG.LOST_AFTER ? 'gone' : 'open';
      var holder = s ? gcmText_(s.Holder) : '';
      m.n++; m[out]++; m.prem += x.p;
      if (out === 'kept') m.premKept += x.p;
      if (out === 'lost' || out === 'gone') m.premLost += x.p;
      if (out === 'lost') { var why = girLossOf_(s.Outcome); loss[why].n++; loss[why].p += x.p; }
      if (out === 'gone') { lostNoReason.n++; lostNoReason.p += x.p; }
      var o = steps[x.k] || {};
      SEG.forEach(function (g) { var d = girDaysMs_(o[g[2]], o[g[3]]); if (d !== null && d >= 0) segVals[g[0]].push(d); });
      if (o.notice) lead.push(gcmDays_(gcmYmd_(new Date(o.notice)), x.r));
      var sentMs = s && s['Sent at'] ? girMs_(s['Sent at']) : o.sent || 0, ans = s ? girJ_(s['Client answer'], null) : null;
      if (sentMs) {
        waSent++;
        var firstAns = o.answer || 0;
        if (ans) { [ans.at].concat((ans.history || []).map(function (h) { return h.at; })).forEach(function (a) { var t = girMs_(a); if (t && t >= sentMs && (!firstAns || t < firstAns)) firstAns = t; }); }
        if (firstAns) { waAns++; var dd = Math.max(0, Math.floor((firstAns - sentMs) / 86400000)); waDays.push(dd); hist[dd <= 5 ? dd : dd <= 7 ? 6 : 7]++; }
      }
      if (ans) {
        var view = s ? girJ_(s['Client view'], {}) || {} : {}, items = view.items || [];
        Object.keys(ans.cover || {}).forEach(function (id) {
          if (ans.cover[id] !== 'tp') return;
          var it = items.filter(function (y) { return y.id === id; })[0] || {};
          leak.tp++; leak.tpPrem += Number(it.lastPremium) || 0;
          if (leak.list.length < GIR_MG.LIST) leak.list.push({ k: x.k, c: x.c, what: it.label || 'a vehicle', kind: 'third party' });
        });
        Object.keys(ans.values || {}).forEach(function (id) {
          var it = items.filter(function (y) { return y.id === id; })[0] || {}, was = Number(it.lastValue) || 0, now = Number(ans.values[id]) || 0;
          if (was && now && now < was) {
            leak.cuts++; leak.cutValue += was - now;
            if (leak.list.length < GIR_MG.LIST) leak.list.push({ k: x.k, c: x.c, what: it.label || 'a risk', kind: 'value cut', was: was, now: now });
          }
        });
        leak.off += (ans.off || []).length;
      }
      var rt = s ? girJ_(s.Rating, null) : null;
      if (rt && rt.stars) ratings.push({ k: x.k, c: x.c, stars: Number(rt.stars), comment: String(rt.comment || '').slice(0, 200), why: (rt.why || []).map(function (q) { return GIR_RATE_WHY[q] ? GIR_RATE_WHY[q][0] : q; }), holder: rt.holder || holder, at: rt.at || '' });
      all.push({ k: x.k, c: x.c, pol: x.pol, l: x.l, r: x.r, d: days, p: x.p, m: x.m, h: holder, stage: stage, out: out, ym: ym, o: o, s: s, ans: ans });
    });
    m.rate = m.kept + m.lost + m.gone ? Math.round(m.kept / (m.kept + m.lost + m.gone) * 1000) / 10 : null;
    m.premRate = m.premKept + m.premLost ? Math.round(m.premKept / (m.premKept + m.premLost) * 1000) / 10 : null;
    monthsOut.push(m);
  });
  /* Tighten up: what the branch's own rules say should already have happened, this month and next. */
  var near = all.filter(function (x) { return x.out === 'open' && (x.ym === focus || x.ym === mAdd(focus, 1) || (x.d !== null && x.d < 0)); });
  var pick = function (x, why) { return { k: x.k, c: x.c, pol: x.pol, r: x.r, d: x.d, h: x.h, p: x.p, why: why }; };
  var ago = function (ms) { return ms ? Math.floor((nowMs - ms) / 86400000) : null; };
  var CHECKS = [
    ['noHolder', 'Nobody has it', 'Every renewal has a named person by ' + GIR_MG.HOLDER_BY + ' days out.', near.filter(function (x) { return !x.h && x.d !== null && x.d <= GIR_MG.HOLDER_BY; }).map(function (x) { return pick(x, 'renews in ' + x.d + ' days, nobody has it'); })],
    ['noMobile', 'No mobile in Salesforce', 'The client can only answer on WhatsApp: add the number before the month starts.', near.filter(function (x) { return !x.m; }).map(function (x) { return pick(x, 'no mobile number on the contact'); })],
    ['noticeLate', 'Notice not read', 'Guardian General\'s notice read at least ' + GIR_MG.NOTICE_BY + ' days before the renewal.', near.filter(function (x) { return x.stage === 'due' && x.d !== null && x.d <= GIR_MG.NOTICE_BY; }).map(function (x) { return pick(x, x.d < 0 ? 'renewal date has passed' : 'renews in ' + x.d + ' days, no notice read'); })],
    ['approval', 'Waiting on an approver', 'Letters approved the same working day.', all.filter(function (x) { return x.stage === 'approval' && x.out === 'open'; }).filter(function (x) { var a = ago(x.o.submit); return a === null || a >= GIR_MG.APPROVE_DAYS; }).map(function (x) { var a = ago(x.o.submit); return pick(x, a === null ? 'waiting for approval' : 'waiting ' + a + ' day' + (a === 1 ? '' : 's') + ' for approval'); })],
    ['noAnswer', 'Client has not answered', 'A call when the client has not answered ' + GIR_MG.ANSWER_BY + ' days out.', near.filter(function (x) { return x.stage === 'sent' && x.d !== null && x.d <= GIR_MG.ANSWER_BY; }).map(function (x) { return pick(x, x.d < 0 ? 'renewal date passed with no answer' : 'renews in ' + x.d + ' days, no answer'); })],
    ['ggWait', 'Guardian General has not confirmed', 'Guardian General confirms within ' + GIR_MG.GG_DAYS + ' working days.', all.filter(function (x) { return x.stage === 'instructed' && !x.o.gg; }).filter(function (x) { var a = ago(x.o.proceed); return a !== null && a > GIR_MG.GG_DAYS; }).map(function (x) { return pick(x, 'sent to Guardian General ' + ago(x.o.proceed) + ' days ago'); })],
    ['noReason', 'Lost with no reason', 'Every lost renewal says why, or the trend cannot be read.', all.filter(function (x) { return x.out === 'gone'; }).map(function (x) { return pick(x, 'no renewal on file, ' + (-x.d) + ' days past'); })],
    ['lowRating', 'Low rating', 'A rating of ' + GIR_MG.RATE_LOW + ' stars or fewer: the client says why, and a High task opens for the branch manager, due the next working day.', ratings.filter(function (r) { return r.stars <= GIR_MG.RATE_LOW; }).map(function (r) { return { k: r.k, c: r.c, why: r.stars + ' of 5' + (r.why && r.why.length ? ' · ' + r.why.join('; ') : '') + (r.comment ? ': "' + r.comment + '"' : ''), h: r.holder }; })]
  ].map(function (c) { return { k: c[0], label: c[1], rule: c[2], n: c[3].length, items: c[3].slice(0, GIR_MG.LIST) }; });
  /* the team: what each person has open now, what is behind, what they kept */
  all.forEach(function (x) {
    var who2 = x.h || 'Nobody yet', q = people[who2] = people[who2] || { name: who2, open: 0, behind: 0, kept: 0, lost: 0, prem: 0 };
    if (x.out === 'open' && (x.ym <= mAdd(focus, 1))) {
      q.open++; q.prem += x.p;
      if (x.d !== null && (x.d < GIR_MG.NOTICE_BY && ['due', 'notice', 'drafted', 'approval'].indexOf(x.stage) >= 0 || x.d <= GIR_MG.ANSWER_BY && ['sent', 'changes'].indexOf(x.stage) >= 0)) q.behind++;
    }
    if (x.out === 'kept' && x.h) q.kept++;
    if (x.out === 'lost' && x.h) q.lost++;
  });
  var team = Object.keys(people).map(function (k) { return people[k]; }).filter(function (q) { return q.open || q.kept || q.lost; })
    .sort(function (a, b) { return (a.name === 'Nobody yet') - (b.name === 'Nobody yet') || b.open - a.open; });
  var seg = SEG.map(function (g) { var v = segVals[g[0]]; return { k: g[0], label: g[1], median: girMedian_(v), n: v.length, target: g[4], over: v.filter(function (d) { return d > g[4]; }).length }; });
  var rAvg = ratings.length ? Math.round(ratings.reduce(function (a, r) { return a + r.stars; }, 0) / ratings.length * 10) / 10 : null;
  return { ok: true, view: 'manager', today: today, month: focus, monthLabel: girMonthLabel_(focus), months: monthsOut, gaps: gaps,
    loss: Object.keys(GIR_LOSS).map(function (k) { return { k: k, label: GIR_LOSS[k], n: loss[k].n, p: loss[k].p }; }), lostNoReason: lostNoReason,
    speed: seg, leadMedian: girMedian_(lead), leadN: lead.length, leadUnder: lead.filter(function (d) { return d !== null && d < GIR_MG.NOTICE_BY; }).length,
    wa: { sent: waSent, answered: waAns, rate: waSent ? Math.round(waAns / waSent * 1000) / 10 : null, median: girMedian_(waDays), hist: hist },
    leak: leak, ratings: { n: ratings.length, avg: rAvg, low: ratings.filter(function (r) { return r.stars <= GIR_MG.RATE_LOW; }).length, recent: ratings.slice(-6).reverse() },
    checks: CHECKS, team: team, people: girDeskPeople_(), rules: GIR_MG, lossKinds: GIR_LOSS, acc: (function () { try { var ev = girEvents_(logRows); return girAccount_(today, st, ev, girDutiesAll_(today, st, ev)); } catch (e) { gaps.push('Accountability: ' + String(e && e.message ? e.message : e).slice(0, 120)); return null; } })(),
    me: { name: who.name, role: who.role, title: who.title, approver: who.approver }, live: girLive_() };
}
/* ── ACCOUNTABILITY (6 December 2026, the branch manager: "is there anything else you can tighten and hold the users
   accountable? ... too much of time you're chasing behind them"). The desk chases, not him:
   - every open renewal owes ONE step, from ONE person, BY a date (girDuty_), from the branch's own rules: the notice read
     14 days out, the letter ready the working day before the 10-day letter, approval the next working day, a call when the
     client has not answered 5 days out, Guardian General's quote and the premium on the risk in two working days,
     delivery three working days after "ready", the payment by the renewal date;
   - past its date it is LATE, counted in working days, and the desk asks the person for the reason (act 'late'), kept
     on the row's Late column and the log under their name; a reason holds for REASON_WD working days, then it asks again;
   - late ESCALATE_WD working days or more with no reason, it goes to the branch manager by name;
   - each person's own record over WEEKS weeks (girScore_): steps done, on time, how late when late, reasons given. Each
     is measured against the rule and their own weeks, never ranked against anyone else;
   - at 10:30 every working day one e-mail each (girNudge_), built OFF: the GIR_NUDGE Script property must read 'on'.
     girNudgeTest() sends the branch manager every e-mail as it would go, marked TEST, and changes nothing. ── */
var GIR_DUTY = { PREP_BY: 14, APPROVE_WD: 1, ANSWER_WD: 1, INSTRUCT_WD: 1, DELIVER_WD: 3, CALL_AFTER_WD: 2, ESCALATE_WD: 2,
  REASON_WD: 2, REASON_MIN: 10, WEEKS: 8, NUDGE_PROP: 'GIR_NUDGE', NUDGE_LAST: 'GIR_NUDGE_LAST', NUDGE_H: 10, NUDGE_M: 30, KEEP: 20 };
var GIR_DUTY_WORDS = { notice: 'Read the notice', letter: 'Letter for approval', approve: 'Approve the letter', call: 'Call the client',
  changes: 'Answer the changes', instruct: 'Send to Guardian General', premium: 'Premium on the risk', collect: 'Collect the documents',
  deliver: 'Deliver the documents', paid: 'Record the payment' };
var GIR_EVT = [['notice', /^notice read/], ['submit', /^sent for approval/], ['sent', /^letter sent/], ['answer', /^client (approved|asked for changes|said yes)/],
  ['proceed', /^proceed to renew/], ['premium', /^(premium entered|client told this year)/], ['gg', /^Guardian General replied/],
  ['delivered', /^delivered/], ['paid', /^paid$/], ['late', /^late: /], ['closed', /^closed/]];
function girYmdMs_(ms) { return ms ? Utilities.formatDate(new Date(ms), tTz_(), 'yyyy-MM-dd') : ''; }
/** Every renewal's events from the log, per key and kind, oldest first: [{ at: ms, by, sp }]. */
function girEvents_(logRows) {
  var out = {};
  (logRows || girRows_(GIR.LOG)).forEach(function (x) {
    var k = gcmText_(x.Key), sp = gcmText_(x.Step), at = girMs_(x.When), by = gcmText_(x.By);
    if (!k || !at) return;
    GIR_EVT.forEach(function (d) { if (d[1].test(sp)) { var o = out[k] = out[k] || {}; (o[d[0]] = o[d[0]] || []).push({ at: at, by: by, sp: sp, detail: gcmText_(x.Detail) }); } });
  });
  Object.keys(out).forEach(function (k) { Object.keys(out[k]).forEach(function (e) { out[k][e].sort(function (a, b) { return a.at - b.at; }); }); });
  return out;
}
function girLastEv_(ev, kind, before) {
  var a = (ev && ev[kind]) || [], hit = null;
  a.forEach(function (e) { if (!before || e.at <= before) hit = e; });
  return hit;
}
/** The one step a renewal owes now: { step, what, by (yyyy-MM-dd), from ('holder'|'approver'), who, lateWd, late,
 *  reason, covered, escalate }. null when nothing is owed (finished, lost, or no renewal date). */
function girDuty_(o) {
  var stage = o.stage, ren = o.ren, today = o.today || gcmToday_(), ev = o.ev || {}, d;
  if (!ren) return null;
  var ymd = function (kind) { var e = girLastEv_(ev, kind); return e ? girYmdMs_(e.at) : ''; };
  var ansAt = o.answerAt || ymd('answer') || today;
  switch (stage) {
    case 'due': d = { step: 'notice', by: gcmAddDays_(ren, -GIR_DUTY.PREP_BY), from: 'holder', what: 'Read Guardian General\'s renewal notice' }; break;
    case 'notice': case 'drafted': d = { step: 'letter', by: girPrevWorking_(gcmAddDays_(ren, -girLetterBy_())), from: 'holder', what: 'Finish the letter and send it for approval' }; break;
    case 'approval': d = { step: 'approve', by: girAddWorking_(ymd('submit') || today, GIR_DUTY.APPROVE_WD), from: 'approver', what: 'Approve the letter (or send it back)' }; break;
    case 'sent': {
      var by = gcmAddDays_(ren, -GIR.REMIND_AT), sent = o.sentAt || ymd('sent');
      if (sent) { var floor = girAddWorking_(sent, GIR_DUTY.CALL_AFTER_WD); if (floor > by) by = floor; }
      d = { step: 'call', by: by, from: 'holder', what: gcmDays_(today, ren) < 0 ? 'The renewal date has passed with no answer: call the client and record what they want' : 'The client has not answered: call them' };
      break;
    }
    case 'changes': d = { step: 'changes', by: girAddWorking_(ansAt, GIR_DUTY.ANSWER_WD), from: 'holder', what: 'Answer the changes the client asked for' }; break;
    case 'approved': d = { step: 'instruct', by: girAddWorking_(ansAt, GIR_DUTY.INSTRUCT_WD), from: 'holder', what: 'Send the renewal to Guardian General' }; break;
    case 'instructed':
      d = o.premium ? { step: 'collect', by: girPrevWorking_(ren), from: 'holder', what: 'Get the documents ready from Guardian General' }
        : { step: 'premium', by: girAddWorking_(ymd('proceed') || today, GIR.CHASE_WD), from: 'holder', what: 'Get Guardian General\'s quote and put this year\'s premium on the risk' };
      break;
    case 'confirmed': d = o.delivered ? { step: 'paid', by: ren, from: 'holder', what: 'Record the payment' } : { step: 'deliver', by: girAddWorking_(o.ggAt || ymd('gg') || today, GIR_DUTY.DELIVER_WD), from: 'holder', what: 'Deliver the documents' }; break;
    case 'delivered': d = { step: 'paid', by: ren, from: 'holder', what: 'Record the payment' }; break;
    default: return null;
  }
  d.label = GIR_DUTY_WORDS[d.step];
  d.lateWd = today > d.by ? Math.max(girWorking_(today) ? 1 : 0, girWdBetween_(d.by, today)) : 0;
  d.late = d.lateWd > 0;
  d.left = gcmDays_(today, d.by);
  d.who = d.from === 'approver' ? 'the approvers' : (o.holder || '');
  var rs = (o.reasons || []).filter(function (x) { return x && x.step === d.step; }), last = rs[rs.length - 1] || null;
  if (last) { d.reason = { text: last.text, by: last.by, at: last.at, on: last.on }; d.covered = girWdBetween_(last.on, today) < GIR_DUTY.REASON_WD; }
  d.covered = !!d.covered;
  d.needsReason = d.late && !d.covered;
  d.escalate = d.needsReason && d.lateWd >= GIR_DUTY.ESCALATE_WD;
  return d;
}
/** The duty for a row of the GI Renewals tab (or none), with the log's events. */
function girDutyOf_(s, stage, ren, ev, today) {
  var notice = s ? girJ_(s.Notice, null) : null, rem = s ? girJ_(s.Reminders, {}) : {}, prem = s ? girJ_(s.Premium, null) : null, gg = s ? girJ_(s['GG reply'], null) : null;
  var ans = s ? girJ_(s['Client answer'], null) : null;
  return girDuty_({ stage: stage, ren: ren, today: today, ev: ev, holder: s ? gcmText_(s.Holder) : '', reasons: s ? girJ_(s.Late, []) : [],
    premium: !!(prem && prem.total) || !!rem.prem, delivered: !!(s && gcmText_(s.Delivered)), ggAt: gg && gg.at ? girYmdMs_(girMs_(gg.at)) : '',
    sentAt: s && s['Sent at'] ? gcmYmd_(s['Sent at']) : '', answerAt: ans && ans.at ? girYmdMs_(girMs_(ans.at)) : '', notice: notice });
}
/** A person's record over the last WEEKS weeks, from the log: each step they did, graded against its rule.
 *  Returns { name: { name, done, onTime, late, lateDays:[], reasons, weeks:[{wk, from, done, onTime}] } }. */
function girScore_(ev, st, today) {
  var out = {}, W = GIR_DUTY.WEEKS, monday = gcmAddDays_(today, 1 - gcmDow_(today));
  var start = gcmAddDays_(monday, -7 * (W - 1));
  var person = function (by) {
    var n = String(by || '').trim();
    if (!n || /^(the (desk|client)|client|desk)$/i.test(n) || /^the client/i.test(n)) return null;
    var k = n.toLowerCase().replace(/\s+/g, ' ');
    if (!out[k]) { out[k] = { name: gblTitle_(n), done: 0, onTime: 0, late: 0, lateDays: [], reasons: 0, weeks: [] }; for (var i = 0; i < W; i++) out[k].weeks.push({ from: gcmAddDays_(start, 7 * i), done: 0, onTime: 0 }); }
    return out[k];
  };
  var grade = function (p, at, by) {
    var day = girYmdMs_(at); if (!p || !day || day < start || day > today) return;
    var w = Math.floor(gcmDays_(start, day) / 7); if (w < 0 || w >= W) return;
    var lateWd = by && day > by ? girWdBetween_(by, day) : 0;
    p.done++; p.weeks[w].done++;
    if (!lateWd) { p.onTime++; p.weeks[w].onTime++; } else { p.late++; p.lateDays.push(lateWd); }
  };
  Object.keys(ev).forEach(function (k) {
    var e = ev[k], s = st[k] || null, ren = s ? gcmYmd_(s.Renewal) : '';
    if (!ren) return;
    (e.notice || []).slice(0, 1).forEach(function (x) { grade(person(x.by), x.at, gcmAddDays_(ren, -GIR_DUTY.PREP_BY)); });
    (e.submit || []).slice(0, 1).forEach(function (x) { grade(person(x.by), x.at, girPrevWorking_(gcmAddDays_(ren, -girLetterBy_()))); });
    (e.sent || []).forEach(function (x) { var sb = girLastEv_(e, 'submit', x.at); grade(person(x.by), x.at, sb ? girAddWorking_(girYmdMs_(sb.at), GIR_DUTY.APPROVE_WD) : ''); });
    (e.proceed || []).forEach(function (x) { var a = girLastEv_(e, 'answer', x.at); grade(person(x.by), x.at, a ? girAddWorking_(girYmdMs_(a.at), GIR_DUTY.INSTRUCT_WD) : ''); });
    (e.delivered || []).forEach(function (x) { var g = girLastEv_(e, 'gg', x.at); grade(person(x.by), x.at, g ? girAddWorking_(girYmdMs_(g.at), GIR_DUTY.DELIVER_WD) : ''); });
    (e.paid || []).forEach(function (x) { grade(person(x.by), x.at, ren); });
    (e.late || []).forEach(function (x) { var p = person(x.by), day = girYmdMs_(x.at); if (p && day >= start) p.reasons++; });
  });
  Object.keys(out).forEach(function (k) { var p = out[k]; p.pct = p.done ? Math.round(p.onTime / p.done * 100) : null; p.lateMedian = girMedian_(p.lateDays); delete p.lateDays; });
  return out;
}
/** Every open renewal's duty, this month and next (and the last two months for anything still open), from the cached
 *  month reads. [{ k, c, pol, r, h, he, stage, d (duty) }] */
function girDutiesAll_(today, st, ev) {
  var ym = today.slice(0, 7), add = function (n) { var m = /^(\d{4})-(\d{2})$/.exec(ym), d = new Date(Date.UTC(+m[1], +m[2] - 1 + n, 1)); return d.toISOString().slice(0, 7); };
  var out = [];
  [-2, -1, 0, 1].forEach(function (n) {
    var rows = []; try { rows = girMgMonth_(add(n), today); } catch (e) {}
    rows.forEach(function (x) {
      var s = st[x.k] || null, stage = s ? gcmText_(s.Stage) : '';
      if (!GIR_STAGES[stage]) stage = x.nw ? 'renewed' : 'due';
      if (stage === 'due' && x.nw) return;
      if (n < 0 && stage === 'due' && gcmDays_(today, x.r) < -GIR_MG.LOST_AFTER) return;
      var d = girDutyOf_(s, stage, x.r, ev[x.k] || {}, today);
      if (d) out.push({ k: x.k, c: x.c, pol: x.pol, r: x.r, p: x.p, h: s ? gcmText_(s.Holder) : '', he: s ? gcmText_(s['Holder e-mail']) : '', stage: stage, d: d });
    });
  });
  return out;
}
/** The accountability answer for the branch view and the desk: per person, now and over the weeks. */
function girAccount_(today, st, ev, duties) {
  var score = girScore_(ev, st, today), people = {};
  var key = function (n) { return String(n || '').toLowerCase().replace(/\s+/g, ' '); };
  Object.keys(score).forEach(function (k) { people[k] = Object.assign({ open: 0, lateNow: 0, needReason: 0, escalated: 0, dueToday: 0, items: [] }, score[k]); });
  var approvals = [], unassigned = [];
  duties.forEach(function (x) {
    var d = x.d, item = { k: x.k, c: x.c, pol: x.pol, r: x.r, step: d.step, label: d.label, what: d.what, by: d.by, lateWd: d.lateWd, covered: d.covered, reason: d.reason || null, escalate: d.escalate };
    if (d.from === 'approver') { approvals.push(item); return; }
    if (!x.h) { unassigned.push(item); return; }
    var k = key(x.h), p = people[k] = people[k] || { name: gblTitle_(x.h), done: 0, onTime: 0, late: 0, reasons: 0, pct: null, lateMedian: null, weeks: [], open: 0, lateNow: 0, needReason: 0, escalated: 0, dueToday: 0, items: [] };
    p.open++;
    if (d.late) p.lateNow++;
    if (d.needsReason) p.needReason++;
    if (d.escalate) p.escalated++;
    if (d.left === 0) p.dueToday++;
    if (d.late || d.left === 0) p.items.push(item);
  });
  var list = Object.keys(people).map(function (k) { var p = people[k]; p.items.sort(function (a, b) { return b.lateWd - a.lateWd; }); p.items = p.items.slice(0, GIR_MG.LIST); return p; })
    .filter(function (p) { return p.open || p.done; }).sort(function (a, b) { return b.escalated - a.escalated || b.needReason - a.needReason || b.lateNow - a.lateNow || a.name.localeCompare(b.name); });
  /* approvals: how long letters wait on the approvers, now and over the weeks (each graded the same way) */
  var apprDone = [], apprWait = [];
  Object.keys(ev).forEach(function (k) {
    (ev[k].sent || []).forEach(function (x) { var sb = girLastEv_(ev[k], 'submit', x.at); if (sb) apprWait.push(girDaysMs_(sb.at, x.at)); if (sb) apprDone.push({ by: gblTitle_(x.by), late: girWdBetween_(girAddWorking_(girYmdMs_(sb.at), GIR_DUTY.APPROVE_WD), girYmdMs_(x.at)) > 0 }); });
  });
  var byAppr = {};
  apprDone.forEach(function (a) { var q = byAppr[a.by] = byAppr[a.by] || { name: a.by, done: 0, onTime: 0 }; q.done++; if (!a.late) q.onTime++; });
  approvals.sort(function (a, b) { return b.lateWd - a.lateWd; });
  var words = list.filter(function (p) { return p.escalated || p.needReason; }).map(function (p) {
    return { name: p.name, escalated: p.escalated, needReason: p.needReason, lateNow: p.lateNow, items: p.items.filter(function (i) { return i.lateWd > 0 && !i.covered; }).slice(0, 6) };
  });
  if (unassigned.length) words.unshift({ name: 'Nobody has it', escalated: unassigned.filter(function (i) { return i.lateWd >= GIR_DUTY.ESCALATE_WD; }).length, needReason: unassigned.filter(function (i) { return i.lateWd > 0; }).length, lateNow: unassigned.filter(function (i) { return i.lateWd > 0; }).length, items: unassigned.slice(0, 6), unassigned: true });
  return { people: list, approvals: { waiting: approvals.slice(0, GIR_MG.LIST), n: approvals.length, late: approvals.filter(function (a) { return a.lateWd > 0; }).length,
    median: girMedian_(apprWait), byApprover: Object.keys(byAppr).map(function (k) { var q = byAppr[k]; q.pct = q.done ? Math.round(q.onTime / q.done * 100) : null; return q; }) },
    unassigned: { n: unassigned.length, items: unassigned.slice(0, GIR_MG.LIST) }, words: words, rules: GIR_DUTY, weeks: GIR_DUTY.WEEKS,
    nudge: girWaProp_(GIR_DUTY.NUDGE_PROP) === 'on' };
}
/** A late renewal's reason, under the name of whoever gives it (act 'late'). */
function girLateSave_(who, r, st, b, save, key, stage) {
  var text = String(b.text || '').trim();
  var d = girDutyOf_(st, stage, r.ren, girEvents_()[key] || {}, gcmToday_());
  if (!d) return { ok: false, error: 'Nothing is owed on this renewal now.' };
  if (text.length < GIR_DUTY.REASON_MIN) return { ok: false, error: 'Say why, in a sentence: what is holding it up and when it will be done.' };
  if (/\[[^\]]*\]/.test(text)) return { ok: false, error: 'Fill in the [blank] first.' };
  var list = girJ_(st && st.Late, []);
  list.push({ step: d.step, text: text.slice(0, 600), by: who.name, at: gcmWhen_(new Date()), on: gcmToday_(), lateWd: d.lateWd, due: d.by });
  save({ Late: list.slice(-GIR_DUTY.KEEP) });
  girLog_(key, r, 'late: ' + d.label, who.name, text + (d.lateWd ? ' (' + d.lateWd + ' working day' + (d.lateWd === 1 ? '' : 's') + ' late, due ' + tDmy_(d.by) + ')' : ' (due ' + tDmy_(d.by) + ')'));
  if (st && gcmText_(st.Task)) girFeed_(gcmText_(st.Task), 'Renewal desk · ' + d.label + (d.lateWd ? ', ' + d.lateWd + ' working day(s) late' : '') + ' (' + who.name + '): ' + text);
  return { ok: true, said: 'Reason recorded. The desk asks again if it is not done in ' + GIR_DUTY.REASON_WD + ' working days.' };
}
/* ── The 10:30 e-mails. One each: the person's own late and due-today renewals, with the reason box a press away; the
   approvers' letters waiting; and for the branch manager, who needs a word (late two working days or more, no reason). ── */
function girNudgeHtml_(first, items, lead) {
  var row = function (i) {
    var tone = i.lateWd >= GIR_DUTY.ESCALATE_WD ? '#B4232A' : i.lateWd ? '#B9600B' : '#2D5BB9';
    return '<tr><td style="padding:9px 10px;border-bottom:1px solid #e6ebf3"><b>' + tEsc_(i.c) + '</b><br><span style="color:#5b6670;font-size:12px">' + tEsc_(i.pol) + ' · renews ' + tEsc_(tDmy_(i.r)) + '</span></td>' +
      '<td style="padding:9px 10px;border-bottom:1px solid #e6ebf3">' + tEsc_(i.what) + (i.reason && i.covered ? '<br><span style="color:#5b6670;font-size:12px">Your reason: “' + tEsc_(i.reason.text) + '”</span>' : '') + '</td>' +
      '<td style="padding:9px 10px;border-bottom:1px solid #e6ebf3;color:' + tone + ';font-weight:700;white-space:nowrap">' + (i.lateWd ? i.lateWd + ' working day' + (i.lateWd === 1 ? '' : 's') + ' late' : 'due today') + '</td>' +
      '<td style="padding:9px 10px;border-bottom:1px solid #e6ebf3"><a href="' + GIR.DESK + '#' + encodeURIComponent(i.k) + '" style="color:#2D5BB9;font-weight:700">Open</a></td></tr>';
  };
  return '<div style="font-family:Arial,sans-serif;color:#14284B;max-width:720px"><div style="background:#F2F6FD;border-radius:12px;padding:16px 18px;margin-bottom:14px"><img src="' + GIR.LOGO + '" alt="" width="34" style="vertical-align:middle"> <b style="font-size:17px;vertical-align:middle">Renewal desk · ' + tEsc_(tDmy_(gcmToday_())) + '</b></div>' +
    '<p>' + tEsc_(first) + ',</p><p>' + lead + '</p><table style="border-collapse:collapse;width:100%;font-size:14px">' + items.map(row).join('') + '</table>' +
    '<p style="font-size:13px;color:#5b6670">A renewal past its date asks for the reason when you open it. Give it in a sentence and the desk will not ask again for ' + GIR_DUTY.REASON_WD + ' working days. Late ' + GIR_DUTY.ESCALATE_WD + ' working days with no reason, the branch manager sees it.</p>' +
    '<p><a href="' + GIR.DESK + '" style="display:inline-block;background:#2D5BB9;color:#fff;text-decoration:none;font-weight:700;padding:11px 18px;border-radius:9px">Open the renewal desk</a></p></div>';
}
function girNudge_(o) {
  o = o || {};
  var today = gcmToday_(), st = girState_(), ev = girEvents_(), duties = girDutiesAll_(today, st, ev), acc = girAccount_(today, st, ev, duties);
  var team = []; try { team = tTeam_().people.filter(function (p) { return p.active && p.email; }); } catch (e) {}
  var emailOf = function (name, fallback) { if (fallback) return fallback; var p = team.filter(function (x) { return gcmSameName_(x.name, name); })[0]; return p ? p.email : ''; };
  var approvers = girApprovers_(), bm = (function () { var b = team.filter(function (p) { return p.role === 'bm'; })[0]; return b ? { name: b.name, email: b.email } : approvers[0]; })();
  var mails = [];
  /* each person: their own, late or due today */
  var byPerson = {};
  duties.forEach(function (x) {
    if (x.d.from !== 'holder' || !x.h || !(x.d.late || x.d.left === 0)) return;
    var k = x.h.toLowerCase(), q = byPerson[k] = byPerson[k] || { name: x.h, email: emailOf(x.h, x.he), items: [] };
    q.items.push({ k: x.k, c: x.c, pol: x.pol, r: x.r, what: x.d.what, lateWd: x.d.lateWd, covered: x.d.covered, reason: x.d.reason });
  });
  Object.keys(byPerson).forEach(function (k) {
    var q = byPerson[k], late = q.items.filter(function (i) { return i.lateWd && !i.covered; }).length;
    q.items.sort(function (a, b) { return b.lateWd - a.lateWd; });
    if (q.email) mails.push({ to: q.email, who: q.name, subject: 'Your renewals today: ' + (late ? late + ' late' : q.items.length + ' due today'),
      html: girNudgeHtml_(girFirst_(gblTitle_(q.name)), q.items, late ? 'These renewals are past the date the branch set for them. Do the step today, or open each one and say why it is held up.' : 'These are due today.') });
  });
  /* the approvers: letters waiting */
  var appr = acc.approvals.waiting;
  if (appr.length) approvers.forEach(function (a) {
    mails.push({ to: a.email, who: a.name, subject: 'Letters waiting for your approval: ' + appr.length + (acc.approvals.late ? ' (' + acc.approvals.late + ' late)' : ''),
      html: girNudgeHtml_(girFirst_(gblTitle_(a.name)), appr.map(function (i) { return Object.assign({ c: i.c, pol: i.pol, r: i.r, k: i.k, what: i.what, lateWd: i.lateWd, covered: i.covered, reason: i.reason }); }), 'These renewal letters are waiting for approval. The rule is the next working day: approve them, or send them back saying what to change.') });
  });
  /* the branch manager: who needs a word */
  var esc = [];
  acc.words.forEach(function (w) { w.items.forEach(function (i) { if (i.lateWd >= GIR_DUTY.ESCALATE_WD && !i.covered) esc.push(Object.assign({ person: w.name }, i)); }); });
  if (esc.length && bm && bm.email) {
    var groups = {}; esc.forEach(function (i) { (groups[i.person] = groups[i.person] || []).push(i); });
    var html = '<div style="font-family:Arial,sans-serif;color:#14284B;max-width:720px"><div style="background:#F2F6FD;border-radius:12px;padding:16px 18px;margin-bottom:14px"><img src="' + GIR.LOGO + '" alt="" width="34" style="vertical-align:middle"> <b style="font-size:17px;vertical-align:middle">Who needs a word · ' + tEsc_(tDmy_(today)) + '</b></div>' +
      '<p>These renewals are ' + GIR_DUTY.ESCALATE_WD + ' or more working days past their date, and nobody has said why. Everything else on the desk is on time or has a reason.</p>' +
      Object.keys(groups).map(function (n) { return '<h3 style="margin:16px 0 6px">' + tEsc_(n) + ' (' + groups[n].length + ')</h3><ul>' + groups[n].map(function (i) { return '<li><a href="' + GIR.DESK + '#' + encodeURIComponent(i.k) + '">' + tEsc_(i.c) + '</a> · ' + tEsc_(i.what) + ' · <b style="color:#B4232A">' + i.lateWd + ' working days late</b></li>'; }).join('') + '</ul>'; }).join('') +
      '<p><a href="' + GIR.DESK + '?v=branch">Open the branch view</a></p></div>';
    mails.push({ to: bm.email, who: bm.name, subject: 'Renewals: ' + esc.length + ' late with no reason', html: html });
  }
  var sent = 0;
  mails.forEach(function (m) {
    var to = o.test ? (o.testTo || (bm && bm.email) || GIR.TEST_TO[0]) : m.to;
    var html = o.test ? '<div style="background:#fff4d6;border:1px solid #e3c25b;padding:10px 14px;font:13px Arial,sans-serif;margin-bottom:12px"><b>TEST</b> · this goes to ' + tEsc_(m.who) + ' (' + tEsc_(m.to) + ') at 10:30 once GIR_NUDGE is on.</div>' + m.html : m.html;
    if (gblInternalMail_(to, (o.test ? '[TEST] ' : '') + m.subject, html + '<p style="color:#777;font-size:12px">' + tEsc_(tInternal_(null)) + '</p>')) sent++;
  });
  if (!o.test) girLog_('', null, 'nudges sent', 'the desk', sent + ' e-mail(s): ' + mails.map(function (m) { return m.who; }).join(', '));
  return { ok: true, mails: mails.length, sent: sent, to: mails.map(function (m) { return m.who + ': ' + m.subject; }) };
}
/** From the hourly run: the first run at or after 10:30 on a working day, once, only with GIR_NUDGE 'on'. */
function girNudgeDue_() {
  if (girWaProp_(GIR_DUTY.NUDGE_PROP) !== 'on') return false;
  var now = new Date(), tz = tTz_(), h = Number(Utilities.formatDate(now, tz, 'H')), m = Number(Utilities.formatDate(now, tz, 'm')), today = gcmToday_();
  if (!girWorking_(today) || h * 60 + m < GIR_DUTY.NUDGE_H * 60 + GIR_DUTY.NUDGE_M || h > 17) return false;
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty(GIR_DUTY.NUDGE_LAST) === today) return false;
  props.setProperty(GIR_DUTY.NUDGE_LAST, today);
  return true;
}
function girNudgeTest() { return tSay_(JSON.stringify(girNudge_({ test: true }))); }
function girNudgeNow() { return tSay_(JSON.stringify(girNudge_({}))); }
function girNudgeOn() { PropertiesService.getScriptProperties().setProperty(GIR_DUTY.NUDGE_PROP, 'on'); return tSay_('The 10:30 renewal e-mails are on: each person gets their own late and due-today renewals, the approvers the letters waiting, and the branch manager who needs a word.'); }
function girNudgeOff() { PropertiesService.getScriptProperties().deleteProperty(GIR_DUTY.NUDGE_PROP); return tSay_('The 10:30 renewal e-mails are off.'); }

/* ── FINISHING A MOTOR RENEWAL ON THE DESK (6 Dec 2026: "complete the renewal process on motor"). Until this the last
   three steps lived only in Salesforce and in people's heads: this year's premium had to be typed onto the new cover
   terms in Salesforce before the client could be told it, "delivered" and "paid" were notes, and nothing closed the
   renewal's tasks. Now:
   - the premium is entered on the desk (act 'premium'): written onto each new cover term (before tax and with the tax),
     and the client is told it at once with last year beside it;
   - delivered AND paid closes the renewal (girCloseOut_): the follow-up task and the renewal task are completed in
     Salesforce with the receipt and the delivery in the note, and the client gets one short "all done" message. ── */
function girPremSave_(who, r, st, b, save, key) {
  var stage = girStageOf_(r, st);
  if (['instructed', 'confirmed', 'delivered'].indexOf(stage) < 0) return { ok: false, error: 'The premium is entered once the renewal has gone to Guardian General.' };
  var risks = girJ_(st && st['New risks'], []).filter(String), per = girJ_(b.items, null) || b.items || {}, total = girR_(girNum_(b.total));
  var ex = girR_(girNum_(b.premium));
  var items = [];
  if (risks.length > 1 && per && Object.keys(per).length) {
    risks.forEach(function (id) { var v = per[id] || {}; var p = girR_(girNum_(v.premium)), t = girR_(girNum_(v.total)) || (p ? girIncl_(p, null) : 0); if (p || t) items.push({ id: id, premium: p || girR_(t / (1 + GIR.TAX)), total: t }); });
    total = girR_(items.reduce(function (a, x) { return a + x.total; }, 0));
  } else {
    if (!total && ex) total = girIncl_(ex, null);
    if (!ex && total) ex = girR_(total / (1 + GIR.TAX));
    if (risks.length) items.push({ id: risks[0], premium: ex, total: total });
  }
  if (!total || total < 1) return { ok: false, error: 'Give this year\'s premium from Guardian General\'s quote, tax included or before tax.' };
  var wrote = 0, dropped = [];
  if (risks.length && tSfOn_()) {
    items.forEach(function (x) {
      try { var res = gblSfwSave_('patch', '/sobjects/Risk_Details__c/' + x.id, { Premium_01_Cover_01__c: x.premium, Total_Premiums_Gov_t_Inclusive__c: x.total }); wrote++; dropped = dropped.concat(res.dropped || []); }
      catch (e) { dropped.push(x.id + ' (' + String(e.message || e).slice(0, 80) + ')'); }
    });
  }
  var prem = { total: total, premium: girR_(items.reduce(function (a, x) { return a + x.premium; }, 0)) || ex, by: who.name, at: gcmWhen_(new Date()), quote: String(b.ref || '').slice(0, 120), wrote: wrote };
  save({ Premium: prem });
  girLog_(key, r, 'premium entered', who.name, girMoney_(total) + ' tax included' + (wrote ? '; on ' + wrote + ' cover term(s) in Salesforce' : risks.length ? '; Salesforce not written' : '; no cover terms in Salesforce (test mode)') + (prem.quote ? '; ' + prem.quote : ''));
  var st2 = girState_()[key] || st, told = false;
  try { told = girPremTold_(r, st2, total); } catch (e) { girLog_(key, r, 'premium notice failed', 'the desk', String(e && e.message ? e.message : e).slice(0, 160)); }
  return { ok: true, said: 'This year\'s premium is in: ' + girMoney_(total) + ', tax included.' + (wrote ? ' Written on ' + wrote + ' cover term(s) in Salesforce.' : '') + (told ? ' The client has been told it.' : '') + (dropped.length ? ' Left out: ' + dropped.join(', ') + '.' : '') };
}
function girCloseOut_(who, r, key) {
  var st = girState_()[key] || null;
  if (!st || !gcmText_(st.Delivered) || !gcmText_(st.Paid) || gcmText_(st.Closed)) return null;
  var test = gcmText_(st.Test) === 'Y', closed = [], live = girLive_() || !!gcmText_(st['New trans']);
  var note = 'Renewal complete (' + who.name + ', ' + tDmy_(gcmToday_()) + '). Delivered: ' + gcmText_(st.Delivered).replace(/^[^·]*·\s*/, '') + '. Paid: ' + gcmText_(st.Paid).replace(/^[^·]*·\s*/, '') + '.';
  if (tSfOn_() && live) {
    [gcmText_(st['Follow task']), gcmText_(st.Task)].filter(String).forEach(function (id) {
      try { girFeed_(id, 'Renewal desk · ' + note); tSfSend_('patch', '/sobjects/Task/' + id, { Status: 'Completed' }); closed.push(id); } catch (e) {}
    });
  }
  girSave_(key, { Stage: 'done', Closed: { at: gcmWhen_(new Date()), by: who.name, tasks: closed } });
  girLog_(key, r, 'closed', who.name, closed.length ? closed.length + ' task(s) completed in Salesforce' : 'Salesforce tasks left as they are' + (test ? ' (test)' : ''));
  try {
    /* one way per client: there is no WhatsApp message for "complete", and a WhatsApp client gets no e-mail */
    if (!girWaReach_(st, r)) girClientNote_(st, r, 'Your renewal is complete · policy ' + r.policy,
      '<p>Your ' + tEsc_(String(r.lineLabel).toLowerCase()) + ' policy <b>' + tEsc_(r.policy) + '</b> is renewed, your documents are with you and your payment is recorded. Thank you for renewing with us.</p>' + girCoverSummaryHtml_(st) +
      '<p>Keep your certificate in the vehicle. If anything changes during the year (a new driver, a new vehicle, a change of address or of the bank), tell us and we will update your cover.</p>');
  } catch (e) {}
  return { closed: closed.length };
}
/** What renews, in a few words: "XBA2000 Kia Sportage", "3 vehicles", "LP 12 Sample Road".
 *  (Both examples are invented. The first cut of this comment carried a real registration — on four
 *  cover terms — and a real risk location, in a file the repository root serves on the open web.) */
function girWhatShort_(r) {
  var x = r.items[0] || {};
  if (r.items.length > 1) return r.items.length + (r.line === 'motor' ? ' vehicles' : r.line === 'home' || r.line === 'property' ? ' locations or items' : ' items');
  if (x.vehicle) return [x.vehicle, x.make, x.model].filter(String).join(' ');
  if (x.location) return x.location.slice(0, 60);
  if (x.cats && x.cats[0]) return [x.cats[0].cat, x.cats[0].model].filter(String).join(' ').slice(0, 60);
  return r.lineLabel;
}
/** Where a renewal stands: the desk's own stage, or "renewed" when a newer term is already in Salesforce. */
function girStageOf_(r, s) {
  var k = s ? gcmText_(s.Stage) : '';
  if (k && GIR_STAGES[k]) return k;
  return r.newer ? 'renewed' : 'due';
}

/* ── one renewal, opened ───────────────────────────────────────────────────────────────── */
/** The renewal as the month reads it, found again by its key. */
/* SPEED (6 Dec 2026: "it needs to be super fast"). Every save read the whole month from Salesforce twice (the act and the
   reopen) and then the client's whole history again. The month's renewals and one renewal's Salesforce read (history,
   claims, billing, tasks) are now kept in the cache for a few minutes; a save that changes nothing in Salesforce reuses
   them, and one that does (a task, a note, Guardian General, the premium) clears that renewal's copy. */
var GIR_FAST = { MONTH_S: 600, ONE_S: 600, SHEET_ONLY: ['values', 'recon', 'reconAsk', 'letter', 'draft', 'submit', 'reject', 'email', 'assign', 'take', 'reset'] };
function girMonthList_(ym, fresh) {
  var k = 'gir-m-' + ym;
  if (!fresh) { var c = gblCacheGet_(k); if (c && c.length !== undefined) return c; }
  var list = girMarkRenewed_(girBundle_(girMonthRisks_(ym), ym));
  try { gblCachePut_(k, list, GIR_FAST.MONTH_S); } catch (e) {}
  return list;
}
function girOneKey_(key) { return 'gir-o-' + girHash_(key); }
function girForget_(key, month) {
  try { var c = CacheService.getScriptCache(); c.remove(girOneKey_(key)); if (month) c.remove('gir-m-' + month); } catch (e) {}
}
function girFind_(key) {
  var m = /^(.+)\|(\d{4}-\d{2})$/.exec(String(key || ''));
  if (!m) return null;
  var list = girMonthList_(m[2]);
  return list.filter(function (r) { return r.key === key; })[0] || null;
}
/** gcm.renOne: everything the desk shows for one renewal. */
function girOne_(p) {
  var who = girWho_(p);
  if (!who.ok) return who;
  if (!tSfOn_()) return { ok: false, error: 'Salesforce is not linked to this project yet.' };
  var r = girFind_(p.key);
  if (!r) return { ok: false, error: 'That renewal is not in Salesforce for that month any more. Refresh the list.' };
  var s = girState_()[r.key] || null, today = gcmToday_();
  var sf = gcmYes_(p.fresh) ? null : gblCacheGet_(girOneKey_(r.key));
  if (!sf || !sf.hist) {
    var c0 = girClaims_(r);
    sf = { claims: c0, hist: girHistory_(r, { staff: true, claims: c0 }), bills: girBills_(r), tasks: girTasks_(r) };
    try { gblCachePut_(girOneKey_(r.key), sf, GIR_FAST.ONE_S); } catch (e) {}
  }
  var claims = sf.claims, hist = sf.hist, bills = sf.bills, tasks = sf.tasks;
  var notice = s ? girJ_(s.Notice, null) : null, letter = s ? girJ_(s.Letter, null) : null, answer = s ? girJ_(s['Client answer'], null) : null;
  var logRows = girRows_(GIR.LOG);
  var stage = girStageOf_(r, s), insights = girInsights_(r, hist, claims, bills, notice, today);
  var log = logRows.filter(function (x) { return gcmText_(x.Key) === r.key; }).map(function (x) { return { at: gcmWhen_(x.When), step: gcmText_(x.Step), by: gcmText_(x.By), detail: gcmText_(x.Detail) }; }).reverse();
  return { ok: true, today: today, me: { name: who.name, role: who.role, title: who.title, approver: who.approver }, live: girLive_(), mail: !!tMsCreds_(), ai: !!gcmAiKey_(),
    r: girPublic_(r), stage: stage, stageLabel: girStage_(stage).label, days: gcmDays_(today, r.ren),
    holder: s ? gcmText_(s.Holder) : '', email: (s && gcmText_(s['E-mail'])) || r.contact.email || '', waOnly: !girClientEmail_(), waOn: girWaOn_(),
    history: hist, claims: claims, bills: bills, tasks: tasks, insights: insights, notice: notice, values: s ? girJ_(s.Values, {}) : {},
    letter: letter, submittedBy: s ? gcmText_(s['Submitted by']) : '', approvedBy: s ? gcmText_(s['Approved by']) : '', approvedAt: s ? gcmWhen_(s['Approved at']) : '',
    sentAt: s && s['Sent at'] ? gcmWhen_(s['Sent at']) : '', sentTo: s ? gcmText_(s['Sent to']) : '', test: s ? gcmText_(s.Test) === 'Y' : false,
    task: s ? gcmText_(s.Task) : '', answer: answer, reminders: s ? girJ_(s.Reminders, {}) : {},
    proceed: s && s['Proceed at'] ? { by: gcmText_(s['Proceed by']), at: gcmWhen_(s['Proceed at']), to: gcmText_(s['GG to']), subject: gcmText_(s['GG subject']),
      trans: gcmText_(s['New trans']), risks: girJ_(s['New risks'], []), follow: gcmText_(s['Follow task']), event: gcmText_(s.Event) } : null,
    chases: s ? girJ_(s.Chases, []) : [], ggReply: s ? girJ_(s['GG reply'], null) : null, delivered: s ? gcmText_(s.Delivered) : '', paid: s ? gcmText_(s.Paid) : '',
    outcome: s ? gcmText_(s.Outcome) : '', log: log, sfUrl: girSfBase_(), practice: girPracticeFor_(who, s), req: girReqInfo_(r, s, notice),
    recon: girRecon_(r, s, notice), duty: girDutyOf_(s, stage, r.ren, girEvents_(logRows)[r.key] || {}, today), late: s ? girJ_(s.Late, []) : [],
    premium: s ? girJ_(s.Premium, null) : null, closed: s ? girJ_(s.Closed, null) : null };
}
function girSfBase_() { try { return svcSfToken_().instance_url + '/'; } catch (e) { return ''; } }
/** The renewal without Salesforce's raw shape: what the pages and the letter need. */
function girPublic_(r) {
  return { key: r.key, policy: r.policy, line: r.line, lineLabel: r.lineLabel, client: r.client, account: r.account, ren: r.ren, month: r.month,
    owner: r.owner, contact: r.contact, noEnd: r.noEnd, lastPremium: r.lastPremium, lastCover: r.lastCover, assignees: r.assignees, trans: r.trans, newer: r.newer || null,
    items: r.items.map(function (x) {
      return { id: x.id, name: x.name, vehicle: x.vehicle, make: x.make, model: x.model, year: x.year, value: x.value, cover: x.cover, windscreen: x.windscreen,
        ncd: x.ncd, assignee: x.assignee, coverage: x.coverage, location: x.location, occupancy: x.occupancy, sums: x.sums, cats: x.cats,
        premium: x.premium, total: x.total, base: x.base === undefined ? null : x.base, mid: x.mid || null, from: x.from, to: x.to, noEnd: x.noEnd, policy: x.policy, trans: x.trans };
    }) };
}

/* ── last year, and every year before it ───────────────────────────────────────────────── */
/** The policy's whole history since inception, one entry a term, oldest first: the term's dates and policy number, what
 *  was insured and at what value, the premium and its change, what was billed and paid and when, the claims in the term,
 *  the desk's own renewal of that year, and, for staff only (opt.staff), that year's tasks with their last notes.
 *  opt.claims: the claims already read (girClaims_), so they are not read twice. A part Salesforce refuses is left out
 *  and named in `gaps`; the rest still comes. */
var GIR_HIST = { TASKS: 200, NOTES: 400, NOTE_LEN: 320, BILL_SLACK: 45 };
function girHistory_(r, opt) {
  opt = opt || {};
  var vehicles = r.items.map(function (x) { return x.vehicle; }).filter(String), where = [];
  if (r.shells.length) where.push('Client_Portfolio_Look_Up__c IN (' + gcmIn_(r.shells) + ')');
  if (vehicles.length) where.push('Vehicle__c IN (' + gcmIn_(vehicles) + ')');
  var empty = { years: [], vehicles: [], since: '', summary: null, gaps: [] };
  if (!where.length) return empty;
  var rows = [];
  try { rows = gcmQuery_('SELECT Id, Policy__c, Vehicle__c, Vehicle_Make__c, Model__c, Chassis__c, Serial_1__c, Serial_2__c, Serial_3__c, Serial_4__c, Make_Model_Category_1__c, ' +
    'Cover1__c, Total_Cover__c, Premium_01_Cover_01__c, Total_Premiums_Gov_t_Inclusive__c, Motor_Vehicle_Coverage_Type__c, Property_Coverage_Type__c, Property_Type__c, ' +
    'From__c, To__c, Risk_Location__c, TRANSACTIONS__c, TRANSACTIONS__r.Name, TRANSACTIONS__r.Renewal_Date__c, CreatedDate, Client_Portfolio_Look_Up__c FROM Risk_Details__c WHERE ' + where.join(' OR ') + ' ORDER BY From__c ASC'); } catch (e) { empty.error = String(e.message || e).slice(0, 200); return empty; }
  var mineV = {}; vehicles.forEach(function (v) { mineV[v] = 1; });
  rows = rows.filter(function (x) { return girPolKey_(x.Policy__c) === r.pk || (x.Vehicle__c && mineV[String(x.Vehicle__c).trim()]); });
  /* one row an item and term, as the month reads them (girDedupe_): a double entry is counted once, a mid-term change is
     added to the term it changed */
  rows = girDedupe_(rows.map(function (x) {
    var tr = x.TRANSACTIONS__r || {}, to = gcmYmd_(x.To__c);
    return { id: String(x.Id), raw: x, vehicle: String(x.Vehicle__c || '').trim(), chassis: String(x.Chassis__c || '').trim(), location: String(x.Risk_Location__c || '').trim(),
      cats: [1, 2, 3, 4].map(function (i) { return { serial: x['Serial_' + i + '__c'] || '', model: i === 1 ? x.Make_Model_Category_1__c || '' : '' }; }).filter(function (c) { return c.serial; }),
      coverage: x.Motor_Vehicle_Coverage_Type__c || x.Property_Coverage_Type__c || '', propType: x.Property_Type__c || '', cover: girNum_(x.Total_Cover__c), value: girNum_(x.Cover1__c),
      from: gcmYmd_(x.From__c) || (to ? girAddYears_(to, -1) : ''), to: to, total: girNum_(x.Total_Premiums_Gov_t_Inclusive__c),
      trans: x.TRANSACTIONS__c || '', transName: tr.Name || '', transRen: gcmYmd_(tr.Renewal_Date__c), created: String(x.CreatedDate || '') };
  })).keep;
  var years = {}, veh = {}, since = '', gaps = [], fullT = {};
  rows.forEach(function (row) {
    var x = row.raw, from = row.from;
    if (!from) return;
    if (!since || from < since) since = from;
    var y = from.slice(0, 4), t = years[y] || (years[y] = { year: y, from: from, to: '', premium: 0, cover: 0, items: 0, policies: [], risks: [], trans: [], bills: [], claims: [], tasks: [] });
    if (from < t.from) t.from = from;
    var to = gcmYmd_(x.To__c); if (to && to > t.to) t.to = to;
    var prem = girR_(row.total), val = girNum_(x.Cover1__c) || girNum_(x.Total_Cover__c);
    t.premium = girR_(t.premium + prem);
    t.cover += girNum_(x.Total_Cover__c) || girNum_(x.Cover1__c);
    t.items++;
    var pol = girPolShow_(x.Policy__c); if (pol && t.policies.indexOf(pol) < 0) t.policies.push(pol);
    var v = String(x.Vehicle__c || '').trim();
    t.risks.push({ kind: v ? 'vehicle' : x.Risk_Location__c ? 'location' : 'cover', label: v ? [x.Vehicle_Make__c, x.Model__c].filter(Boolean).join(' ') + ' (' + v + ')' : (x.Risk_Location__c || 'Cover'),
      value: val, premium: prem });
    if (x.TRANSACTIONS__c && t.trans.indexOf(gcmId15_(x.TRANSACTIONS__c)) < 0) { t.trans.push(gcmId15_(x.TRANSACTIONS__c)); fullT[gcmId15_(x.TRANSACTIONS__c)] = String(x.TRANSACTIONS__c); }
    if (v && mineV[v]) {
      var vv = veh[v] || (veh[v] = { reg: v, desc: [x.Vehicle_Make__c, x.Model__c].filter(Boolean).join(' '), years: [] });
      vv.years.push({ year: y, value: girNum_(x.Cover1__c), premium: prem });
    }
  });
  var list = Object.keys(years).sort().map(function (k) { return years[k]; });
  list.forEach(function (t, i) {
    var prev = list[i - 1];
    t.change = prev && prev.premium ? Math.round((t.premium - prev.premium) / prev.premium * 1000) / 10 : null;
    if (!t.to) t.to = gcmAddDays_(girAddYears_(t.from, 1), -1);
  });
  var yearOf = function (ymd) { if (!ymd) return null; for (var i = list.length - 1; i >= 0; i--) if (ymd >= list[i].from && ymd <= list[i].to) return list[i]; return null; };

  /* billing and payments, every year: the records the terms point to, and any billing record on the policy record */
  var tids = [], bills = {};
  list.forEach(function (t) { t.trans.forEach(function (id) { if (tids.indexOf(fullT[id]) < 0) tids.push(fullT[id]); }); });
  if (tids.length || r.shells.length) {
    var tw = []; if (tids.length) tw.push('Id IN (' + gcmIn_(tids) + ')'); if (r.shells.length) tw.push('INSURANCE_PORTFOLIO__c IN (' + gcmIn_(r.shells) + ')');
    var tsel = 'SELECT Id, Name, Renewal_Date__c, Billing_Premiums__c, Payments_Made__c, Premium_Owed__c, Policy_Renewed__c FROM TRANSACTIONS__c WHERE ';
    var trows = null;
    try { trows = gcmQuery_(tsel + tw.join(' OR ')); } catch (e) { try { trows = tids.length ? gcmQuery_(tsel + 'Id IN (' + gcmIn_(tids) + ')') : []; } catch (e2) { trows = null; } }
    if (trows === null) gaps.push('billing');
    (trows || []).forEach(function (b) {
      bills[gcmId15_(b.Id)] = { id: b.Id, name: b.Name || '', ren: gcmYmd_(b.Renewal_Date__c), billed: girNum_(b.Billing_Premiums__c), paid: girNum_(b.Payments_Made__c),
        owed: girNum_(b.Premium_Owed__c), renewed: b.Policy_Renewed__c || '', pays: [], firstPaid: '', lateDays: null };
    });
    var bids = Object.keys(bills);
    if (bids.length) {
      try {
        gcmQuery_('SELECT PMTS__c, Payment_Made__c, Date_Paid__c, Payment_Type__c FROM Payments__c WHERE PMTS__c IN (' + gcmIn_(bids.map(function (k) { return bills[k].id; })) + ')').forEach(function (x) {
          var b = bills[gcmId15_(x.PMTS__c)]; if (b) b.pays.push({ amount: girNum_(x.Payment_Made__c), on: gcmYmd_(x.Date_Paid__c), how: x.Payment_Type__c || '' });
        });
      } catch (e) { gaps.push('payments'); }
    }
    bids.forEach(function (id) {
      var b = bills[id];
      b.pays.sort(function (a, c) { return String(a.on).localeCompare(String(c.on)); });
      b.firstPaid = b.pays.length ? b.pays[0].on : '';
      b.lateDays = b.firstPaid && b.ren ? gcmDays_(b.ren, b.firstPaid) : null;
      var t = list.filter(function (y) { return y.trans.indexOf(id) >= 0; })[0];
      if (!t && b.ren) t = list.filter(function (y) { return Math.abs(gcmDays_(y.from, b.ren)) <= GIR_HIST.BILL_SLACK; })[0] || yearOf(b.ren);
      if (t) { if (!t.bills.some(function (z) { return gcmId15_(z.id) === id; })) t.bills.push(b); }
    });
  }

  /* claims, by the term they fell in */
  var claims = opt.claims || girClaims_(r), before = 0;
  claims.forEach(function (c) { var t = yearOf(c.on); if (t) t.claims.push({ on: c.on, type: c.type, status: c.status, paid: c.paid, vehicle: c.vehicle }); else before++; });

  /* the desk's own renewals of earlier years */
  var desk = {};
  try {
    girRows_(GIR.TAB).forEach(function (st) {
      var k = gcmText_(st.Key); if (k.indexOf(r.pk + '|') !== 0 || k === r.key) return;
      var a = girJ_(st['Client answer'], null);
      desk[k.split('|')[1]] = { month: k.split('|')[1], stage: gcmText_(st.Stage), sentAt: st['Sent at'] ? gcmWhen_(st['Sent at']) : '', answer: a ? a.decision : '',
        outcome: gcmText_(st.Outcome), proceedAt: st['Proceed at'] ? gcmWhen_(st['Proceed at']) : '', test: gcmText_(st.Test) === 'Y' };
    });
  } catch (e) {}
  list.forEach(function (t) { t.desk = desk[t.from.slice(0, 7)] || null; });

  /* staff: each year's tasks on its billing records, with their last notes */
  if (opt.staff) {
    var allB = Object.keys(bills);
    if (allB.length) {
      var tasks = [];
      try { tasks = gcmQuery_('SELECT Id, Subject, Status, IsClosed, CreatedDate, LastModifiedDate, ActivityDate, Owner.Name, WhatId FROM Task WHERE WhatId IN (' + gcmIn_(allB.map(function (k) { return bills[k].id; })) +
        ') ORDER BY CreatedDate ASC LIMIT ' + GIR_HIST.TASKS); } catch (e) { gaps.push('tasks'); }
      var notes = {};
      if (tasks.length) {
        try {
          gcmQuery_('SELECT ParentId, Body, CreatedDate, CreatedBy.Name FROM FeedItem WHERE ParentId IN (' + gcmIn_(tasks.map(function (t) { return t.Id; })) + ') ORDER BY CreatedDate DESC LIMIT ' + GIR_HIST.NOTES)
            .forEach(function (f) {
              var text = String(f.Body || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
              if (!text) return;
              var k2 = gcmId15_(f.ParentId), n2 = notes[k2] || (notes[k2] = []);
              n2.push({ on: gcmYmd_(f.CreatedDate), by: f.CreatedBy ? f.CreatedBy.Name || '' : '', text: text.slice(0, GIR_HIST.NOTE_LEN) });
            });
        } catch (e) { gaps.push('notes'); }
      }
      tasks.forEach(function (x) {
        var b = bills[gcmId15_(x.WhatId)]; if (!b) return;
        var t = list.filter(function (y) { return y.bills.indexOf(b) >= 0; })[0]; if (!t) return;
        var n3 = notes[gcmId15_(x.Id)] || [];
        t.tasks.push({ id: x.Id, subject: x.Subject || '', status: x.Status || '', closed: !!x.IsClosed, opened: gcmYmd_(x.CreatedDate), closedOn: x.IsClosed ? gcmYmd_(x.LastModifiedDate) : '',
          due: gcmYmd_(x.ActivityDate), owner: x.Owner ? x.Owner.Name || '' : '', renewal: /risk to renew|renew/i.test(String(x.Subject || '')), notes: n3.length, last: n3.slice(0, 3) });
      });
    }
  }
  list.forEach(function (t) { if (!opt.staff) delete t.tasks; delete t.trans; });

  /* the whole history in a line or two */
  var billed = 0, paid = 0, owed = 0, late = [], cp = 0, nClaims = 0;
  list.forEach(function (t) { t.bills.forEach(function (b) { billed += b.billed; paid += b.paid; owed += b.owed; if (b.lateDays !== null) late.push(b.lateDays); }); t.claims.forEach(function (c) { nClaims++; cp += c.paid || 0; }); });
  late.sort(function (a, b) { return a - b; });
  var summary = list.length ? { terms: list.length, since: since, first: list[0].premium, last: list[list.length - 1].premium, billed: girR_(billed), paid: girR_(paid), owed: girR_(owed),
    claims: nClaims, claimsPaid: girR_(cp), claimsBefore: before, clean: list.filter(function (t) { return !t.claims.length; }).length,
    payDays: late.length ? late[Math.floor((late.length - 1) / 2)] : null, paidLate: late.filter(function (d) { return d > GIR_INS.LATE_PAY; }).length } : null;
  return { years: list, vehicles: Object.keys(veh).map(function (k) { return veh[k]; }), since: since, summary: summary, gaps: gaps };
}
/** Claims on the policy's records or its vehicles (Claims Revised, the branch's claims object). */
function girClaims_(r) {
  var vehicles = r.items.map(function (x) { return String(x.vehicle || '').slice(0, 7); }).filter(String), where = [];
  if (r.shells.length) where.push('CLIENT_PORTFOLIO__c IN (' + gcmIn_(r.shells) + ')');
  if (vehicles.length) where.push('Vehicle__c IN (' + gcmIn_(vehicles) + ')');
  if (!where.length) return [];
  try {
    return gcmQuery_('SELECT Id, Name, Claim_Type__c, Claim_Status__c, Date_Claim_Submitted__c, Date_Closed__c, Claims_Paid__c, Submitted_Charges__c, Vehicle__c FROM Claims_Revised__c WHERE ' +
      where.join(' OR ') + ' ORDER BY Date_Claim_Submitted__c DESC').filter(function (c) { return !/health|life|critical|accidental death|maturity/i.test(String(c.Claim_Type__c || '')); })
      .map(function (c) { return { id: c.Id, type: c.Claim_Type__c || '', status: c.Claim_Status__c || '', on: gcmYmd_(c.Date_Claim_Submitted__c), closed: gcmYmd_(c.Date_Closed__c),
        paid: girNum_(c.Claims_Paid__c), asked: girNum_(c.Submitted_Charges__c), vehicle: c.Vehicle__c || '' }; });
  } catch (e) { return []; }
}
/** Last year's billing records, and what was paid on them and when. */
function girBills_(r) {
  if (!r.trans.length) return [];
  var out = [];
  try {
    var pays = {};
    try { gcmQuery_('SELECT PMTS__c, Payment_Made__c, Date_Paid__c, Payment_Type__c FROM Payments__c WHERE PMTS__c IN (' + gcmIn_(r.trans) + ')').forEach(function (x) {
      (pays[gcmId15_(x.PMTS__c)] = pays[gcmId15_(x.PMTS__c)] || []).push({ amount: girNum_(x.Payment_Made__c), on: gcmYmd_(x.Date_Paid__c), how: x.Payment_Type__c || '' }); }); } catch (e) {}
    gcmQuery_('SELECT Id, Name, Renewal_Date__c, Billing_Premiums__c, Payments_Made__c, Premium_Owed__c, Days_O_S__c, Policy_Renewed__c FROM TRANSACTIONS__c WHERE Id IN (' + gcmIn_(r.trans) + ')').forEach(function (t) {
      var p = (pays[gcmId15_(t.Id)] || []).sort(function (a, b) { return String(a.on).localeCompare(String(b.on)); });
      var first = p[0] ? p[0].on : '', ren = gcmYmd_(t.Renewal_Date__c);
      out.push({ id: t.Id, name: t.Name, ren: ren, billed: girNum_(t.Billing_Premiums__c), paid: girNum_(t.Payments_Made__c), owed: girNum_(t.Premium_Owed__c),
        renewed: t.Policy_Renewed__c || '', pays: p, firstPaid: first, lateDays: first && ren ? gcmDays_(ren, first) : null });
    });
  } catch (e) {}
  return out;
}
/** The open tasks on the client's renewal: on last year's billing records, the policy records, or naming the policy. */
function girTasks_(r) {
  var ids = r.trans.concat(r.shells), out = [], seen = {};
  var add = function (t) {
    if (seen[t.Id]) return; seen[t.Id] = 1;
    out.push({ id: t.Id, subject: t.Subject || '', status: t.Status || '', due: gcmYmd_(t.ActivityDate), owner: t.Owner ? t.Owner.Name || '' : '', ownerId: t.OwnerId || '',
      opened: gcmYmd_(t.CreatedDate), renewal: /risk to renew|renewal/i.test(String(t.Subject || '')) });
  };
  var sel = 'SELECT Id, Subject, Status, ActivityDate, OwnerId, Owner.Name, CreatedDate, WhatId FROM Task WHERE IsClosed = false AND ';
  try { if (ids.length) gcmQuery_(sel + 'WhatId IN (' + gcmIn_(ids) + ') ORDER BY CreatedDate DESC LIMIT 50').forEach(add); } catch (e) {}
  var d = girDigits_(r.policy);
  try { if (d && d.length >= 5) gcmQuery_(sel + "Subject LIKE '%" + svcSoqlLit_(d) + "%' ORDER BY CreatedDate DESC LIMIT 20").forEach(add); } catch (e) {}
  return out;
}

/* ── what the record says: the insights the desk opens on ───────────────────────────────── */
/* Facts off the record, most pressing first. level: act (do this), check (look at this), good (in the client's favour),
   note. Never advice to the client: a recommendation reaches a client only in a letter the branch manager or the Branch
   Manager's Assistant has approved. The value guide is the rule RenewalLines.gs uses: a vehicle loses about 6 to 12 per
   cent a year, rebuilding costs rise about 5 per cent a year; a guide range, never a figure filed for the client. */
var GIR_INS = { DEP_LOW: 0.06, DEP_HIGH: 0.12, DRIFT: 0.05, STALE_YEARS: 2, LATE_PAY: 30, BIG_RISE: 10 };
function girInsights_(r, hist, claims, bills, notice, today) {
  var out = [], add = function (level, title, text) { out.push({ level: level, title: title, text: text }); };
  var days = gcmDays_(today, r.ren), comp = r.items.some(function (x) { return /comprehensive|fire and theft|tpft/i.test(String(x.coverage || '')); });
  (r.noPol || []).forEach(function (f) {
    add('check', f.label + ' has no policy number in Salesforce', 'It is on the same billing record' + (f.trans ? ' (' + f.trans + ')' : '') + ' as ' + r.policy + ', so the desk counts it with this renewal. Add the policy number to its record.');
  });
  (r.fixes || []).forEach(function (f) {
    var term = function (t) { return tDmy_(t.from) + ' to ' + tDmy_(t.to); };
    if (f.kind === 'conflict') add('act', f.label + ': two different terms for one year', 'Salesforce has ' + [f.kept].concat(f.others).map(function (t) { return girMoney_(t.total) + ' (' + term(t) + ')'; }).join(' and ') +
      ' for the same ' + (/^Chassis|serial/.test(f.label) ? 'item' : 'vehicle') + '. The desk counts ' + girMoney_(f.kept.total) + ', the first entered. Check which is right before the letter goes, and correct the other in Salesforce.');
    if (f.kind === 'wrong') add('check', f.label + ': a second term in Salesforce for this year', f.others.map(function (t) { return girMoney_(t.total) + ' (' + term(t) + ')' + (t.trans ? ' on ' + t.trans : '') + (t.transYear ? ', a billing record for ' + t.transYear : ''); }).join('; ') +
      '. The desk counts ' + girMoney_(f.kept.total) + ', the term on this year\'s billing record' + (f.kept.trans ? ' (' + f.kept.trans + ')' : '') + '. Correct or remove the other in Salesforce.');
    if (f.kind === 'dup') add('check', f.label + ' is in Salesforce ' + f.n + ' times for one term', 'The same term (' + term(f) + ', ' + girMoney_(f.total) + ') is entered ' + f.n + ' times. The desk counts it once' +
      (f.extra.length ? '; the extra is on ' + f.extra.join(', ') + (f.kept ? ', not ' + f.kept : '') : '') + '. Remove the extra in Salesforce so reports count it once too.');
    if (f.kind === 'mid') add('note', f.label + ': a mid-term change is in last year\'s premium', girMoney_(f.add) + ' from ' + tDmy_(f.from) + ', kept in Salesforce as a term of its own, is added to the term: ' +
      girMoney_(f.base) + ' + ' + girMoney_(f.add) + ' = ' + girMoney_(f.total) + '.');
  });
  if (!r.contact.email) add('act', 'No e-mail for the client', 'Salesforce has no e-mail for ' + (r.contact.name || 'the client') + '. Add it (or type it on the letter step) before the letter can go.');
  if (!notice && days !== null && days <= 35) add('act', 'Guardian General’s notice is not read yet', 'The renewal is in ' + days + ' days. Find the notice in support@ (step 2), or ask CRMS Renewals for it.');
  if (days !== null && days < girLetterBy_() && days >= 0) add('act', 'The letter is due now', 'The letter should go at least ' + girLetterBy_() + ' days before the renewal; there are ' + days + '.');
  if (notice && notice.total && r.lastPremium) {
    var pct = Math.round((notice.total - r.lastPremium) / r.lastPremium * 1000) / 10;
    if (pct >= GIR_INS.BIG_RISE) add('check', 'The premium rises ' + pct + '%', 'From ' + girMoney_(r.lastPremium) + ' last year to ' + girMoney_(notice.total) + '. Explain why in the letter (rates, values, claims) before the client asks.');
    else if (pct <= -1) add('good', 'The premium falls ' + Math.abs(pct) + '%', 'From ' + girMoney_(r.lastPremium) + ' to ' + girMoney_(notice.total) + '.');
    else if (pct >= 1) add('note', 'The premium rises ' + pct + '%', 'From ' + girMoney_(r.lastPremium) + ' last year to ' + girMoney_(notice.total) + '.');
    else add('note', 'The premium is about the same', girMoney_(r.lastPremium) + ' last year, ' + girMoney_(notice.total) + ' this year (' + (pct > 0 ? '+' : '') + pct + '%).');
  }
  if (hist && hist.years && hist.years.length > 1) {
    var f = hist.years[0], l = hist.years[hist.years.length - 1];
    add('note', 'With us since ' + f.year, hist.years.length + ' terms on record. The premium went from ' + girMoney_(f.premium) + ' (' + f.year + ') to ' + girMoney_(l.premium) + ' (' + l.year + ').');
  }
  /* each vehicle's value over the years, and the guide */
  (hist && hist.vehicles || []).forEach(function (v) {
    var ys = v.years.filter(function (y) { return y.value; });
    if (ys.length < 2) return;
    var last = ys[ys.length - 1], same = 0;
    for (var i = ys.length - 2; i >= 0 && ys[i].value === last.value; i--) same++;
    if (same >= GIR_INS.STALE_YEARS - 1) add('check', v.reg + ': the value has not moved since ' + ys[ys.length - 1 - same].year, 'Carried at ' + girWhole_(last.value) + ' for ' + (same + 1) + ' terms. A vehicle usually loses ' +
      Math.round(GIR_INS.DEP_LOW * 100) + '–' + Math.round(GIR_INS.DEP_HIGH * 100) + '% a year: a fair figure now might be ' + girWhole_(last.value * (1 - GIR_INS.DEP_HIGH)) + ' to ' + girWhole_(last.value * (1 - GIR_INS.DEP_LOW)) +
      '. The client confirms their own figure: an over-valued vehicle pays premium for value a claim will not pay.');
  });
  if (notice && notice.items) notice.items.forEach(function (n) {
    if (n.kind !== 'vehicle' || !n.value) return;
    var was = r.items.filter(function (x) { return x.vehicle && x.vehicle.replace(/\W/g, '') === String(n.reg || '').replace(/\W/g, ''); })[0];
    if (was && was.value && n.value !== was.value) add('note', n.reg + ': Guardian General has the value at ' + girWhole_(n.value), Math.round((was.value - n.value) / was.value * 100) + '% below last year’s ' + girWhole_(was.value) + '.');
  });
  if (r.line === 'home' || r.line === 'property') {
    var ys2 = (hist && hist.years || []).filter(function (y) { return y.cover; });
    if (ys2.length >= GIR_INS.STALE_YEARS) {
      var lastC = ys2[ys2.length - 1].cover, sameC = 0;
      for (var j = ys2.length - 2; j >= 0 && Math.abs(ys2[j].cover - lastC) < 1; j--) sameC++;
      if (sameC >= GIR_INS.STALE_YEARS - 1) {
        var yrs = sameC + 1, now = lastC * Math.pow(1 + GIR_INS.DRIFT, yrs), share = Math.round(lastC / now * 100);
        add('check', 'The sums insured have not changed since ' + ys2[ys2.length - 1 - sameC].year, girWhole_(lastC) + ' for ' + yrs + ' terms. If rebuilding costs rose about ' + Math.round(GIR_INS.DRIFT * 100) +
          '% a year, the cover is now about ' + share + '% of the cost, and under average a TT$100,000 loss would pay about ' + girWhole_(100000 * share / 100) + '. Ask the client to confirm the sums.');
      }
    }
    if (notice && notice.adequacy) add('note', 'Guardian General asks for the sums to be reviewed', 'The notice asks the client to check that the sums insured reflect the current replacement cost.');
  }
  if (notice && notice.declaration) add('act', 'Declarations are needed', 'This cover is written on a declaration basis: the actual figures for last year and the estimate for next year must go with the instruction.');
  var needs = girReqList_(notice);
  if (needs.length) add('act', 'Guardian General needs ' + needs.length + ' item' + (needs.length === 1 ? '' : 's') + ' before it renews', needs.join('; ') + '. A Servicing task for sales support carries them' + (girIsCompany_(r) ? ', with Guardian General\'s due diligence check list filled in' : '') + '.');
  if (notice && notice.items && r.line !== 'motor') {
    var nSum = notice.items.reduce(function (t, x) { return t + (Number(x.value) || 0); }, 0);
    if (nSum > 0 && r.lastCover > 0 && Math.abs(nSum - r.lastCover) / r.lastCover > 0.05) add('check', 'The notice and Salesforce disagree on the sum insured', 'Guardian General\'s notice has ' + girWhole_(nSum) + ' (the sum as expiring); Salesforce has ' + girWhole_(r.lastCover) + ' on last year\'s terms. Check which is right before the letter states it.');
  }
  var recent = (claims || []).filter(function (c) { return c.on && c.on >= girAddYears_(today, -3); }), open = (claims || []).filter(function (c) { return /open/i.test(c.status); });
  if (open.length) add('check', open.length + ' claim' + (open.length === 1 ? '' : 's') + ' still open', open.map(function (c) { return c.type + (c.vehicle ? ' ' + c.vehicle : '') + ' (' + tDmy_(c.on) + ')'; }).join('; ') + '. An open claim may change the renewal terms.');
  if (recent.length) add('note', recent.length + ' claim' + (recent.length === 1 ? '' : 's') + ' in three years', recent.map(function (c) { return tDmy_(c.on) + ' ' + c.type + (c.paid ? ', paid ' + girMoney_(c.paid) : ''); }).join('; ') + '.');
  else if (claims) add('good', 'No claims on record in three years', 'Nothing in Claims Revised on this policy or its vehicles since ' + tDmy_(girAddYears_(today, -3)) + '.');
  (bills || []).forEach(function (b) {
    if (b.owed > 1) add('act', girMoney_(b.owed) + ' still owed on last year', b.name + ' (' + tDmy_(b.ren) + '): billed ' + girMoney_(b.billed) + ', paid ' + girMoney_(b.paid) + '. Settle it before the renewal goes to Guardian General.');
    if (b.lateDays !== null && b.lateDays > GIR_INS.LATE_PAY) add('check', 'Last year was paid ' + b.lateDays + ' days after the renewal', 'Send the letter early and offer the ways to pay (Solis Credit financing included).');
  });
  if (r.assignees.length) add('act', r.assignees.join(', ') + ' on the policy', 'A bank or financier is named on the policy: it needs the renewal certificate once the schedule is ready.');
  if (r.noEnd) add('check', 'An end date is missing in Salesforce', 'At least one item has no To date, so it does not show on a renewals list. The new term will carry its dates.');
  if (r.owner && r.owner.name && !r.owner.active) add('check', 'The account owner has left', r.owner.name + ' is no longer an active Salesforce user: ask the branch manager to reassign the account.');
  if (/household/i.test(r.acctRt || '') && /\b(ltd|limited|inc|company|co\.)\b/i.test(r.client || '')) add('note', 'A company filed as a household', r.client + ' is a HOUSEHOLD account in Salesforce. Change it to Commercial Client.');
  if (days !== null && days <= GIR.VALUE_DAYS && (comp || r.line === 'home' || r.line === 'property')) add('check', 'Value check due', 'Ask the client to confirm ' + (r.line === 'motor' ? 'each vehicle’s value' : 'the sums insured') + ' (and anything sold or added) before the letter goes.');
  var rank = { act: 0, check: 1, good: 2, note: 3 };
  out.sort(function (a, b) { return rank[a.level] - rank[b.level]; });
  return out;
}

/* ── Guardian General's notice, from the support@ inbox ────────────────────────────────── */
/** A Graph request on the support@ mailbox. Needs Mail.Read on the Entra app (the inbox reader already uses it). */
function girGraph_(path) {
  var res = UrlFetchApp.fetch('https://graph.microsoft.com/v1.0/users/' + encodeURIComponent(TRANSITION.MS_FROM) + path,
    { muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + tMsToken_() } });
  var code = res.getResponseCode();
  if (code !== 200) throw new Error('The support@ inbox could not be read (HTTP ' + code + (code === 403 ? ': the Entra app needs the Graph permission Mail.Read' : '') + ').');
  return JSON.parse(res.getContentText());
}
/** Messages in support@ that mention a policy number's digits, newest first. */
function girSearch_(digits) {
  var j = girGraph_('/messages?$search=' + encodeURIComponent('"' + digits + '"') + '&$select=id,subject,from,receivedDateTime,hasAttachments,bodyPreview&$top=40');
  return (j.value || []).map(function (m) {
    return { id: m.id, subject: String(m.subject || ''), from: String(((m.from || {}).emailAddress || {}).address || '').toLowerCase(), name: String(((m.from || {}).emailAddress || {}).name || ''),
      at: m.receivedDateTime, ts: new Date(m.receivedDateTime).getTime(), att: !!m.hasAttachments, preview: String(m.bodyPreview || '').slice(0, 400) };
  }).sort(function (a, b) { return b.ts - a.ts; });
}
/** Messages in support@ about a policy, searched every way the number is written: "TTCPL0100001", "0100001" and "100001"
 *  (Outlook's search matches whole words, so a number without its leading zeros never finds "TTCPL0100001"). */
function girSearchPol_(policy) {
  var m = /([A-Z]{2})\s*([A-Z]{3})\s*(\d+)/i.exec(String(policy || ''));
  if (!m) return [];
  var full = m[3], bare = full.replace(/^0+/, ''), qs = [(m[1] + m[2] + full).toUpperCase(), full, bare].filter(function (q, i, a) { return q && a.indexOf(q) === i; });
  var seen = {}, out = [];
  qs.forEach(function (q) { girSearch_(q).forEach(function (x) { if (!seen[x.id]) { seen[x.id] = 1; out.push(x); } }); });
  return out.sort(function (a, b) { return b.ts - a.ts; });
}
/** gcm.renNoticeFind: the renewal notices for this policy in support@ (Guardian General's IFORM PDFs). */
function girNoticeFind_(p) {
  var who = girWho_(p);
  if (!who.ok) return who;
  if (String(p.mode || '') === 'mails') return girMails_(p, who);
  if (String(p.mode || '') === 'mail') return girMailOne_(p, who);
  if (!tMsCreds_()) return { ok: false, error: 'Microsoft 365 is not set up in this project, so the support@ inbox cannot be read. Type the figures from the notice instead.' };
  var m = /^(.+)\|(\d{4}-\d{2})$/.exec(String(p.key || ''));
  var digits = m ? (/(\d{5,})$/.exec(m[1]) || [])[1] : '';
  if (!digits) return { ok: false, error: 'That renewal has no policy number to search for.' };
  /* the policy as written (the page sends it), else rebuilt from the key with its number padded to seven digits */
  var pol = p.policy && girPolKey_(p.policy) === m[1] ? String(p.policy) : m[1].slice(0, 2) + ' ' + m[1].slice(2, 5) + ' ' + ('0000000' + digits).slice(-Math.max(7, digits.length));
  var out = [];
  try {
    girSearchPol_(pol).filter(function (x) { return x.att; }).slice(0, 12).forEach(function (x) {
      var atts = girGraph_('/messages/' + encodeURIComponent(x.id) + '/attachments?$select=id,name,contentType,size').value || [];
      atts.forEach(function (a) {
        var n = String(a.name || ''), flat = n.toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (!/pdf/i.test(String(a.contentType || '') + n) || flat.indexOf(digits) < 0) return;
        out.push({ msg: x.id, att: a.id, name: n, size: a.size || 0, at: gcmWhen_(x.at), ts: x.ts, subject: x.subject, from: x.name || x.from, notice: /IFORM|RENEWAL/i.test(n) });
      });
    });
  } catch (e) { return { ok: false, error: String(e && e.message ? e.message : e).slice(0, 300) }; }
  out.sort(function (a, b) { return (b.notice - a.notice) || (b.ts - a.ts); });
  return { ok: true, found: out.slice(0, 10) };
}
/* THE E-MAIL TRAIL (6 Dec 2026: "pull in the email history where I was emailed and responses ... I am seeing the emails
   where Guardian responded"). Every message in support@ (received and sent) about this renewal: those carrying the policy
   number, every way it is written, and those to or from the client's own address. Read through gcm.renNoticeFind with
   mode 'mails' (the list) and 'mail' (one message), so GroupClients.gs needs no paste. Staff only: girWho_. */
var GIR_MAILS = { MAX: 60, BODY: 12000, BACK_DAYS: 400 };
function girMailWho_(addr, client) {
  var a = String(addr || '').toLowerCase();
  if (!a) return 'other';
  if (GIR_OURS.test(a) || a === String(TRANSITION.MS_FROM || '').toLowerCase()) return 'us';
  if (client && a === client) return 'client';
  if (/@(myguardiangroup|guardiangroup|guardianlife|ggil)\./i.test(a) || /@myguardiangroup\.com$/i.test(a)) return 'guardian';
  return 'other';
}
function girMails_(p, who) {
  if (!tMsCreds_()) return { ok: false, error: 'Microsoft 365 is not set up in this project, so the support@ inbox cannot be read.' };
  var r = girFind_(p.key);
  if (!r) return { ok: false, error: 'That renewal is not in Salesforce for that month any more.' };
  var st = girState_()[r.key] || null, client = String((st && gcmText_(st['E-mail'])) || r.contact.email || '').toLowerCase();
  var since = Date.now() - GIR_MAILS.BACK_DAYS * 864e5, seen = {}, out = [], gaps = [];
  var add = function (j) {
    (j.value || []).forEach(function (m) {
      if (!m || seen[m.id]) return; seen[m.id] = 1;
      var ts = new Date(m.receivedDateTime || m.sentDateTime).getTime();
      if (!ts || ts < since) return;
      var fa = String(((m.from || {}).emailAddress || {}).address || '').toLowerCase();
      var to = (m.toRecipients || []).concat(m.ccRecipients || []).map(function (x) { return String((x.emailAddress || {}).address || '').toLowerCase(); }).filter(String);
      var fw = girMailWho_(fa, client);
      out.push({ id: m.id, ts: ts, at: gcmWhen_(new Date(ts)), subject: String(m.subject || '(no subject)'), from: String(((m.from || {}).emailAddress || {}).name || fa), fromAddr: fa,
        who: fw, to: to.slice(0, 8), toGuardian: to.some(function (a) { return girMailWho_(a, client) === 'guardian'; }), toClient: !!client && to.indexOf(client) >= 0,
        att: !!m.hasAttachments, preview: String(m.bodyPreview || '').slice(0, 300), link: String(m.webLink || ''), conv: String(m.conversationId || '') });
    });
  };
  var sel = '&$select=id,subject,from,toRecipients,ccRecipients,receivedDateTime,sentDateTime,hasAttachments,bodyPreview,webLink,conversationId&$top=40';
  var m = /([A-Z]{2})\s*([A-Z]{3})\s*(\d+)/i.exec(String(r.policy || ''));
  var qs = m ? [(m[1] + m[2] + m[3]).toUpperCase(), m[3], m[3].replace(/^0+/, '')] : [];
  (r.items || []).forEach(function (x) { if (x.vehicle && qs.length < 8) qs.push(String(x.vehicle).replace(/\s+/g, '')); });
  qs.filter(function (q, i, a) { return q && q.length >= 4 && a.indexOf(q) === i; }).forEach(function (q) {
    try { add(girGraph_('/messages?$search=' + encodeURIComponent('"' + q + '"') + sel)); } catch (e) { gaps.push(String(e && e.message ? e.message : e).slice(0, 160)); }
  });
  if (client && gcmEmailOk_(client) && !girOurAddress_(client)) {
    try { add(girGraph_('/messages?$search=' + encodeURIComponent('"participants:' + client + '"') + sel)); } catch (e) { gaps.push(String(e && e.message ? e.message : e).slice(0, 160)); }
  }
  out.sort(function (a, b) { return b.ts - a.ts; });
  var list = out.slice(0, GIR_MAILS.MAX);
  return { ok: true, mails: list, client: client, gaps: gaps.filter(function (g, i, a) { return a.indexOf(g) === i; }),
    counts: { all: list.length, guardian: list.filter(function (x) { return x.who === 'guardian' || x.toGuardian; }).length, client: list.filter(function (x) { return x.who === 'client' || x.toClient; }).length } };
}
function girMailOne_(p, who) {
  if (!tMsCreds_()) return { ok: false, error: 'Microsoft 365 is not set up in this project.' };
  try {
    var j = girGraph_('/messages/' + encodeURIComponent(String(p.msg || '')) + '?$select=subject,body,from,toRecipients,ccRecipients,receivedDateTime,webLink,hasAttachments');
    var html = String((j.body || {}).content || ''), text = String((j.body || {}).contentType || '').toLowerCase() === 'text' ? html
      : html.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<(br|\/p|\/div|\/tr|\/li|\/h\d)[^>]*>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    text = text.replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, GIR_MAILS.BODY);
    var atts = [];
    if (j.hasAttachments) { try { atts = (girGraph_('/messages/' + encodeURIComponent(String(p.msg || '')) + '/attachments?$select=id,name,contentType,size').value || []).map(function (a) { return { id: a.id, name: String(a.name || ''), size: a.size || 0, pdf: /pdf/i.test(String(a.contentType || '') + a.name) }; }); } catch (e) {} }
    return { ok: true, text: text, link: String(j.webLink || ''), atts: atts };
  } catch (e) { return { ok: false, error: String(e && e.message ? e.message : e).slice(0, 300) }; }
}
/** gcm.renNoticePdf: one attachment's bytes, for the desk to read in the browser. */
function girNoticePdf_(p) {
  var who = girWho_(p);
  if (!who.ok) return who;
  if (!tMsCreds_()) return { ok: false, error: 'Microsoft 365 is not set up in this project.' };
  try {
    var a = girGraph_('/messages/' + encodeURIComponent(p.msg) + '/attachments/' + encodeURIComponent(p.att));
    if (!a.contentBytes) return { ok: false, error: 'That attachment could not be read.' };
    if (a.size > 4000000) return { ok: false, error: 'That attachment is too large to read here.' };
    return { ok: true, name: a.name, b64: a.contentBytes };
  } catch (e) { return { ok: false, error: String(e && e.message ? e.message : e).slice(0, 300) }; }
}

/* ── the letter ────────────────────────────────────────────────────────────────────────── */
var GIR_DRAFT_SYSTEM = [
  'You draft the personal part of a renewal letter from the Ricky Rampersad Branch of Guardian Life of the Caribbean, in Trinidad and Tobago, to a client whose general insurance policy (motor, home, commercial property, liability, workers\' compensation, machinery, bond or marine) with Guardian General Insurance renews soon.',
  'The letter already carries, in tables, what renews, the premium this year and last, the history since inception, the documents needed and how to approve. You write only three parts:',
  '  opening: two or three warm, plain sentences to the client: thank them, say the renewal date, and say in one sentence what changed this year (the premium up or down, a value, nothing).',
  '  points: up to four things worth the client\'s attention before they approve, each a short title and one or two sentences, drawn ONLY from the facts given (a value that has not changed in years, sums insured that may be low, a bank that needs the certificate, documents Guardian General needs, a payment still owed, no claims). Phrase each as something for the client to consider or confirm, never as an instruction or a promise.',
  '  closing: one sentence inviting them to approve, or to tell us what has changed, on their renewal page.',
  'A licensed manager reads and approves everything before it goes. Rules:',
  '- Use only the facts given. Never invent a figure, a date, a discount, a benefit or a reason. Never quote a premium that is not in the facts.',
  '- No pressure, no fear, no "act now". No advice to cancel, to replace, or to buy anything; a suggestion to review a value or sums insured is fine.',
  '- Do not mention internal matters: Salesforce, data errors, account owners, other clients.',
  '- Write "we" for the branch. No greeting line and no sign-off: the letter adds them.',
  'Answer with JSON only: {"opening": "...", "points": [{"title": "...", "text": "..."}], "closing": "..."}'
].join('\n');
/** The facts a letter may use, in plain words. */
function girFacts_(r, hist, claims, bills, notice, insights, values) {
  var f = ['Client: ' + r.client + (r.contact.first ? ' (contact first name ' + r.contact.first + ')' : ''), 'Cover: ' + r.lineLabel + ', policy ' + r.policy,
    'Renewal date: ' + tDmy_(r.ren), 'Last year\'s premium, tax included: ' + girMoney_(r.lastPremium)];
  if (notice) f.push('This year\'s premium on Guardian General\'s notice: ' + girMoney_(notice.premium) + ' + tax ' + girMoney_(notice.tax) + ' = ' + girMoney_(notice.total) + ', for ' + tDmy_(notice.from) + ' to ' + tDmy_(notice.to));
  r.items.forEach(function (x) {
    var nv = values && values[x.id] ? values[x.id].value : 0;
    f.push('Item: ' + girItemLabel_(x) + (x.value ? ', value or sum insured ' + girWhole_(nv || x.value) + (nv && nv !== x.value ? ' (client\'s new figure; was ' + girWhole_(x.value) + ')' : '') : '') + (x.assignee ? ', bank on the policy ' + x.assignee : ''));
  });
  if (hist && hist.years && hist.years.length) f.push('History: ' + hist.years.map(function (y) { return y.year + ' ' + girMoney_(y.premium); }).join('; '));
  if (claims) f.push('Claims in three years: ' + (claims.filter(function (c) { return c.on >= girAddYears_(gcmToday_(), -3); }).length || 'none'));
  (bills || []).forEach(function (b) { if (b.owed > 1) f.push('Still owed on last year: ' + girMoney_(b.owed)); });
  if (notice && notice.reqs && notice.reqs.length) f.push('Documents Guardian General needs: ' + notice.reqs.join('; '));
  (insights || []).filter(function (i) { return i.level === 'check' || i.level === 'good'; }).forEach(function (i) { f.push('Observation: ' + i.title + '. ' + i.text); });
  return f;
}
function girItemLabel_(x) {
  if (x.vehicle) return [x.year, x.make, x.model].filter(String).join(' ') + ' (' + x.vehicle + ')' + (x.coverage ? ', ' + x.coverage : '');
  if (x.location) return x.location + (x.sums && x.sums.length ? ': ' + x.sums.map(function (s) { return s.label + ' ' + girWhole_(s.value); }).join(', ') : '');
  if (x.cats && x.cats.length) return x.cats.map(function (c) { return [c.cat, c.model, c.serial ? 'serial ' + c.serial : ''].filter(String).join(' ') + (c.value ? ' ' + girWhole_(c.value) : ''); }).join('; ');
  return x.coverage || x.name || 'Cover';
}
/** The letter's own words without the AI: plain, from the facts. */
function girTemplate_(r, notice) {
  var first = r.contact.first || '', up = notice && notice.total && r.lastPremium ? Math.round((notice.total - r.lastPremium) / r.lastPremium * 1000) / 10 : null;
  var noun = (GIR_LINES[r.line] && GIR_LINES[r.line].noun) || r.lineLabel.toLowerCase();
  if (r.line === 'motor' && r.items.length > 1) noun = 'vehicles';
  return { opening: 'Thank you for insuring your ' + noun + ' with us. Your policy ' + r.policy + ' renews on ' + tDmy_(r.ren) + '. ' +
      (up === null ? 'Below is what renews, with last year\'s value and premium beside this year\'s. Choose your values and how to pay on your renewal page, and Guardian General will confirm this year\'s premium; we will tell you it as soon as they do.' : up > 0.5 ? 'This year\'s premium is ' + girMoney_(notice.total) + ', ' + up + '% more than last year.' : up < -0.5 ? 'This year\'s premium is ' + girMoney_(notice.total) + ', ' + Math.abs(up) + '% less than last year.' : 'This year\'s premium is ' + girMoney_(notice.total) + ', about the same as last year.'),
    points: [], closing: 'Please approve your renewal, or tell us what has changed, on your renewal page.', ai: false };
}
/** Draft with AI: the three personal parts, from the facts. A person edits and an approver approves before anything goes. */
function girDraftAi_(r, facts) {
  if (!gcmAiKey_()) return null;
  try {
    var j = girJsonOf_(gcmClaude_(GIR_DRAFT_SYSTEM, 'Write the three parts for this renewal.\n\nFacts:\n- ' + facts.join('\n- ')));
    if (!j || !j.opening) return null;
    return { opening: String(j.opening).slice(0, 900), points: (Array.isArray(j.points) ? j.points : []).slice(0, 4).map(function (x) { return { title: String(x.title || '').slice(0, 120), text: String(x.text || '').slice(0, 500) }; })
      .filter(function (x) { return x.title || x.text; }), closing: String(j.closing || '').slice(0, 400), ai: true };
  } catch (e) { return null; }
}
/** The letter as the client reads it. o.test: a banner naming who it would have gone to. */
function girLetterHtml_(r, st, o) {
  o = o || {};
  var notice = st.notice || {}, L = st.letter || girTemplate_(r, notice), values = st.values || {}, hist = st.hist || { years: [] };
  var first = girFirst_(r.contact.first || r.contact.name) || 'there', link = GIR.SITE + '?e=' + encodeURIComponent(st.email || '') + '&k=' + encodeURIComponent(r.key);
  var holder = st.holder || 'our renewals team';
  var td = 'padding:8px 10px;border-bottom:1px solid #e7ebf2;font:14px/1.4 Arial,sans-serif;color:#1d2b3a', th = td + ';font-weight:700;background:#f4f6fa';
  /* EVERY RISK WITH ITS COVER, LAST YEAR AND THIS YEAR (3 December 2026: "mention the comprehensive and the third party,
     with data built in if it was renewed last year, at what value and what premium was paid"). Showing last year's
     premium beside the new one is the single disclosure that most helps a client judge a renewal (FCA PS16/21's own
     evaluation), and a value that falls with the vehicle keeps the client from being under-insured at a claim. */
  var items = r.items.map(function (x) {
    var nn = (notice.items || []).filter(function (n) { return n.reg && x.vehicle && n.reg.replace(/\W/g, '') === x.vehicle.replace(/\W/g, ''); })[0];
    var third = /third\s*party/i.test(String(x.coverage || '')), lastV = x.value || x.cover || 0;
    var nv = values[x.id] ? values[x.id].value : 0, val = nv || (nn && nn.value) || (x.vehicle && !third && girAdjustable_(x) && lastV ? Math.round(lastV * (1 - girSuggestPct_() / 100)) : lastV);
    var cov = x.vehicle ? (third ? 'Third party' : String(x.coverage || 'Comprehensive').replace(/^(private|commercial)\s+/i, '')) : String(x.coverage || '');
    var lastCell = (x.vehicle && third ? 'Third party' : lastV ? girWhole_(lastV) : '') + (x.total ? '<br><span style="color:#5b6670">premium ' + girMoney_(x.total) + '</span>' : '');
    var nowCell = (x.vehicle && third ? 'Covers others only' : val ? girWhole_(val) + (x.vehicle && !nv && !(nn && nn.value) && val !== lastV ? '<br><span style="color:#5b6670">proposed, ' + girSuggestPct_() + '% under last year</span>' : '') : '') +
      (nn && nn.total ? '<br><span style="color:#5b6670">premium ' + girMoney_(nn.total) + '</span>' : '');
    return '<tr><td style="' + td + '">' + girEsc_(x.vehicle && x.coverage ? girItemLabel_(x).replace(/, [^,]*$/, '') : girItemLabel_(x)) + '</td><td style="' + td + '">' + girEsc_(cov) + '</td><td style="' + td + ';text-align:right">' + lastCell + '</td><td style="' + td + ';text-align:right">' + nowCell + '</td></tr>';
  }).join('');
  var lastYear = (hist.years || []).slice(-1)[0], lastPaid = 0, lastPaidOn = '', lastOwed = 0;
  if (lastYear) (lastYear.bills || []).forEach(function (b) { lastPaid += b.paid || 0; lastOwed += b.owed || 0; if (b.firstPaid && (!lastPaidOn || b.firstPaid < lastPaidOn)) lastPaidOn = b.firstPaid; });
  var renewedLine = lastYear ? 'You renewed with us last year, ' + tDmy_(lastYear.from) + (lastYear.to ? ' to ' + tDmy_(lastYear.to) : '') + ', at a premium of ' + girMoney_(lastYear.premium || r.lastPremium) + ', tax included' +
    (lastPaid ? ', paid' + (lastPaidOn ? ' on ' + tDmy_(lastPaidOn) : '') : '') + (lastOwed > 1 ? ' (' + girMoney_(lastOwed) + ' is still owed on it)' : '') + '.' : '';
  var change = notice.total && r.lastPremium ? Math.round((notice.total - r.lastPremium) / r.lastPremium * 1000) / 10 : null;
  /* every year since the policy began, oldest first; a year with a claim says so */
  var hy = hist.years || [], hmax = Math.max.apply(null, hy.map(function (z) { return z.premium || 1; }).concat([1]));
  var histRows = hy.map(function (y) {
    var w = Math.max(4, Math.round((y.premium || 0) / hmax * 150)), nc = (y.claims || []).length;
    return '<tr><td style="' + td + ';white-space:nowrap">' + y.year + (nc ? '<br><span style="font-size:12px;color:#8a5a00">' + nc + ' claim' + (nc === 1 ? '' : 's') + '</span>' : '') + '</td>' +
      '<td style="' + td + '"><span style="display:inline-block;height:10px;width:' + w + 'px;background:#2D5BB9;border-radius:3px"></span></td>' +
      '<td style="' + td + ';text-align:right;white-space:nowrap">' + girMoney_(y.premium) + (y.change !== null && y.change !== undefined ? '<br><span style="font-size:12px;color:#5b6670">' + (y.change > 0 ? '+' : '') + y.change + '%</span>' : '') + '</td></tr>';
  }).join('');
  var hs = hist.summary, histLine = hs ? 'With us since ' + tDmy_(hs.since) + ': ' + hs.terms + ' term' + (hs.terms === 1 ? '' : 's') +
    (hs.claims ? ', ' + hs.claims + ' claim' + (hs.claims === 1 ? '' : 's') + ' in that time' : ', and no claims in that time') + '. Your page shows every year in full.' : '';
  var points = (L.points || []).map(function (x) { return '<tr><td style="padding:10px 0;border-bottom:1px solid #eee;font:14px/1.5 Arial,sans-serif;color:#1d2b3a"><b>' + girEsc_(x.title) + '</b><br>' + girEsc_(x.text) + '</td></tr>'; }).join('');
  var reqs = (notice.reqs || []).map(function (q) { return '<li style="margin:3px 0">' + girEsc_(q) + '</li>'; }).join('');
  var btn = '<a href="' + link + '" style="display:inline-block;background:#0d1f33;color:#fff;text-decoration:none;font:700 15px Arial,sans-serif;padding:13px 22px;border-radius:9px">Review and approve your renewal</a>';
  var html = (o.banner ? '<div style="background:#fff4d6;border:1px solid #e3c25b;padding:10px 14px;font:13px Arial,sans-serif;margin-bottom:12px">' + o.banner + '</div>' : '') +
    '<div style="max-width:640px;margin:0 auto;background:#fff;border:1px solid #e3e7ee;border-radius:12px;overflow:hidden">' +
    '<div style="background:#0d1f33;padding:18px 22px;color:#fff;font:700 18px Arial,sans-serif"><img src="' + GIR.LOGO + '" alt="" width="40" height="40" style="vertical-align:middle;border-radius:8px;margin-right:10px">Your ' + girEsc_(r.lineLabel.toLowerCase()) + ' renewal · ' + girEsc_(tDmy_(r.ren)) + '</div>' +
    '<div style="padding:20px 22px;font:15px/1.6 Arial,sans-serif;color:#1d2b3a">' +
    '<p>Dear ' + girEsc_(first) + ',</p><p>' + girEsc_(L.opening || '') + '</p>' +
    '<p style="margin:18px 0 6px;font-weight:700">What renews · policy ' + girEsc_(r.policy) + '</p>' + (renewedLine ? '<p style="margin:0 0 8px;font-size:14px">' + girEsc_(renewedLine) + '</p>' : '') +
    '<table style="width:100%;border-collapse:collapse"><tr><td style="' + th + '">What is insured</td><td style="' + th + '">Cover</td><td style="' + th + ';text-align:right">Last year</td><td style="' + th + ';text-align:right">This year</td></tr>' + items + '</table>' +
    (r.line === 'motor' ? '<p style="margin:8px 0 0;font-size:13px;color:#5b6670">Comprehensive covers your own vehicle as well as the damage you may do to others; third party covers only the damage to others. A vehicle\'s value falls every year, so we propose it ' + girSuggestPct_() + '% under last year\'s: choose the figure when you answer (more than 20% either way needs a valuation). Third party has no value to choose: confirm it and you are done.</p>' : '') +
    (notice.total ? '<table style="width:100%;border-collapse:collapse;margin-top:14px"><tr><td style="' + th + '">Premium, tax included</td><td style="' + th + ';text-align:right">Amount</td></tr>' +
      '<tr><td style="' + td + '">Last year</td><td style="' + td + ';text-align:right">' + girMoney_(r.lastPremium) + '</td></tr>' +
      '<tr><td style="' + td + '"><b>This year</b>, ' + girEsc_(tDmy_(notice.from)) + ' to ' + girEsc_(tDmy_(notice.to)) + '</td><td style="' + td + ';text-align:right"><b>' + girMoney_(notice.total) + '</b>' + (change !== null ? '<br><span style="color:#5b6670;font-size:12px">' + (change > 0 ? '+' : '') + change + '%</span>' : '') + '</td></tr></table>' : '') +
    (histRows ? '<p style="margin:18px 0 6px;font-weight:700">Every year since ' + girEsc_(hy[0].year) + '</p><table style="width:100%;border-collapse:collapse">' + histRows + '</table>' +
      (histLine ? '<p style="margin:6px 0 0;font-size:13px;color:#5b6670">' + girEsc_(histLine) + '</p>' : '') : '') +
    (points ? '<p style="margin:18px 0 6px;font-weight:700">Worth a look before you approve</p><table style="width:100%;border-collapse:collapse">' + points + '</table>' : '') +
    (reqs ? '<p style="margin:18px 0 6px;font-weight:700">Guardian General needs these with your renewal</p><ul style="margin:0;padding-left:20px">' + reqs + '</ul>' : '') +
    girPermitLetter_(r) +
    '<p style="margin-top:18px">' + girEsc_(L.closing || '') + '</p><p style="margin:16px 0">' + btn + '</p>' +
    '<p style="font-size:13px;color:#5b6670">Sign in with this e-mail address; we send you a code. Nothing is renewed until you say yes.</p>' +
    '<p style="font-size:14px"><b>Ways to pay</b>, your choice when you answer: online at MyGG Online (' + GIR.PAY.ONLINE.replace(/^https?:\/\//, '').replace(/\/$/, '') + '), by card over the phone (we call you; we never take card numbers by message), in person at the branch or a Guardian service centre, or we collect a cheque from you. Solis Credit financing is also available.</p>' +
    '<p>Warm regards,<br><b>' + girEsc_(holder) + '</b><br>Ricky Rampersad Branch · Guardian Life of the Caribbean<br>Branch ' + GIR.BRANCH_TELS + ' · Guardian Direct ' + GIR.DIRECT_TEL + '</p>' +
    '</div><div style="padding:14px 22px;background:#f7f8fb;font:11px/1.5 Arial,sans-serif;color:#6b7785">' + tLegal_(null) + '</div></div>';
  return { subject: 'Your ' + r.lineLabel.toLowerCase() + ' renewal, ' + tDmy_(r.ren) + ' · policy ' + r.policy, html: html };
}
/**
 * Whether a client may type a new figure against this risk.
 *
 * Only a COMPREHENSIVE vehicle has a value of the client's own to adjust: it
 * is what we would pay if the vehicle were written off, and it falls every
 * year. On THIRD PARTY nothing of theirs is insured — the cover is for what
 * they do to someone else — so there is no sum insured to put up or down, and
 * asking for one invites a figure that means nothing and cannot be used.
 *
 * It is not hypothetical. On the book renewing to February, one Commercial
 * Third Party line carries Cover1__c of TT$404,595 on a fleet, which is a
 * fleet-level figure that has landed on a vehicle row. The page would have
 * shown it as that vehicle's value with a box beside it.
 *
 * A property or plant item carries a real sum insured and is adjustable. A
 * motor risk that is neither (Special Type, or a blank cover type) is shown
 * and not offered, because the record does not say it is comprehensive.
 */
function girAdjustable_(x) {
  var cov = String(x.coverage || '').toLowerCase();
  if (/third\s*party/.test(cov)) return false;
  if (x.vehicle) return /comprehensive/.test(cov);
  return true;
}

/** What the client's page shows, kept on the row when the letter goes, so the page never waits on Salesforce. */
function girClientView_(r, notice, letter, hist, claims, values) {
  return girFitView_(girViewOf_(r, notice, letter, hist, claims, values));
}
/** The view shrunk until it fits its cell, because a cell that overflows is truncated mid-JSON
    and the client's whole page then reads as empty. A fleet is what gets near it: 63 risks and
    five years of history. What goes first is what the client can most do without. */
function girFitView_(v) {
  /* Under the cell's own 49,000, with room for the note about what was dropped, which is
     written after the measuring and would otherwise push a just-fitting view back over. */
  var LIMIT = 44500, trimmed = [];
  var size = function () { return JSON.stringify(v).length; };
  if (size() <= LIMIT) return v;
  /* 1. each vehicle's own year-by-year value */
  v.items.forEach(function (x) { delete x.hist; });
  trimmed.push('each vehicle\'s own history');
  if (size() <= LIMIT) { v.trimmed = trimmed; return v; }
  /* 2. what each past year covered, risk by risk */
  (v.years || []).forEach(function (y) { y.more = (y.more || 0) + (y.risks || []).length; y.risks = []; });
  trimmed.push('what each past year covered');
  if (size() <= LIMIT) { v.trimmed = trimmed; return v; }
  /* 3. the oldest years, newest kept */
  while ((v.years || []).length > 1 && size() > LIMIT) v.years.shift();
  trimmed.push('the oldest years');
  if (size() <= LIMIT) { v.trimmed = trimmed; return v; }
  /* 4. last of all, risks — the one thing the client is answering about, so it is never silently cut:
        what is dropped is counted and said on the page. */
  var all = v.items.length;
  while (v.items.length > 1 && size() > LIMIT) v.items.pop();
  v.moreItems = all - v.items.length;
  trimmed.push(v.moreItems + ' of ' + all + ' risks');
  v.trimmed = trimmed;
  return v;
}
function girViewOf_(r, notice, letter, hist, claims, values) {
  var RISKS = 12, HYEARS = 5;
  /* each vehicle's own value and premium, year by year, from the history we already read.
     Only where there is a figure of the client's own to compare — a third party has none. */
  var vh = {};
  (hist && hist.vehicles || []).forEach(function (x) { if (x.reg) vh[String(x.reg).replace(/\W/g, '')] = x.years || []; });
  return { key: r.key, policy: r.policy, line: r.lineLabel, client: r.client, ren: r.ren, lastPremium: r.lastPremium, first: r.contact ? r.contact.first || '' : '',
    /* the client's mobile, for WhatsApp (4 December 2026): their own number, which their own page may show */
    mobile: r.contact ? r.contact.mobile || '' : '',
    /* the driver's permit on file, for a motor renewal: shown back to the client, reminded when it is out of date */
    permit: r.line === 'motor' && r.contact ? { no: r.contact.dp || '', exp: r.contact.dpExp || '' } : null,
    premium: notice ? notice.premium : 0, tax: notice ? notice.tax : 0, total: notice ? notice.total : 0, from: notice ? notice.from : '', to: notice ? notice.to : '',
    items: r.items.map(function (x) { var nn = (notice && notice.items || []).filter(function (n) { return n.reg && x.vehicle && n.reg.replace(/\W/g, '') === x.vehicle.replace(/\W/g, ''); })[0];
      /* THE 10% SUGGESTION (2 December 2026): a comprehensive vehicle with no figure from Guardian General's notice and
         none set on the desk is proposed at last year's value less 10%, never carried over flat. */
      var setV = (values && values[x.id] && values[x.id].value) || (nn && nn.value) || 0, lastV = x.value || x.cover || 0;
      if (!setV && x.vehicle && girAdjustable_(x) && lastV) setV = Math.round(lastV * (1 - girSuggestPct_() / 100));
      return { id: x.id, label: girItemLabel_(x), vehicle: x.vehicle, value: setV || lastV, lastValue: lastV,
        lastPremium: girR_(x.total || 0), newPremium: nn && nn.total ? girR_(nn.total) : 0,
        kind: x.vehicle ? 'vehicle' : x.location ? 'location' : 'item', bank: x.assignee || '', ws: x.windscreen || 0,
        // What this risk is covered for, in the client's words, and whether
        // there is a figure of theirs to adjust. The page reads `adjust`; it
        // never works it out for itself, so a third party can never be
        // offered a value box whatever the record happens to carry.
        coverage: x.coverage || '', adjust: girAdjustable_(x),
        // This vehicle's own value with us, year by year, so a fleet owner can
        // see how one truck has been carried before deciding this year's figure.
        hist: girAdjustable_(x) && x.vehicle ? (vh[String(x.vehicle).replace(/\W/g, '')] || []).slice(-HYEARS)
          .map(function (y) { return { y: y.year, v: girR_(y.value), p: girR_(y.premium) }; }) : [] }; }),
    /* the client's own history: every term since the policy began, what it covered, what was billed and paid, and the claims.
       Never a task, a note or anything internal. */
    years: (hist && hist.years || []).map(function (y) {
      var billed = 0, paid = 0, owed = 0, paidOn = '';
      (y.bills || []).forEach(function (b) { billed += b.billed; paid += b.paid; owed += b.owed; if (b.firstPaid && (!paidOn || b.firstPaid < paidOn)) paidOn = b.firstPaid; });
      return { year: y.year, from: y.from, to: y.to, policies: y.policies || [], premium: y.premium, change: y.change === undefined ? null : y.change, cover: y.cover,
        risks: (y.risks || []).slice(0, RISKS).map(function (k) { return { label: k.label, value: k.value }; }), more: Math.max(0, (y.risks || []).length - RISKS),
        billed: girR_(billed), paid: girR_(paid), owed: girR_(owed), paidOn: paidOn, hasBill: !!(y.bills || []).length,
        claims: (y.claims || []).map(function (c) { return { on: c.on, type: c.type, status: c.status }; }) };
    }),
    since: hist ? hist.since : '',
    summary: hist && hist.summary ? { terms: hist.summary.terms, since: hist.summary.since, claims: hist.summary.claims, clean: hist.summary.clean } : null,
    claims: (claims || []).map(function (c) { return { on: c.on, type: c.type, status: c.status }; }),
    points: letter ? letter.points || [] : [], opening: letter ? letter.opening : '', reqs: notice ? notice.reqs || [] : [] };
}

/* ── Salesforce helpers ────────────────────────────────────────────────────────────────── */
/** An active, standard Salesforce user by e-mail (never a site guest), else ''. */
function girUserId_(email) {
  email = String(email || '').trim().toLowerCase();
  if (!email || !tSfOn_()) return '';
  if (typeof gblUsersByEmail_ === 'function') { var u = gblUsersByEmail_([email])[email]; return u ? u.id : ''; }
  try { var x = gcmQuery_("SELECT Id FROM User WHERE IsActive = true AND UserType = 'Standard' AND Email = '" + svcSoqlLit_(email) + "' LIMIT 1")[0]; return x ? String(x.Id) : ''; } catch (e) { return ''; }
}
var GIR_RT = {};
function girRtId_(sobject, name) {
  var k = sobject + '|' + name;
  if (GIR_RT[k] !== undefined) return GIR_RT[k];
  try { var r = gcmQuery_("SELECT Id FROM RecordType WHERE SobjectType = '" + svcSoqlLit_(sobject) + "' AND Name = '" + svcSoqlLit_(name) + "' LIMIT 1")[0]; GIR_RT[k] = r ? String(r.Id) : ''; } catch (e) { GIR_RT[k] = ''; }
  return GIR_RT[k];
}
/** Who delivers the documents: the GIR_DELIVERY Script property (an e-mail or a user id), else the active user named GIR.DELIVER. */
function girDeliverer_() {
  var p = '';
  try { p = String(PropertiesService.getScriptProperties().getProperty('GIR_DELIVERY') || '').trim(); } catch (e) {}
  if (/^005[A-Za-z0-9]{12,15}$/.test(p)) return { id: p, name: 'the driver' };
  if (/@/.test(p)) { var id = girUserId_(p); if (id) return { id: id, name: p }; }
  try { var u = gcmQuery_("SELECT Id, Name FROM User WHERE IsActive = true AND UserType = 'Standard' AND FirstName = '" + svcSoqlLit_(GIR.DELIVER) + "' LIMIT 1")[0]; if (u) return { id: String(u.Id), name: String(u.Name) }; } catch (e) {}
  return null;
}
/** A Chatter post on a record, with its owner mentioned so Salesforce tells them; a plain post when the mention is refused. */
function girFeed_(parentId, text, mentionId) {
  if (!parentId || !tSfOn_()) return '';
  if (mentionId) {
    try { var r = tSfSend_('post', '/chatter/feed-elements', { feedElementType: 'FeedItem', subjectId: parentId, body: { messageSegments: [{ type: 'Text', text: text + '\n' }, { type: 'Mention', id: mentionId }] } }); if (r.id) return String(r.id); } catch (e) {}
  }
  try { var p = tSfSend_('post', '/sobjects/FeedItem', { ParentId: parentId, Body: text }); return String(p.id || ''); } catch (e2) { return ''; }
}
/** The staff and managers who approve a letter: the branch manager and the Branch Manager's Assistant on the Agent Skill Bank. */
function girApprovers_() {
  var out = [];
  try { tTeam_().people.forEach(function (p) { if (p.active && p.email && (p.role === 'bm' || p.role === 'abm' || gcmIsBma_({ title: p.roleText }))) out.push({ name: p.name, email: p.email }); }); } catch (e) {}
  if (!out.length) out.push({ name: 'Ricky Rampersad', email: 'Ricky.Rampersad@myguardiangroup.com' });
  return out;
}
/** An e-mail from support@ (Microsoft 365). Client and Guardian General mail never goes from anywhere else. */
function girMail_(to, subject, html, o) {
  if (!tMsCreds_()) throw new Error('Microsoft 365 is not set up in this project (MS_TENANT, MS_CLIENT, MS_SECRET), so nothing can go from support@.');
  tMsSend_(to, subject, html, Object.assign({ replyTo: TRANSITION.MS_FROM }, o || {}));
}
function girInternal_(to, subject, html) {
  if (!girLive_() && !/^\[TEST\]/.test(subject)) subject = '[TEST] ' + subject;
  if (typeof gblInternalMail_ === 'function') return gblInternalMail_(to, subject, html + '<p style="color:#777;font-size:12px">' + tEsc_(tInternal_(null)) + '</p>');
  try { MailApp.sendEmail({ to: to, subject: subject, htmlBody: html, name: 'Ricky Rampersad Branch' }); return true; } catch (e) { return false; }
}
/** The renewal task on last year's billing record: the one already open for this policy, else a new one in the branch's
 *  pattern ("Risk to Renew for -<CLIENT> <Line> Renewal Date <m/d/yyyy> Policy # <n>"). */
function girRenewalTask_(r, st, who) {
  var have = gcmText_(st && st.Task);
  if (have) return have;
  var d = girDigits_(r.policy), open = girTasks_(r).filter(function (t) { return /risk to renew/i.test(t.subject) && d && t.subject.replace(/\s+/g, '').indexOf(d) >= 0; })[0];
  if (open) return open.id;
  var owner = girUserId_(st && st['Holder e-mail']) || girUserId_(who.email) || (r.owner.active ? r.owner.id : '');
  var due = gcmAddDays_(r.ren, -GIR.REMIND_AT);
  if (due <= gcmToday_()) due = girNextWorking_(gcmToday_());
  var rec = { Subject: 'Risk to Renew for -' + String(r.client).toUpperCase() + ' ' + r.lineLabel + ' Renewal Date ' + girMdy_(r.ren) + ' Policy # ' + r.policy,
    WhatId: r.trans[0] || r.shells[0] || r.account, WhoId: r.contact.id || null, OwnerId: owner || undefined, ActivityDate: due, Priority: 'High', Status: 'In Progress', Task_Type__c: 'Renewa/PDl/Bill',
    Description: 'Opened by the renewal desk when the renewal letter went (' + who.name + ').\nThe client approves on their renewal page; their answer and comments come onto this task\'s Chatter. ' +
      'No answer by ' + tDmy_(due) + ' (five days before the renewal): the client is reminded and you call them; on the renewal day the branch manager decides. Nothing goes to Guardian General without the client\'s yes.\nThe desk: ' + GIR.DESK };
  if (!rec.WhoId) delete rec.WhoId;
  if (!rec.OwnerId) delete rec.OwnerId;
  var res = typeof gblSfwSave_ === 'function' ? gblSfwSave_('post', '/sobjects/Task', rec).res : tSfSend_('post', '/sobjects/Task', rec);
  return String(res.id || '');
}

/* ── what Guardian General asks for: a Servicing task for sales support, with its due diligence form ─── */
/* Asked for on 29 October 2026, with a plant and machinery notice in hand: "whats ever on the letter guardian needs a
   task is opened as well if a form prefilled and assign to the sales support team to follow up, not only pawan … the
   task type is servicing and related to the transaction year or the risk". So every document the notice lists, and its
   "Know Your Customer" line, becomes one Servicing task on the term's billing record (else the cover term), owned by a
   person on the sales support team: the account owner when they are on it, else whoever of them has the fewest open
   requirement tasks, or the person chosen on the desk. For a company, Guardian General's own Customer Due Diligence Check
   List (GGIL-CDD, Incorporated Entities) is filled from Salesforce and the notice and attached to the task. Nothing on it
   is signed: the registered salesperson signs and dates it once the documents are seen. Live, the task opens when the
   notice is saved; in test mode only on a press with "this is real" ticked; at Proceed with Salesforce written, if not
   yet. One task a renewal: an open one with the subject is found and none is added. */
var GIR_REQ = {
  TYPE: 'Servicing',
  POOL: ['Sasha Lalla-Jagassar', 'Azariah Griffith', 'Elizabeth Lee'],   // the GIR_REQ_POOL Script property (names, comma-separated) replaces it
  WORDS: 'Renewal Requirements and KYC Documents',                        // "Renewal Due <d/m/yyyy> - <WORDS> - <policy> - <client>", the branch's pattern
  DUE_BEFORE: 10,                                                         // due this many days before the renewal, never sooner than two working days
  KYC_LINE: 'Any outstanding "Know Your Customer" documents (the notice asks for them at renewal)',
  FORM: 'GGIL-CDD-Company.pdf', FORM_SITE: 'https://rickyrampersadbranch.com/renewaldesk/forms/',
  FORM_CODE: 'GGIL-CDD Checklist/Incorporated Entities-300611-Version 1.0',
  COMPANY: /\b(ltd|limited|unlimited|inc|incorporated|company|corporation|corp|llc|plc|co\.)(?=\W|$)/i
};
/* Where each answer goes on the form, in points from the bottom-left of the upright page (page 1 is turned to 0 and page 2
   to 180 degrees, so both read upright when printed). Measured on the blank Guardian General sent on 21 October 2026. */
var GIR_CDD = {
  size: 9, min: 6.5,
  broker: [104, 423, 205], policy: [360, 423, 215], name: [92, 393, 480],
  business: [[426, 366, 148], [318, 354, 256], [318, 339.5, 256], [318, 325.5, 256]],
  tel: [106, 309, 70], fax: [228, 309, 75], email: [380, 309, 196],
  owner: { company: [41, 280.5], partnership: [283.5, 280.5] },
  type: { motor: [51.5, 220], accident: [146.5, 220], property: [255.5, 220], engineering: [363, 220], marine: [499.5, 220] },
  p2: { premium: [226, 514, 60], value: [195, 500, 90], other: [[42, 394, 530], [42, 381, 530], [42, 367, 530]], signName: [70, 310, 140] }
};
var GIR_CDD_TYPE = { motor: 'motor', home: 'property', property: 'property', machinery: 'engineering', marine: 'marine', liability: 'accident', wc: 'accident', bond: 'accident' };

/** The documents the notice asks for, with its KYC line when it has one. */
function girReqList_(n) {
  var list = ((n && n.reqs) || []).map(function (x) { return String(x).trim(); }).filter(String);
  if (n && n.kyc && !list.some(function (x) { return /know your customer|\bkyc\b/i.test(x); })) list.push(GIR_REQ.KYC_LINE);
  return list;
}
/** A company or partnership (the CDD form is for them): a commercial or business account, or a name that says so. */
function girIsCompany_(r) {
  return /commercial|business/i.test(r.acctRt || '') || GIR_REQ.COMPANY.test(String(r.client || '')) || /\bpartners?(hip)?\b|&\s*(sons|co)\b/i.test(String(r.client || ''));
}
function girReqPool_() {
  var p = '';
  try { p = String(PropertiesService.getScriptProperties().getProperty('GIR_REQ_POOL') || '').trim(); } catch (e) {}
  var list = p ? p.split(',').map(function (s) { return s.trim(); }).filter(String) : GIR_REQ.POOL.slice();
  return list;
}
/** Who follows up: the person chosen (if on the team), else the account owner when on the team, else whoever on the team
 *  has the fewest open requirement tasks. { name, id, via }. */
function girReqOwner_(r, pick) {
  var pool = girReqPool_(), same = function (a, b) { return gcmSameName_(a, b) || tNameKey_(a) === tNameKey_(b); };
  var on = function (n) { return pool.filter(function (p) { return same(p, n); })[0] || ''; };
  var name = '', via = '';
  if (pick && on(pick)) { name = on(pick); via = 'chosen'; }
  if (!name && r.owner && r.owner.active && on(r.owner.name)) { name = on(r.owner.name); via = 'account owner'; }
  if (!name) {
    var load = {};
    try {
      gcmQuery_("SELECT Owner.Name, COUNT(Id) n FROM Task WHERE IsClosed = false AND Subject LIKE '%" + svcSoqlLit_(GIR_REQ.WORDS) + "%' GROUP BY Owner.Name").forEach(function (x) {
        var nm = x.Name || (x.Owner && x.Owner.Name) || ''; if (nm) load[tNameKey_(nm)] = Number(x.n || x.expr0 || 0);
      });
    } catch (e) {}
    var best = null;
    pool.forEach(function (p) { var n = 0; Object.keys(load).forEach(function (k) { if (same(k, p) || k === tNameKey_(p)) n = load[k]; }); if (!best || n < best.n) best = { p: p, n: n }; });
    if (best) { name = best.p; via = 'fewest open (' + best.n + ')'; }
  }
  var id = '';
  try { id = name ? (tSfUserId_(name) || '') : ''; } catch (e) {}
  return { name: name, id: id, via: via };
}
function girDmySlash_(ymd) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd || ''); return m ? Number(m[3]) + '/' + Number(m[2]) + '/' + m[1] : ''; }
function girReqSubject_(r, n) { return 'Renewal Due ' + girDmySlash_(r.ren) + ' - ' + GIR_REQ.WORDS + ' - ' + ((n && n.policy) || r.policy) + ' - ' + r.client; }
/** For the desk's notice step: what is asked, whether the task is open, who would get it, and the form. */
function girReqInfo_(r, s, n) {
  var list = girReqList_(n), task = girJ_(s && s['Req task'], null);
  var out = { list: list, task: task, company: girIsCompany_(r), pool: girReqPool_(), suggest: null };
  if (list.length && !task) { try { out.suggest = girReqOwner_(r, ''); delete out.suggest.id; } catch (e) {} }
  return out;
}
/** The open requirement task already on this renewal, else null. */
function girReqFind_(r, st) {
  var have = girJ_(st && st['Req task'], null);
  var d = girDigits_(r.policy), words = GIR_REQ.WORDS.toLowerCase();
  if (have && have.id) return have;   /* one a renewal: once opened, never a second, open or closed */
  var open = girTasks_(r).filter(function (t) { return String(t.subject).toLowerCase().indexOf(words) >= 0 && (!d || t.subject.replace(/\s+/g, '').indexOf(d) >= 0); });
  return open[0] ? { id: open[0].id, owner: open[0].owner, found: true } : null;
}

/** What goes on the CDD form: every value read from Salesforce or the notice, nothing guessed. */
function girCddData_(r, st, n) {
  var acct = {};
  try { acct = gcmQuery_("SELECT Name, BillingStreet, BillingCity, BillingState, BillingPostalCode, BillingCountry, Phone, Fax, Email__c FROM Account WHERE Id = '" + svcSoqlLit_(r.account) + "' LIMIT 1")[0] || {}; } catch (e) {}
  var addr = [acct.BillingStreet, acct.BillingCity, acct.BillingState, acct.BillingPostalCode].map(function (s) { return String(s || '').replace(/\s+/g, ' ').trim(); }).filter(String).join(', ');
  if (!addr && n && n.address) addr = n.address;
  var em = [acct.Email__c, st && gcmText_(st['E-mail']), r.contact.email].map(function (s) { return String(s || '').trim(); }).filter(function (s) { return s && !girOurAddress_(s); })[0] || '';
  var value = ((n && n.items) || []).reduce(function (s, x) { return s + (Number(x.value) || 0); }, 0);
  var other = [];
  if (n) other.push('Renewal of ' + (n.policy || r.policy) + ', ' + tDmy_(n.from || r.ren) + ' to ' + tDmy_(n.to || '') + (n.tranId ? ' (Guardian General notice, Tran Id ' + n.tranId + ')' : '') + '.');
  var locs = ((n && n.items) || []).map(function (x) { return x.location || ''; }).filter(String);
  if (locs.length) other.push('Risk location: ' + locs.join('; '));
  return {
    broker: (n && n.producer) || 'Ricky Rampersad', policy: (n && n.policy) || r.policy, name: (n && n.insured) || acct.Name || r.client,
    business: addr, tel: String(acct.Phone || r.contact.mobile || '').trim(), fax: String(acct.Fax || '').trim(), email: em,
    owner: girIsCompany_(r) ? (/\bpartners?(hip)?\b/i.test(r.client) ? 'partnership' : 'company') : '', type: GIR_CDD_TYPE[r.line] || '',
    premium: n && n.premium ? n.premium : 0, value: value, other: other, signName: (n && n.producer) || '',
    missing: ['the date and place of incorporation', 'the registered office', 'the company type (public, private, owner managed)', 'the documents attached', 'the business activities', 'the signature and date']
      .concat(addr ? [] : ['the place of business']).concat(String(acct.Phone || r.contact.mobile || '').trim() ? [] : ['the telephone']).concat(em ? [] : ['an e-mail address'])
  };
}
/** Words cut to fit a width, shrinking to the smallest size first. */
function girFit_(font, text, width, size, min) {
  text = String(text || ''); var s = size;
  while (s > min && font.widthOfTextAtSize(text, s) > width) s -= 0.5;
  while (text.length > 1 && font.widthOfTextAtSize(text, s) > width) text = text.slice(0, -2) + '…';
  return { text: text, size: s };
}
/** Address words over the form's lines, the first line shorter. */
function girLines_(font, text, widths, size) {
  var words = String(text || '').split(/\s+/).filter(String), out = [], i = 0;
  widths.forEach(function (w) {
    var line = '';
    while (i < words.length) { var t = line ? line + ' ' + words[i] : words[i]; if (font.widthOfTextAtSize(t, size) > w && line) break; line = t; i++; }
    out.push(line);
  });
  if (i < words.length && out.length) out[out.length - 1] += ' …';
  return out;
}
/** The blank form: the Drive forms folder's copy (GCM_FORMS_FOLDER) first, then the site's. */
function girCddBlank_() {
  var id = '';
  try { id = PropertiesService.getScriptProperties().getProperty('GCM_FORMS_FOLDER') || ''; } catch (e) {}
  if (id) { try { var it = DriveApp.getFolderById(id).getFilesByName(GIR_REQ.FORM); if (it.hasNext()) return it.next().getBlob(); } catch (e) {} }
  var res = UrlFetchApp.fetch(GIR_REQ.FORM_SITE + GIR_REQ.FORM, { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('Guardian General\'s due diligence form is neither in the forms folder nor on the site (HTTP ' + res.getResponseCode() + ').');
  return res.getBlob();
}
/** Guardian General's CDD check list, filled: a PDF Blob. The scan is flat, so each value is drawn where it belongs. */
function girCddPdf_(d, fileName) {
  var lib = gblPdfLib_(), C = GIR_CDD;
  var doc = gblSync_(lib.PDFDocument.load(gblU8_(girCddBlank_().getBytes()), { ignoreEncryption: true, updateMetadata: false }), 'Reading the due diligence form');
  var font = gblSync_(doc.embedFont(lib.StandardFonts.Helvetica), 'The font'), bold = gblSync_(doc.embedFont(lib.StandardFonts.HelveticaBold), 'The font');
  var pages = doc.getPages(), p1 = pages[0], p2 = pages[1];
  p1.setRotation(lib.degrees(0)); if (p2) p2.setRotation(lib.degrees(180));
  var put = function (pos, text) {
    if (!pos || text === undefined || text === null || text === '') return;
    var f = girFit_(font, text, pos[2] || 200, C.size, C.min);
    p1.drawText(f.text, { x: pos[0], y: pos[1], size: f.size, font: font });
  };
  var put2 = function (pos, text) {   /* page 2 is turned 180 degrees: its drawing is turned with it, so the words read upright */
    if (!p2 || !pos || text === undefined || text === null || text === '') return;
    var f = girFit_(font, text, pos[2] || 200, C.size, C.min);
    p2.pushOperators(lib.pushGraphicsState(), lib.concatTransformationMatrix(-1, 0, 0, -1, p2.getWidth(), p2.getHeight()));
    p2.drawText(f.text, { x: pos[0], y: pos[1], size: f.size, font: font });
    p2.pushOperators(lib.popGraphicsState());
  };
  var tick = function (pos) { if (pos) p1.drawText('X', { x: pos[0], y: pos[1], size: 8.5, font: bold }); };
  put(C.broker, d.broker); put(C.policy, d.policy); put(C.name, d.name);
  var lines = girLines_(font, d.business, C.business.map(function (b) { return b[2]; }), C.size);
  C.business.forEach(function (b, i) { put(b, lines[i]); });
  put(C.tel, d.tel); put(C.fax, d.fax); put(C.email, d.email);
  if (d.owner) tick(C.owner[d.owner]);
  if (d.type) tick(C.type[d.type]);
  var fmt = function (x) { return (Math.round(x * 100) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  if (d.premium) put2(C.p2.premium, fmt(d.premium));
  if (d.value) put2(C.p2.value, fmt(d.value));
  (d.other || []).slice(0, C.p2.other.length).forEach(function (t, i) { put2(C.p2.other[i], t); });
  if (d.signName) put2(C.p2.signName, d.signName);
  var bytes = gblSync_(doc.save({ useObjectStreams: false }), 'Writing the due diligence form');
  return Utilities.newBlob(gblSigned_(bytes), 'application/pdf', (fileName || 'GGIL-CDD') + '.pdf');
}
function girCddName_(r, n) { return 'GGIL-CDD Checklist - ' + String((n && n.policy) || r.policy).replace(/\s+/g, ' ') + ' - ' + String(r.client).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 60); }
/** A file on a Salesforce record (the task; the billing record when the task will not take it). Returns the record it went on. */
function girAttach_(blob, ids) {
  var b64 = Utilities.base64Encode(blob.getBytes());
  for (var i = 0; i < ids.length; i++) {
    if (!ids[i]) continue;
    try { var res = tSfSend_('post', '/sobjects/ContentVersion', { Title: blob.getName().replace(/\.pdf$/i, ''), PathOnClient: blob.getName(), VersionData: b64, FirstPublishLocationId: ids[i] }); if (res && res.id) return { on: ids[i], id: String(res.id) }; } catch (e) {}
  }
  return null;
}

/** The requirements task: found if open, else opened, with the form attached for a company. Never throws.
 *  { ok, id, made, owner, via, form: {attached, on} | null, why } */
function girReqTask_(r, st, who, opt) {
  opt = opt || {};
  var n = girJ_(st && st.Notice, null) || opt.notice || null, list = girReqList_(n);
  if (!list.length) return { ok: false, why: 'The notice asks for nothing.' };
  if (!tSfOn_()) return { ok: false, why: 'Salesforce is not linked to this project.' };
  var have = girReqFind_(r, st);
  if (have) return { ok: true, id: have.id, made: false, owner: have.owner || '', found: true };
  var o = girReqOwner_(r, opt.to), today = gcmToday_();
  var due = gcmAddDays_(r.ren, -GIR_REQ.DUE_BEFORE), soonest = girAddWorking_(today, 2); if (due < soonest) due = soonest;
  var holder = gcmText_(st && st.Holder), company = girIsCompany_(r);
  var lines = ['Guardian General\'s renewal notice for ' + ((n && n.policy) || r.policy) + ' (' + r.lineLabel + '), renewing ' + tDmy_(r.ren) + (n && n.tranId ? ', Tran Id ' + n.tranId : '') +
      ', asks for these before it renews. Read on the renewal desk by ' + ((n && n.by) || who.name) + (n && n.at ? ' on ' + n.at : '') + '.', ''];
  list.forEach(function (x) { lines.push('[ ] ' + x); });
  lines.push('');
  if (company) lines.push('Attached: Guardian General\'s Customer Due Diligence Check List (' + GIR_REQ.FORM_CODE + '), filled from our records and the notice. Check it, have the client supply what it lists, and the registered salesperson signs and dates it once the documents are seen: it is not the client\'s to sign.');
  lines.push('Follow up with ' + r.client + (r.contact.name && r.contact.name !== r.client ? ' (' + r.contact.name + (r.contact.mobile ? ', ' + r.contact.mobile : '') + ')' : (r.contact.mobile ? ' (' + r.contact.mobile + ')' : '')) + ' for each one. Note each here as it comes in, and send them to Guardian General with the renewal (CRMS Renewals). Close this task only when every document is with Guardian General.');
  lines.push('Opened by the renewal desk for ' + (o.name || 'sales support') + ' (' + o.via + ')' + (holder ? '; the renewal is held by ' + girTitle_(holder) : '') + '. The desk: ' + GIR.DESK + '#' + encodeURIComponent(r.key));
  var rec = { Subject: girReqSubject_(r, n).slice(0, 255), WhatId: r.trans[0] || (r.items[0] && r.items[0].id) || r.account, WhoId: r.contact.id || null, OwnerId: o.id || undefined,
    ActivityDate: due, Priority: gcmDays_(today, r.ren) <= 14 ? 'High' : 'Normal', Status: 'Not Started', Task_Type__c: GIR_REQ.TYPE, Description: lines.join('\n').slice(0, 31000) };
  if (!rec.WhoId) delete rec.WhoId;
  if (!rec.OwnerId) delete rec.OwnerId;
  var id = '';
  try { id = String((typeof gblSfwSave_ === 'function' ? gblSfwSave_('post', '/sobjects/Task', rec).res : tSfSend_('post', '/sobjects/Task', rec)).id || ''); }
  catch (e) { return { ok: false, why: 'Salesforce did not open the task: ' + String(e && e.message ? e.message : e).slice(0, 160) }; }
  if (!id) return { ok: false, why: 'Salesforce did not open the task.' };
  var form = null;
  if (company) {
    try { var blob = girCddPdf_(girCddData_(r, st, n), girCddName_(r, n)); form = girAttach_(blob, [id, rec.WhatId]) || { on: '', id: '' }; form.attached = !!form.id; }
    catch (e) { form = { attached: false, why: String(e && e.message ? e.message : e).slice(0, 160) }; }
  }
  girFeed_(id, 'Renewal desk · ' + list.length + ' item' + (list.length === 1 ? '' : 's') + ' Guardian General needs for ' + ((n && n.policy) || r.policy) + ' by ' + tDmy_(r.ren) + ': ' + list.join('; ') + '.' +
    (form && form.attached ? ' The due diligence form is attached, filled from our records.' : '') + ' Yours to follow up' + (o.name ? ', ' + o.name.split(' ')[0] : '') + '.', o.id || null);
  var to = [];
  var oe = o.name ? (tTeam_().people.filter(function (p) { return p.email && gcmSameName_(p.name, o.name); })[0] || {}).email : '';
  if (oe) to.push(oe);
  if (gcmText_(st && st['Holder e-mail'])) to.push(gcmText_(st['Holder e-mail']));
  to.push(GIR.CC[1]);
  to = to.filter(function (x, i) { return x && to.indexOf(x) === i; });
  to.forEach(function (addr) { try {
    girInternal_(addr, 'Renewal requirements · ' + r.client + ' · ' + ((n && n.policy) || r.policy) + ' · due ' + tDmy_(due),
      '<p>Guardian General needs these before it renews <b>' + tEsc_(r.client) + '</b>, ' + tEsc_(r.lineLabel) + ' ' + tEsc_((n && n.policy) || r.policy) + ' (' + tEsc_(tDmy_(r.ren)) + '):</p><ul>' +
      list.map(function (x) { return '<li>' + tEsc_(x) + '</li>'; }).join('') + '</ul><p>A Servicing task is open in Salesforce for <b>' + tEsc_(o.name || 'sales support') + '</b>, due ' + tEsc_(tDmy_(due)) + '.' +
      (form && form.attached ? ' Guardian General\'s due diligence check list is on it, filled from our records: check it, and the registered salesperson signs it once the documents are seen.' : '') +
      '</p><p><a href="' + GIR.DESK + '#' + encodeURIComponent(r.key) + '">Open it on the renewal desk</a></p>');
  } catch (e) {} });
  return { ok: true, id: id, made: true, owner: o.name, via: o.via, due: due, form: form, test: !girLive_() };
}

/* ── the desk's presses ────────────────────────────────────────────────────────────────── */
/** gcm.renAct: one press on the desk. */
function girAct_(b) {
  var who = girWho_(b);
  if (!who.ok) return who;
  var act = String(b.act || ''), key = String(b.key || '');
  if (GIR_FAST.SHEET_ONLY.indexOf(act) < 0 && !(act === 'notice' && !girLive_())) girForget_(key, act === 'proceed' ? (/\|(\d{4}-\d{2})$/.exec(key) || [])[1] : '');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, error: 'Someone else is saving on the desk. Try again in a moment.' };
  try {
    var r = girFind_(key);
    if (!r) return { ok: false, error: 'That renewal is not in Salesforce for that month any more. Refresh the list.' };
    var st = girState_()[key] || null, stage = girStageOf_(r, st), base = { Policy: r.policy, Line: r.lineLabel, Client: r.client, Account: r.account, Contact: r.contact.id || '', Renewal: r.ren,
      'Last trans': r.trans.join(' ') };
    if (!st) base.Stage = stage;
    var save = function (patch) { girSave_(key, Object.assign({}, st ? {} : base, patch)); };
    switch (act) {
      case 'assign': {
        /* the branch manager hands a renewal to someone (6 Dec 2026: every renewal has a named person by 30 days out) */
        if (!who.approver) return { ok: false, error: 'Only the branch manager or the Branch Manager\'s Assistant can hand a renewal to someone.' };
        var to = girDeskPeople_().filter(function (x) { return gcmSameName_(x.name, String(b.name || '')); })[0];
        if (!to) return { ok: false, error: 'That person is not on the support team or the managers.' };
        save({ Holder: to.name, 'Holder e-mail': to.email || '' });
        girLog_(key, r, 'given to ' + to.name, who.name, '');
        return { ok: true, said: r.client + ' is now with ' + to.name + '.' };
      }
      case 'take':
        save({ Holder: who.name, 'Holder e-mail': who.email || '' });
        girLog_(key, r, 'took it', who.name, '');
        return { ok: true, said: 'It is yours: ' + r.client + ' · ' + r.policy + '.' };
      case 'email': {
        var em = String(b.email || '').trim();
        if (!gcmEmailOk_(em)) return { ok: false, error: 'That does not look like an e-mail address.' };
        if (girOurAddress_(em)) return { ok: false, error: 'That is one of our own addresses: the letter is for the client.' + (girLive_() ? '' : ' In test mode it already goes to you, the person who has the renewal and the test inbox.') };
        save({ 'E-mail': em });
        girLog_(key, r, 'e-mail set', who.name, em);
        return { ok: true, said: 'The letter will go to ' + em + '. Put it in Salesforce too, on the client\'s contact.' };
      }
      case 'notice': {
        var n = girJ_(b.notice, null) || b.notice;
        if (!n || typeof n !== 'object') return { ok: false, error: 'Read the notice, or type its figures, first.' };
        n.total = girR_(n.total); n.premium = girR_(n.premium); n.tax = girR_(n.tax);
        if (!n.total) return { ok: false, error: 'The total, tax included, is needed.' };
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(n.from || '')) || !/^\d{4}-\d{2}-\d{2}$/.test(String(n.to || ''))) return { ok: false, error: 'The period of insurance (from and to) is needed.' };
        var other = n.key && n.key !== r.pk && girPolKey_(n.replaces || '') !== r.pk && !gcmYes_(b.confirmOther);
        if (other) return { ok: false, needConfirm: true, error: 'This notice is for ' + n.policy + ', not ' + r.policy + '. Tick that it replaces the old number, then save again.' };
        n.by = who.name; n.at = gcmWhen_(new Date());
        n.reqs = (n.reqs || []).map(function (x) { return String(x).trim().slice(0, 300); }).filter(String).slice(0, 20); n.kyc = !!n.kyc;
        save({ Notice: n, Stage: GIR_STAGES[stage].n < GIR_STAGES.notice.n ? 'notice' : stage });
        girLog_(key, r, 'notice read', who.name, girMoney_(n.total) + ' for ' + tDmy_(n.from) + ' to ' + tDmy_(n.to) + (n.source && n.source.name ? ' (' + n.source.name + ')' : ''));
        var need = girReqList_(n), saidN = 'Notice saved: ' + girMoney_(n.total) + '.';
        if (need.length && girLive_()) {
          var rq = girReqTask_(r, girState_()[key] || st, who, { notice: n });
          if (rq.ok) { if (rq.made) save({ 'Req task': { id: rq.id, owner: rq.owner, via: rq.via, due: rq.due, at: gcmWhen_(new Date()), by: who.name, form: rq.form || null } }); girLog_(key, r, rq.made ? 'requirements task opened' : 'requirements task found', who.name, (rq.owner || '') + ' ' + rq.id); }
          saidN += rq.ok ? (rq.made ? ' A Servicing task for the ' + need.length + ' item' + (need.length === 1 ? '' : 's') + ' Guardian General needs is open for ' + rq.owner + (rq.form && rq.form.attached ? ', with the due diligence form attached' : '') + '.' : ' The requirements task was already open.') : ' The requirements task did not open: ' + rq.why;
        } else if (need.length) saidN += ' Guardian General needs ' + need.length + ' item' + (need.length === 1 ? '' : 's') + ': open the task for sales support on the notice step (test mode: tick that it is real).';
        return { ok: true, said: saidN };
      }
      case 'values': {
        var v = girJ_(st && st.Values, {}), got = girJ_(b.values, null) || b.values || {};
        Object.keys(got).forEach(function (id) { var x = girNum_(got[id]); if (x > 0) v[id] = { value: x, by: who.name, at: gcmWhen_(new Date()), src: 'staff' }; });
        save({ Values: v });
        girLog_(key, r, 'values', who.name, Object.keys(got).length + ' value(s) confirmed');
        return { ok: true, said: 'Values saved.' };
      }
      case 'recon': return girReconSave_(who, r, st, b, save, key);
      case 'reconAsk': return girReconAsk_(who, r, st, b, save, key);
      case 'draft': {
        var notice = girJ_(st && st.Notice, null);
        var claims = girClaims_(r), hist = girHistory_(r, { claims: claims }), bills = girBills_(r), ins = girInsights_(r, hist, claims, bills, notice, gcmToday_());
        var L = gcmYes_(b.ai) ? girDraftAi_(r, girFacts_(r, hist, claims, bills, notice, ins, girJ_(st && st.Values, {}))) : null;
        if (gcmYes_(b.ai) && !L) return { ok: false, error: gcmAiKey_() ? 'The AI did not give a draft this time. Start from the plain letter and write it yourself.' : 'AI drafts are not set up (ANTHROPIC_API_KEY).' };
        L = L || girTemplate_(r, notice);
        L.by = who.name; L.at = gcmWhen_(new Date());
        save({ Letter: L, Stage: GIR_STAGES[stage].n < GIR_STAGES.drafted.n ? 'drafted' : stage });
        girLog_(key, r, L.ai ? 'letter drafted with AI' : 'letter started', who.name, '');
        return { ok: true, letter: L, said: L.ai ? 'Drafted. Read every word, change what you need, then send it for approval.' : 'The plain letter is ready to edit.' };
      }
      case 'letter': {
        var L2 = girJ_(b.letter, null) || b.letter;
        if (!L2 || !String(L2.opening || '').trim()) return { ok: false, error: 'The letter needs its opening.' };
        var old = girJ_(st && st.Letter, {}) || {};
        L2 = { opening: String(L2.opening).slice(0, 1500), points: (L2.points || []).slice(0, 6).map(function (x) { return { title: String(x.title || '').slice(0, 150), text: String(x.text || '').slice(0, 700) }; }).filter(function (x) { return x.title || x.text; }),
          closing: String(L2.closing || '').slice(0, 500), ai: !!old.ai, by: who.name, at: gcmWhen_(new Date()) };
        if (/\[[^\]]{1,40}\]/.test(JSON.stringify(L2))) return { ok: false, error: 'Fill in every [blank] first.' };
        save({ Letter: L2, Stage: GIR_STAGES[stage].n < GIR_STAGES.drafted.n ? 'drafted' : stage === 'approval' ? 'drafted' : stage });
        girLog_(key, r, 'letter edited', who.name, '');
        return { ok: true, said: 'Letter saved.' + (stage === 'approval' ? ' It needs approving again.' : '') };
      }
      case 'submit': {
        if (!girJ_(st && st.Notice, null)) return { ok: false, error: 'Read Guardian General\'s notice first: the letter states the new premium.' };
        if (!girJ_(st && st.Letter, null)) return { ok: false, error: 'Draft the letter first.' };
        save({ Stage: 'approval', 'Submitted by': who.name });
        girLog_(key, r, 'sent for approval', who.name, '');
        var link = GIR.DESK + '#' + encodeURIComponent(key);
        girApprovers_().forEach(function (a) { if (String(a.email).toLowerCase() !== String(who.email || '').toLowerCase()) girInternal_(a.email, 'Renewal letter to approve · ' + r.client + ' · ' + r.policy,
          '<p>' + tEsc_(who.name) + ' has a renewal letter ready for you to approve: <b>' + tEsc_(r.client) + '</b>, ' + tEsc_(r.lineLabel) + ' ' + tEsc_(r.policy) + ', renewing ' + tEsc_(tDmy_(r.ren)) + '.</p><p><a href="' + link + '">Open it on the renewal desk</a></p>'); });
        return { ok: true, said: 'Sent for approval to the branch manager and the Branch Manager\'s Assistant.' };
      }
      case 'reject': {
        if (!who.approver) return { ok: false, error: 'Only the branch manager or the Branch Manager\'s Assistant approves a letter.' };
        var why = String(b.text || '').trim();
        if (why.length < 5) return { ok: false, error: 'Say what to change.' };
        save({ Stage: 'drafted' });
        girLog_(key, r, 'sent back', who.name, why);
        var subm = gcmText_(st && st['Submitted by']), sp = null;
        try { sp = tTeam_().people.filter(function (p) { return gcmSameName_(p.name, subm); })[0]; } catch (e) {}
        if (sp && sp.email) girInternal_(sp.email, 'Renewal letter sent back · ' + r.client, '<p>' + tEsc_(who.name) + ' sent back the renewal letter for <b>' + tEsc_(r.client) + '</b> (' + tEsc_(r.policy) + '):</p><blockquote>' + tEsc_(why) + '</blockquote><p><a href="' + GIR.DESK + '#' + encodeURIComponent(key) + '">Open it</a></p>');
        return { ok: true, said: 'Sent back with your note.' };
      }
      case 'approve': return girApproveSend_(who, r, st, b, save);
      case 'phoneYes': {
        var how = String(b.text || '').trim();
        if (how.length < 10) return { ok: false, error: 'Say who said yes, how (WhatsApp, call, e-mail, in person) and when.' };
        /* Carry forward what the client already told us on their own page. Without this a yes
           taken on the telephone REPLACED their answer, so the values they typed and the risks
           they ticked off were lost — and Proceed then renewed a vehicle they had removed, at
           last year's figure. A yes is a yes to what they asked for, not a wiping of it. */
        var pv = girJ_(st && st['Client answer'], null) || {};
        var phist = (pv.history || []).concat(pv.comment ? [{ at: pv.at, text: pv.comment, name: pv.name, decision: pv.decision }] : []);
        var ans = { decision: 'approve', name: 'recorded by ' + who.name, at: gcmWhen_(new Date()), comment: how, via: 'staff',
          values: pv.values || {}, off: pv.off || [], history: phist.slice(-12) };
        var kept = [Object.keys(ans.values).length ? Object.keys(ans.values).length + ' value(s) they set' : '', ans.off.length ? ans.off.length + ' risk(s) they took off' : ''].filter(String);
        save({ 'Client answer': ans, Stage: 'approved' });
        girLog_(key, r, 'client said yes (recorded by staff)', who.name, how + (kept.length ? ' [kept from their page: ' + kept.join(', ') + ']' : ''));
        if (st && gcmText_(st.Task)) girFeed_(gcmText_(st.Task), 'Renewal desk · the client\'s yes, recorded by ' + who.name + ': ' + how +
          (kept.length ? '\nStill standing from their own page: ' + kept.join(', ') + '.' : ''));
        return { ok: true, said: 'The client\'s yes is recorded.' + (kept.length ? ' Still standing from their page: ' + kept.join(', ') + '.' : '') + ' You can proceed to renew.' };
      }
      case 'comment': {
        var tx = String(b.text || '').trim();
        if (tx.length < 3) return { ok: false, error: 'Write the comment first.' };
        if (!girLive_() && !gcmText_(st && st.Task)) {
          girLog_(key, r, 'comment (test)', who.name, tx);
          return { ok: true, said: 'Test mode: kept on the desk\'s log. Live, it goes on the renewal task\'s Chatter.' };
        }
        var tid = gcmText_(st && st.Task) || (girTasks_(r).filter(function (t) { return t.renewal; })[0] || {}).id || '';
        if (!tid) return { ok: false, error: 'There is no renewal task yet: it opens when the letter goes.' };
        var fid = girFeed_(tid, 'Renewal desk · ' + who.name + ': ' + tx);
        girLog_(key, r, 'comment', who.name, tx);
        return { ok: !!fid, said: fid ? 'Posted on the renewal task\'s Chatter.' : 'Salesforce did not take the post.' };
      }
      case 'reqtask': {
        if (!girJ_(st && st.Notice, null)) return { ok: false, error: 'Read Guardian General\'s notice first: the task lists what it asks for.' };
        if (!girReqList_(girJ_(st.Notice, null)).length) return { ok: false, error: 'The notice asks for nothing. Add what Guardian General needs to the notice and save it.' };
        if (!girLive_() && !gcmYes_(b.really)) return { ok: false, error: 'Test mode: tick that this is real (the task opens in Salesforce for the person who follows up).' };
        var rq2 = girReqTask_(r, st, who, { to: String(b.to || '') });
        if (!rq2.ok) return { ok: false, error: rq2.why };
        if (rq2.made) save({ 'Req task': { id: rq2.id, owner: rq2.owner, via: rq2.via, due: rq2.due, at: gcmWhen_(new Date()), by: who.name, form: rq2.form || null } });
        girLog_(key, r, rq2.made ? 'requirements task opened' : 'requirements task found', who.name, (rq2.owner || '') + ' ' + rq2.id);
        return { ok: true, said: rq2.made ? 'Opened for ' + rq2.owner + ', due ' + tDmy_(rq2.due) + (rq2.form ? (rq2.form.attached ? ', with the due diligence form attached.' : '. The form was not attached: ' + (rq2.form.why || 'Salesforce did not take the file') + '.') : '.') : 'It was already open in Salesforce.' };
      }
      case 'reqform': {
        var nf = girJ_(st && st.Notice, null);
        if (!nf) return { ok: false, error: 'Read Guardian General\'s notice first.' };
        if (!girIsCompany_(r)) return { ok: false, error: 'Guardian General\'s due diligence check list is for a company or partnership; ' + r.client + ' reads as a person.' };
        var dd = girCddData_(r, st, nf), pdf = girCddPdf_(dd, girCddName_(r, nf));
        girLog_(key, r, 'due diligence form filled', who.name, '');
        return { ok: true, name: pdf.getName(), b64: Utilities.base64Encode(pdf.getBytes()), missing: dd.missing };
      }
      case 'proceed': return girProceed_(who, r, st, b, save);
      case 'mailletter': {
        /* the client asked for the full letter by e-mail (one way per client: it never goes by itself with a WhatsApp) */
        var nL = girJ_(st && st.Notice, null), lL = girJ_(st && st.Letter, null);
        if (!nL || !lL || !gcmText_(st && st['Sent at'])) return { ok: false, error: 'The letter has not been approved and sent yet.' };
        if (!girClientEmail_()) return { ok: false, error: 'Client e-mail is switched off.' };
        var testL = gcmText_(st.Test) === 'Y' || !girLive_(), emL = String(b.email || '').trim() || gcmText_(st['E-mail']) || r.contact.email;
        if (!testL && !gcmEmailOk_(emL)) return { ok: false, error: 'There is no e-mail for the client. Type the address they gave you.' };
        if (!testL && emL !== gcmText_(st['E-mail'])) save({ 'E-mail': emL });
        var toL = testL ? girTestTo_(who, [gcmText_(st['Holder e-mail'])]) : [emL], clL = girClaims_(r);
        girLetterMail_(r, st, { notice: nL, letter: lL, values: girJ_(st.Values, {}), hist: girHistory_(r, { claims: clL }), holder: gcmText_(st.Holder) || who.name, email: emL, to: toL, test: testL });
        girLog_(key, r, 'full letter e-mailed' + (testL ? ' (TEST)' : ''), who.name, testL ? toL.join(', ') : emL);
        if (st && gcmText_(st.Task)) girFeed_(gcmText_(st.Task), 'Renewal desk · the full letter e-mailed to ' + (testL ? 'the test inbox' : emL) + ' at the client\'s request (' + who.name + ').');
        return { ok: true, said: 'The full letter went by e-mail to ' + (testL ? toL.join(', ') + ' (TEST, not the client)' : emL) + '.' };
      }
      case 'reset': {
        var pr = girPracticeFor_(who, st);
        if (!pr.can) return { ok: false, error: pr.why };
        var from = b.from === 'start' ? 'start' : 'letter';
        save(girPracticePatch_(st, from));
        girLog_(key, r, 'practice: started again ' + (from === 'start' ? 'from the beginning' : 'from the letter'), who.name, from === 'start' ? 'everything cleared' : 'the notice, values and letter kept; the letter needs approving again');
        return { ok: true, said: from === 'start' ? 'Started again from the beginning: take it, read the notice and draft the letter.' : 'Started again from the letter: send it for approval when it reads right.' };
      }
      case 'ggReply': {
        var gr = { at: gcmWhen_(new Date()), subject: String(b.text || 'marked by ' + who.name).slice(0, 200), by: who.name, ready: gcmYes_(b.ready) };
        save({ 'GG reply': gr, Stage: gr.ready ? 'confirmed' : stage });
        girLog_(key, r, 'Guardian General replied (marked)', who.name, gr.subject);
        if (st && gcmText_(st['Follow task'])) girFeed_(gcmText_(st['Follow task']), 'Renewal desk · Guardian General replied (' + who.name + '): ' + gr.subject);
        return { ok: true, said: 'Noted. The follow-ups stop.' };
      }
      case 'chase': return girChaseOne_(r, st, who, true);
      case 'late': return girLateSave_(who, r, st, b, save, key, stage);
      case 'premium': return girPremSave_(who, r, st, b, save, key);
      case 'delivered': {
        var dn = String(b.text || '').trim();
        save({ Delivered: gcmWhen_(new Date()) + ' · ' + who.name + (dn ? ' · ' + dn : ''), Stage: gcmText_(st && st.Paid) ? 'done' : 'delivered' });
        girLog_(key, r, 'delivered', who.name, dn);
        if (st && gcmText_(st['Follow task'])) girFeed_(gcmText_(st['Follow task']), 'Renewal desk · documents delivered to the client (' + who.name + ')' + (dn ? ': ' + dn : '') + '.');
        var co1 = girCloseOut_(who, r, key);
        return { ok: true, said: 'Delivered.' + (co1 ? ' Paid as well, so the renewal is closed' + (co1.closed ? ' and its ' + co1.closed + ' task(s) completed in Salesforce' : '') + '.' : ' Record the payment to close it.') };
      }
      case 'paid': {
        var pn = String(b.text || '').trim();
        if (pn.length < 3) return { ok: false, error: 'Give the receipt number or how it was paid.' };
        save({ Paid: gcmWhen_(new Date()) + ' · ' + who.name + ' · ' + pn, Stage: gcmText_(st && st.Delivered) ? 'done' : stage });
        girLog_(key, r, 'paid', who.name, pn);
        /* payment first (30 Dec 2026): the documents were ready and waiting for the payment, so the delivery goes now */
        if (girSet_('GIR_PAY_FIRST') === 'on' && st && gcmText_(st.Event) && (girJ_(st['GG reply'], null) || {}).ready && !gcmText_(st.Delivered)) { try { girMoveEvent_(gcmText_(st.Event), girNextWorking_(gcmToday_())); } catch (e) {} }
        if (st && gcmText_(st['Follow task'])) girFeed_(gcmText_(st['Follow task']), 'Renewal desk · payment received: ' + pn + ' (' + who.name + ').');
        var co2 = girCloseOut_(who, r, key);
        return { ok: true, said: 'Payment noted.' + (co2 ? ' Delivered as well, so the renewal is closed' + (co2.closed ? ' and its ' + co2.closed + ' task(s) completed in Salesforce' : '') + '.' : '') };
      }
      case 'lost': {
        /* the reason is a choice from GIR_LOSS as well as words (6 Dec 2026), so the branch view can count why */
        var reason = String(b.text || '').trim(), why = GIR_LOSS[String(b.why || '')] ? String(b.why) : '';
        if (!why) return { ok: false, error: 'Choose why the client is not renewing.' };
        if (reason.length < 10) return { ok: false, error: 'Say why the client is not renewing, in their words if you have them.' };
        save({ Outcome: 'not renewing [' + why + ']: ' + reason, Stage: 'lost' });
        girLog_(key, r, 'not renewing', who.name, GIR_LOSS[why] + ': ' + reason);
        if (st && gcmText_(st.Task)) girFeed_(gcmText_(st.Task), 'Renewal desk · the client is not renewing (' + who.name + '): ' + reason);
        girApprovers_().forEach(function (a) { girInternal_(a.email, 'Not renewing · ' + r.client + ' · ' + r.policy, '<p>' + tEsc_(who.name) + ' recorded that <b>' + tEsc_(r.client) + '</b> is not renewing ' + tEsc_(r.lineLabel) + ' ' + tEsc_(r.policy) + ' (' + tEsc_(tDmy_(r.ren)) + '):</p><blockquote>' + tEsc_(reason) + '</blockquote>'); });
        return { ok: true, said: 'Recorded, and the branch manager is told.' };
      }
    }
    return { ok: false, error: 'Unknown step.' };
  } catch (e) {
    return { ok: false, error: String(e && e.message ? e.message : e).slice(0, 300) };
  } finally { try { lock.releaseLock(); } catch (e) {} }
}

/** The approver approves and the letter goes (test mode: to the approver and the test inbox). The renewal task opens on
 *  last year's billing record, and the client's page is filled. */
function girApproveSend_(who, r, st, b, save) {
  if (!who.approver) return { ok: false, error: 'Only the branch manager or the Branch Manager\'s Assistant approves a letter.' };
  var notice = girJ_(st && st.Notice, null), letter = girJ_(st && st.Letter, null);
  if (!notice) return { ok: false, error: 'Guardian General\'s notice has not been read: the letter needs the new premium.' };
  if (!letter) return { ok: false, error: 'There is no letter to approve.' };
  var email = gcmText_(st && st['E-mail']) || r.contact.email;
  /* In test mode the letter goes to the approver and the test inbox, never the client, so a client with no e-mail
     on file must not stop a test (5 Dec 2026: a motor client with no e-mail held the whole test at Approve). */
  /* WhatsApp is the client's channel; the e-mail is a copy. A client needs one or the other, never both. */
  var mailOn = girClientEmail_(), noMail = !mailOn || !gcmEmailOk_(email), mobile = girWaPhone_(r.contact.mobile || '');
  if (girLive_() && !mobile && noMail) return { ok: false, error: mailOn ? 'There is no e-mail and no mobile for the client. Add one of them first.' : 'There is no mobile for the client in Salesforce. The renewal goes on WhatsApp: add their mobile first.' };
  if (girLive_() && !girWaOn_() && noMail) return { ok: false, error: 'WhatsApp is switched off (GIR_WA), so nothing would reach the client.' };
  if (noMail) email = mailOn ? '(no e-mail on file: WhatsApp only)' : '(WhatsApp only)';
  var live = girLive_(), claims = girClaims_(r), hist = girHistory_(r, { claims: claims }), values = girJ_(st && st.Values, {});
  var holder = gcmText_(st && st.Holder) || who.name;
  var test = !live, to = test ? girTestTo_(who, [gcmText_(st && st['Holder e-mail'])]) : [email];
  var task = '', wrote = test ? gcmYes_(b.writeSf) : true;
  if (wrote && tSfOn_()) { try { task = girRenewalTask_(r, st, who); } catch (e) { task = ''; } }
  save({ Stage: 'sent', 'Approved by': who.name, 'Approved at': new Date(), 'Sent at': new Date(), 'Sent to': test ? to.join(', ') : email, Test: test ? 'Y' : '', Task: task || gcmText_(st && st.Task),
    'Client view': girClientView_(r, notice, letter, hist, claims, values) });
  /* ONE WAY PER CLIENT (6 Dec 2026: "i dont want to duplicate"): WhatsApp first; the e-mail letter only when the
     WhatsApp did not go (no mobile, WhatsApp off, or it failed). The full letter by e-mail is a press on the desk. */
  var wa = {}; try { var stW = girState_()[r.key]; if (stW) wa = girWaLetter_(stW, r); } catch (e) { wa = { ok: false }; }
  var mailed = false;
  if (!wa.ok && mailOn && (test || !noMail)) { girLetterMail_(r, st, { notice: notice, letter: letter, values: values, hist: hist, holder: holder, email: email, to: to, test: test }); mailed = true; }
  var via = wa.ok ? 'WhatsApp to ' + wa.phone + (test ? ' (TEST: the test phone)' : '') : mailed ? 'e-mail to ' + (test ? to.join(', ') : email) : 'nothing (no mobile, no e-mail)';
  if (task) girFeed_(task, 'Renewal desk · renewal letter ' + (test ? '(TEST) ' : '') + 'sent by ' + via + ', approved by ' + who.name + '. New premium ' + girMoney_(notice.total) + ' (last year ' + girMoney_(r.lastPremium) + '). Their answer comes here.');
  girLog_(r.key, r, test ? 'letter sent (TEST)' : 'letter sent', who.name, via + (task ? '; renewal task ' + task : ''));
  var whyNot = wa.ok ? '' : ' The WhatsApp did not go' + (wa.skipped || wa.error ? ': ' + (wa.skipped || wa.error) : '') + '.';
  if (!wa.ok && !mailed) return { ok: true, wa: '', said: 'Approved, but nothing reached the client.' + whyNot + (task ? ' The renewal task is open.' : '') };
  return { ok: true, wa: wa.ok ? wa.phone : '', said: 'Approved. ' + (wa.ok
    ? 'The renewal went on WhatsApp to ' + wa.phone + (test ? ' (TEST: your test phone, not the client): answer it there as the client' : '') + '. No e-mail went with it: one way per client. If the client asks for the full letter, press "E-mail the full letter".'
    : 'It went by e-mail to ' + (test ? to.join(', ') + ' (TEST, not the client)' : email) + '.' + whyNot) + (task ? ' The renewal task is open.' : '') };
}
/** The full letter by e-mail: the fallback when WhatsApp cannot reach the client, and the desk's "E-mail the full letter". */
function girLetterMail_(r, st, o) {
  var m = girLetterHtml_(r, { notice: o.notice, letter: o.letter, values: o.values, hist: o.hist, email: o.test ? o.to[0] : o.email, holder: girTitle_(o.holder) },
    { banner: o.test ? '<b>TEST</b> · the renewal desk is in test mode. Live, this goes to <b>' + tEsc_(o.email) + '</b> with sales support copied.' : '' });
  girMail_(o.test ? o.to[0] : o.email, (o.test ? '[TEST] ' : '') + m.subject, m.html, { cc: o.test ? o.to.slice(1) : GCM.COPY });
}
/** One way per client: WhatsApp first, the e-mail only when the WhatsApp did not go. Returns where it went, or ''. */
function girReach_(wa, mail) {
  var w = {}; try { w = wa ? (wa() || {}) : {}; } catch (e) { w = { ok: false }; }
  if (w.ok) return 'whatsapp';
  var m = false; try { m = mail ? !!mail() : false; } catch (e) { m = false; }
  return m ? 'email' : '';
}
/** Whether WhatsApp reaches this client now (test mode: the test phone). */
function girWaReach_(st, r) {
  if (!girWaOn_() || (girJ_(st.Reminders, {}) || {}).optout) return false;
  var test = gcmText_(st.Test) === 'Y' || !girLive_(), view = girJ_(st['Client view'], null) || {};
  return !!(test ? girWaPhone_(girWaProp_(GIR_WA.TEST_PROP)) : girWaPhone_(view.mobile || (r.contact && r.contact.mobile) || ''));
}

/* ── proceed to renew ──────────────────────────────────────────────────────────────────── */
/** The client said yes: the new year's billing record and cover terms (with the confirmed values) go into Salesforce, a
 *  follow-up task opens on the new record, the instruction goes to Guardian General's renewals desk with support@ and
 *  sales support copied, and the delivery is put in the deliverer's calendar. Test mode: the instruction goes to the
 *  person and the test inbox, and Salesforce is written only when they tick that this renewal is really going ahead. */
/* "Commercial Comprehensive" → "Commercial Third Party", keeping whatever the org calls the
   class in front of it (Private, Commercial), because that half is not ours to change. With
   nothing recognisable to swap, the plain words — never a guess at the org's picklist. */
function girThirdParty_(cov) {
  var s = String(cov || '').trim();
  if (/third\s*party/i.test(s)) return s;
  if (/comprehensive/i.test(s)) return s.replace(/comprehensive/i, 'Third Party');
  return /private/i.test(s) ? 'Private Third Party' : 'Commercial Third Party';
}
function girProceed_(who, r, st, b, save, po) {
  po = po || {};
  var stage = girStageOf_(r, st), notice = girJ_(st && st.Notice, null), answer = girJ_(st && st['Client answer'], null);
  if (['instructed', 'confirmed', 'delivered', 'done'].indexOf(stage) >= 0) return { ok: false, error: 'This renewal was already instructed on ' + gcmWhen_(st['Proceed at']) + '.' };
  /* AUTO (3 December 2026, the branch manager: "when the client clicks on the amount ... the email goes to Guardian
     General Renewals email. So they will prepare the quote and opens a task for Pawan to follow up within a 2-day
     turnaround ... he populates the risk. So at least he has the premium"). The client's own answer sends it: a yes, or
     a change made only by the page's own choices (a value, third party, a risk taken off). Words typed in a change still
     wait for a person. With no notice read yet it goes as a quote request at the client's values, and the risk is made
     with no premium for Pawan to fill in once Guardian General quotes. */
  var autoOk = po.auto && answer && (answer.decision === 'approve' || answer.decision === 'changes' && answer.structured);
  if (!answer || answer.decision !== 'approve' && !autoOk) return { ok: false, error: 'Never without the client\'s yes: they approve on their renewal page, or record their yes (call, e-mail) first.' };
  var quote = false;
  /* 30 Dec 2026: CRMS already quoted (girCrmsQuote_, read by girCrmsRead_): the yes goes as the instruction, not a second quote request */
  if (!notice) { var crP = girJ_(st && st.Premium, null), crR = (girJ_(st && st.Reminders, {}) || {}).crms;
    if (crR && crR.done && crP && crP.src === 'crms' && crP.total > 0) notice = { items: [], reqs: [], total: crP.total, premium: girR_(crP.total - (crP.tax || 0)), tax: crP.tax || 0, policy: r.policy, src: 'crms' }; }
  if (po.auto && girLive_() && !girAllowed_(st, r)) return { ok: false, error: 'Not on the go-live list (GIR_ONLY_POLICIES): nothing went to Guardian General.' };
  if (!notice) { if (!po.auto) return { ok: false, error: 'Guardian General\'s notice has not been read.' }; notice = { items: [], reqs: [], total: 0, premium: 0 }; quote = true; }
  var live = girLive_(), test = !live, writeSf = live || gcmYes_(b.writeSf);
  if (writeSf && !tSfOn_()) return { ok: false, error: 'Salesforce is not linked to this project.' };
  var values = Object.assign({}, girJ_(st && st.Values, {}));
  Object.keys(answer.values || {}).forEach(function (id) { var v = girNum_(answer.values[id]); if (v > 0) values[id] = { value: v, by: 'the client', src: 'client' }; });
  /* A value the client approved AS PROPOSED is the value they said yes to (the 10% suggestion on their page and in their
     letter), not last year's: without this a plain "approve" sent Guardian General last year's figure. */
  (girJ_(st && st['Client view'], {}).items || []).forEach(function (vi) {
    if (!vi || values[vi.id] || !vi.adjust || !vi.value || !vi.lastValue || Math.abs(vi.value - vi.lastValue) < 1) return;
    values[vi.id] = { value: vi.value, by: 'the client, as proposed', src: 'client' };
  });
  var today = gcmToday_(), holderEmail = gcmText_(st && st['Holder e-mail']), holder = girTitle_(gcmText_(st && st.Holder) || who.name);
  /* A risk the client took off is NOT renewed: no new cover term is made for it, which is
     exactly how a vehicle leaves cover — last year's term stays as the record of last year.
     Everything below works off `keep`, never off every item. */
  /* true, never the label: a removal with no label on it would read as falsy and the risk
     would be quietly renewed — the whole point of the list is that it cannot be missed. */
  var offIds = {}; (answer.off || []).forEach(function (o) { if (o && o.id) offIds[o.id] = true; });
  var keep = r.items.filter(function (x) { return !offIds[x.id]; });
  var taken = r.items.filter(function (x) { return offIds[x.id]; });
  /* Vehicles the client moved from comprehensive to third party. A move, not a removal: they stay
     in `keep` and a term is created for each, without a figure of their own. */
  var toTp = {}; Object.keys(answer.cover || {}).forEach(function (id) { if (String(answer.cover[id]).toLowerCase() === 'tp' && !offIds[id]) toTp[id] = true; });
  var moved = keep.filter(function (x) { return toTp[x.id]; });
  if (!keep.length) return { ok: false, error: 'The client has taken every risk on this policy off. That is a cancellation, not a renewal: speak to them and record what they want.' };
  var match = function (x) {
    var ni = notice.items || [];
    if (x.vehicle) return ni.filter(function (n) { return n.reg && n.reg.replace(/\W/g, '') === x.vehicle.replace(/\W/g, ''); })[0] || null;
    if (keep.length === 1 && ni.length === 1) return ni[0];
    return null;
  };
  var changes = [];
  /* a vehicle moved to third party has no value any more, so it is not also a value change */
  keep.forEach(function (x) { if (toTp[x.id]) return; var v = values[x.id] ? values[x.id].value : 0; if (v && x.value && Math.abs(v - x.value) >= 1) changes.push({ x: x, from: x.value, to: v, by: values[x.id].src }); });
  var out = { trans: '', risks: [], follow: '', event: '', dropped: [], deliverer: '', took: taken.length };
  if (writeSf) {
    var raw = {};
    try { gcmQuery_('SELECT Id, ' + GIR_COPY.join(', ') + ' FROM Risk_Details__c WHERE Id IN (' + gcmIn_(keep.map(function (x) { return x.id; })) + ')').forEach(function (x) { raw[gcmId15_(x.Id)] = x; }); } catch (e) {}
    var ownerId = girUserId_(holderEmail) || (r.owner.active ? r.owner.id : '') || girUserId_(who.email);
    var tr = { RecordTypeId: girRtId_('TRANSACTIONS__c', GIR_LINES[r.line].trt), INSURANCE_PORTFOLIO__c: keep[0].shell, Account__c: r.account, Renewal_Date__c: notice.from || r.ren };
    if (r.contact.id) tr.Contact__c = r.contact.id;
    if (ownerId) tr.Owner__c = ownerId;
    if (!tr.RecordTypeId) delete tr.RecordTypeId;
    var tres = gblSfwSave_('post', '/sobjects/TRANSACTIONS__c', tr);
    out.trans = String(tres.res.id || ''); out.dropped = out.dropped.concat(tres.dropped);
    var perItem = keep.some(function (x) { return match(x) && match(x).premium; }), first = true;
    keep.forEach(function (x) {
      var n = match(x), rw = raw[gcmId15_(x.id)] || {}, body = {};
      GIR_COPY.forEach(function (f) { if (rw[f] !== undefined && rw[f] !== null && rw[f] !== '') body[f] = rw[f]; });
      /* BOTH PREMIUM FIGURES, as Salesforce holds them: the notice's own before-tax premium in
         Premium_01_Cover_01__c, and with the tax in Total_Premiums_Gov_t_Inclusive__c, which is
         the figure the history, last year's premium, the letter and the reconciliation all read.
         Until this the inclusive field was left empty on every term the desk created, so the
         renewal it filed read as a 6% fall on the year. girread gives each item its own
         inclusive total; girIncl_ covers a notice read before it did. */
      var prem = n && n.premium ? n.premium : perItem ? 0 : (first ? notice.premium : 0);
      var incl = n && n.total ? girR_(n.total) : perItem ? 0 : (first ? girR_(notice.total) : 0);
      if (prem && !incl) incl = girIncl_(prem, notice);
      if (quote) { prem = 0; incl = 0; }
      var qFrom = notice.from || r.ren, qTo = notice.to || gcmAddDays_(girAddYears_(r.ren, 1), -1);
      Object.assign(body, { RecordTypeId: x.rtId, TRANSACTIONS__c: out.trans, Client_Portfolio_Look_Up__c: x.shell, Account_Relation__c: r.account, Policy__c: notice.policy || x.policy,
        Carrier__c: 'Guardian General', From__c: qFrom, To__c: qTo, Premium_01_Cover_01__c: prem ? girR_(prem) : undefined, Risk_Classification__c: 'Renewal',
        Asset_Description__c: 'Renewed through the renewal desk on ' + tDmy_(today) + ' by ' + who.name + ', on the client\'s yes (' + (answer.via === 'staff' ? answer.comment : 'their renewal page, ' + answer.at) + '). ' +
          (quote ? 'Sent as a quote request: the premium is entered here when Guardian General quotes.' : 'Guardian General notice' + (notice.tranId ? ' Tran Id ' + notice.tranId : '') + ': ' + girMoney_(notice.total) + ' tax included.') + (!perItem && keep.length > 1 ? ' The notice gives one premium for the policy: it is on the first item.' : '') +
          (taken.length ? ' The client took ' + taken.length + ' risk(s) off at this renewal: ' + taken.map(function (t) { return girItemLabel_(t); }).join('; ') + '.' : '') });
      if (r.contact.id) body.Insured__c = r.contact.id;
      /* MOVED TO THIRD PARTY by the client. The vehicle is renewed — a term IS created — but
         nothing of theirs is insured any more, so the cover type is swapped and every figure of
         their own goes with it. GIR_COPY brought last year's Cover1__c, Windscreen__c and cover
         type across, so they have to be taken OFF the body: leaving one would write a sum insured
         onto a third-party term, which reads as cover the client has not got. */
      if (toTp[x.id]) {
        body.Motor_Vehicle_Coverage_Type__c = girThirdParty_(rw.Motor_Vehicle_Coverage_Type__c || x.coverage);
        delete body.Cover1__c; delete body.Total_Cover__c; delete body.Windscreen__c; delete body.NCD__c;
        body.Asset_Description__c += ' The client moved this vehicle to third party at this renewal (it was ' +
          String(rw.Motor_Vehicle_Coverage_Type__c || x.coverage || 'comprehensive') + '). The premium here is still' +
          ' Guardian General\'s comprehensive figure: they re-rate it as third party, and the schedule they send back' +
          ' carries the premium to hold.';
      }
      if (incl) body.Total_Premiums_Gov_t_Inclusive__c = incl;
      if (body.Premium_01_Cover_01__c === undefined) delete body.Premium_01_Cover_01__c;
      var v = toTp[x.id] ? 0 : (values[x.id] ? values[x.id].value : (n && n.value ? n.value : 0));
      if (v) body.Cover1__c = v;
      if (!toTp[x.id] && n && n.windscreen) body.Windscreen__c = n.windscreen;
      if (!body.RecordTypeId) delete body.RecordTypeId;
      var rr = gblSfwSave_('post', '/sobjects/Risk_Details__c', body);
      out.risks.push(String(rr.res.id || '')); out.dropped = out.dropped.concat(rr.dropped);
      first = false;
    });
    var due = girAddWorking_(today, GIR.CHASE_WD), dvT = girDeliverer_();
    /* the follow-up is Pawan's (GIR.DELIVER): he chases Guardian General inside the two working days and enters this
       year's premium on the new cover term(s), which is what the client is then told */
    var dlv = answer && answer.delivery || null;
    var task = { Subject: 'Renewal follow up: ' + String(r.client).toUpperCase() + ' ' + r.lineLabel + ' Policy # ' + (notice.policy || r.policy) + ' renewal ' + girMdy_(r.ren) + ' (instructed ' + girMdy_(today) + ')' + (quote ? ' - enter this year\'s premium on the risk' : ''),
      WhatId: out.trans, ActivityDate: due, Priority: 'High', Status: 'In Progress', Task_Type__c: 'Renewa/PDl/Bill',
      Description: (po.auto ? 'Sent to Guardian General Renewals automatically on ' + tDmy_(today) + ', on the client\'s own answer on their renewal page.' : 'Instructed to Guardian General by the renewal desk on ' + tDmy_(today) + ' (' + who.name + ').') +
        '\nTurnaround: ' + GIR.CHASE_WD + ' working days, by ' + tDmy_(due) + '. Follow up with Guardian General if their quote is not in; the desk also follows up with the trail and posts it here.\n' +
        'When their quote comes: enter this year\'s premium on the new cover term' + (out.risks.length === 1 ? '' : 's') + ' (Premium_01 before tax, Total Premiums with the tax), and check the value and the cover against what the client chose. The client is told the premium and how to pay the way they chose once it is on the risk.\n' +
        'Then: collect the schedule and certificates at Endeavour' + (dlv ? ' (the client\'s choice: ' + girDelWords_(dlv) + ')' : ', deliver them (the delivery is in the calendar)') + ', and follow the payment until Guardian General confirms the receipt.' + (r.assignees.length ? '\nThe certificate also goes to ' + r.assignees.join(', ') + '.' : '') };
    if (r.contact.id) task.WhoId = r.contact.id;
    if (dvT && dvT.id) task.OwnerId = dvT.id; else if (ownerId) task.OwnerId = ownerId;
    try { out.follow = String(gblSfwSave_('post', '/sobjects/Task', task).res.id || ''); } catch (e) { out.dropped.push('the follow-up task (' + String(e.message || e).slice(0, 80) + ')'); }
    if (girReqList_(notice).length && !girJ_(st && st['Req task'], null)) {
      var rq = girReqTask_(r, st, who, { notice: notice });
      if (rq.ok && rq.made) { out.req = rq.id; save({ 'Req task': { id: rq.id, owner: rq.owner, via: rq.via, due: rq.due, at: gcmWhen_(new Date()), by: who.name, form: rq.form || null } }); }
      else if (!rq.ok) out.dropped.push('the requirements task (' + rq.why + ')');
    }
    var dv = girDeliverer_();
    if (dv && !(dlv && dlv.how === 'print')) {
      var day = girPrevWorking_(r.ren), soonest = girAddWorking_(today, 2);
      if (day < soonest) day = soonest;
      var start = Utilities.parseDate(day + ' 10:00', tTz_(), 'yyyy-MM-dd HH:mm'), end = new Date(start.getTime() + 3600000);
      var ev = { Subject: (dlv && dlv.how === 'collect' ? 'Renewal documents for collection at ' + (dlv.where || 'the branch') + ': ' : dlv && dlv.how === 'copy' ? 'Renewal documents (copy sent, originals kept): ' : 'Deliver renewal documents: ') + r.client + ' · ' + (notice.policy || r.policy), OwnerId: dv.id, WhatId: out.trans, StartDateTime: start.toISOString(), EndDateTime: end.toISOString(),
        Location: ((dlv && dlv.where) || r.items[0].location || r.client).slice(0, 255),
        Description: 'Collect the renewal schedule and certificates for ' + (notice.policy || r.policy) + ' at Endeavour once Guardian General says they are ready (the desk moves this appointment when they reply)' + (dlv ? '. The client chose: ' + girDelWords_(dlv) + '. Client: ' : ', and deliver them to ') + r.client +
          (r.contact.name ? ' (' + r.contact.name + (r.contact.mobile ? ', ' + r.contact.mobile : '') + ')' : '') + '.\nPremium ' + (notice.total ? girMoney_(notice.total) + ', tax included' : 'to come from Guardian General\'s quote') + '. Ways to pay: branch (card, Linx, cash, cheque), card by phone, bank transfer, Solis Credit.' +
          (r.assignees.length ? '\nA copy of the certificate goes to ' + r.assignees.join(', ') + '.' : '') };
      if (r.contact.id) ev.WhoId = r.contact.id;
      try { out.event = String(gblSfwSave_('post', '/sobjects/Event', ev).res.id || ''); out.deliverer = dv.name; } catch (e) { out.dropped.push('the delivery appointment (' + String(e.message || e).slice(0, 80) + ')'); }
    }
  }
  /* the instruction */
  var regs = keep.map(function (x) { return x.vehicle; }).filter(String);
  var subject = (quote ? 'Renewal Quote Request - ' : '') + (r.line === 'motor' ? 'Renewal Due -' + girMdy_(r.ren) + ' Policy #' + (notice.policy || r.policy) + '- Vehicle # - ' + (regs.length > 3 ? regs.length + ' vehicles' : regs.join(', ')) + ' - Insured - ' + r.client
    : 'Proceed to Renew: ' + r.client + ' ' + r.lineLabel + ' Policy # ' + (notice.policy || r.policy) + ' due ' + girMdy_(r.ren));
  var lines = ['<p>Dear Team,</p>',
    quote ? '<p>Please prepare the renewal quote for <b>' + tEsc_(r.policy) + '</b> for <b>' + tEsc_(r.client) + '</b>, due <b>' + tEsc_(tDmy_(r.ren)) + '</b>, at the cover and values below, confirmed by the client, and renew on their yes. ' +
      'Last year\'s premium was ' + tEsc_(girMoney_(r.lastPremium)) + ', tax included. Please send the quote within ' + GIR.CHASE_WD + ' working days.</p>' +
      '<ul>' + keep.map(function (x) { var v = toTp[x.id] ? 0 : (values[x.id] ? values[x.id].value : x.value); return '<li>' + tEsc_(x.vehicle && x.coverage ? girItemLabel_(x).replace(/, [^,]*$/, '') : girItemLabel_(x)) + ': ' + (toTp[x.id] ? 'third party' : tEsc_(String(x.coverage || 'cover')) + (v ? ', value ' + tEsc_(girWhole_(v)) : '')) + '</li>'; }).join('') + '</ul>' :
    '<p>Please proceed to renew <b>' + tEsc_(notice.policy || r.policy) + '</b> for <b>' + tEsc_(r.client) + '</b>, due <b>' + tEsc_(tDmy_(r.ren)) + '</b>, on the terms of your renewal notice' +
      (notice.preparedOn ? ' of ' + tEsc_(tDmy_(notice.preparedOn)) : '') + (notice.tranId ? ' (Tran Id ' + tEsc_(notice.tranId) + ')' : '') + ': ' + tEsc_(girMoney_(notice.total)) + ', tax included.</p>',
    taken.length ? '<p><b>Please take these off cover at renewal — the client says they are no longer theirs:</b></p><ul>' +
      taken.map(function (t) { return '<li>' + tEsc_(girItemLabel_(t)) + '</li>'; }).join('') + '</ul><p>' + tEsc_(String(keep.length)) + ' risk' + (keep.length === 1 ? '' : 's') + ' to renew.</p>' : '',
    moved.length ? '<p><b>Please move these to third party at renewal — the client has given up their own cover on them:</b></p><ul>' +
      moved.map(function (t) { var lb = girItemLabel_({ year: t.year, make: t.make, model: t.model, vehicle: t.vehicle, location: t.location, sums: t.sums, cats: t.cats, name: t.name }); return '<li>' + tEsc_(lb) + ': now <b>' + tEsc_(girThirdParty_(t.coverage)) + '</b> (was ' + tEsc_(String(t.coverage || 'Comprehensive')) + ')</li>'; }).join('') + '</ul>' : '',
    changes.length ? '<p><b>With these changes, confirmed by the client:</b></p><ul>' + changes.map(function (c) { return '<li>' + tEsc_(girItemLabel_(c.x)) + ': value ' + tEsc_(girWhole_(c.to)) + ' (was ' + tEsc_(girWhole_(c.from)) + ')</li>'; }).join('') + '</ul>' : (taken.length || moved.length ? '' : '<p>No changes.</p>'),
    answer.comment && answer.via !== 'staff' ? '<p>The client noted: “' + tEsc_(answer.comment) + '”</p>' : '',
    notice.reqs && notice.reqs.length ? '<p>Documents you asked for:</p><ul>' + notice.reqs.map(function (q) { return '<li>' + tEsc_(q) + '</li>'; }).join('') + '</ul><p>We will send any not already with you as the client provides them.</p>' : '',
    r.assignees.length ? '<p>' + tEsc_(r.assignees.join(', ')) + ' is noted on the policy: please issue its copy of the certificate.</p>' : '',
    '<p>' + (quote ? 'Please reply with the quote, and confirm when the schedule and certificates are ready for collection at Endeavour.' : 'Please confirm when the schedule and certificates are ready for collection at Endeavour.') + '</p>',
    '<p>Regards,<br><b>' + tEsc_(holder) + '</b><br>Renewal Support · Ricky Rampersad Branch</p>'];
  var html = lines.join('');
  var to = test ? girTestTo_(who) : girGgTo_(r.line), cc = test ? [] : GIR.CC.slice();
  var banner = test ? '<div style="background:#fff4d6;border:1px solid #e3c25b;padding:10px 14px;font:13px Arial,sans-serif;margin-bottom:12px"><b>TEST</b> · live, this goes to ' + tEsc_(girGgTo_(r.line).join(', ')) + ' with ' + tEsc_(GIR.CC.join(', ')) + ' copied.' + (writeSf ? ' Salesforce WAS written.' : ' Salesforce was not written.') + '</div>' : '';
  girMail_(to[0], (test ? '[TEST] ' : '') + subject, banner + html, { cc: to.slice(1).concat(cc) });
  var task0 = gcmText_(st && st.Task);
  if (task0) girFeed_(task0, 'Renewal desk · proceed to renew sent to Guardian General ' + (test ? '(TEST) ' : '') + 'by ' + who.name + (out.trans ? '. New billing record and ' + out.risks.length + ' cover term(s) made; follow-up task ' + out.follow + '.' : '.'));
  if (out.follow) girFeed_(out.follow, 'Renewal desk · instruction sent to ' + to.join(', ') + ' on ' + tDmy_(today) + ': "' + subject + '". The desk follows up after ' + GIR.CHASE_WD + ' working days without a reply.');
  save({ Stage: 'instructed', 'Proceed by': who.name, 'Proceed at': new Date(), 'GG to': to.join(', '), 'GG subject': subject, 'GG sent at': new Date(), 'GG mail': html,
    'New trans': out.trans, 'New risks': out.risks, 'Follow task': out.follow, Event: out.event, Chases: [] });
  girLog_(r.key, r, test ? 'proceed to renew (TEST)' : 'proceed to renew', who.name, to.join(', ') + (out.trans ? '; Salesforce: ' + out.trans + ', ' + out.risks.length + ' term(s), task ' + out.follow + (out.event ? ', delivery ' + out.event : '') : '; Salesforce not written') +
    (moved.length ? '; moved to third party: ' + moved.map(function (t) { return girItemLabel_(t); }).join('; ') : '') +
    (taken.length ? '; not renewed (the client took them off): ' + taken.map(function (t) { return girItemLabel_(t); }).join('; ') : '') +
    (out.dropped.length ? '; left out: ' + out.dropped.join(', ') : ''));
  return { ok: true, sf: out, said: (test ? 'TEST: the instruction went to ' + to.join(', ') + '. ' : 'Instructed: ' + to.join(', ') + ', copied ' + GIR.CC.join(', ') + '. ') +
    (out.trans ? 'Salesforce: a new billing record, ' + out.risks.length + ' cover term(s), a follow-up task' + (out.event ? ' and the delivery in ' + out.deliverer + '\'s calendar' : '') + '.' : 'Salesforce was not written.') +
    (taken.length ? ' ' + taken.length + ' risk' + (taken.length === 1 ? ' the client took off was' : 's the client took off were') + ' not renewed, and Guardian General is told to take ' + (taken.length === 1 ? 'it' : 'them') + ' off cover.' : '') +
    (moved.length ? ' ' + moved.length + ' moved to third party at the client\'s choice, with no sum insured carried over.' : '') };
}
/* ── The reconciliation: our record against Guardian General's notice ──────────────────────
   "Recon" is the branch's own word for it — Pawan asks CRMS for the printout "so we can do
   our Recon". On a fleet it is the whole job: sixty-odd registrations on each side, and the
   only way to find the one that moved is to set them beside each other.

   A MOTOR NOTICE GIVES THE PREMIUM PER VEHICLE, NOT THE SUM INSURED (girread's vehicle item
   carries `premium`; only a property item carries `value`). So the figure that reconciles on
   a fleet is the premium, and the sum insured is ours alone until the client confirms it.

   AND IT COMPARES TAX-INCLUSIVE AGAINST TAX-INCLUSIVE. The notice prints its premiums BEFORE
   tax; Salesforce holds both, and Total_Premiums_Gov_t_Inclusive__c is the one every other
   figure in this product uses. Setting our inclusive figure beside their exclusive one made
   every single row differ by the tax — on the 63-vehicle fleet that reads exactly like no
   match at all, which is the fault it looks like it is reporting. girread now gives each item
   its own tax and inclusive total (apportioned from the notice's own Government Tax, so the
   items tie to the notice to the cent); a notice read before that is grossed up by girIncl_.

   A ROW OF OURS WITH NO INCLUSIVE FIGURE is compared before tax instead, on both sides, and
   says so (`ex: true`) rather than being grossed up: our own record is not a thing to guess
   at on a screen whose whole job is to show what the record says. */
function girReconKey_(s) { return String(s || '').replace(/\W/g, '').toUpperCase(); }
function girRecon_(r, st, notice) {
  var saved = girJ_(st && st.Recon, {}) || {}, nitems = (notice && notice.items) || [];
  var used = {}, pick = {}, how = {}, rows = [], ourP = 0, theirP = 0, exRows = 0;
  var cell = function (id, o) { var s = saved[id] || {}; o.id = id; o.ok = !!s.ok; o.q = s.q || ''; o.by = s.by || ''; o.at = s.at || ''; o.asked = s.asked || ''; return o; };
  /* their figure both ways: a notice girread has taxed carries item.total, an older one does not */
  var theirIn = function (n) { return n ? girR_(n.total || girIncl_(n.premium || n.value, notice)) : 0; };
  var theirEx = function (n) { return n ? girR_(n.premium || n.value) : 0; };
  /* MATCHED ON THE REGISTRATION FIRST, AND ONLY THEN ON THE CHASSIS OR ENGINE NUMBER. A notice
     leaves Reg# blank on plant and trailers that carry no plate — four of the sixty-three on
     the fleet — and our own record then holds the chassis or the serial in Vehicle__c. Matching
     only on the registration left those on screen as "not on notice" on both sides at once,
     which reads as seven risks gone astray when nothing has moved at all. A registration must
     never lose its match to somebody else's chassis, so every registration is matched across
     the whole notice before a chassis is tried, and each match is one-to-one. */
  var passBy = function (mine, theirs, label) {
    r.items.forEach(function (x, j) {
      if (pick[j] !== undefined) return;
      var k = girReconKey_(mine(x)); if (!k) return;
      for (var i = 0; i < nitems.length; i++) if (!used[i] && girReconKey_(theirs(nitems[i])) === k) { pick[j] = i; used[i] = 1; how[j] = label; return; }
    });
  };
  passBy(function (x) { return x.vehicle; }, function (n) { return n.reg; }, '');
  passBy(function (x) { return x.vehicle; }, function (n) { return n.chassis; }, 'chassis');
  passBy(function (x) { return x.chassis; }, function (n) { return n.chassis; }, 'chassis');
  passBy(function (x) { return x.vehicle; }, function (n) { return n.engine; }, 'engine');
  passBy(function (x) { return x.engine; }, function (n) { return n.engine; }, 'engine');
  r.items.forEach(function (x, j) {
    var n = pick[j] === undefined ? null : nitems[pick[j]];
    var ourIn = girR_(x.total), ourEx = girR_(x.premium), ex = !ourIn && !!ourEx;
    if (ex) exRows++;
    var ours = ex ? ourEx : ourIn, theirs = ex ? theirEx(n) : theirIn(n);
    ourP += ours; theirP += theirs;
    rows.push(cell(x.id, { label: girItemLabel_(x), vehicle: x.vehicle || '', coverage: x.coverage || '', cover: girR_(x.value || x.cover),
      ours: ours, theirs: theirs, diff: n ? girR_(theirs - ours) : 0, ex: ex, on: how[j] || '',
      oursEx: ourEx, theirsEx: theirEx(n),
      /* A FIGURE AGAINST NOTHING IS NOT A TIE. This read `ours && theirs && …`, so a risk the
         notice charges for and our record carries no premium on came out as "Ties" — on the
         fleet that was one live row the day before the renewal, waiting to be ticked. */
      state: !n ? 'ours' : Math.abs(theirs - ours) >= GIR_RECON.SLACK ? 'differs' : 'same' }));
  });
  /* on the notice and not on our record: a vehicle added mid-year that never reached Salesforce.
     An item with no registration at all is listed too, by its chassis or engine number — the
     notice charges for it either way, and a row left off the screen is a figure nobody checks. */
  nitems.forEach(function (n, i) {
    if (used[i]) return;
    var id = String(n.reg || n.chassis || n.engine || '').trim();
    var theirs = theirIn(n); theirP += theirs;
    rows.push(cell('n:' + (girReconKey_(id) || 'x' + i), { label: [n.year || '', n.desc || '', id ? '(' + id + ')' : '(no registration on the notice)'].filter(String).join(' '),
      vehicle: n.reg || '', coverage: n.coverage || '', cover: girR_(n.value || 0), ours: 0, oursEx: 0,
      theirs: theirs, theirsEx: theirEx(n), ex: false, on: '', diff: theirs, state: 'theirs' }));
  });
  var counts = { same: 0, differs: 0, ours: 0, theirs: 0, ok: 0, q: 0 };
  rows.forEach(function (x) { counts[x.state]++; if (x.ok) counts.ok++; if (x.q) counts.q++; });
  var nTotal = girR_(notice ? notice.total || girIncl_(notice.premium, notice) : 0);
  /* the notice against itself, on every item it carries, whatever our own rows hold */
  var nItemsIn = girR_(nitems.reduce(function (s, n) { return s + theirIn(n); }, 0));
  return { rows: rows, counts: counts, risks: rows.length,
    ourPremium: girR_(ourP), theirPremium: girR_(theirP), noticeTotal: nTotal,
    taxRate: notice && notice.taxRate ? Number(notice.taxRate) : GIR_TAX.RATE,
    taxRead: !!(notice && notice.taxRead), exRows: exRows,
    noticeBeforeTax: girR_(notice ? notice.premium : 0), noticeTax: girR_(notice ? notice.tax : 0),
    /* the notice's own items against the notice's own total: girread warns on this too, and
       it is the first thing to query, because nothing else can be trusted until it ties */
    itemsTie: !nTotal || !nItemsIn || Math.abs(nItemsIn - nTotal) < GIR_RECON.SLACK,
    noticeItems: nItemsIn,
    done: rows.length > 0 && rows.every(function (x) { return x.ok || x.q; }),
    open: rows.filter(function (x) { return !x.ok && !x.q; }).length,
    asked: girJ_(st && st.Recon, {})._asked || null };
}
/** A reconciliation note saved on a row: ticked as right, or queried with a question. */
function girReconSave_(who, r, st, b, save, key) {
  var saved = girJ_(st && st.Recon, {}) || {}, got = girJ_(b.rows, null) || b.rows || {}, n = 0;
  Object.keys(got).forEach(function (id) {
    var g = got[id] || {}, q = String(g.q || '').trim().slice(0, 500);
    if (!g.ok && !q) { delete saved[id]; return; }
    saved[id] = { ok: !!g.ok && !q, q: q, by: who.name, at: gcmWhen_(new Date()), asked: (saved[id] || {}).asked || '' };
    n++;
  });
  save({ Recon: saved });
  girLog_(key, r, 'reconciled', who.name, n + ' risk(s) checked');
  return { ok: true, said: n + ' risk' + (n === 1 ? '' : 's') + ' saved.' };
}
/** The clarification: every query on the reconciliation, to Guardian General. */
function girReconAsk_(who, r, st, b, save, key) {
  var notice = girJ_(st && st.Notice, null), rec = girRecon_(r, st, notice);
  var qs = rec.rows.filter(function (x) { return x.q; });
  var extra = String(b.text || '').trim().slice(0, 2000);
  if (!qs.length && !extra) return { ok: false, error: 'Nothing to ask yet. Query a risk, or write a question below.' };
  var live = girLive_(), to = live ? girGgTo_(r.line) : girTestTo_(who, []);
  var subj = 'Renewal query: ' + r.client + ' · ' + r.policy + ' · renewal ' + girMdy_(r.ren);
  var html = '<p>Good day,</p><p>We are reconciling the renewal notice for <b>' + tEsc_(r.client) + '</b>, policy <b>' + tEsc_(r.policy) +
    '</b>, renewing ' + tEsc_(tDmy_(r.ren)) + ', and would be grateful for clarification on the following.</p>' +
    (rec.itemsTie ? '' : '<p>First, the notice\'s own items add to ' + girMoney_(rec.theirPremium) + ' against a notice total of ' + girMoney_(rec.noticeTotal) + '.</p>') +
    (qs.length ? '<ol>' + qs.map(function (x) {
      var was = x.state === 'theirs' ? 'not on our records' : x.state === 'ours' ? 'not on the notice' :
        x.state === 'differs' ? 'our record ' + girMoney_(x.ours) + ', the notice ' + girMoney_(x.theirs) : '';
      return '<li><b>' + tEsc_(x.label) + '</b>' + (was ? ' — ' + tEsc_(was) : '') + '<br>' + tEsc_(x.q) + '</li>';
    }).join('') + '</ol>' : '') +
    (extra ? '<p>' + tEsc_(extra).replace(/\n/g, '<br>') + '</p>' : '') +
    '<p>Thank you.</p><p>Regards,<br>' + tEsc_(who.name) + '<br>Ricky Rampersad Branch</p>';
  var sent = girMail_(to[0], (live ? '' : '[TEST] ') + subj, html, { cc: live ? to.slice(1).concat(GCM.COPY) : to.slice(1) });
  if (!sent) return { ok: false, error: 'The query did not send. Try again, or send it from Outlook.' };
  var saved = girJ_(st && st.Recon, {}) || {}, when = gcmWhen_(new Date());
  qs.forEach(function (x) { if (saved[x.id]) saved[x.id].asked = when; });
  saved._asked = { at: when, by: who.name, n: qs.length, to: to.join(', '), test: !live };
  save({ Recon: saved });
  girLog_(key, r, 'query sent', who.name, qs.length + ' query/queries to ' + to.join(', ') + (live ? '' : ' (test)'));
  return { ok: true, said: (live ? 'Sent to ' : 'Test copy sent to ') + to.join(', ') + '.' };
}

function girGgTo_(line) {
  var o = null;
  try { o = JSON.parse(PropertiesService.getScriptProperties().getProperty('GIR_GG_TO') || 'null'); } catch (e) {}
  var map = o || GIR.GG_TO;
  return (GIR_LINES[line] && GIR_LINES[line].personal ? map.personal : map.commercial) || GIR.GG_TO.commercial;
}

/* ── Guardian General's reply, and the follow-up with the trail ─────────────────────────── */
var GIR_READY = /ready for (collection|pick\s*-?up)|ready at endeavour|(have|has) been (renewed|prepared)|renewed (and|&) prepared|documents (are )?ready|prepared and at/i;
var GIR_OURS = /@(rickyrampersadbranch\.com)$|^(ricky\.rampersad|rickyrampersadsalessupport|kamla\.dookran)@/i;
/** Whether Guardian General has written about this policy since the instruction: { at, subject, from, ready } or null. */
function girGgReplied_(r, st) {
  var sv = st['GG sent at'], sent = sv && typeof sv.getTime === 'function' ? sv.getTime() : new Date(gcmText_(sv)).getTime();
  if (!girDigits_(r.policy) || !sent || !tMsCreds_()) return null;
  var team = {};
  try { tTeam_().people.forEach(function (p) { if (p.email) team[String(p.email).toLowerCase()] = 1; }); } catch (e) {}
  /* 30 Dec 2026: an automatic "we received it" is not a reply, so it never stops the follow-ups */
  var hit = girSearchPol_(r.policy).filter(function (m) { return m.ts > sent && /@myguardiangroup\.com$/i.test(m.from) && !GIR_OURS.test(m.from) && !team[m.from] && !GIR_AUTO_REPLY.test(m.subject + ' ' + m.preview + ' ' + m.from); })[0];
  return hit ? { id: hit.id || '', ts: hit.ts, at: gcmWhen_(new Date(hit.ts)), subject: hit.subject.slice(0, 200), from: hit.name || hit.from, ready: GIR_READY.test(hit.subject + ' ' + hit.preview) } : null;
}
/** One follow-up to Guardian General, with the original instruction and every earlier follow-up below it. */
function girChaseOne_(r, st, who, manual, since) {
  if (!st || !st['GG sent at']) return { ok: false, error: 'Nothing has gone to Guardian General yet.' };
  if (!manual && !girAllowed_(st, r)) return { ok: true, skipped: true };
  var chases = girJ_(st.Chases, []), n = chases.length + 1, today = gcmToday_();
  var last = chases.length ? chases[chases.length - 1].ymd : gcmYmd_(st['GG sent at']);
  if (since && since > last) last = since;   // a reply without the documents: the next follow-up counts from the reply
  if (!manual && girWdBetween_(last, today) < GIR.CHASE_WD) return { ok: true, skipped: true };
  var to = gcmText_(st['GG to']).split(/\s*,\s*/).filter(String), test = gcmText_(st.Test) === 'Y' || !girLive_();
  if (!to.length) return { ok: false, error: 'There is no address on file for the instruction.' };
  var subject = 'Follow up' + (n > 1 ? ' ' + n : '') + ': ' + gcmText_(st['GG subject']);
  var trail = chases.slice().reverse().map(function (c) { return '<p style="color:#555">— Follow-up ' + c.n + ' sent ' + tEsc_(c.at) + '</p>'; }).join('');
  var html = '<p>Dear Team,</p><p>' + (since ? 'Thank you for your reply. We still need the schedule and certificates for our instruction of ' : 'We have not had a reply to our instruction of ') + tEsc_(gcmWhen_(st['GG sent at'])) + ' (below) for <b>' + tEsc_(r.client) + '</b>, policy <b>' + tEsc_(r.policy) + '</b>, renewing <b>' + tEsc_(tDmy_(r.ren)) +
    '</b>. Please confirm where it stands and when the schedule and certificates will be ready at Endeavour.</p><p>Regards,<br>Renewal Support · Ricky Rampersad Branch</p>' +
    '<hr>' + trail + '<p style="color:#555">— Our instruction, ' + tEsc_(gcmWhen_(st['GG sent at'])) + ', to ' + tEsc_(gcmText_(st['GG to'])) + '<br>Subject: ' + tEsc_(gcmText_(st['GG subject'])) + '</p><blockquote style="border-left:3px solid #ccc;margin:0;padding-left:12px">' + gcmText_(st['GG mail']) + '</blockquote>';
  girMail_(to[0], (test && !/^\[TEST\]/.test(subject) ? '[TEST] ' : '') + subject, html, { cc: to.slice(1).concat(test ? [] : GIR.CC) });
  chases.push({ n: n, at: gcmWhen_(new Date()), ymd: today, by: who ? who.name : 'the desk' });
  girSave_(r.key, { Chases: chases });
  if (gcmText_(st['Follow task'])) girFeed_(gcmText_(st['Follow task']), 'Renewal desk · ' + (manual ? 'follow-up sent by ' + who.name : 'no reply from Guardian General in ' + GIR.CHASE_WD + ' working days: follow-up ' + n + ' sent') + ' to ' + to.join(', ') + ', with the trail.');
  girLog_(r.key, r, 'follow-up ' + n + ' to Guardian General', who ? who.name : 'the desk', to.join(', '));
  if (n === GIR.CHASE_MAX) girApprovers_().forEach(function (a) { girInternal_(a.email, 'Guardian General has not answered · ' + r.client + ' · ' + r.policy,
    '<p>Guardian General has not answered ' + n + ' follow-ups on the renewal instruction for <b>' + tEsc_(r.client) + '</b> (' + tEsc_(r.policy) + ', renewing ' + tEsc_(tDmy_(r.ren)) + '), first sent ' + tEsc_(gcmWhen_(st['GG sent at'])) + '.</p><p><a href="' + GIR.DESK + '#' + encodeURIComponent(r.key) + '">Open it on the renewal desk</a></p>'); });
  return { ok: true, said: 'Follow-up ' + n + ' sent to ' + to.join(', ') + ' with the trail.' };
}

/* ── the hourly run ────────────────────────────────────────────────────────────────────── */
/** From gcmRefreshTick: once an hour on working days, 8:00 to 17:00. Guardian General's replies and the follow-ups; the
 *  client's reminder three working days after the letter; five working days with no answer (or 7 days before the renewal),
 *  a call task and the branch manager told. */
function girTick_(o) {
  o = o || {};
  var tz = tTz_(), now = new Date(), h = Number(Utilities.formatDate(now, tz, 'H')), today = gcmToday_();
  if (!o.force && (!girWorking_(today) || h < 8 || h > 17)) return { ok: true, skipped: 'outside hours' };
  var props = PropertiesService.getScriptProperties(), slot = today + 'T' + h;
  if (!o.force && props.getProperty('GIR_TICK_LAST') === slot) return { ok: true, skipped: 'ran this hour' };
  props.setProperty('GIR_TICK_LAST', slot);
  var rows = girRows_(GIR.TAB), done = { replies: 0, chases: 0, reminders: 0, calls: 0 }, t0 = Date.now();
  try { if (h >= 9) done.first = girWaFirstRun_(today, now); } catch (eF) { girLog_('', null, 'first notices failed', 'the desk', String(eF && eF.message ? eF.message : eF).slice(0, 200)); }
  if (girNudgeDue_()) { try { done.nudge = girNudge_({}).sent; } catch (e) { girLog_('', null, 'nudges failed', 'the desk', String(e && e.message ? e.message : e).slice(0, 200)); } }
  rows.forEach(function (st) {
    if (Date.now() - t0 > 240000) return;
    var stage = gcmText_(st.Stage), key = gcmText_(st.Key);
    var r = { key: key, policy: gcmText_(st.Policy), client: gcmText_(st.Client), ren: gcmYmd_(st.Renewal), lineLabel: gcmText_(st.Line), trans: gcmText_(st['Last trans']).split(/\s+/).filter(String) };
    try {
      try { if (girWaAfter_(st, r, stage, today, now)) done.wa = (done.wa || 0) + 1; } catch (eW) { girLog_(key, r, 'WhatsApp after-message failed', 'the desk', String(eW && eW.message ? eW.message : eW).slice(0, 160)); }
      try { var cT = girCrmsTick_(st, r, today, h, now); if (cT === 'chase') done.crmsChases = (done.crmsChases || 0) + 1; } catch (eC) { girLog_(key, r, 'CRMS follow-up failed', 'the desk', String(eC && eC.message ? eC.message : eC).slice(0, 160)); }
      try { if (girWaLate7_(st, r, stage, today, now)) done.late7 = (done.late7 || 0) + 1; } catch (eL) {}
      try { var pT = girPayConfirmTick_(st, r, today, h, now); if (pT) done.payConfirm = (done.payConfirm || 0) + 1; } catch (eP) { girLog_(key, r, 'payment confirmation read failed', 'the desk', String(eP && eP.message ? eP.message : eP).slice(0, 160)); }
      if (stage === 'instructed') {
        /* a practice instruction (test mode, Salesforce not written) never went to Guardian General: their mail about the
           real policy is not its reply */
        var rep = gcmText_(st.Test) === 'Y' && !gcmText_(st['New trans']) ? null : girGgReplied_(r, st);
        /* 30 Dec 2026: the same reply was saved, fed to the task and logged again every hour, and the follow-ups stopped
           while it had no documents. Now a reply is noted once (by its id, or its time and subject), and while the
           documents are not ready the follow-ups go on, counted from the reply. */
        var oldRep = girJ_(st['GG reply'], null), repNew = rep && !(oldRep && (rep.id && oldRep.id ? oldRep.id === rep.id : oldRep.at === rep.at && oldRep.subject === rep.subject));
        if (rep && !repNew && !rep.ready) {
          var c0 = girChaseOne_(r, st, null, false, gcmYmd_(new Date(rep.ts || Date.now())));
          if (c0.ok && !c0.skipped) done.chases++;
        } else if (rep) {
          girSave_(key, { 'GG reply': rep, Stage: rep.ready ? 'confirmed' : stage });
          if (gcmText_(st['Follow task'])) girFeed_(gcmText_(st['Follow task']), 'Renewal desk · Guardian General replied ' + rep.at + ' (' + rep.from + '): "' + rep.subject + '"' + (rep.ready ? '. The documents look ready: the delivery is moved to the next working day.' : '.'));
          if (rep.ready && gcmText_(st.Event) && (girSet_('GIR_PAY_FIRST') !== 'on' || gcmText_(st.Paid))) girMoveEvent_(gcmText_(st.Event), girNextWorking_(today));
          /* confirmed: the client is told it is ready, and how to pay the way they chose */
          if (rep.ready) { try { if (girPayReady_(r, st)) done.payReady = (done.payReady || 0) + 1; } catch (e) { girLog_(key, r, 'pay notice failed', 'the desk', String(e && e.message ? e.message : e).slice(0, 160)); } }
          girLog_(key, r, 'Guardian General replied', 'the desk', rep.subject);
          done.replies++;
        } else {
          var c = girChaseOne_(r, st, null, false);
          if (c.ok && !c.skipped) done.chases++;
        }
      } else if (stage === 'sent' || stage === 'changes') {
        /* THE CLIENT'S TIMELINE (3 December 2026): the letter by day -10, one reminder at day -5 with a call task for the
           person who has it, and on the renewal day itself a last word: their cover ends today unless they say yes. */
        var days = gcmDays_(today, r.ren), rem = girJ_(st.Reminders, {}), test = gcmText_(st.Test) === 'Y';
        if (days === null) return;
        if (girDayOf_(r.ren, days, today) && !rem.d0) {
          var via0 = girReach_(function () { return girWaEndsToday_(st, r); }, function () { return girClientNote_(st, r, 'Your ' + String(r.lineLabel).toLowerCase() + ' policy renews today · policy ' + r.policy,
            '<p>' + (days === 0 ? 'Today, ' : 'On ') + '<b>' + tEsc_(tDmy_(r.ren)) + '</b>' + (days === 0 ? ', is' : ' was') + ' the renewal date of your ' + tEsc_(String(r.lineLabel).toLowerCase()) + ' policy <b>' + tEsc_(r.policy) + '</b>. We have not heard from you, and we never renew without your yes, so <b>your cover ends today unless you tell us to renew</b>.</p>' +
            girCoverSummaryHtml_(st) + '<p>' + girBtn_(girLinkFor_(st, r), 'Renew now') + '</p><p>Or reply to this e-mail, or call the branch on ' + GIR.BRANCH_TELS + '.</p>'); });
          girApprovers_().concat(gcmText_(st['Holder e-mail']) ? [{ email: gcmText_(st['Holder e-mail']) }] : []).forEach(function (a, i, arr) {
            if (!a.email || arr.map(function (z) { return z.email; }).indexOf(a.email) !== i) return;
            girInternal_(a.email, (test ? '[TEST] ' : '') + 'Renews today, no answer · ' + r.client + ' · ' + r.policy, '<p><b>' + tEsc_(r.client) + '</b> renews today (' + tEsc_(tDmy_(r.ren)) + ') and has not answered. The client has been told their cover ends today unless they say yes. Please decide today.</p><p><a href="' + GIR.DESK + '#' + encodeURIComponent(key) + '">Open it on the renewal desk</a></p>');
          });
          rem.d0 = { at: gcmWhen_(now), via: via0 };
          girSave_(key, { Reminders: rem });
          girLog_(key, r, 'renewal day, no answer: client and approvers told', 'the desk', via0 ? 'by ' + via0 : 'the client could not be reached');
          done.dayOf = (done.dayOf || 0) + 1;
          return;
        }
        /* THE DAY 7 REMINDER (25 Dec 2026: "12, 7, and 5"; the 14, 3 and 1-day reminders of 19 Dec are gone). Once, only
           while the client has not answered (stage sent) and said yes to WhatsApp, two working days after the letter at
           the soonest, never after they reply STOP, and never in the same hour as the desk's day -5 reminder and call task,
           which go first. Off until rrb_renewal_week is in GIR_WA_NEW; in test mode it goes to GIR_WA_TEST. */
        if (stage === 'sent' && girWaConsented_(rem) && !rem.d0 && !rem.optout && !(days <= GIR.REMIND_AT && !rem.r5)) {
          var win = Object.keys(GIR_WA.REMIND_WIN).map(Number).filter(function (d) { return days <= d && days > GIR_WA.REMIND_WIN[d]; })[0];
          var tplW = 'rrb_renewal_week';
          if (win && girWaTplOn_(tplW) && girSet_('GIR_FINE_LINE') === 'on' && !rem['w' + win] && girWdBetween_(gcmYmd_(st['Sent at']), today) >= 2) {
            var wDue = girWaDue_(st, r);
            rem['w' + win] = { at: gcmWhen_(now), ok: !!wDue.ok };
            girSave_(key, { Reminders: rem });
            girLog_(key, r, win + '-day WhatsApp reminder ' + (wDue.ok ? 'sent' : 'not sent'), 'the desk', wDue.ok ? '' : String(wDue.skipped || wDue.error || ''));
            done.waDue = (done.waDue || 0) + 1;
            return;
          }
        }
        if (days > GIR.REMIND_AT || days <= 0 || rem.r5 || rem.d0) return;
        /* a letter that went late gets two working days before the reminder follows it, unless the renewal is close */
        if (girWdBetween_(gcmYmd_(st['Sent at']), today) < 2 && days > 2) return;
        var via5 = girReach_(function () { return girWaReminder_(st, r); }, function () { return girClientNote_(st, r, 'Reminder: your renewal on ' + tDmy_(r.ren) + ' · policy ' + r.policy,
          '<p>A reminder that your ' + tEsc_(String(r.lineLabel).toLowerCase()) + ' policy <b>' + tEsc_(r.policy) + '</b> renews on <b>' + tEsc_(tDmy_(r.ren)) + '</b>, in ' + days + ' day' + (days === 1 ? '' : 's') + '. We renew only once you say yes.</p>' +
          girCoverSummaryHtml_(st) + '<p>' + girBtn_(girLinkFor_(st, r), 'Review and approve your renewal') + '</p><p>Or simply reply to this e-mail, or call the branch on ' + GIR.BRANCH_TELS + '.</p>'); });
        var tid = '';
        try {
          if (tSfOn_() && !test && girLive_()) {
            var owner = girUserId_(gcmText_(st['Holder e-mail']));
            var tk = { Subject: 'Call the client: renewal ' + girMdy_(r.ren) + ' Policy # ' + r.policy + ' - ' + r.client + ' has not answered the renewal letter', WhatId: r.trans[0] || undefined,
              ActivityDate: today, Priority: 'High', Status: 'Not Started', Task_Type__c: 'Renewa/PDl/Bill', Description: 'The renewal letter went ' + gcmWhen_(st['Sent at']) + ' and the client has not answered; ' + days + ' days to the renewal. A reminder went today. Call them today: the cover, last year\'s value and premium, and this year\'s. Nothing goes to Guardian General without their yes.' };
            if (owner) tk.OwnerId = owner;
            if (!tk.WhatId) delete tk.WhatId;
            tid = String(gblSfwSave_('post', '/sobjects/Task', tk).res.id || '');
          }
        } catch (e) {}
        rem.r5 = { at: gcmWhen_(now), task: tid, via: via5 };
        girSave_(key, { Reminders: rem });
        girLog_(key, r, 'reminder to the client, call task', 'the desk', days + ' days to go' + (via5 ? '; by ' + via5 : '; the client could not be reached'));
        done.reminders++;
      }
      /* THIS YEAR'S PREMIUM, once Pawan has put it on the risk: the client is told, once, with last year beside it. */
      if (stage === 'instructed' && !girJ_(st.Reminders, {}).prem) { try { if (girPremTold_(r, st)) done.premTold = (done.premTold || 0) + 1; } catch (e) { girLog_(key, r, 'premium notice failed', 'the desk', String(e && e.message ? e.message : e).slice(0, 160)); } }
      /* THE RENEWAL DAY for a renewal that went ahead, and THE STAR RATING the day after. */
      if (GIR_GONE_AHEAD.indexOf(stage) >= 0) {
        var dd = gcmDays_(today, r.ren), remG = girJ_(st.Reminders, {});
        if (dd !== null && girDayOf_(r.ren, dd, today) && !remG.d0) {
          var viaG = girReach_(function () { return girWaToday_(st, r); }, function () { return girClientNote_(st, r, 'Your ' + String(r.lineLabel).toLowerCase() + ' cover renews today · policy ' + r.policy,
            '<p>Your ' + tEsc_(String(r.lineLabel).toLowerCase()) + ' policy <b>' + tEsc_(r.policy) + '</b> ' + (dd === 0 ? 'renews today' : 'renewed on') + ', <b>' + tEsc_(tDmy_(r.ren)) + '</b>. Thank you for renewing with us.</p>' + girCoverSummaryHtml_(st) +
            '<p>' + (gcmText_(st.Paid) ? 'Your payment is recorded. ' : (girWaState_(st) || {}).paidSaid ? 'We are confirming your payment with Guardian General. ' : 'If you have not paid yet, please do so the way you chose, so your cover continues without a gap. ') +
            (gcmText_(st.Delivered) ? 'Your documents have been delivered.' : 'We will deliver your schedule and certificate as soon as Guardian General issues them.') + '</p>'); });
          remG.d0 = { at: gcmWhen_(now), via: viaG };
          girSave_(key, { Reminders: remG });
          girLog_(key, r, 'renewal day: client told it renews today', 'the desk', '');
          done.dayOf = (done.dayOf || 0) + 1;
        } else if (dd !== null && dd <= -GIR.RATE_AFTER && dd >= -GIR.RATE_UNTIL && !remG.rate && !gcmText_(st.Rating)) {
          /* 30 Dec 2026, the branch manager: on WhatsApp, and by e-mail only for a client who is not on it (GIR_RATE_VIA) */
          var rvia = girSet_('GIR_RATE_VIA'), viaR = girReach_(rvia === 'email' ? null : function () { return girWaRating_(st, r); }, rvia === 'whatsapp' ? null : function () { return girRateAsk_(r, st); });
          if (viaR) { remG.rate = { at: gcmWhen_(now), via: viaR }; girSave_(key, { Reminders: remG }); girLog_(key, r, 'star rating asked', 'the desk', gcmText_(st.Holder)); done.rateAsked = (done.rateAsked || 0) + 1; }
        }
      }
      /* PAYMENT CHASE: they chose how to pay, and CHASE_WD working days later nothing is recorded as paid. One task, once. */
      if (['approved', 'instructed', 'confirmed'].indexOf(stage) >= 0 && !gcmText_(st.Paid)) {
        var ans0 = girJ_(st['Client answer'], null), rem0 = girJ_(st.Reminders, {});
        if (ans0 && ans0.pay && ans0.pay.on && !rem0.pay && girWdBetween_(ans0.pay.on, today) >= girPayFollowWd_()) {
          var ptid = '';
          try {
            if (tSfOn_() && gcmText_(st.Test) !== 'Y') {
              var pown = girUserId_(gcmText_(st['Holder e-mail']));
              var ptk = { Subject: 'Payment not seen: ' + r.client + ' chose to pay ' + girPayWords_(ans0.pay).split(' (')[0] + ' · renewal ' + girMdy_(r.ren) + ' Policy # ' + r.policy,
                WhatId: r.trans[0] || undefined, ActivityDate: today, Priority: 'High', Status: 'Not Started', Task_Type__c: 'Renewa/PDl/Bill',
                Description: r.client + ' chose on ' + tDmy_(ans0.pay.on) + ' to pay ' + girPayWords_(ans0.pay) + '. Nothing is recorded as paid ' + girPayFollowWd_() + ' working days later. Follow up today, and record the payment with its receipt number.' };
              if (pown) ptk.OwnerId = pown;
              if (!ptk.WhatId) delete ptk.WhatId;
              ptid = String(gblSfwSave_('post', '/sobjects/Task', ptk).res.id || '');
            }
          } catch (e) {}
          rem0.pay = { at: gcmWhen_(now), task: ptid };
          girSave_(key, { Reminders: rem0 });
          girLog_(key, r, 'payment not seen: follow-up task', 'the desk', girPayWords_(ans0.pay));
          done.payChases = (done.payChases || 0) + 1;
        }
      }
    } catch (e) { girLog_(key, r, 'hourly run failed', 'the desk', String(e && e.message ? e.message : e).slice(0, 200)); }
  });
  return { ok: true, done: done };
}
function girMoveEvent_(id, day) {
  try { var s = Utilities.parseDate(day + ' 10:00', tTz_(), 'yyyy-MM-dd HH:mm'); tSfSend_('patch', '/sobjects/Event/' + id, { StartDateTime: s.toISOString(), EndDateTime: new Date(s.getTime() + 3600000).toISOString() }); return true; } catch (e) { return false; }
}

/* ── the client's page ─────────────────────────────────────────────────────────────────── */
function girHash_(s) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s || '').trim().toLowerCase()).map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('').slice(0, 32); }
/** The renewals whose letter went to this address. */
function girRowsFor_(email) {
  email = String(email || '').trim().toLowerCase();
  if (!email) return [];
  return girRows_(GIR.TAB).filter(function (st) {
    if (!st['Sent at'] || gcmText_(st.Stage) === 'lost') return false;
    if (gcmText_(st.Test) === 'Y') return girSentTo_(st).some(function (a) { return a.toLowerCase() === email; });
    return gcmText_(st['Sent to']).toLowerCase() === email || gcmText_(st['E-mail']).toLowerCase() === email;
  });
}
/** gcm.renCode: a six-digit code to the address, when we have a renewal for it. The answer is the same either way. */
function girCode_(b) {
  var email = String(b.email || '').trim().toLowerCase(), said = 'If we have a renewal for that address, a code is on its way. It is good for ' + GIR.CODE_MIN + ' minutes.';
  if (!gcmEmailOk_(email)) return { ok: false, error: 'Enter the e-mail address our letter came to.' };
  var cache = CacheService.getScriptCache(), k = 'gir-c-' + girHash_(email);
  if (!girRowsFor_(email).length) {
    /* A stranger gets the same answer either way, so the page cannot be used to find out who we hold. One of our own
       addresses is told plainly: on 10 Nov 2026 the branch manager tested with his own address, no letter had gone to
       it, and the page said a code was on its way. */
    if (girTester_(email)) return { ok: false, error: 'No renewal letter has gone to ' + email + ' yet, so there is no code. The letter goes from the renewal desk once it is approved' +
      (girLive_() ? '.' : '. The desk is in test mode, so the practice letter goes to ' + girTestTo_(null).join(', ') + ' and to whoever approved it: sign in here with one of those.') };
    return { ok: true, said: said };
  }
  var have = girJ_(cache.get(k), null);
  if (have && Date.now() - have.ts < 60000) return { ok: true, said: said };
  var code = String(100000 + Math.floor(Math.random() * 900000));
  cache.put(k, JSON.stringify({ code: code, tries: 0, ts: Date.now() }), GIR.CODE_MIN * 60);
  try {
    girMail_(email, 'Your renewal sign-in code: ' + code, '<div style="font:15px/1.6 Arial,sans-serif;color:#1d2b3a"><p>Your code to see your renewal is</p><p style="font:700 28px Arial,sans-serif;letter-spacing:4px">' + code +
      '</p><p>It is good for ' + GIR.CODE_MIN + ' minutes. If you did not ask for it, you can ignore this e-mail.</p><p>Ricky Rampersad Branch · Guardian Life of the Caribbean</p></div>');
  } catch (e) { return { ok: false, error: 'We could not send the code just now. Please call the branch on ' + GIR.BRANCH_TELS + '.' }; }
  return { ok: true, said: said };
}
/** gcm.renIn: the code, for a sign-in that lasts six hours. */
function girIn_(b) {
  var email = String(b.email || '').trim().toLowerCase(), code = String(b.code || '').replace(/\D/g, '');
  var cache = CacheService.getScriptCache(), k = 'gir-c-' + girHash_(email), have = girJ_(cache.get(k), null);
  if (!have) return { ok: false, error: 'That code has expired. Ask for a new one.' };
  if (have.tries >= GIR.CODE_TRIES) return { ok: false, error: 'Too many tries. Ask for a new code.' };
  if (code !== have.code) { have.tries++; cache.put(k, JSON.stringify(have), GIR.CODE_MIN * 60); return { ok: false, error: 'That code is not right. Check the latest e-mail from us.' }; }
  cache.remove(k);
  var token = Utilities.getUuid().replace(/-/g, '');
  cache.put('gir-s-' + token, email, GIR.SESSION_S);
  return { ok: true, token: token };
}
function girSession_(token) { var e = token ? CacheService.getScriptCache().get('gir-s-' + String(token).replace(/[^a-f0-9]/gi, '')) : null; return e ? String(e) : ''; }
/** One renewal as the client sees it: what renews, the premium, the history, what we suggest, and where it stands. */
function girView_(st) {
  var v = girJ_(st['Client view'], null) || {}, stage = gcmText_(st.Stage), a = girJ_(st['Client answer'], null);
  var steps = [['sent', 'Letter sent'], ['approved', 'You approved'], ['instructed', 'With Guardian General'], ['confirmed', 'Documents ready'], ['delivered', 'Delivered']];
  var at = (GIR_STAGES[stage] || GIR_STAGES.sent).n;
  return Object.assign({}, v, { stage: stage, stageLabel: stage === 'changes' ? 'You asked for changes: we are on it' : stage === 'lost' ? 'Not renewing' : girStage_(stage).label,
    steps: steps.map(function (s) { return { k: s[0], label: s[1], done: at >= GIR_STAGES[s[0]].n && !(s[0] === 'approved' && stage === 'changes') }; }),
    answer: a ? { decision: a.decision, at: a.at, comment: a.comment, values: a.values || {}, name: a.name, pay: a.pay ? girPayPublic_(a.pay) : null } : null,
    /* the permit as it stands today: what they told us wins over what was on file when the letter went */
    permit: v.permit ? girPermitState_(a && a.permit && a.permit.exp ? a.permit : v.permit, gcmToday_()) : null,
    pay: { online: GIR.PAY.ONLINE, locations: GIR.PAY.LOCATIONS },
    comments: (a && a.history || []).concat(a && a.comment ? [{ at: a.at, text: a.comment, name: a.name }] : []).slice(-8),
    open: ['sent', 'changes', 'approved'].indexOf(stage) >= 0, holder: girTitle_(gcmText_(st.Holder)) || 'our renewals team', practice: gcmText_(st.Test) === 'Y' });
}
/* ── paying, and the driver's permit (2 December 2026) ─────────────────────────────────── */
/** Where a permit stands on a day: none on file, expired, expiring within PERMIT_SOON days, or fine. */
function girPermitState_(p, today) {
  p = p || {};
  var exp = gcmYmd_(p.exp), no = String(p.no || '').trim();
  if (!exp) return { no: no, exp: '', state: 'none', days: null };
  var d = gcmDays_(today, exp);
  return { no: no, exp: exp, state: d < 0 ? 'expired' : d <= GIR.PERMIT_SOON ? 'soon' : 'ok', days: d };
}
/** A permit the client typed: a number of letters and digits, and an expiry that is a real date not long past. */
function girPermitRead_(b, today) {
  var p = girJ_(b.permit, null) || b.permit;
  if (!p || (!p.no && !p.exp)) return { ok: true, permit: null };
  var no = String(p.no || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 15), exp = gcmYmd_(p.exp);
  if (p.no && no.length < 4) return { ok: false, error: 'Check your driver’s permit number.' };
  if (p.exp && (!/^\d{4}-\d{2}-\d{2}$/.test(exp || '') || exp < gcmAddDays_(today, -3650) || exp > gcmAddDays_(today, 3650 * 2))) return { ok: false, error: 'Check your permit’s expiry date.' };
  return { ok: true, permit: { no: no, exp: exp || '', at: gcmWhen_(new Date()) } };
}
/** How the client chose to pay. A card choice is a call, never a card number. */
function girPayRead_(b, ren, today) {
  var p = girJ_(b.pay, null) || b.pay;
  if (!p || !p.how) return { ok: true, pay: null };
  var how = String(p.how).toLowerCase();
  if (GIR.PAY.HOWS.indexOf(how) < 0) return { ok: false, error: 'Choose how you would like to pay.' };
  var out = { how: how, on: today, at: gcmWhen_(new Date()) };
  if (how === 'location') {
    var loc = String(p.where || '');
    /* on WhatsApp the client says "in person" without choosing the office (three buttons is all WhatsApp shows) */
    if (p.any) loc = 'any of our offices';
    else if (GIR.PAY.LOCATIONS.indexOf(loc) < 0) return { ok: false, error: 'Choose where you will pay.' };
    out.where = loc;
  }
  if (how === 'card') out.slot = GIR.PAY.SLOTS.indexOf(String(p.slot || '')) >= 0 ? String(p.slot) : 'morning';
  if (how === 'cheque' || how === 'cash') {
    var day = gcmYmd_(p.day), slot = String(p.slot || ''), addr = String(p.address || '').replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '') || day < today || !girWorking_(day)) return { ok: false, error: 'Choose a working day for us to collect the ' + (how === 'cash' ? 'payment' : 'cheque') + '.' };
    if (ren && day > gcmAddDays_(ren, 14)) return { ok: false, error: 'Choose a day before your renewal, so you stay covered.' };
    if (GIR.PAY.SLOTS.indexOf(slot) < 0) return { ok: false, error: 'Choose morning or afternoon for the collection.' };
    if (addr.length < 6) return { ok: false, error: 'Give the address where we collect the cheque.' };
    out.day = day; out.slot = slot; out.address = addr;
  }
  return { ok: true, pay: out };
}
/** The choice in words, for a person and for the client. */
function girPayWords_(p) {
  if (!p) return '';
  return p.how === 'transfer' ? 'by bank transfer, with the policy number as the reference' : p.how === 'online' ? 'online at MyGG Online' : p.how === 'card' ? 'by card, over the phone (call them in the ' + (p.slot || 'morning') + ')' :
    p.how === 'location' ? 'in person at ' + (p.where || 'a location') : (p.how === 'cash' ? 'in cash' : 'by cheque') + ', collected on ' + tDmy_(p.day) + ' in the ' + p.slot + ' at ' + p.address;
}
/** What the client's own page may show of their choice (no Salesforce ids). */
function girPayPublic_(p) { return { how: p.how, where: p.where || '', day: p.day || '', slot: p.slot || '', address: p.address || '', words: girPayWords_(p) }; }
/** The work a payment choice makes: a call for a card, a collection on the driver's calendar for a cheque. Live rows only;
 *  in test mode it says what it would have done. */
function girPayAct_(st, r, pay, contactId, test) {
  if (!pay) return {};
  var trans = (gcmText_(st['Last trans']).split(/\s+/).filter(String))[0] || '', today = gcmToday_();
  var amt = girR_(Number((girJ_(st.Premium, null) || {}).total) || 0);
  if (test || !tSfOn_()) return { note: 'would ' + (pay.how === 'card' ? 'open a call task' : pay.how === 'cheque' || pay.how === 'cash' ? 'book the ' + pay.how + ' collection' + (amt ? ' of ' + girMoney_(amt) : '') : 'record the choice') + ' (test mode)' };
  try {
    if (pay.how === 'card') {
      var owner = girUserId_(gcmText_(st['Holder e-mail']));
      var tk = { Subject: 'Card payment by phone: call ' + r.client + ' (' + pay.slot + ') · renewal ' + girMdy_(r.ren) + ' Policy # ' + r.policy,
        ActivityDate: girWorking_(today) ? today : girNextWorking_(today), Priority: 'High', Status: 'Not Started', Task_Type__c: 'Renewa/PDl/Bill',
        Description: r.client + ' chose to pay their renewal by card over the phone, in the ' + pay.slot + '. Call them and key the card into the machine while they are on the line.\n' +
          'Never write the card number down, and never take it by WhatsApp or e-mail. Record the receipt number on the payment.' };
      if (owner) tk.OwnerId = owner;
      if (trans) tk.WhatId = trans;
      if (contactId) tk.WhoId = contactId;
      return { task: String(gblSfwSave_('post', '/sobjects/Task', tk).res.id || '') };
    }
    if (pay.how === 'cheque' || pay.how === 'cash') {
      var dv = girDeliverer_();
      if (!dv) return { note: 'no driver found for the collection' };
      var start = Utilities.parseDate(pay.day + (pay.slot === 'afternoon' ? ' 13:00' : ' 09:00'), tTz_(), 'yyyy-MM-dd HH:mm');
      var ev = { Subject: 'Collect renewal ' + (pay.how === 'cash' ? 'cash' : 'cheque') + (amt ? ' ' + girMoney_(amt) : '') + ': ' + r.client + ' · ' + r.policy, OwnerId: dv.id, StartDateTime: start.toISOString(), EndDateTime: new Date(start.getTime() + 3 * 3600000).toISOString(),
        Location: pay.address.slice(0, 255), Description: r.client + ' asked us to collect ' + (pay.how === 'cash' ? 'a cash payment' : 'a cheque') + (amt ? ' of ' + girMoney_(amt) + ', tax included,' : '') + ' for their renewal (policy ' + r.policy + ', renews ' + tDmy_(r.ren) + ') in the ' + pay.slot + ' at ' + pay.address + '. Give a receipt and record it on the payment.' };
      if (trans) ev.WhatId = trans;
      if (contactId) ev.WhoId = contactId;
      return { event: String(gblSfwSave_('post', '/sobjects/Event', ev).res.id || ''), driver: dv.name };
    }
  } catch (e) { return { note: 'not booked in Salesforce: ' + String(e && e.message ? e.message : e).slice(0, 120) }; }
  return {};
}
/** A permit the client gave us, onto their Contact: a blank is filled, a later expiry replaces an earlier one, and a
 *  different permit number is never written over the one on file — a person checks that. */
function girPermitSave_(contactId, p, test) {
  if (!p || !contactId) return { note: '' };
  if (test || !tSfOn_()) return { note: 'would update the permit on their record (test mode)' };
  try {
    var c = gcmQuery_("SELECT DP__c, Driver_s_Permit_Expiry__c FROM Contact WHERE Id = '" + svcSoqlLit_(contactId) + "' LIMIT 1")[0];
    if (!c) return { note: 'contact not found' };
    var have = String(c.DP__c || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase(), haveExp = gcmYmd_(c.Driver_s_Permit_Expiry__c), up = {}, notes = [];
    if (p.no && !have) up.DP__c = p.no;
    else if (p.no && have && have !== p.no) notes.push('the client gave permit ' + p.no + ', different from ' + have + ' on file: check it before changing the record');
    if (p.exp && (!haveExp || p.exp > haveExp)) up.Driver_s_Permit_Expiry__c = p.exp;
    else if (p.exp && haveExp && p.exp < haveExp) notes.push('the client gave an expiry of ' + tDmy_(p.exp) + ', earlier than ' + tDmy_(haveExp) + ' on file: not changed');
    if (Object.keys(up).length) tSfSend_('patch', '/sobjects/Contact/' + contactId, up);
    return { updated: Object.keys(up), note: notes.join('; ') };
  } catch (e) { return { note: 'permit not saved: ' + String(e && e.message ? e.message : e).slice(0, 120) }; }
}
/** Guardian General has confirmed the renewal: the client is told it is ready, with the way to pay they chose
 *  (the online link, the call, the location, the collection). Sent once, to the address the letter went to. */
function girPayReady_(r, st) {
  var ans = girJ_(st['Client answer'], null), rem = girJ_(st.Reminders, {});
  if (rem.ready) return false;
  var sentTo = girSentTo_(st), email = sentTo[0] || '', test = gcmText_(st.Test) === 'Y' || !girLive_();
  if (!girAllowed_(st, r)) return false;   // 30 Dec 2026: once live, only the go-live list hears from the desk
  if (girWaReach_(st, r) || !girClientEmail_() || !gcmEmailOk_(email)) {
    /* WhatsApp first (one way per client); the e-mail below only when WhatsApp cannot reach them: Guardian General's confirmation goes on WhatsApp, with the premium and the way they chose to pay */
    var v0 = girJ_(st['Client view'], null) || {}, n0 = girJ_(st.Notice, null) || {};
    /* this year's premium already went on WhatsApp (girPremTold_): the same message twice is noise, so only mark it */
    var w0 = rem.prem && rem.prem.via !== 'email' ? { ok: true } : girWaPremium_(st, r, v0.total || n0.total || 0);
    if (!w0.ok && (!girClientEmail_() || !gcmEmailOk_(email))) return false;
    if (w0.ok) {
    rem.ready = { at: gcmWhen_(new Date()), via: 'whatsapp' };
    girSave_(gcmText_(st.Key), { Reminders: rem }); st.Reminders = rem;
    girLog_(gcmText_(st.Key), r, 'client told it is ready to pay (WhatsApp)', 'the desk', ans && ans.pay ? girPayWords_(ans.pay) : 'online');
    return true;
    }
  }
  var view = girJ_(st['Client view'], null) || {}, pay = ans && ans.pay, key = gcmText_(st.Key);
  var link = GIR.SITE + '?e=' + encodeURIComponent(email) + '&k=' + encodeURIComponent(key);
  var how = !pay || pay.how === 'online'
    ? '<p><a href="' + GIR.PAY.ONLINE + '" style="display:inline-block;background:#1FA8A0;color:#fff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:9px">Pay online at MyGG Online</a></p>' +
      '<p style="font-size:14px">Use your policy number, <b>' + tEsc_(r.policy) + '</b>. Prefer another way? Reply and tell us, or call the branch.</p>'
    : pay.how === 'card' ? '<p>As you asked, we will call you in the <b>' + tEsc_(pay.slot) + '</b> to take the payment by card over the phone. We will never ask for your card number by message or e-mail.</p>'
    : pay.how === 'location' ? '<p>You can pay at <b>' + tEsc_(pay.where) + '</b>. Bring your policy number, <b>' + tEsc_(r.policy) + '</b>.</p>'
    : pay.how === 'transfer' ? '<p>Please pay by bank transfer' + (girWaProp_('GIR_BANK_DETAILS') ? ' to <b>' + tEsc_(girWaProp_('GIR_BANK_DETAILS')).replace(/\n/g, '<br>') + '</b>' : '') + ', with your policy number, <b>' + tEsc_(r.policy) + '</b>, as the reference, and send us the confirmation.</p>'
    : '<p>We will collect your cheque on <b>' + tEsc_(tDmy_(pay.day)) + '</b> in the ' + tEsc_(pay.slot) + ' at ' + tEsc_(pay.address) + ', and give you a receipt.</p>';
  var html = '<div style="max-width:600px;font:15px/1.6 Arial,sans-serif;color:#1d2b3a"><p>Hello,</p><p>Good news: Guardian General has confirmed the renewal of your ' + tEsc_(String(r.lineLabel || '').toLowerCase()) +
    ' policy <b>' + tEsc_(r.policy) + '</b>' + (view.total ? ', at <b>' + tEsc_(girMoney_(view.total)) + '</b> tax included' : '') + '. Your cover continues from ' + tEsc_(tDmy_(r.ren)) + ' once it is paid.</p>' + how +
    '<p><a href="' + link + '">See your renewal</a> · Questions: the branch on ' + GIR.BRANCH_TELS + '.</p><p>Warm regards,<br>Ricky Rampersad Branch · Guardian Life of the Caribbean</p><div style="font-size:11px;color:#6b7785">' + tLegal_(null) + '</div></div>';
  girMail_(email, (test ? '[TEST] ' : '') + 'Your renewal is ready to pay · policy ' + r.policy, html, { cc: test ? sentTo.slice(1) : GCM.COPY });
  rem.ready = { at: gcmWhen_(new Date()) };
  girSave_(key, { Reminders: rem });
  st.Reminders = rem;                        /* the rest of this run reads the row it already has */
  girLog_(key, r, 'client told it is ready to pay', 'the desk', pay ? girPayWords_(pay) : 'online');
  return true;
}
/* ── the client's timeline: what every message carries, this year's premium, the star rating ─────── */
/* A renewal that went ahead: these get the renewal-day note and, the day after, the star rating. */
 /** The renewal day's note goes on the day, or on the first working day after a renewal that fell on a weekend or holiday. */
function girDayOf_(ren, days, today) { return days === 0 || days < 0 && !girWorking_(ren) && girNextWorking_(ren) === today; }
var GIR_GONE_AHEAD = ['approved', 'instructed', 'confirmed', 'delivered', 'done'];
function girBtn_(href, words) { return '<a href="' + href + '" style="display:inline-block;background:#0d1f33;color:#fff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:9px">' + tEsc_(words) + '</a>'; }
function girLinkFor_(st, r) { var e = girSentTo_(st)[0] || ''; return GIR.SITE + '?e=' + encodeURIComponent(e) + '&k=' + encodeURIComponent(gcmText_(st.Key) || r.key); }
/** One e-mail to the client, in the desk's frame. Test rows go to the addresses the test letter went to, marked TEST. */
function girClientNote_(st, r, subject, body) {
  if (!girAllowed_(st, r)) { girLog_(gcmText_(st.Key) || r.key, r, 'e-mail to the client not sent', 'the desk', 'not on the go-live list (GIR_ONLY_POLICIES)'); return false; }
  if (!girClientEmail_()) return false;
  var sentTo = girSentTo_(st), email = sentTo[0] || '', test = gcmText_(st.Test) === 'Y' || !girLive_();
  if (!gcmEmailOk_(email)) return false;
  var first = girFirst_((girJ_(st['Client view'], null) || {}).first || '') || '';
  var html = '<div style="max-width:620px;font:15px/1.6 Arial,sans-serif;color:#1d2b3a"><p><img src="' + GIR.LOGO + '" alt="" width="36" height="36" style="border-radius:8px"></p><p>' + (first ? 'Dear ' + tEsc_(first) + ',' : 'Hello,') + '</p>' + body +
    '<p>Warm regards,<br><b>' + tEsc_(gcmText_(st.Holder) || 'Our renewals team') + '</b><br>Ricky Rampersad Branch · Guardian Life of the Caribbean</p><div style="font-size:11px;color:#6b7785">' + tLegal_(null) + '</div></div>';
  girMail_(email, (test ? '[TEST] ' : '') + subject, html, { cc: test ? sentTo.slice(1) : GCM.COPY });
  return true;
}
/** Every risk on one line each: the cover (comprehensive or third party), last year's value and premium, and this year's.
 *  Read from the client's stored view, so it is what their letter and their page say. */
function girCoverSummaryHtml_(st) {
  var v = girJ_(st['Client view'], null) || {}, items = v.items || [];
  if (!items.length) return '';
  var td = 'padding:7px 8px;border-bottom:1px solid #e7ebf2;font:13px/1.4 Arial,sans-serif;color:#1d2b3a;vertical-align:top', th = td + ';font-weight:700;background:#f4f6fa';
  var ans = girJ_(st['Client answer'], null) || {}, tp = ans.cover || {}, vals = ans.values || {}, off = {}; (ans.off || []).forEach(function (o) { off[o.id] = true; });
  var rows = items.slice(0, 12).map(function (x) {
    var third = /third\s*party/i.test(String(x.coverage || '')) || tp[x.id] === 'tp', newV = vals[x.id] || x.value;
    var cover = off[x.id] ? 'Not renewing' : third ? 'Third party' + (tp[x.id] === 'tp' ? ' (from this year)' : '') : (x.coverage ? String(x.coverage).replace(/^(private|commercial)\s+/i, '') : 'Comprehensive');
    var last = (third && tp[x.id] !== 'tp' ? 'Third party' : x.lastValue ? 'Value ' + girWhole_(x.lastValue) : '') + (x.lastPremium ? '<br>Premium ' + girMoney_(x.lastPremium) : '');
    var now = off[x.id] ? '' : (third ? 'Covers others, not your vehicle' : newV ? 'Value ' + girWhole_(newV) : '') + (x.newPremium ? '<br>Premium ' + girMoney_(x.newPremium) : '');
    return '<tr><td style="' + td + '">' + tEsc_(x.vehicle && x.coverage ? String(x.label).replace(/, [^,]*$/, '') : x.label) + '</td><td style="' + td + '">' + tEsc_(cover) + '</td><td style="' + td + '">' + last + '</td><td style="' + td + '">' + now + '</td></tr>';
  }).join('');
  var yrs = v.years || [], ly = yrs[yrs.length - 1];
  var lastLine = ly ? '<p style="font-size:14px;margin:8px 0 0">Last year, ' + tEsc_(tDmy_(ly.from)) + (ly.to ? ' to ' + tEsc_(tDmy_(ly.to)) : '') + ', your premium was <b>' + tEsc_(girMoney_(ly.premium || v.lastPremium)) + '</b>' +
    (ly.paid ? ', paid' + (ly.paidOn ? ' on ' + tEsc_(tDmy_(ly.paidOn)) : '') : '') + (ly.owed > 1 ? ', with ' + tEsc_(girMoney_(ly.owed)) + ' still owed' : '') + '.' + (v.total ? ' This year: <b>' + tEsc_(girMoney_(v.total)) + '</b>, tax included.' : '') + '</p>' : '';
  return '<table style="width:100%;border-collapse:collapse;margin:12px 0 0"><tr><td style="' + th + '">What is insured</td><td style="' + th + '">Cover</td><td style="' + th + '">Last year</td><td style="' + th + '">This year</td></tr>' + rows + '</table>' +
    (items.length > 12 ? '<p style="font-size:13px;color:#5b6670">and ' + (items.length - 12) + ' more on your renewal page.</p>' : '') + lastLine +
    '<p style="font-size:13px;color:#5b6670;margin:8px 0 0">Comprehensive covers your own vehicle as well as the damage you may do to others; third party covers only the damage to others. A vehicle\'s value falls every year, so we propose it ' + girSuggestPct_() + '% under last year\'s: you choose the figure on your renewal page (more than 20% either way needs a valuation).</p>';
}
/** Once Pawan has put this year's premium on the new cover term(s): the client is told it, beside last year's, and how to
 *  pay the way they chose. A renewal whose notice already gave the premium was told it in the letter, unless it changed. */
function girPremTold_(r, st, given) {
  var risks = girJ_(st['New risks'], []).filter(String), rem = girJ_(st.Reminders, {}), total = girR_(given || 0);
  if (rem.prem) return false;
  if (!total) {
    /* the premium typed on the desk (6 Dec 2026) also counts, so a renewal whose terms were not written in Salesforce
       (test mode) can still be followed to the end */
    var pr = girJ_(st.Premium, null);
    if (pr && pr.total) total = girR_(pr.total);
  }
  if (!total) {
    if (!risks.length || !tSfOn_()) return false;
    var rows = gcmQuery_('SELECT Id, Premium_01_Cover_01__c, Total_Premiums_Gov_t_Inclusive__c FROM Risk_Details__c WHERE Id IN (' + gcmIn_(risks) + ')');
    if (!rows.length || rows.some(function (x) { return !girNum_(x.Total_Premiums_Gov_t_Inclusive__c) && !girNum_(x.Premium_01_Cover_01__c); })) return false;
    total = girR_(rows.reduce(function (a, x) { return a + (girNum_(x.Total_Premiums_Gov_t_Inclusive__c) || girIncl_(x.Premium_01_Cover_01__c, null)); }, 0));
  }
  var notice = girJ_(st.Notice, null), view = girJ_(st['Client view'], null) || {};
  rem.prem = { at: gcmWhen_(new Date()), total: total };
  if (notice && notice.total && Math.abs(notice.total - total) < 1) { girSave_(gcmText_(st.Key), { Reminders: rem }); return false; }
  view.total = total; st['Client view'] = JSON.stringify(view);
  var ans = girJ_(st['Client answer'], null) || {}, pay = ans.pay;
  var last = view.lastPremium || 0, ch = last ? Math.round((total - last) / last * 1000) / 10 : null;
  var viaP = girReach_(function () { return girWaPremium_(st, r, total); }, function () { return girClientNote_(st, r, 'Your renewal premium · policy ' + r.policy,
    '<p>Guardian General has quoted your renewal of policy <b>' + tEsc_(r.policy) + '</b>: <b>' + tEsc_(girMoney_(total)) + '</b>, tax included' + (last ? ' (last year ' + tEsc_(girMoney_(last)) + (ch !== null ? ', ' + (ch > 0 ? '+' : '') + ch + '%' : '') + ')' : '') + '.</p>' +
    girCoverSummaryHtml_(st) + '<p>' + (pay ? 'You chose to pay ' + tEsc_(girPayWords_(pay)) + '. ' : '') + 'We will tell you as soon as it is ready to pay, and your cover continues from ' + tEsc_(tDmy_(r.ren)) + '.</p><p>' + girBtn_(girLinkFor_(st, r), 'See your renewal') + '</p>'); });
  rem.prem.via = viaP;
  girSave_(gcmText_(st.Key), { Reminders: rem, 'Client view': view });
  st.Reminders = rem;
  if (gcmText_(st['Follow task'])) girFeed_(gcmText_(st['Follow task']), 'Renewal desk · this year\'s premium is on the risk (' + girMoney_(total) + '): the client has been told it.');
  girLog_(gcmText_(st.Key), r, 'client told this year\'s premium', 'the desk', girMoney_(total) + (viaP ? ' by ' + viaP : '; the client could not be reached'));
  return true;
}
/* THE STAR RATING (3 December 2026: "the day after the renewal experience, a star rating"). Five links; each opens the
   client's page with that star chosen, and nothing is recorded until they press Send there, so a mail scanner that opens
   every link rates nobody. The link is signed, so no sign-in is needed and nobody can rate a renewal not theirs. */
function girRateSig_(key) {
  var props = PropertiesService.getScriptProperties(), sec = props.getProperty('GIR_RATE_SECRET');
  if (!sec) { sec = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('GIR_RATE_SECRET', sec); }
  return Utilities.computeHmacSha256Signature(String(key), sec).map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('').slice(0, 24);
}
function girRateAsk_(r, st) {
  var key = gcmText_(st.Key), sig = girRateSig_(key), who = girFirst_(gcmText_(st.Holder)) || 'our team';
  var stars = [1, 2, 3, 4, 5].map(function (n) {
    return '<a href="' + GIR.SITE + '?rate=' + n + '&k=' + encodeURIComponent(key) + '&s=' + sig + '" style="display:inline-block;margin:0 4px;font-size:30px;line-height:1;color:#E0A100;text-decoration:none" title="' + n + ' of 5">' + '&#9733;'.repeat(n) + '</a>';
  }).join('<br>');
  return girClientNote_(st, r, 'How was your renewal? · policy ' + r.policy,
    '<p>Your ' + tEsc_(String(r.lineLabel).toLowerCase()) + ' policy <b>' + tEsc_(r.policy) + '</b> renewed yesterday. Thank you for staying with us.</p>' +
    '<p><b>How did ' + tEsc_(who) + ' and our team handle your renewal?</b> Tap a rating; it takes ten seconds, and you can add a word if you like.</p><p style="line-height:2">' + stars + '</p>' +
    '<p style="font-size:13px;color:#5b6670">1 is poor, 5 is excellent. Your rating goes to the branch manager as well as to ' + tEsc_(who) + '.</p>');
}
/** A rating from the client's page (gcm.renAnswer with rating:1), on a signed link: no sign-in. */
/* A RATING OF 3 OR LOWER (6 Dec 2026: "if a 3 and lower give options to ask why so you can take action"). The client
   chooses what fell short; each reason carries the action the branch takes, and a High task opens in Salesforce for the
   branch manager, due the next working day, with the reasons, their words and who handled the renewal. */
var GIR_RATE_WHY = {
  slow:     ['It took too long', 'Check where it waited (the Every step tab) and tell them how we will be quicker.'],
  informed: ['Nobody kept me informed', 'Check what went to them and when, and call to update them.'],
  price:    ['The premium', 'Call to explain this year\'s premium and what changed.'],
  cover:    ['The value or cover was not right', 'Check the value and cover with them; a valuation if more than 20% from last year.'],
  docs:     ['My documents were late or wrong', 'Check the certificate and schedule with Pawan and put them right.'],
  staff:    ['How I was looked after', 'The branch manager speaks to the client, then to the person who handled it.'],
  hard:     ['It was hard to answer or pay', 'Ask what was hard and tell the renewal desk, so the steps are made easier.'],
  other:    ['Something else', 'Call them to hear what happened.']
};
/** The reasons a page or WhatsApp sent: keys, or the words of a label, in any case; at most four. */
function girRateWhy_(v) {
  var raw = Array.isArray(v) ? v : String(v || '').split(/[,;\n|]+/), out = [];
  raw.forEach(function (x) {
    var t = String(x || '').trim().toLowerCase();
    if (!t) return;
    var k = GIR_RATE_WHY[t] ? t : Object.keys(GIR_RATE_WHY).filter(function (q) { var l = GIR_RATE_WHY[q][0].toLowerCase(); return l === t || t.length >= 6 && (l.indexOf(t) === 0 || t.indexOf(l) === 0 || t.length >= 8 && l.indexOf(t) >= 0); })[0];
    if (k && out.indexOf(k) < 0 && out.length < 4) out.push(k);
  });
  return out;
}
function girRateTake_(b) {
  var key = String(b.key || ''), stars = Math.round(Number(b.stars));
  if (!key || String(b.sig || '') !== girRateSig_(key)) return { ok: false, error: 'That rating link is not complete. Please use the link in our e-mail.' };
  if (!(stars >= 1 && stars <= 5)) return { ok: false, error: 'Choose from one to five stars.' };
  var st = girState_()[key];
  if (!st) return { ok: false, error: 'We could not find that renewal. Please call the branch on ' + GIR.BRANCH_TELS + '.' };
  var comment = String(b.comment || '').trim().slice(0, 1000), old = girJ_(st.Rating, null), test = gcmText_(st.Test) === 'Y';
  var low = stars <= GIR.RATE_LOW, why = low ? girRateWhy_(b.why) : [];
  /* the follow-up to the same rating (WhatsApp asks "what could we have done better?" after the stars): it adds to the
     rating and its task, never opens a second task */
  var follow = !!(old && old.stars === stars && old.on === gcmToday_() && (why.length || comment));
  if (follow) {
    why = old.why ? old.why.concat(why.filter(function (k) { return old.why.indexOf(k) < 0; })).slice(0, 4) : why;
    comment = [old.comment, comment].filter(String).filter(function (c, i, a) { return a.indexOf(c) === i; }).join(' · ').slice(0, 1000);
  }
  var rt = { stars: stars, comment: comment, why: why, at: gcmWhen_(new Date()), on: gcmToday_(), holder: gcmText_(st.Holder), before: follow ? old.before : old ? old.stars : null, task: follow ? old.task || '' : '' };
  var r = { key: key, policy: gcmText_(st.Policy), client: gcmText_(st.Client) };
  var whyText = why.map(function (k) { return GIR_RATE_WHY[k][0]; }).join('; ');
  var actions = why.length ? why.map(function (k) { return GIR_RATE_WHY[k][0] + ': ' + GIR_RATE_WHY[k][1]; }) : low ? [GIR_RATE_WHY.other[1]] : [];
  /* the action: a High task for the branch manager, the next working day (live, Salesforce linked, not a test row) */
  if (low && !test && tSfOn_()) {
    try {
      var desc = r.client + ' rated their renewal of ' + r.policy + ' ' + stars + ' of 5' + (rt.holder ? ' (handled by ' + rt.holder + ')' : '') + '.\n' +
        (whyText ? 'What fell short: ' + whyText + '.\n' : '') + (comment ? 'In their words: "' + comment + '"\n' : '') + '\nWhat to do:\n- ' + actions.join('\n- ') + '\n\nRecord what was done here, and close the task once the client has heard from us.';
      if (rt.task) girFeed_(rt.task, 'Renewal desk · the client added: ' + (whyText ? whyText + '. ' : '') + (comment ? '"' + comment + '"' : ''));
      else {
        var bm = girApprovers_()[0], tk = { Subject: 'Low rating ' + stars + '/5: ' + r.client + ' · renewal ' + r.policy + (whyText ? ' · ' + whyText : ''), ActivityDate: girNextWorking_(gcmToday_()),
          Priority: 'High', Status: 'Not Started', Task_Type__c: 'Renewa/PDl/Bill', Description: desc, WhatId: (gcmText_(st['New trans']) || String(gcmText_(st['Last trans'])).split(' ')[0]) || undefined };
        var own = bm && girUserId_(bm.email); if (own) tk.OwnerId = own;
        if (!tk.WhatId) delete tk.WhatId;
        rt.task = String(gblSfwSave_('post', '/sobjects/Task', tk).res.id || '');
      }
    } catch (e) { girLog_(key, r, 'low rating task did not open', 'the desk', String(e && e.message ? e.message : e).slice(0, 200)); }
  }
  girSave_(key, { Rating: rt });
  girLog_(key, r, (follow ? 'client said why: ' : 'client rated the renewal ') + stars + ' of 5', 'the client', [whyText, comment].filter(String).join(' · '));
  if (gcmText_(st.Task) && !test) girFeed_(gcmText_(st.Task), 'Renewal desk · the client rated the renewal ' + stars + ' of 5' + (rt.holder ? ' (handled by ' + rt.holder + ')' : '') + (whyText ? '. What fell short: ' + whyText : '') + (comment ? ': "' + comment + '"' : '.'));
  var tell = [gcmText_(st['Holder e-mail'])].concat(low ? girApprovers_().map(function (a) { return a.email; }) : []).filter(function (e, i, arr) { return e && arr.indexOf(e) === i; });
  if (!follow || why.length) tell.forEach(function (e) { girInternal_(e, (test ? '[TEST] ' : '') + (low ? 'LOW RATING ' : 'Rating ') + stars + '/5 · renewal · ' + r.client + ' · ' + r.policy + (whyText ? ' · ' + whyText : ''),
    '<p><b>' + tEsc_(r.client) + '</b> rated their renewal <b>' + stars + ' of 5</b>' + (rt.holder ? ' (handled by ' + tEsc_(rt.holder) + ')' : '') + '.</p>' +
    (whyText ? '<p><b>What fell short:</b> ' + tEsc_(whyText) + '</p>' : '') + (comment ? '<blockquote>' + tEsc_(comment) + '</blockquote>' : '') +
    (low ? '<p><b>What to do</b></p><ul>' + actions.map(function (a) { return '<li>' + tEsc_(a) + '</li>'; }).join('') + '</ul>' + (rt.task ? '<p>A High task is open in Salesforce for the branch manager, due ' + tEsc_(tDmy_(girNextWorking_(gcmToday_()))) + '.</p>' : '') : '') +
    '<p><a href="' + GIR.DESK + '#' + encodeURIComponent(key) + '">Open it on the renewal desk</a></p>'); });
  return { ok: true, askWhy: low && !why.length && !comment, why: GIR_RATE_WHY_LIST_(),
    said: stars >= 4 ? 'Thank you! We are glad we looked after you well.' : !why.length && !comment ? 'Thank you for telling us. What could we have done better?' : 'Thank you for telling us. The branch manager will look into it and be in touch with you.' };
}
function GIR_RATE_WHY_LIST_() { return Object.keys(GIR_RATE_WHY).map(function (k) { return { k: k, label: GIR_RATE_WHY[k][0] }; }); }
/** The driver's permit, as part of the service, in a motor letter: expired or due within PERMIT_SOON days is reminded,
 *  none on file is asked for, a current one is shown back so the client can tell us if it has changed. */
function girPermitLetter_(r) {
  if (!r || r.line !== 'motor' || !r.contact) return '';
  var p = girPermitState_({ no: r.contact.dp, exp: r.contact.dpExp }, gcmToday_());
  var box = function (bg, txt) { return '<p style="margin:18px 0 0;padding:10px 12px;border-radius:8px;background:' + bg + ';font-size:14px">' + txt + '</p>'; };
  if (p.state === 'expired') return box('#FDECEA', '<b>Your driver’s permit</b>' + (p.no ? ' (' + girEsc_(p.no) + ')' : '') + ' is shown on our records as expired on ' + girEsc_(tDmy_(p.exp)) + '. If you have renewed it, add the new expiry date when you answer, so we keep your record right. If not, please renew it at the Licensing Office: you need a valid permit to drive.');
  if (p.state === 'soon') return box('#FFF4DB', '<b>A reminder from us:</b> your driver’s permit' + (p.no ? ' (' + girEsc_(p.no) + ')' : '') + ' expires on ' + girEsc_(tDmy_(p.exp)) + '. When you have renewed it, add the new date when you answer, and we will update your record.');
  if (p.state === 'none') return box('#EEF3FA', '<b>Your driver’s permit:</b> we have no permit on your record. Please add the number and expiry date when you answer, so your file is complete.');
  return box('#E6F7EF', '<b>Your driver’s permit</b>' + (p.no ? ' ' + girEsc_(p.no) : '') + ' is on our records until ' + girEsc_(tDmy_(p.exp)) + '. If that has changed, tell us when you answer.');
}
/** gcm.renMine: the client's renewals. */
function girMine_(p) {
  var email = girSession_(p.token);
  if (!email) return { ok: false, expired: true, error: 'Please sign in again.' };
  var rows = girRowsFor_(email).map(girView_).sort(function (a, b) { return String(a.ren).localeCompare(String(b.ren)); });
  return { ok: true, email: email, renewals: rows, tels: GIR.BRANCH_TELS, direct: GIR.DIRECT_TEL };
}
/** The client's answer: approve, ask for changes (their own values), or a question. It goes onto the renewal task's
 *  Chatter with the task's owner mentioned, and the person working it and the approvers are told. */
function girTakeAnswer_(st, b, name, via) {
  var key = gcmText_(st.Key), stage = gcmText_(st.Stage), decision = String(b.decision || '').toLowerCase();
  if (['approve', 'changes', 'question'].indexOf(decision) < 0) return { ok: false, error: 'Choose approve, changes or a question.' };
  if (['sent', 'changes', 'approved'].indexOf(stage) < 0 && decision !== 'question') return { ok: false, error: 'This renewal is already with Guardian General. Send us a question instead.' };
  var comment = String(b.comment || '').trim().slice(0, 1500), typed = comment.length >= 3;
  var vals = {}, got = girJ_(b.values, null) || b.values || {};
  var view = girJ_(st['Client view'], {}) || {};
  /* how they will pay, and their driver's permit (2 December 2026). A yes needs a way to pay: it is what turns an
     approval into a renewal that is actually paid for. */
  var today0 = gcmToday_(), payR = girPayRead_(b, gcmYmd_(st.Renewal), today0), dpR = girPermitRead_(b, today0);
  if (!payR.ok) return payR;
  if (!dpR.ok) return dpR;
  if (decision === 'approve' && !payR.pay && !(girJ_(st['Client answer'], null) || {}).pay) return { ok: false, error: 'Choose how you would like to pay.' };
  /* Risks the client says are no longer theirs. A fleet loses and gains vehicles every year, and
     before this the only way to say so was a sentence in the comment box that nobody could act on
     risk by risk. Only an id on their own letter counts, so a page cannot name a risk of anyone else's. */
  var offIn = girJ_(b.off, null) || b.off || {}, off = [];
  (view.items || []).forEach(function (x) { if (offIn[x.id]) off.push({ id: x.id, label: x.label }); });
  /* COMPREHENSIVE → THIRD PARTY (11 November 2026). A move, never a removal: the vehicle is
     still renewed and a term is still created for it, with no figure of the client's own. Only
     an id on their own stored view counts, and only a risk that HAS a figure to give up — a
     third party cannot be moved to third party, and a property sum insured is not a cover type
     to swap. The page enforces it too; this is the rule behind it, because a page can be made
     to post anything. */
  var covIn = girJ_(b.cover, null) || b.cover || {}, cover = {}, covList = [];
  (view.items || []).forEach(function (x) {
    if (String(covIn[x.id] || '').toLowerCase() !== 'tp') return;
    var may = x.adjust !== undefined ? !!x.adjust : (x.coverage ? girAdjustable_(x) : true);
    if (!may || x.kind !== 'vehicle' || /third\s*party/i.test(String(x.coverage || ''))) return;
    if (offIn[x.id]) return;                       /* taken off wins: it is not renewed at all */
    cover[x.id] = 'tp'; covList.push({ id: x.id, label: x.label });
  });
  /* Taking a risk off, or moving one to third party, is a change whatever was ticked: it is never
     a plain approval. Ticking them IS telling us what has changed, so it answers the comment the
     page would otherwise insist on. */
  if ((off.length || covList.length) && decision === 'approve') decision = 'changes';
  /* a new figure chosen for a risk is itself telling us what changed (the 10% suggestion is one tap) */
  var anyVal = decision === 'changes' && (view.items || []).some(function (x) { return girNum_(got[x.id]) > 0 && Math.abs(girNum_(got[x.id]) - (x.value || 0)) >= 1; });
  if (decision !== 'approve' && !off.length && !covList.length && !anyVal && comment.length < 3) return { ok: false, error: decision === 'changes' ? 'Tell us what has changed.' : 'Write your question.' };
  if (anyVal && comment.length < 3) comment = 'New cover value chosen on the renewal page.';
  if ((off.length || covList.length) && comment.length < 3) {
    comment = [off.length ? off.length + ' risk' + (off.length === 1 ? '' : 's') + ' no longer ours: ' + off.map(function (x) { return x.label; }).join('; ') : '',
      covList.length ? covList.length + ' to third party: ' + covList.map(function (x) { return x.label; }).join('; ') : ''].filter(String).join('. ');
  }
  /* A new figure is taken only where there is one of the client's own to
     change — a comprehensive vehicle or a sum insured, never a third party.
     The page hides the box; this is the rule behind it, because a page can be
     made to post anything.

     A letter sent before this existed has neither flag on its stored view, so
     it keeps the old behaviour rather than silently dropping a value a client
     is typing in good faith today. */
  (view.items || []).forEach(function (x) {
    var may = x.adjust !== undefined ? !!x.adjust : (x.coverage ? girAdjustable_(x) : true);
    if (!may) return;
    /* a vehicle moved to third party gives its figure up: keeping one would write a sum
       insured onto a term that insures nothing of the client's own */
    if (cover[x.id] === 'tp') return;
    var n = girNum_(got[x.id]);
    if (n > 0 && Math.abs(n - (x.value || 0)) >= 1) vals[x.id] = n;
  });
  var old = girJ_(st['Client answer'], null), hist = old ? (old.history || []).concat(old.comment ? [{ at: old.at, text: old.comment, name: old.name, decision: old.decision }] : []) : [];
  /* a question leaves the decision where it was */
  var ans = { decision: decision === 'question' ? (old ? old.decision : '') : decision, at: gcmWhen_(new Date()), name: String(name || '').slice(0, 80), comment: comment,
    values: Object.keys(vals).length ? vals : (old && old.values) || {}, off: off.length ? off : (old && old.off) || [],
    cover: Object.keys(cover).length ? cover : (old && old.cover) || {}, via: via, history: hist.slice(-12),
    pay: payR.pay || (old && old.pay) || null, permit: dpR.permit || (old && old.permit) || null,
    delivery: girDelRead_(b) || (old && old.delivery) || null,
    /* a change made only with the page's own choices (a value, third party, a risk off) and no words typed: it goes to
       Guardian General as it stands, like a yes. Words typed wait for a person. */
    structured: decision === 'changes' && !typed && !!(anyVal || off.length || covList.length) };
  var r = { key: key, policy: gcmText_(st.Policy), client: gcmText_(st.Client), ren: gcmYmd_(st.Renewal) };
  var testRow = gcmText_(st.Test) === 'Y' || !girLive_(), contactId = gcmText_(st.Contact);
  /* the work a new payment choice makes, once; a choice already acted on is not booked twice */
  var payDone = payR.pay && !(old && old.pay && old.pay.how === payR.pay.how && old.pay.day === payR.pay.day) ? girPayAct_(st, r, payR.pay, contactId, testRow) : {};
  if (payR.pay) { ans.pay.task = payDone.task || (old && old.pay && old.pay.task) || ''; ans.pay.event = payDone.event || (old && old.pay && old.pay.event) || ''; }
  if (payR.pay && (payR.pay.how === 'cash' || payR.pay.how === 'cheque') && (payDone.event || payDone.note)) {
    try { var vP = girJ_(st['Client view'], null) || {}, phP = testRow ? girWaPhone_(girWaProp_(GIR_WA.TEST_PROP)) : girWaPhone_(vP.mobile || '');
      var tP = girPawanTell_(st, r, payR.pay, Number((girJ_(st.Premium, null) || {}).total) || 0, phP); if (tP.ok) ans.pay.pawan = tP.done; } catch (e) {}
  }
  var dpDone = dpR.permit ? girPermitSave_(contactId, dpR.permit, testRow) : {};
  var next = decision === 'approve' ? 'approved' : decision === 'changes' ? (ans.structured ? 'approved' : 'changes') : stage;
  girSave_(key, { 'Client answer': ans, Stage: next });
  /* THE CLIENT'S ANSWER GOES TO GUARDIAN GENERAL RENEWALS AT ONCE (3 December 2026): a yes, or a change made only with
     the page's choices. Guardian General quotes; Pawan's follow-up task (two working days) is to put this year's premium
     on the risk. In test mode it goes to the test inbox and Salesforce is not written. */
  var autoSent = null;
  if (decision !== 'question' && (ans.decision === 'approve' || ans.structured)) {
    try {
      var rrA = girFind_(key), stA = girState_()[key] || st;
      autoSent = rrA ? girProceed_({ name: 'the renewal desk, on the client\'s answer', email: '' }, rrA, stA, {}, function (patch) { girSave_(key, patch); }, { auto: true })
        : { ok: false, error: 'the renewal could not be found in Salesforce for its month' };
    } catch (e) { autoSent = { ok: false, error: String(e && e.message ? e.message : e).slice(0, 200) }; }
    if (!autoSent.ok) girLog_(key, r, 'auto send to Guardian General did not go', 'the desk', autoSent.error);
  }
  /* Name every figure they changed and every risk they took off, on a change as well as on an
     approval: on a fleet "asked for changes" alone sends whoever reads it hunting through a
     comment box for which of sixty vehicles moved. */
  var newVals = (view.items || []).filter(function (x) { return vals[x.id]; }).map(function (x) { return x.label + ' ' + girWhole_(vals[x.id]) + (x.value ? ' (was ' + girWhole_(x.value) + ')' : ''); });
  var detail = (newVals.length ? '\nNew values (' + newVals.length + '): ' + newVals.join('; ') : '') +
    (covList.length ? '\nTo third party (' + covList.length + '): ' + covList.map(function (x) { return x.label; }).join('; ') : '') +
    (off.length ? '\nNo longer theirs (' + off.length + '): ' + off.map(function (x) { return x.label; }).join('; ') : '') +
    (payR.pay ? '\nWill pay ' + girPayWords_(payR.pay) + (payDone.task ? ' · call task opened' : payDone.event ? ' · collection booked for ' + payDone.driver : payDone.note ? ' · ' + payDone.note : '') : '') +
    (ans.delivery ? '\nDocuments: ' + girDelWords_(ans.delivery) : '') +
    (dpR.permit ? '\nDriver’s permit given: ' + (dpR.permit.no || '(number not given)') + (dpR.permit.exp ? ', expires ' + tDmy_(dpR.permit.exp) : '') +
      (dpDone.updated && dpDone.updated.length ? ' · record updated' : '') + (dpDone.note ? ' · ' + dpDone.note : '') : '');
  var verb = decision === 'approve' ? 'APPROVED the renewal' : decision === 'changes' ? 'asked for changes' : 'asked a question';
  var said = verb + detail;
  girLog_(key, r, 'client ' + (decision === 'approve' ? 'approved' : decision === 'changes' ? 'asked for changes' : 'asked a question'), name || 'the client', comment);
  var task = gcmText_(st.Task), owner = '';
  /* no task recorded (a letter sent in test mode): the renewal task already open on last year's record, if there is one */
  var test = gcmText_(st.Test) === 'Y';
  if (!task && !test && tSfOn_()) {
    try {
      var rr = girFind_(key), dg = girDigits_(r.policy);
      var ot = rr ? girTasks_(rr).filter(function (t) { return /risk to renew/i.test(t.subject) && dg && t.subject.replace(/\s+/g, '').indexOf(dg) >= 0; })[0] : null;
      if (ot) { task = ot.id; owner = ot.ownerId; girSave_(key, { Task: task }); }
    } catch (e) {}
  }
  if (task && !owner && tSfOn_()) { try { var t = gcmQuery_("SELECT OwnerId FROM Task WHERE Id = '" + svcSoqlLit_(task) + "' LIMIT 1")[0]; owner = t ? String(t.OwnerId || '') : ''; } catch (e) {} }
  if (task) girFeed_(task, 'From the client on their renewal page' + (name ? ' (' + name + ')' : '') + ' · ' + via + ': ' + said + (comment ? '\n"' + comment + '"' : '') + '\n', owner);
  var tell = [gcmText_(st['Holder e-mail'])].concat(girApprovers_().map(function (a) { return a.email; })).filter(function (e, i, arr) { return e && arr.indexOf(e) === i; });
  tell.forEach(function (e) { girInternal_(e, (test ? '[TEST] ' : '') + (autoSent && autoSent.ok ? 'Sent to Guardian General' : decision === 'approve' ? 'Approved' : decision === 'changes' ? 'Changes asked' : 'Question') + ' · renewal · ' + r.client + ' · ' + r.policy,
    '<p><b>' + tEsc_(r.client) + '</b> ' + tEsc_(verb) + ' on their renewal page' + (name ? ' (' + tEsc_(name) + ')' : '') + '.</p>' +
    (detail ? '<p>' + tEsc_(detail.replace(/^\n/, '')).replace(/\n/g, '<br>') + '</p>' : '') + (comment ? '<blockquote>' + tEsc_(comment) + '</blockquote>' : '') +
    '<p>' + (autoSent && autoSent.ok ? 'Sent to Guardian General Renewals automatically; Pawan has the follow-up task (' + GIR.CHASE_WD + ' working days) to put this year\'s premium on the risk.' :
      autoSent ? 'It did NOT go to Guardian General automatically (' + tEsc_(autoSent.error) + '): proceed to renew on the desk.' :
      decision === 'approve' ? 'Next: proceed to renew on the desk.' : 'Next: answer them, and adjust before proceeding.') + ' <a href="' + GIR.DESK + '#' + encodeURIComponent(key) + '">Open it on the renewal desk</a></p>'); });
  var paySaid = !payR.pay ? '' : payR.pay.how === 'online' ? ' When Guardian General confirms it, we will send you the link to pay online.' :
    payR.pay.how === 'card' ? ' We will call you in the ' + payR.pay.slot + ' to take the card payment over the phone. We never ask for card numbers by message.' :
    payR.pay.how === 'location' ? ' You can pay at ' + payR.pay.where + ' once we tell you it is ready.' :
    payR.pay.how === 'transfer' ? ' Once we tell you it is ready, please pay by bank transfer with your policy number as the reference, and send us the confirmation.' :
    ' We will collect your cheque on ' + tDmy_(payR.pay.day) + ' in the ' + payR.pay.slot + '.';
  return { ok: true, said: (autoSent && autoSent.ok ? 'Thank you. Your renewal has gone to Guardian General. We will tell you this year\'s premium as soon as they confirm it, and when your documents are ready.' :
    decision === 'approve' ? 'Thank you. We will instruct Guardian General and let you know when your documents are ready.' : decision === 'changes' ? 'Thank you. We will look at the changes and come back to you before anything is renewed.' : 'Thank you. We will answer you shortly.') + paySaid };
}
/** gcm.renAnswer: the client's answer from their page. */
function girAnswer_(b) {
  if (b.rating) return girRateTake_(b);
  var email = girSession_(b.token);
  if (!email) return { ok: false, expired: true, error: 'Please sign in again.' };
  var st = girRowsFor_(email).filter(function (x) { return gcmText_(x.Key) === String(b.key || ''); })[0];
  if (!st) return { ok: false, error: 'That renewal is not one of yours.' };
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, error: 'Please try again in a moment.' };
  try { return girTakeAnswer_(st, b, String(b.name || '').trim() || email, 'signed in as ' + email); } finally { try { lock.releaseLock(); } catch (e) {} }
}
/** gcm.renGroup: a group's renewals, on its own page (signed in with its list bill and code). */
function girGroupView_(p) {
  var L = gcmLoad_(), a = gcmClientAuth_(L, p.lb, p.code);
  if (!a.ok) return a;
  var accts = a.g.accts.map(gcmId15_);
  var rows = girRows_(GIR.TAB).filter(function (st) { return st['Sent at'] && gcmText_(st.Test) !== 'Y' && accts.indexOf(gcmId15_(gcmText_(st.Account))) >= 0; });
  return { ok: true, group: a.g.name, renewals: rows.map(girView_).sort(function (x, y) { return String(x.ren).localeCompare(String(y.ren)); }) };
}
function girGroupAnswer_(b) {
  var L = gcmLoad_(), a = gcmClientAuth_(L, b.lb, b.code);
  if (!a.ok) return a;
  var name = String(b.name || '').trim();
  if (name.length < 2) return { ok: false, error: 'Give your name, so we know who approved.' };
  var accts = a.g.accts.map(gcmId15_);
  var st = girRows_(GIR.TAB).filter(function (x) { return gcmText_(x.Key) === String(b.key || '') && x['Sent at'] && accts.indexOf(gcmId15_(gcmText_(x.Account))) >= 0; })[0];
  if (!st) return { ok: false, error: 'That renewal is not on your account.' };
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, error: 'Please try again in a moment.' };
  try { return girTakeAnswer_(st, b, name + (b.role ? ', ' + String(b.role).slice(0, 60) : ''), 'on ' + a.g.name + '\'s service page'); } finally { try { lock.releaseLock(); } catch (e) {} }
}

/* ── practice runs ─────────────────────────────────────────────────────────────────────── */
/* In test mode staff practise on the month's real renewals: Salesforce is read, nothing is written unless ticked, and every
   e-mail goes to the team. A renewal practised that way is a Test row from its letter on; it can be started again on the
   desk, and girGoLive puts every one back to its letter, so nothing practised reads as sent once the desk is live. */
var GIR_PRACTICE_CLEAR = ['Submitted by', 'Approved by', 'Approved at', 'Sent at', 'Sent to', 'Test', 'Client view', 'Client answer', 'Reminders',
  'Proceed by', 'Proceed at', 'GG to', 'GG subject', 'GG sent at', 'GG mail', 'New risks', 'Follow task', 'Event', 'Chases', 'GG reply', 'Delivered', 'Paid', 'Outcome'];
var GIR_PRACTICE_WORK = ['Notice', 'Values', 'Letter', 'Holder', 'Holder e-mail'];
/** One of ours: support@, the branch's own mailboxes, anyone on the Agent Skill Bank. */
function girOurAddress_(em) {
  em = String(em || '').trim().toLowerCase();
  if (!em) return false;
  if (GIR_OURS.test(em) || GIR.TEST_TO.some(function (a) { return a.toLowerCase() === em; })) return true;
  try { return tTeam_().people.some(function (p) { return String(p.email || '').toLowerCase() === em; }); } catch (e) { return false; }
}
/** One of ours, the account the script runs as, or a test address: told why no code went, where a stranger is not. */
function girTester_(em) {
  em = String(em || '').trim().toLowerCase();
  if (!em) return false;
  if (girOurAddress_(em)) return true;
  try { if (String(Session.getEffectiveUser().getEmail() || '').toLowerCase() === em) return true; } catch (e) {}
  try { return girTestTo_(null).some(function (a) { return a.toLowerCase() === em; }); } catch (e) { return false; }
}
/** Whether this person can start this renewal again: { can, why }. */
function girPracticeFor_(who, st) {
  if (!st) return { can: false, why: 'Nothing has been done on this renewal yet.' };
  if (gcmText_(st['New trans'])) return { can: false, why: 'Salesforce was written for this renewal (a new billing record), so it really went ahead and cannot be started again.' };
  if (girLive_() && gcmText_(st.Test) !== 'Y') return { can: false, why: 'The desk is live: only a renewal practised in test mode can be started again.' };
  var holder = gcmText_(st.Holder).toLowerCase();
  if (!who.approver && (!holder || holder !== String(who.name || '').toLowerCase())) return { can: false, why: 'Only the person who has this renewal, the branch manager or the Branch Manager\'s Assistant can start it again.' };
  return { can: true, why: '' };
}
/** The fields that put a renewal back: to its letter (the notice, values and letter kept), or to the start. */
function girPracticePatch_(st, from) {
  var p = {};
  GIR_PRACTICE_CLEAR.forEach(function (h) { p[h] = ''; });
  if (from === 'start') { GIR_PRACTICE_WORK.forEach(function (h) { p[h] = ''; }); p.Stage = ''; }
  else p.Stage = girJ_(st && st.Letter, null) ? 'drafted' : girJ_(st && st.Notice, null) ? 'notice' : '';
  if (girOurAddress_(gcmText_(st && st['E-mail']))) p['E-mail'] = '';
  return p;
}
/** Every renewal practised in test mode, back to its letter. A renewal Salesforce was written for is left and named. */
function girClearPractice_() {
  var out = { cleared: [], kept: [], emails: [] };
  girRows_(GIR.TAB).forEach(function (st) {
    var key = gcmText_(st.Key), r = { policy: gcmText_(st.Policy), client: gcmText_(st.Client) }, name = r.client + ' · ' + r.policy;
    if (girOurAddress_(gcmText_(st['E-mail'])) && !gcmText_(st['New trans'])) { girSave_(key, { 'E-mail': '' }); out.emails.push(name); }
    if (gcmText_(st.Test) !== 'Y') return;
    if (gcmText_(st['New trans'])) { out.kept.push(name); return; }
    girSave_(key, girPracticePatch_(st, 'letter'));
    girLog_(key, r, 'practice cleared', 'the desk', 'the test letter and everything after it; the notice, values and letter are kept and need approving again');
    out.cleared.push(name);
  });
  return out;
}

/* ── the letter, before it goes; the ping; go live ─────────────────────────────────────── */
/** gcm.renPreview: the letter as the client would read it, for the desk. */
function girPreview_(p) {
  var who = girWho_(p);
  if (!who.ok) return who;
  var r = girFind_(p.key);
  if (!r) return { ok: false, error: 'That renewal is not in Salesforce for that month any more.' };
  var st = girState_()[r.key] || {}, notice = girJ_(st.Notice, null);
  var m = girLetterHtml_(r, { notice: notice || {}, letter: girJ_(st.Letter, null) || girTemplate_(r, notice), values: girJ_(st.Values, {}), hist: girHistory_(r),
    email: gcmText_(st['E-mail']) || r.contact.email, holder: girTitle_(gcmText_(st.Holder) || who.name) }, { banner: '<b>PREVIEW</b> · this is the letter as the client will read it. Nothing has been sent.' });
  return { ok: true, subject: m.subject, html: m.html };
}
/* Which copy is pasted: ?action=gcm.ping answers it under renewals.build. Change it with any change worth deploying. */
var GIR_BUILD = '2026-12-30a';
function girPing_() {
  var n = 0; try { n = girRows_(GIR.TAB).length; } catch (e) {}
  return { build: GIR_BUILD, live: girLive_(), rows: n, mail: !!tMsCreds_(), ai: !!gcmAiKey_(), salesforce: tSfOn_(),
    whatsapp: { on: girWaOn_(), token: !!girWaProp_(GIR_WA.TOKEN_PROP), testPhone: !!girWaPhone_(girWaProp_(GIR_WA.TEST_PROP)) } };
}
/** The editor's Run button: the letters, reminders and instructions go to clients and Guardian General from now on. */
function girGoLive() {
  var o = girClearPractice_();
  PropertiesService.getScriptProperties().setProperty(GIR.LIVE_PROP, 'on');
  return tSay_('The renewal desk is live: letters, reminders and instructions now go to clients and to Guardian General.' + girPracticeSaid_(o));
}
/** The editor's Run button: put every practice renewal back to its letter (between training sessions, or before go live). */
function girClearPractice() { return tSay_('Practice cleared.' + girPracticeSaid_(girClearPractice_())); }
function girPracticeSaid_(o) {
  return (o.cleared.length ? ' ' + o.cleared.length + ' practice renewal(s) went back to their letter, which needs approving again before it goes: ' + o.cleared.join('; ') + '.' : ' No practice renewals to clear.') +
    (o.emails.length ? ' A staff address was taken off as the client\'s e-mail on: ' + o.emails.join('; ') + '.' : '') +
    (o.kept.length ? ' Left as they are, because Salesforce was written for them: ' + o.kept.join('; ') + '.' : '');
}
function girTestMode() { PropertiesService.getScriptProperties().deleteProperty(GIR.LIVE_PROP); return tSay_('The renewal desk is in test mode: client and Guardian General mail goes to the person who pressed and to ' + GIR.TEST_TO.join(', ') + ', marked TEST.'); }
function girTickNow() { var r = girTick_({ force: true }); return tSay_(JSON.stringify(r.done || r)); }

/* ── WHATSAPP, THROUGH RESPOND.IO (4 December 2026) ─────────────────────────────────────────────────────────────────
   The branch manager: "the objective is moving away from emails, moving away from portals, and using Salesforce and
   Respond.io", then "i dont want to use website i want just whats app and salesforce and email".

   Every client touch on the timeline also goes as an approved WhatsApp template when the client has a mobile on file;
   the e-mail still goes, as the record. A template's buttons are answered INSIDE WhatsApp:
     1. the desk opens the client's chat (so the HELP 868 Tap Menu, which runs only on a chat the client opens, never
        fires), hands it to the Motor Desk assistant, and sends the template;
     2. the client taps a button; the Motor Desk assistant copies the button's words into the contact field
        rrb_renewal_tap and says nothing;
     3. that starts the respond.io workflow "Motor renewal — WhatsApp answers", which asks the tap-button questions
        (each comprehensive vehicle's value, how to pay, what changed, the rating) and posts every answer here,
        to gcm.renWa, signed with the same HMAC as the star-rating links (girRateSig_), so no password sits in respond.io.
   Answers go through girTakeAnswer_, exactly as the renewal page's do: a yes goes to Guardian General at once and Pawan
   gets his two-day task. A card number is never asked for or taken on WhatsApp.

   Switches (Script properties): RESPOND_TOKEN (the respond.io Developer API key), GIR_WA = 'on' to send, GIR_WA_TEST
   (the phone every WhatsApp goes to while the desk is in test mode, e.g. +18685551234). Until GIR_WA is on, nothing is
   sent on WhatsApp; until girGoLive, every WhatsApp goes to GIR_WA_TEST and never to a client. */
var GIR_WA = {
  API: 'https://api.respond.io/v2',
  CHANNEL: 573325,                                   // WhatsApp Business (HELP 868)
  AI: 76288801,                                      // the Motor Desk assistant, which catches the taps
  ON_PROP: 'GIR_WA', TOKEN_PROP: 'RESPOND_TOKEN', TEST_PROP: 'GIR_WA_TEST',
  FLEET_AT: 4,                                       // this many vehicles or more: the several-vehicles template
  FOOTER: 'Ricky Rampersad Branch · Guardian General Insurance',
  YES: ['Yes, renew it', 'Something changed', 'Please call me'],
  RATE: ['Excellent', 'Good', 'Lower rating'],
  /* 19 Dec 2026: the new templates' buttons. Each template goes only once Meta has approved it and its name is in the
     Script property GIR_WA_NEW (comma-separated), e.g. rrb_renewal_first,rrb_payment_received. */
  DUE: ['See my renewal', 'Renew as is', 'Speak to my agent'],
  WEEK: ['Yes, renew it', 'Something changed', 'Speak to my agent'],        // rrb_renewal_week as submitted (30 Dec 2026)
  REVIEW: ['Review my renewal', 'Speak to my agent'],
  LATE: ['Thank you', 'Speak to my agent'],                                // rrb_renewal_late (to submit)                       // rrb_motor_renewal_review
  INCAR: ['Colour, in my car', 'Not in my car yet', 'Not printed yet'],   // rrb_certificate_incar (to submit): printed in colour and in the car
  INCARONLY: ['It\'s in my car', 'Not yet'],                                 // rrb_certificate_incar_car: delivered, collected, or printed in colour already: the car only
  FIRST: ['Yes, update me here', 'Not on WhatsApp', 'Speak to my agent'],   // the first notice asks consent first (CBTT 5.6)
  ENDS: ['Renew now', 'Speak to my agent'],
  LAPSED: ['Renew now', 'Vehicle was sold', 'Speak to my agent'],
  PAID: ['👍 Thank you', 'Speak to my agent'],
  PAIDQ: ['Yes, it went through', 'No, I need help', 'I\u2019ll pay later'],   // on the confirmed premium with the MyGG Online link (25 Dec 2026)
  CERT: ['I will print it', 'Print it for me', 'Collect at branch'],
  NEW_PROP: 'GIR_WA_NEW',
  /* CENTRAL BANK MARKET CONDUCT (19 Dec 2026, the renewals channel's reading of the CBTT Market Conduct Guideline, Feb
     2026): every message names the underwriter and that the branch is its agent (5.5.3(b), 5.5.4, 5.5.1(a)(v)); every
     reminder carries a way to stop and a way to complain (5.6, 5.7). The new templates' last line and footer. */
  UNDER: '_Underwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent._',
  STOP_FOOT: 'Reply STOP to end reminders, COMPLAINT to raise a complaint',
  /* THE CLIENT'S CONTACT DAYS (25 Dec 2026, the branch manager: "So 12, 7, and 5", in place of the 30-day notice and
     the 14, 7, 3 and 1-day reminders, "and the after sale"). Day 12 is the first notice (girWaFirstRun_); day 7 the one
     WhatsApp reminder, which states the law once; day 5 the desk's own reminder and call task (GIR.REMIND_AT). A
     reminder on day d goes once while the days left are in (lower, d]. */
  REMIND_WIN: { 7: 5 },
  FIRST_AT: 14, FIRST_FROM: 8,         // the first notice goes 14 days before the renewal (30 Dec 2026, was 12; the Script property GIR_WA_FIRST_AT
                                       // overrides it), or up to day 8 when a run was missed or the renewal came in late
  FIRST_TEST_MAX: 2                    // in test mode, no more than this many first notices a day (all go to GIR_WA_TEST)
};
/* The approved templates' own text, copied exactly as Meta approved it (respond.io stores what is sent). */
var GIR_WA_TPL = {
  rrb_renewal_comp: { body: 'Hello {{1}} 👋\n\nYour motor renewal with Guardian General is ready.\n\n🚗 *Vehicle:* {{2}}\n📄 *Policy:* {{3}}\n🛡️ *Cover:* Comprehensive (your own vehicle and others)\n💰 *Value:* {{4}} last year, {{5}} proposed this year\n🪟 *Windscreen:* {{6}}\n🏦 *Financed by:* {{7}}\n📅 *Renews on:* {{8}}\n🧾 *Last year you paid:* {{9}}\n\nWe propose the value 10% lower because a vehicle loses value each year. Tap Yes to renew with these details, or tell us what has changed. We will then ask how you would like to pay.', footer: true, buttons: 'YES' },
  rrb_renewal_tp: { body: 'Hello {{1}} 👋\n\nYour motor renewal with Guardian General is ready.\n\n🚗 *Vehicle:* {{2}}\n📄 *Policy:* {{3}}\n🛡️ *Cover:* Third party (damage to others, not your own vehicle)\n📅 *Renews on:* {{4}}\n🧾 *Last year you paid:* {{5}}\n\nTap Yes to renew with these details, or tell us what has changed. Would you like your own vehicle covered too? Tap Please call me and we will explain the options.', footer: false, buttons: 'YES' },
  rrb_renewal_ready: { body: 'Hello {{1}} 👋\n\nYour motor renewal with Guardian General is ready.\n\n📄 *Policy:* {{2}}\n📅 *Renews on:* {{3}}\n🚗 *What renews:* {{4}}\n🧾 *Last year you paid:* {{5}}\n\nTap Yes to renew with these details, or tell us what has changed. We will then ask how you would like to pay.', footer: true, buttons: 'YES' },
  /* 7 days out, the law stated once and calmly (CBTT 5.5.3: never a threat; the research's own wording) */
  /* 30 Dec 2026: the text as submitted in respond.io (3 variables, its own buttons). It names the TT$10,000 fine, which
     is still open with the branch manager, so it goes only while GIR_FINE_LINE reads on. */
  rrb_renewal_week: { body: 'Hello {{1}}, your motor cover for {{2}} ends on {{3}}, and we don\'t have your answer yet.\n\nDriving without valid insurance now carries a $10,000 fine in Trinidad and Tobago. Renewing on time keeps you covered.\n\nTap below and our motor renewal desk will take you through it. Our Receptionist is here if you need help.\n\nUnderwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent.', footer: 'Reply STOP to end reminders, COMPLAINT to raise a complaint.', buttons: 'WEEK' },
  /* the utility invitation back to the renewal (in place of rrb_motor_invite, which Meta made marketing), as submitted */
  rrb_motor_renewal_review: { body: 'Hello {{1}}, your motor policy {{2}} for {{3}} renews on {{4}}.\n\nPlease tap below to review your renewal and tell us if anything has changed. Nothing renews without your yes.\n\nUnderwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent.', buttons: 'REVIEW' },
  /* NOT YET IN RESPOND.IO (30 Dec 2026): to submit as Utility. Day 7, the premium still not in; and the printed certificate */
  rrb_renewal_late: { body: 'Hello {{1}}, a quick update on your motor policy {{2}}, which renews on {{3}}. Guardian General hasn\'t sent this year\'s premium yet. We\'re following it up and will send it here as soon as it comes. Nothing renews without your yes.\n\nUnderwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent.', footer: 'Reply STOP to end reminders, COMPLAINT to raise a complaint.', buttons: 'LATE' },
  rrb_certificate_incar: { body: '🚗 Hello {{1}}, is your certificate for {{2}} printed in colour and in your car? The law says it must be in the car, and the police can ask to see it. A picture on your phone isn\'t enough.\n\nUnderwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent.', footer: 'Reply STOP to end reminders, COMPLAINT to raise a complaint.', buttons: 'INCAR' },
  rrb_certificate_incar_car: { body: '🚗 Hello {{1}}, is your certificate for {{2}} in your car now? The law says it must be there, and the police can ask to see it.\n\nUnderwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent.', footer: 'Reply STOP to end reminders, COMPLAINT to raise a complaint.', buttons: 'INCARONLY' },
  /* the renewal day, not answered: in place of rrb_renewal_reminder once approved */
  rrb_renewal_endstoday: { body: 'Hello {{1}}, the motor cover on {{2}} (policy {{3}}) ends today, {{4}}, as we have not had your answer. Driving without valid motor insurance is an offence under the Motor Vehicles Insurance (Third-Party Risks) Act. We can renew it for you now.\n\n_Underwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent._', footer: 'Reply STOP to end reminders, COMPLAINT to raise a complaint', buttons: 'ENDS' },
  /* the first notice, 12 days out (25 Dec 2026; it was 30 days from 19 Dec): no premium yet, only the date and one
     question, so a change is known before the letter is written. No day count in it, as a late renewal gets it up to
     day 8. Waiting for Meta (Utility). */
  rrb_renewal_first: { body: 'Hello {{1}} 👋 This is our new motor renewal desk at the Ricky Rampersad Branch.\n\nYour motor policy {{2}} for {{3}} renews on {{4}}. Guardian General will confirm this year\'s premium nearer the date. Nothing renews without your yes.\n\nMay we send you updates and reminders about this renewal here on WhatsApp? Our messages pass through respond.io and Meta. Our Receptionist is always here if you need help.\n\nUnderwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent.', footer: 'Reply STOP to end reminders, COMPLAINT to raise a complaint.', buttons: 'FIRST' },
  rrb_renewal_lapsed: { body: 'Hello {{1}}, the motor cover on {{2}} (policy {{3}}) ended on *{{4}}*. The vehicle should not be driven until it is renewed. We can arrange this today.\n\n_Underwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent._', footer: 'Reply STOP to end reminders, COMPLAINT to raise a complaint', buttons: 'LAPSED' },
  /* 25 Dec 2026, the branch manager: "clients can opt to even go online and pay direct. And we need to really attach the
     link and give options", "were they successful getting the payment in right?". The confirmed premium and the link in
     one message, the fastest way first; the steps are Guardian General's guide of 7 Nov 2025 (the live page not read).
     Waiting for Meta (Utility); until it is in GIR_WA_NEW, rrb_renewal_premium goes with the link in its {{4}}. */
  rrb_renewal_premium_online: { body: '💵 Hello {{1}}, Guardian General has confirmed this year\'s premium for your motor renewal: *{{2}}*, tax included. Last year it was {{3}}.\n\nThe fastest way to pay is online, straight to Guardian General: {{4}}\nPolicy number: {{5}}\nChoose Trinidad and Tobago, then *Make a Custom Payment*, then motor. Have your email open, because a code goes there.\n\nPlease pay before {{6}}. Did your payment go through? No receipt needed.\n\n_Underwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent._', footer: 'Reply STOP to end reminders, COMPLAINT to raise a complaint', buttons: 'PAIDQ' },
  rrb_payment_received: { body: '✅ Hello {{1}}, we have received your payment for motor policy {{2}}, recorded on {{3}}. Thank you for renewing with us.\n\n_Underwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent._', footer: true, buttons: 'PAID' },
  rrb_certificate_ready: { body: '📄 Hello {{1}}, Guardian General has issued your renewed certificate for {{2}}. The law requires a printed certificate in the vehicle, which police may ask to see. Please print it today. How would you like it?\n\n_Underwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent._', footer: true, buttons: 'CERT' },
  rrb_renewal_reminder: { body: '⏰ Hello {{1}}, a reminder that your motor cover renews on {{2}} and we have not had your answer yet. Nothing renews without your yes. Please tap below.', footer: true, buttons: 'YES' },
  rrb_renewal_premium: { body: '💵 Hello {{1}}, Guardian General has confirmed this year\'s premium for your motor renewal: *{{2}}*, tax included. Last year it was {{3}}. Please pay {{4}} before {{5}}. Reply here if you have any questions.', footer: true },
  rrb_renewal_today: { body: '✅ Hello {{1}}, your motor cover with Guardian General renews today, {{2}}. {{3}} Thank you for staying with us. Reply here if you need anything. 🙏', footer: true },
  rrb_renewal_rating: { body: '⭐ Hello {{1}}, your motor renewal went ahead. How did {{2}} and our team handle it? Please tap below.', footer: true, buttons: 'RATE' }
};
/* MOBILE ONLY (5 Dec 2026: "the objective is to only do mobile"): the client hears from the desk on WhatsApp alone. No letter,
   reminder or note goes to a client by e-mail unless the GIR_CLIENT_EMAIL Script property reads 'on'. Staff e-mails are unchanged. */
function girClientEmail_() { return girWaProp_('GIR_CLIENT_EMAIL') === 'on'; }
function girWaProp_(k) { try { return String(PropertiesService.getScriptProperties().getProperty(k) || '').trim(); } catch (e) { return ''; } }
function girWaOn_() { return girWaProp_(GIR_WA.ON_PROP) === 'on' && !!girWaProp_(GIR_WA.TOKEN_PROP); }
/** A Trinidad mobile in E.164 (+1868…), or '' when it is not one we can text. */
function girWaPhone_(m) {
  var d = String(m || '').replace(/\D/g, '');
  if (d.length === 7) d = '868' + d;
  if (d.length === 10 && /^868/.test(d)) d = '1' + d;
  return /^1868\d{7}$/.test(d) ? '+' + d : '';
}
/** One variable as Meta accepts it: never empty, no new lines, no runs of spaces, short. */
function girWaVar_(s, fb) { var v = String(s === null || s === undefined ? '' : s).replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, 600); return v || fb || '-'; }
function girWaApi_(method, path, body) {
  var res = UrlFetchApp.fetch(GIR_WA.API + path, { method: method, contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + girWaProp_(GIR_WA.TOKEN_PROP) }, payload: body ? JSON.stringify(body) : undefined });
  var code = res.getResponseCode(), text = res.getContentText();
  if (code >= 300) throw new Error('respond.io ' + code + ': ' + String(text).slice(0, 200));
  try { return JSON.parse(text || '{}'); } catch (e) { return {}; }
}
/** Send one approved template to the client (or, in test mode, to GIR_WA_TEST). Never throws: a WhatsApp that cannot go
 *  is logged, and the e-mail that went beside it stands. */
function girWaSend_(st, r, name, params) {
  var key = gcmText_(st.Key) || r.key, test = gcmText_(st.Test) === 'Y' || !girLive_();
  if (!girWaOn_()) return { ok: false, skipped: 'WhatsApp is off (GIR_WA)' };
  /* a client who said no to WhatsApp or replied STOP gets nothing more on it; girReach_ falls back to e-mail */
  if ((girJ_(st.Reminders, {}) || {}).optout) { girLog_(key, r, 'WhatsApp not sent', 'the desk', 'client said no to WhatsApp or replied STOP'); return { ok: false, skipped: 'opted out' }; }
  /* 30 Dec 2026: once live, only the renewals on the go-live list are contacted; and a reminder waits for the client's yes */
  if (!girAllowed_(st, r)) { girLog_(key, r, 'WhatsApp not sent', 'the desk', 'not on the go-live list (GIR_ONLY_POLICIES)'); return { ok: false, skipped: 'not on the go-live list' }; }
  if (girHoldNoConsent_(name, st)) { girLog_(key, r, 'WhatsApp not sent', 'the desk', name + ' is a reminder, and the client has not said yes to WhatsApp'); return { ok: false, skipped: 'no consent yet' }; }
  var view = girJ_(st['Client view'], null) || {}, mobile = girWaPhone_(view.mobile || (r.contact && r.contact.mobile) || '');
  var phone = test ? girWaPhone_(girWaProp_(GIR_WA.TEST_PROP)) : mobile;
  if (!phone) { girLog_(key, r, 'WhatsApp not sent', 'the desk', test ? 'no GIR_WA_TEST phone set' : 'no mobile on file'); return { ok: false, skipped: 'no phone' }; }
  var t = GIR_WA_TPL[name];
  if (!t) return { ok: false, error: 'no template ' + name };
  var comps = [{ type: 'body', text: t.body, parameters: params.map(function (p) { return { type: 'text', text: girWaVar_(p) }; }) }];
  if (t.footer) comps.push({ type: 'footer', text: typeof t.footer === 'string' ? t.footer : GIR_WA.FOOTER });
  if (t.buttons) comps.push({ type: 'buttons', buttons: GIR_WA[t.buttons].map(function (b) { return { type: 'quick_reply', text: b }; }) });
  var id = 'phone:' + phone;
  try {
    girWaApi_('post', '/contact/create_or_update/' + encodeURIComponent(id), { custom_fields: [
      { name: 'rrb_renewal_key', value: key }, { name: 'rrb_renewal_sig', value: girRateSig_(key) }, { name: 'rrb_renewal_tap', value: '-' }] });
    try { girWaApi_('post', '/contact/' + encodeURIComponent(id) + '/conversation/status', { status: 'open' }); } catch (e) {}
    try { girWaApi_('post', '/contact/' + encodeURIComponent(id) + '/conversation/assignee', { assignee: GIR_WA.AI }); } catch (e) {}
    girWaApi_('post', '/contact/' + encodeURIComponent(id) + '/message', { channelId: GIR_WA.CHANNEL,
      message: { type: 'whatsapp_template', template: { name: name, languageCode: 'en', components: comps } } });
    girLog_(key, r, 'WhatsApp ' + name + (test ? ' (TEST)' : ''), 'the desk', phone);
    try { girTeamCopy_(st, r, phone, name, params, t); } catch (eT) {}
    return { ok: true, phone: phone };
  } catch (e) {
    girLog_(key, r, 'WhatsApp ' + name + ' did not send', 'the desk', String(e && e.message ? e.message : e).slice(0, 200));
    return { ok: false, error: String(e && e.message ? e.message : e).slice(0, 200) };
  }
}
/* What the client sees in each template, read from their stored view (the same facts as the letter). */
function girWaFirst_(st) { return girFirst_((girJ_(st['Client view'], null) || {}).first || '') || 'there'; }
function girWaVehicle_(x) { return String(x.label || '').replace(/, [^,()]*$/, ''); }
function girWaLastPaid_(v) {
  var yrs = v.years || [], ly = yrs[yrs.length - 1], amt = (ly && ly.premium) || v.lastPremium || 0;
  return amt ? girMoney_(amt) + (ly && ly.paidOn ? ' on ' + tDmy_(ly.paidOn) : '') : 'Not on our record';
}
function girWaComp_(x) { return x.kind === 'vehicle' && x.adjust && !/third\s*party/i.test(String(x.coverage || '')); }
/** The letter, on WhatsApp: one comprehensive car, one third party car, or several vehicles in one line. */
function girWaLetter_(st, r) {
  var v = girJ_(st['Client view'], null) || {}, items = (v.items || []).filter(function (x) { return x.kind === 'vehicle'; });
  if (!items.length || r.line && r.line !== 'motor' && !/motor/i.test(String(v.line || ''))) return { ok: false, skipped: 'not a motor renewal' };
  var first = girWaFirst_(st), pol = v.policy || r.policy, ren = tDmy_(v.ren || r.ren), paid = girWaLastPaid_(v);
  if (items.length === 1) {
    var x = items[0];
    if (girWaComp_(x)) return girWaSend_(st, r, 'rrb_renewal_comp', [first, girWaVehicle_(x), pol, girWhole_(x.lastValue || x.value), girWhole_(x.value),
      x.ws ? girWhole_(x.ws) : 'Not covered, ask us to add it', x.bank || 'Not financed', ren, paid]);
    return girWaSend_(st, r, 'rrb_renewal_tp', [first, girWaVehicle_(x), pol, ren, paid]);
  }
  var comp = items.filter(girWaComp_), tp = items.length - comp.length;
  var what = items.length >= GIR_WA.FLEET_AT
    ? items.length + ' vehicles: ' + comp.length + ' comprehensive' + (comp.length ? ' (' + girWhole_(comp.reduce(function (a, x) { return a + (x.lastValue || 0); }, 0)) + ' last year, ' + girWhole_(comp.reduce(function (a, x) { return a + (x.value || 0); }, 0)) + ' proposed)' : '') + ', ' + tp + ' third party. Every vehicle is listed in our e-mail.'
    : items.map(function (x) { return girWaVehicle_(x) + ', ' + (girWaComp_(x) ? 'comprehensive, ' + girWhole_(x.lastValue || x.value) + ' last year, ' + girWhole_(x.value) + ' proposed' : 'third party'); }).join('. ') + '.';
  return girWaSend_(st, r, 'rrb_renewal_ready', [first, pol, ren, what, paid]);
}
/** Whether a new template may go: Meta has approved it and its name is in GIR_WA_NEW. */
function girWaTplOn_(name) { return girWaOn_() && String(girWaProp_(GIR_WA.NEW_PROP) || '').split(/[,;\s]+/).indexOf(name) >= 0; }
function girWaVehText_(st) {
  var v = girJ_(st['Client view'], null) || {}, veh = (v.items || []).filter(function (x) { return x.kind === 'vehicle'; }).map(function (x) { return girWaVehicle_(x) || x.label; });
  return veh.length > 2 ? veh.length + ' vehicles' : veh.join(' and ') || 'your vehicle';
}
function girWaDue_(st, r) {
  var v = girJ_(st['Client view'], null) || {};
  return girWaSend_(st, r, 'rrb_renewal_week', [girWaFirst_(st), girWaVehText_(st), tDmy_(r.ren)]);   // three variables, as submitted
}
/** CONSENT (CBTT 5.6.1, 5.6.5): a reminder goes only to a client who said yes to updates on WhatsApp, on the first notice or
 *  in the chat; never after a no or a STOP. */
function girWaConsented_(rem) { return !!(rem && rem.consent && rem.consent.yes) && !rem.optout; }
/** The renewal day, not answered: the template that states the law once, when approved, else the desk's own message. */
function girWaEndsToday_(st, r) {
  var rem = girJ_(st.Reminders, {}), v = girJ_(st['Client view'], null) || {};
  if (girWaTplOn_('rrb_renewal_endstoday') && girWaConsented_(rem)) return girWaSend_(st, r, 'rrb_renewal_endstoday', [girWaFirst_(st), girWaVehText_(st), v.policy || r.policy, tDmy_(r.ren)]);
  return girWaReminder_(st, r);
}
/* THE TEMPLATES OUTSIDE THE ANSWER (19 Dec 2026, from the Motor Desk research): the lapsed message the day after a
   renewal that was never answered, the receipt once the payment is recorded, and the certificate once Guardian General
   has issued the documents (only where the client chose a copy on WhatsApp, so it never crosses a delivery). Each once,
   each only when its template is in GIR_WA_NEW, and in test mode to GIR_WA_TEST. Called from the hourly run. */
/** True when the first "19 Dec 2026"-style date in a text is no more than n days before today: so switching a template on
 *  never sends it for renewals paid, issued or lapsed long ago. */
function girWaRecent_(text, n, today) {
  var m = /(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})/.exec(String(text || '')), mo = m ? ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(m[2].toLowerCase()) : -1;
  if (mo < 0) return false;
  var ymd = m[3] + '-' + ('0' + (mo + 1)).slice(-2) + '-' + ('0' + m[1]).slice(-2), d = gcmDays_(ymd, today);
  return d !== null && d >= 0 && d <= n;
}
/* THE FIRST NOTICE, 12 DAYS OUT (25 Dec 2026: "So 12, 7, and 5"; it was 30 days from 19 Dec). Once a day, every motor
   renewal 12 days out (8 to 12, so a missed day or a renewal that came in late catches up, never on the day 7 reminder) that is not already renewed, has a mobile, and has not had its letter, gets the
   first notice: the date and one question, no premium and no figures, so nothing in it needs Guardian General's notice
   or the letter's approval. It starts the row (Stage due) with the client's view, so the Motor Desk can show the card
   and the vehicles at once. The renewal holder and the approvers get the day's list by e-mail. Off until
   rrb_renewal_first is in GIR_WA_NEW; in test mode at most FIRST_TEST_MAX a day, all to GIR_WA_TEST. */
function girWaFirstRun_(today, now) {
  if (!girWaTplOn_('rrb_renewal_first')) return 0;
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty('GIR_FIRST_LAST') === today) return 0;
  props.setProperty('GIR_FIRST_LAST', today);
  var live = girLive_(), st = girState_(), months = [today.slice(0, 7), gcmAddDays_(today.slice(0, 7) + '-28', 7).slice(0, 7)], sent = [], skipped = [];
  months.forEach(function (ym) {
    var list = []; try { list = girMonthList_(ym, false); } catch (e) { return; }
    list.forEach(function (r) {
      var days = gcmDays_(today, r.ren);
      if (r.line !== 'motor' || days === null || days > girFirstAt_() || days < GIR_WA.FIRST_FROM || r.newer) return;
      var s0 = st[r.key], rem = s0 ? girJ_(s0.Reminders, {}) : {}, stage = s0 ? gcmText_(s0.Stage) : 'due';
      if (rem.first || rem.optout || ['due', 'notice', 'drafted', 'approval', ''].indexOf(stage) < 0) return;
      if (!girWaPhone_(r.contact && r.contact.mobile || '')) { skipped.push(r.client + ' (' + r.policy + '): no mobile'); return; }
      if (!live && sent.length >= GIR_WA.FIRST_TEST_MAX) return;
      var hist = null; try { hist = girHistory_(r, {}); } catch (e) {}
      var view = girClientView_(r, null, null, hist, null, s0 ? girJ_(s0.Values, {}) : {});
      var patch = { Policy: r.policy, Line: r.lineLabel, Client: r.client, Account: r.account, Renewal: r.ren, 'Client view': view };
      if (!s0) { patch.Stage = 'due'; patch.Test = live ? '' : 'Y'; }
      girSave_(r.key, patch);
      var stNow = Object.assign({}, s0 || {}, patch, { Key: r.key }), veh = girWaVehText_(stNow);
      var w = girWaSend_(stNow, r, 'rrb_renewal_first', [girWaFirst_(stNow), r.policy, veh, tDmy_(r.ren)]);
      rem.first = { at: gcmWhen_(now), ok: !!w.ok };
      girSave_(r.key, { Reminders: rem });
      girLog_(r.key, r, 'first notice (' + days + ' days) ' + (w.ok ? 'sent' : 'not sent') + (live ? '' : ' (TEST)'), 'the desk', w.ok ? '' : String(w.skipped || w.error || ''));
      (w.ok ? sent : skipped).push(r.client + ' · ' + r.policy + ' · ' + veh + ' · renews ' + tDmy_(r.ren) + (w.ok ? '' : ': ' + String(w.skipped || w.error || 'not sent')));
    });
  });
  if (sent.length || skipped.length) {
    var to = live ? girApprovers_().map(function (a) { return a.email; }).filter(Boolean) : GIR.TEST_TO;
    var html = '<p>' + (live ? '' : '[TEST] ') + 'The renewal first notice (' + girFirstAt_() + ' days out) went today to:</p><ul>' + (sent.map(function (x) { return '<li>' + tEsc_(x) + '</li>'; }).join('') || '<li>nobody</li>') + '</ul>' +
      (skipped.length ? '<p>Not sent:</p><ul>' + skipped.map(function (x) { return '<li>' + tEsc_(x) + '</li>'; }).join('') + '</ul>' : '') + '<p>Their answers appear in each renewal\'s log on the desk.</p>';
    to.filter(function (a, i, arr) { return /@/.test(a) && arr.indexOf(a) === i; }).forEach(function (a) { try { girInternal_(a, (live ? '' : '[TEST] ') + 'Renewal first notices · ' + tDmy_(today), html); } catch (e) {} });
  }
  return sent.length;
}
function girWaAfter_(st, r, stage, today, now) {
  var key = gcmText_(st.Key), rem = girJ_(st.Reminders, {}), days = gcmDays_(today, r.ren), sent = '';
  if ((stage === 'sent' || stage === 'changes') && days !== null && days < 0 && days >= -7 && rem.d0 && !rem.lapsed && girWaConsented_(rem) && girWaTplOn_('rrb_renewal_lapsed')) {
    var v = girJ_(st['Client view'], null) || {}, w = girWaSend_(st, r, 'rrb_renewal_lapsed', [girWaFirst_(st), girWaVehText_(st), v.policy || r.policy, tDmy_(r.ren)]);
    rem.lapsed = { at: gcmWhen_(now), ok: !!w.ok }; sent = 'lapsed';
  } else if (rem.wa && rem.wa.payLater && !rem.wa.payLater.sent && rem.wa.payLater.on <= today && !gcmText_(st.Paid) && !rem.wa.paidSaid && girWaConsented_(rem) &&
             girWaTplOn_('rrb_renewal_premium_online') && girWaBase_(st, girJ_(st['Client view'], null) || {}) > 0 && girWaTaxKnown_(st, girJ_(st['Client view'], null) || {})) {
    /* "I'll pay later" (25 Dec 2026): on the day they picked, the price and the payment link once more, with its taps */
    var wL = girWaPremium_(st, r, girWaBase_(st, girJ_(st['Client view'], null) || {}));
    rem.wa.payLater.sent = gcmWhen_(now); rem.wa.payLater.ok = !!wL.ok; sent = 'pay-later reminder';
  } else if (gcmText_(st.Paid) && !rem.receipt && girWaConsented_(rem) && girWaRecent_(st.Paid, 3, today) && girWaTplOn_('rrb_payment_received')) {
    var pd = gcmText_(st.Paid).split('·')[0].trim(), w2 = girWaSend_(st, r, 'rrb_payment_received', [girWaFirst_(st), r.policy, pd || tDmy_(today)]);
    rem.receipt = { at: gcmWhen_(now), ok: !!w2.ok }; sent = 'receipt';
  } else if (['confirmed', 'delivered', 'done'].indexOf(stage) >= 0 && !rem.cert && girWaConsented_(rem) && gcmText_(st.Paid) &&   // a client's "I have paid" is not enough (25 Dec 2026): the team records it first
             (girWaRecent_((girJ_(st['GG reply'], null) || {}).at, 3, today) || girWaRecent_(st.Paid, 3, today)) && girWaTplOn_('rrb_certificate_ready')) {
    var del = (girJ_(st['Client answer'], null) || {}).delivery;
    if (!del || del.how === 'copy' || del.how === 'print') { var w3 = girWaSend_(st, r, 'rrb_certificate_ready', [girWaFirst_(st), girWaVehText_(st)]); rem.cert = { at: gcmWhen_(now), ymd: today, ok: !!w3.ok }; sent = 'certificate'; }
  } else if (girInCarDue_(st, rem, today)) {
    /* 30 Dec 2026, the branch manager: "if they choose to print it, we need to ensure that it's in there", "printed. In
       color", "even if it's hand delivered, we will still have our due process to ensure all our clients have it in the
       car", and "We don't want to pest people or nag them". Printed at home: printed in colour and in the car, one tap
       for both. Delivered or collected: in the car only, once the delivery is logged. The working day after, then every
       GIR_INCAR_EVERY_WD working days, GIR_INCAR_MAX times at most; it stops at their yes. The fine is named once, in the
       answer to a "not yet", with no amount. */
    var tplI = girInCarTpl_(st, rem), w4 = girWaSend_(st, r, tplI, [girWaFirst_(st), girWaVehText_(st)]);
    rem.incar = Object.assign(rem.incar || {}, { n: ((rem.incar && rem.incar.n) || 0) + 1, ymd: today, at: gcmWhen_(now), ok: !!w4.ok }); sent = 'is it printed and in your car';
  }
  if (sent) { girSave_(key, { Reminders: rem }); girLog_(key, r, 'WhatsApp ' + sent + ' message', 'the desk', ''); }
  return sent;
}
function girWaReminder_(st, r) { return girWaSend_(st, r, 'rrb_renewal_reminder', [girWaFirst_(st), tDmy_(r.ren)]); }
function girWaPremium_(st, r, total) {
  var v = girJ_(st['Client view'], null) || {}, pay = (girJ_(st['Client answer'], null) || {}).pay;
  /* online first (25 Dec 2026): the confirmed premium and the link in one message, so nobody waits for a second one */
  if ((!pay || pay.how === 'online') && girWaTplOn_('rrb_renewal_premium_online'))
    return girWaSend_(st, r, 'rrb_renewal_premium_online', [girWaFirst_(st), girMoney_(total), v.lastPremium ? girMoney_(v.lastPremium) : 'not on our record', GIR.PAY.ONLINE, v.policy || r.policy, tDmy_(r.ren)]);
  var how = !pay ? 'the way that suits you' : pay.how === 'transfer' ? 'by bank transfer, with your policy number as the reference' : pay.how === 'online' ? 'online at MyGG Online, ' + GIR.PAY.ONLINE + ',' : pay.how === 'card' ? 'by card when we call you' : pay.how === 'location' ? 'in person' + (pay.where && !/^any/i.test(pay.where) ? ' at ' + pay.where : ' at any of our offices') : 'by cheque when we collect it';
  return girWaSend_(st, r, 'rrb_renewal_premium', [girWaFirst_(st), girMoney_(total), v.lastPremium ? girMoney_(v.lastPremium) : 'not on our record', how, tDmy_(r.ren)]);
}
function girWaToday_(st, r) {
  var said = (girWaState_(st) || {}).paidSaid;
  return girWaSend_(st, r, 'rrb_renewal_today', [girWaFirst_(st), tDmy_(r.ren), gcmText_(st.Paid) ? 'Your payment is recorded.' : said ? 'We are confirming your payment with Guardian General.' : 'If you have not paid yet, please pay today.']);
}
function girWaRating_(st, r) { return girWaSend_(st, r, 'rrb_renewal_rating', [girWaFirst_(st), girFirst_(gcmText_(st.Holder)) || 'our team']); }

/* ── gcm.renWa: the respond.io workflow's calls. Every call carries the renewal key and its signature (the contact
   fields rrb_renewal_key and rrb_renewal_sig, set by girWaSend_). What the client chose so far is kept on the row
   under Reminders.wa until the answer is taken. Replies are plain strings, ready for the workflow to show. ── */
function girWaState_(st) { var rem = girJ_(st.Reminders, {}); return rem.wa || {}; }
function girWaSaveState_(key, st, wa) { var rem = girJ_(st.Reminders, {}); rem.wa = wa; girSave_(key, { Reminders: rem }); st.Reminders = JSON.stringify(rem); }
function girWaQuestion_(v, wa) {
  var comp = (v.items || []).filter(girWaComp_), i = wa.i || 0;
  if (i >= comp.length) return { done: 'yes', q: '', n: String(comp.length) };
  var x = comp[i];
  return { done: 'no', n: String(comp.length), at: String(i + 1),
    q: (comp.length > 1 ? 'Vehicle ' + (i + 1) + ' of ' + comp.length + '\n' : '') + '🚗 *' + girWaVehicle_(x) + '*\nInsured last year: *' + girWhole_(x.lastValue || x.value) + '*\nWe propose: *' + girWhole_(x.value) + '* (10% less)\n\nTap *Use proposed*, *Keep last year\'s*, or *Other value* to type your own.' };
}
/* HOW THE CLIENT WANTS THEIR CERTIFICATE AND SCHEDULE (5 Dec 2026, "would they like it delivered to them, would they
   like to collect it at one of our locations, giving options"). Delivered by the branch's driver, collected at an office,
   or a copy on WhatsApp and e-mail with the originals held for them. */
function girDelRead_(b) {
  var d = girJ_(b.delivery, null) || b.delivery;
  if (!d) return null;
  if (typeof d === 'string') d = { how: d };
  var how = String(d.how || '').toLowerCase(), where = String(d.where || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  how = /print/.test(how) ? 'print' : /deliver/.test(how) ? 'deliver' : /collect|pick/.test(how) ? 'collect' : /copy|e-?mail|whatsapp|digital/.test(how) ? 'copy' : '';
  if (!how) return null;
  if (how === 'collect') { var hit = GIR.PAY.LOCATIONS.filter(function (l) { return l.toLowerCase().indexOf(where.toLowerCase()) >= 0 || where.toLowerCase().indexOf(l.toLowerCase().split(',')[0]) >= 0; })[0]; where = hit || where || 'any of our offices'; }
  return { how: how, where: where, at: gcmWhen_(new Date()) };
}
function girDelWords_(d) {
  if (!d) return '';
  return d.how === 'print' ? 'they print the certificate at home (sent on WhatsApp once paid; nothing to deliver)' : d.how === 'deliver' ? 'deliver them to ' + (d.where || 'the address on file') : d.how === 'collect' ? 'they will collect them at ' + (d.where || 'one of our offices') : 'a copy on WhatsApp and e-mail; originals kept for them';
}
/* The Motor Desk assistant's view of one renewal: everything it needs to talk the client through it, in plain values. */
function girWaBrief_(st, key) {
  var v = girJ_(st['Client view'], null) || {}, items = v.items || [], ren = gcmYmd_(st.Renewal), today = gcmToday_();
  var veh = items.map(function (x, i) {
    var comp = girWaComp_(x);
    return { n: i + 1, vehicle: girWaVehicle_(x) || x.label, reg: String(x.vehicle || '').trim().toUpperCase(), renews: tDmy_(ren), cover: comp ? 'Comprehensive' : (x.coverage ? String(x.coverage).replace(/^(private|commercial)\s+/i, '') : 'Third party'),
      comprehensive: comp ? 'yes' : 'no', lastYearValue: comp ? girWhole_(x.lastValue || x.value) : '', proposedValue: comp ? girWhole_(x.value) : '',
      windscreen: x.ws ? girWhole_(x.ws) : 'not covered', financedBy: x.bank || 'not financed', lastYearPremium: x.lastPremium ? girMoney_(x.lastPremium) : '' };
  });
  var ans = girJ_(st['Client answer'], null);
  return { ok: true, first: girWaFirst_(st), policy: gcmText_(st.Policy), renews: tDmy_(ren), daysLeft: String(gcmDays_(today, ren)),
    vehicles: veh, vehicleCount: String(veh.length), comprehensiveCount: String(veh.filter(function (x) { return x.comprehensive === 'yes'; }).length),
    vehiclesText: veh.map(function (x) { return x.n + '. ' + x.vehicle + ' · ' + x.cover + (x.comprehensive === 'yes' ? ' · value last year ' + x.lastYearValue + ', proposed ' + x.proposedValue : '') + (x.financedBy !== 'not financed' ? ' · financed by ' + x.financedBy : ''); }).join('\n'),
    lastPaid: girWaVar_(girWaLastPaid_(v), 'not on our record'), lookedAfterBy: girFirst_(gcmText_(st.Holder)) || 'our renewals team',
    payWays: 'Collection (we collect a cheque); bank transfer (we send the details); at the branch or one of our offices; online at MyGG Online (' + GIR.PAY.ONLINE + '); card by phone (we call you, never type a card number here)',
    offices: GIR.PAY.LOCATIONS.join('; '), alreadyAnswered: ans && ans.decision ? ans.decision : 'no', stage: gcmText_(st.Stage) };
}
/* ── THE MOTOR DESK'S TAPS (19 December 2026) ─────────────────────────────────────────────────────────────────────────
   Asked for in the branch manager's own words, testing the Motor Desk: "when it's asking me which vehicle was sold and
   when it was sold, the data suggests if it's asking for vehicle, we do have access to the vehicle and the renewal
   dates"; then all five of a renewal card, a value check, any changes, payment and reminders; "if the client may send a
   chat it should not get confused but continue and use intelligence"; then all ten of the Motor Desk renewal research
   (an older-vehicle warning, typed words confirmed back, a named handover, the reason line, reminders to the renewal day,
   a wider list of changes, ways to lower the premium, proof of payment and a receipt, the certificate, a lapsed policy);
   and one cross-sell offer, only once the renewal is paid.

   act 'ask' puts one question in the chat as respond.io quick-reply taps, the way Help868.gs sends its own (three show
   as buttons, more as a pick list of up to ten). Each reply carries a note, and each option a then, so the Motor Desk
   follows the reply rather than a long instruction. The asks:
     card, tponly   the renewal card, and before it Guardian General's third-party-only advice for a vehicle
     valcheck       one comprehensive vehicle's value (n = its number)        anychange, what, lower   changes and cover
     sold, value, loan, tp   which vehicle, by registration (one vehicle: is it this one?)   when   the month it went
     driver, driveryears, use, pay, paywhen, slot, proof, proofin               stop   no more reminders
     handover       the client's own agent (the account owner), with the facts in a comment
     xsell, xsellyes, xsellno   one offer for a gap in the household's cover, after the renewal is paid
   said = the client's own words when they typed instead of tapping. Words that point to one option are confirmed back
   (Yes, that's right · No, something else); words that do not are asked once more in fewer words; a second miss is
   handed to a person. Nothing is lost and nothing starts over.
   The taps go only to the renewal's own mobile, or to GIR_WA_TEST while the desk is in test mode, and only while GIR_WA
   is on. Nothing here writes to Salesforce in test mode; the cross-sell is off until GIR_WA_XSELL = on. No message says
   anything about fines, the police or the law. ── */
var GIR_WA_ASK = {
  VEHICLE: { sold: 'Which vehicle did you sell, or no longer have?', value: 'Which vehicle\'s value has changed?',
             loan: 'Which vehicle is the loan change for?', tp: 'Which vehicle should move to third party?' },
  MEAN: { sold: 'you have sold or no longer have', value: 'the value has changed for', loan: 'the loan change is for', tp: 'you would like third party only for' },
  FIXED: {
    anychange: ['Has anything changed since last year?\nPlease tell us of any changes: incorrect details can affect a claim.', ['✅ No changes', '✏️ Something changed', '🤔 Not sure']],
    firstchange: ['Has anything changed since last year, such as the vehicle, its drivers, its use or your address?\nPlease tell us of any changes: incorrect details can affect a claim.', ['Nothing has changed', 'Something changed', 'Speak to my agent']],
    consent: ['May we send you updates and reminders about this renewal here on WhatsApp?\nOur messages pass through respond.io and Meta. You can reply STOP at any time.', ['✅ Yes, update me here', 'Not on WhatsApp']],
    what: ['What has changed?', ['Vehicle sold', 'Vehicle replaced', 'Add a driver', 'Remove a driver', 'Change of use', 'New address', 'Modifications', 'Value of vehicle', 'Loan or financing', 'Something else']],
    lower: ['How can we help with your cover? Our team prices any change and checks with you before anything changes.', ['Raise my excess', 'Remove an add-on', 'Update value', 'Check my no-claims', 'Third party only', 'Spread payments', 'Something changed', 'Don\'t renew', 'Speak to my agent']],
    driver: ['How old is the new driver?', ['Under 25', '25 or over']],
    driveryears: ['How long have they been driving?', ['Under 2 years', '2 years or more']],
    use: ['What is the vehicle used for now?', ['Private use', 'Business use', 'Taxi or hire']],
    payother: ['Which way would you like to pay?', ['Bank transfer', 'At the branch', 'Agent collects', 'Card by phone', 'I\u2019ll pay later']],
    paidonline: ['Did your payment go through?', ['Yes, it went through', 'No, I need help', 'I\u2019ll pay later']],
    cert: ['Last one. How would you like your certificate?', ['Send it here', 'Deliver it to me', 'Collect at branch']],
    slot: ['Morning or afternoon?', ['🌅 Morning', '🌇 Afternoon']],
    proof: ['When you have paid, please send a photo or PDF of the transfer confirmation or payment slip here.', ['📎 Send proof now', '⏰ I\'ll send it later']]
  },
  ALSO: {
    firstchange: [['no', 'nothing', 'none', 'same'], ['changed', 'change', 'something', 'yes', 'sold', 'moved', 'new'], ['speak', 'agent', 'call', 'person', 'talk']],
    consent: [['yes', 'ok', 'fine', 'sure', 'whatsapp', 'here'], ['no', 'not', 'email', 'phone', 'call', 'dont']],
    anychange: [['no', 'nothing', 'none', 'same'], ['changed', 'change', 'something', 'yes', 'sold', 'moved', 'new'], ['sure', 'maybe', 'dont', 'know', 'think']],
    what: [['sold', 'sell', 'gone', 'longer', 'scrapped', 'stolen'], ['replaced', 'replace', 'bought', 'traded', 'swap'], ['add', 'driver', 'son', 'daughter', 'wife', 'husband'], ['remove', 'driver', 'left', 'longer', 'drives'],
           ['use', 'business', 'taxi', 'hire', 'work'], ['address', 'moved', 'move', 'house', 'live'], ['modified', 'modifications', 'rims', 'tint', 'engine', 'kit'], ['value', 'worth', 'price'], ['loan', 'financed', 'finance', 'bank', 'paid', 'credit'], ['else', 'other', 'accident', 'damage', 'claim']],
    lower: [['excess', 'deductible'], ['add', 'on', 'remove', 'extra', 'windscreen', 'courtesy'], ['value', 'worth', 'lower'], ['no', 'claims', 'discount', 'ncd'], ['third', 'party'], ['spread', 'instalments', 'monthly', 'installments'],
            ['changed', 'change', 'something'], ['cancel', 'dont', 'stop', 'elsewhere', 'renewing'], ['speak', 'call', 'agent', 'talk', 'person', 'someone']],
    driver: [['under', 'young', '18', '19', '20', '21', '22', '23', '24', 'teen'], ['over', 'older', 'adult']],
    driveryears: [['new', 'learner', 'just', 'under', 'months', 'year'], ['years', 'long', 'experienced', 'more']],
    use: [['private', 'personal', 'family'], ['business', 'work', 'company', 'deliveries'], ['taxi', 'hire', 'ph', 'uber', 'passengers']],
    payother: [['bank', 'transfer', 'wire', 'deposit', 'banking'], ['branch', 'office', 'person', 'come'], ['collect', 'collection', 'cheque', 'check', 'cash', 'pick'], ['card', 'phone', 'credit', 'debit', 'call'], ['later', 'tomorrow', 'next', 'week', 'payday']],
    paidonline: [['yes', 'went', 'through', 'paid', 'done', 'success', 'successful'], ['no', 'didnt', 'failed', 'declined', 'error', 'work', 'help', 'problem'], ['later', 'not', 'yet', 'tomorrow']],
    cert: [['here', 'whatsapp', 'send', 'copy', 'email', 'pdf'], ['deliver', 'delivery', 'bring', 'home', 'drop'], ['collect', 'branch', 'office', 'pick', 'come']],
    slot: [['morning', 'am', 'early'], ['afternoon', 'pm', 'evening', 'later', 'lunch']],
    proof: [['now', 'attached', 'sending', 'here', 'sent'], ['later', 'tomorrow', 'after', 'yet']]
  },
  THEN: {
    firstchange: ['Ask early with why = Nothing has changed.', 'Ask what, take the change as in CHANGES, then ask early with why = each change, one line each. Do not call Renewal answer.', 'Ask handover.'],
    consent: ['Ask consent with ack = yes, then follow its note.', 'Ask consent with ack = no, then follow its note.'],
    anychange: ['Go on to payment.', 'Ask what, then follow the change, then come back to payment.', 'Ask what (they can pick Something else), then come back to payment.'],
    payother: ['Note pay = transfer. Ask paywhen; then call Renewal answer; then ask proof.', 'Note pay = branch. Ask paywhen; then call Renewal answer.', 'Note pay = collect; ask paywhen, slot, then *At what address?*; then call Renewal answer.', 'Note pay = card; ask slot. Never take a card number here. Then call Renewal answer.', 'Note pay = online. Call Renewal answer, then ask paylater.'],
    paidonline: ['Ask paidonline with ack = yes.', 'Ask paidonline with ack = no.', 'Ask paidonline with ack = later.'],
    cert: ['Ask cert with ack = here.', 'Ask cert with ack = deliver.', 'Ask cert with ack = collect.'],
    lower: ['Note it in changes; our team prices it.', 'Ask *Which add-on?* and note it in changes.', 'Ask valcheck for each comprehensive vehicle.', 'Note it in changes; our team checks it.', 'Ask tp.', 'Note it in changes; our team checks what Guardian General offers.', 'Ask what.', 'Follow Don\'t renew in the instruction.', 'Ask handover.']
  },
  CARD: ['Yes, renew it', 'Change something', 'Speak to my agent'],
  PAY: ['Pay online now', 'Other ways to pay', 'Speak to my agent'],
  HELP: ['No code came', 'Can\u2019t find my policy', 'Card didn\u2019t work', 'Page wouldn\u2019t open', 'Pay another way', 'Please call me'],
  LATER: ['Tomorrow', 'In 2 days', 'Speak to my agent'],
  TPONLY: ['Accept third party', 'Ask about options', 'Speak to my agent'],
  CONFIRM: ['✅ Yes, that\'s right', '↩️ No, something else'],
  XSELL: ['✅ Get a quote', 'Not now'],
  NOT_LISTED: 'Not listed',
  MAX: 9,                                             // nine vehicles and "Not listed": WhatsApp's pick list holds ten
  /* One offer, after the renewal is paid. A life event in this renewal comes first; then the first gap in the household. */
  OFFERS: {
    home: { line: 'Home', q: 'You\'re covered on the road. Is your home covered too?' },
    newhome: { line: 'Home', q: 'Congratulations on the new address. Would you like a quote to cover your new home and its contents?' },
    life: { line: 'Life', q: 'Your car is covered for another year. Would you like to look at cover for your family\'s income too?' },
    driver: { line: 'Life', q: 'You added a driver this year. Would you like a quote for personal accident or life cover for them?' },
    health: { line: 'Health', q: 'Would you like a quote for health cover for you and your family?' },
    lapsed: { line: 'Life', q: 'One of your Guardian Life policies shows as no longer active. Would you like us to look at putting that cover back in place?' }
  },
  VALUE: { Home: 2500, Life: 3600, Health: 6000 }   // the Opportunity's Amount, TT$ a year; GIR_XSELL_VALUES (JSON) overrides
};
/* THE CHAT IN SIX STEPS (25 Dec 2026). The words are the branch manager's Doc "Motor renewal chat: comprehensive and
   third party", passed on to build in test mode ("Pass the chat on", 12:35 PM): 1 hello and consent, 12 days before;
   2 your cover and the extras, straight after; 3 your price, by 10 days before; 4 pay, straight after the yes; 5 did
   it go through; 6 the certificate; the permit check after that. Windscreen and Motor Assist come at step 2, before
   the price, so the client sees one full price and can say yes and pay straight away.
   THE ONE PLACE TO EDIT: GIR_WA_COVER, or the Script property of the same name (JSON, the same shape), which overrides
   it without a paste. {first}, {vehicle}, {value}, {amount} and {suggested} are filled in by the desk. Left out on
   purpose: Motor Assist's list of services (a 2011 page), its phone number (not yet test-called), and any third party
   glass answer the Doc marks "Not confirmed". */
var GIR_WA_COVER = {
  comp: {
    cover: 'Thanks, {first}. Your {vehicle} is on comprehensive cover. That looks after other people and your own vehicle too.',
    value: 'We have it valued at {value}. Is that still right?',
    valueTaps: ['Yes, keep it', 'Update the value', 'Not sure'],
    wsHave: 'Your windscreen cover is {amount}. For a {vehicle}, we suggest about {suggested}. Would you like us to price the higher amount?',
    wsHaveTaps: ['Yes, price it', 'Keep what I have', 'Tell me more'],
    wsNone: 'Would you like to add windscreen cover? We recommend it. One stone on the highway can crack the glass, and this cover pays to repair or replace it, up to the amount you choose.\nFor your {vehicle}, we suggest about {suggested}.',
    wsNoneTaps: ['Yes, get my price', 'Tell me more', 'Not this year'],
    wsMore: 'It covers all the glass, not only the windscreen. If glass is the only damage, you pay no excess and your no claim discount stays as it is. Shall we get your price?',
    wsMoreTaps: ['Yes, get my price', 'Not this year'],
    assist: 'Would you like roadside assistance too? Guardian General calls it Motor Assist. If your car breaks down, day or night, you can call for help, up to 3 times a year. It\u2019s free if you qualify. We\u2019ll check for you and show you any cost first.'
  },
  tp: {
    cover: 'Thanks, {first}. Your {vehicle} is on third party cover. If you cause an accident, it looks after the other person\u2019s injuries and property, up to your policy\u2019s limits.\nIt does not pay to fix or replace your own vehicle. That part stays with you.',
    coverTaps: ['I understand', 'See my limits', 'Ask about more cover'],
    /* Guardian General's standard limits; a row's "TP limits" cell (from the client's own schedule) replaces them */
    limits: 'Injury: up to $2 million for one person and $4 million for one accident.\nProperty: up to $1 million for one claim and $2.5 million for one accident.\nAnything above that would be yours to pay.',
    limitsStandard: 'These are Guardian General\u2019s standard limits. Your schedule shows yours.',
    limitsTaps: ['I understand', 'Ask about more cover'],
    wsHave: 'Your windscreen cover is {amount}. For a {vehicle}, we suggest about {suggested}. Would you like us to price the higher amount?',
    wsHaveTaps: ['Yes, price it', 'Keep what I have', 'Tell me more'],
    wsNone: 'There are two things you can add. The first is windscreen, and we recommend it. Third party cover does not pay for your own glass, so a cracked windscreen would come out of your pocket.\nThis pays for the front and back glass, up to the amount you choose. For your car, we suggest about {suggested}.',
    wsNoneTaps: ['Yes, get my price', 'Tell me more', 'Not this year'],
    wsMore: 'Stones and cracks are common, and newer windscreens can cost thousands to replace. You choose the amount, from $1,500 up to $10,000. A smaller amount costs less. Shall we get your price?',
    wsMoreTaps: ['Yes, get my price', 'Pick another amount', 'Not this year'],
    wsAmounts: [1500, 3500, 5000, 7500, 10000],
    assist: 'The second is roadside assistance. Guardian General calls it Motor Assist. If your car breaks down, day or night, you can call for help, up to 3 times a year. We\u2019ll check if you qualify and show you any cost first.'
  },
  assistTaps: ['Yes, check for me', 'Not this year'],
  camera: 'Is there a camera or sensor behind your rear-view mirror?', cameraTaps: ['Yes', 'No', 'Not sure'],
  body: 'Is your {vehicle} a car or sedan, or an SUV, pickup or van?', bodyTaps: ['Car or sedan', 'SUV, pickup or van'],
  noted: 'Thank you. We\u2019ll show the price with your renewal, and nothing is added until you say yes.',
  /* the suggested windscreen cover: the motor-renewals channel's own estimate (25 Dec 2026), by body and age. A camera
     or sensor in the glass, or a European or luxury make, takes the top amount; never less than last year's. */
  amounts: { car: { over10: 3500, mid: 5000, under5: 7500 }, suv: { over10: 5000, mid: 7500, under5: 10000 }, top: 10000 },
  europeanOrLuxury: ['audi', 'bmw', 'mercedes', 'mercedes-benz', 'benz', 'volkswagen', 'vw', 'volvo', 'land', 'range', 'jaguar', 'porsche', 'mini', 'peugeot', 'renault', 'citroen', 'fiat', 'skoda', 'opel', 'lexus', 'infiniti', 'acura', 'alfa', 'maserati', 'bentley', 'genesis'],
  suvModels: ['rav4', 'cr-v', 'crv', 'hr-v', 'hrv', 'prado', 'land cruiser', 'fortuner', 'hilux', 'tacoma', 'navara', 'frontier', 'np300', 'x-trail', 'xtrail', 'qashqai', 'juke', 'kicks', 'pathfinder', 'rush', 'vitara', 'grand vitara', 'jimny', 'tucson', 'santa fe', 'creta', 'sportage', 'sorento', 'seltos', 'cx-3', 'cx-5', 'cx-30', 'cx-9', 'bt-50', 'd-max', 'dmax', 'l200', 'triton', 'pajero', 'outlander', 'asx', 'eclipse cross', 'ranger', 'everest', 'ecosport', 'escape', 'explorer', 'hiace', 'caravan', 'urvan', 'nv200', 'nv350', 'noah', 'voxy', 'probox', 'succeed', 'ad van', 'townace', 'liteace', 'forester', 'outback', 'crosstrek', 'xv', 'terios', 'bego', 'tiguan', 'rogue', 'murano', 'highlander', 'c-hr', 'chr', 'raize', 'yaris cross', 'wingroad', 'hijet', 'carry', 'apv', 'ertiga', 'xl7', 'brv', 'br-v', 'wr-v', 'venue', 'kona', 'soul', 'stonic', 'niro', 'tank', 'jolion', 'haval', 'h6', 'cs35', 'cs55', 'tunland', 'great wall', 'wingle'],
  carModels: ['corolla', 'axio', 'fielder', 'yaris', 'vitz', 'aqua', 'prius', 'camry', 'premio', 'allion', 'belta', 'passo', 'civic', 'fit', 'city', 'jazz', 'grace', 'insight', 'accord', 'sunny', 'tiida', 'almera', 'sentra', 'sylphy', 'versa', 'note', 'march', 'bluebird', 'swift', 'ciaz', 'dzire', 'baleno', 'celerio', 'alto', 'elantra', 'accent', 'i10', 'i20', 'verna', 'rio', 'cerato', 'forte', 'picanto', 'k5', 'mazda2', 'mazda 2', 'mazda3', 'mazda 3', 'demio', 'axela', 'atenza', 'lancer', 'mirage', 'attrage', 'impreza', 'legacy', 'mira', 'cuore', 'sirion', 'wagon r', 'spark', 'aveo', 'cruze', 'malibu', 'figo', 'fiesta', 'focus']
};
/** The chat wording: the code's own, with the Script property GIR_WA_COVER (JSON) laid over it. */
function girWaCover_() {
  var base = JSON.parse(JSON.stringify(GIR_WA_COVER)), over = girJ_(girWaProp_('GIR_WA_COVER'), null);
  if (girWaV2_()) {
    ['comp', 'tp'].forEach(function (k) { Object.keys(GIR_WA_COVER_V2[k]).forEach(function (j) { base[k][j] = GIR_WA_COVER_V2[k][j]; }); });
    base.comp.wsNoneTaps = GIR_WA_V2.WSNONE.slice(); base.comp.wsMoreTaps = GIR_WA_V2.WSMORE_COMP.slice();
    base.tp.wsNoneTaps = GIR_WA_V2.WSNONE.slice(); base.tp.wsMoreTaps = GIR_WA_V2.WSMORE_TP.slice(); base.tp.wsAmounts = GIR_WA_V2.WSAMOUNTS.slice();
  }
  if (over && typeof over === 'object') Object.keys(over).forEach(function (k) {
    if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k] && typeof base[k] === 'object') Object.keys(over[k]).forEach(function (j) { base[k][j] = over[k][j]; });
    else base[k] = over[k];
  });
  return base;
}
function girWaFill_(t, o) { return String(t || '').replace(/\{(\w+)\}/g, function (m, k) { return o[k] !== undefined && o[k] !== '' ? String(o[k]) : m; }); }
/** A vehicle's year, make and model from its label ("2018 Toyota Axio (PDK 1234), ..."). */
function girWaYmm_(x) {
  var m = /^\s*(\d{4})\s+(.+?)\s*(?:\(|,|$)/.exec(String(x.label || '')), year = m ? Number(m[1]) : 0, rest = m ? m[2] : '';
  var make = rest.split(/\s+/)[0] || '';
  return { year: year, make: make.toLowerCase(), model: rest.slice(make.length).trim().toLowerCase(), age: year ? Number(gcmToday_().slice(0, 4)) - year : null };
}
/** car, suv, top (European or luxury), or '' when the model is not in the lists and the client must say. */
function girWaBody_(x, C2) {
  var y = girWaYmm_(x), name = ' ' + y.make + ' ' + y.model + ' ';
  if ((C2.europeanOrLuxury || []).indexOf(y.make) >= 0) return 'top';
  var has = function (list) { return (list || []).some(function (k) { return name.indexOf(' ' + String(k).toLowerCase() + ' ') >= 0; }); };
  if (has(C2.suvModels)) return 'suv';
  if (has(C2.carModels)) return 'car';
  return '';
}
/** The windscreen suggestion for one vehicle, or a question still needed: { ask: 'wsbody'|'wscam' } or { suggested }. */
function girWaWsSuggest_(o, C2, st2) {
  var y = girWaYmm_(o.x); if (!y.year) return { none: 'no year on the record' };
  var body = girWaBody_(o.x, C2) || st2.body || '';
  if (!body) return { ask: 'wsbody' };
  var band = y.age < 5 ? 'under5' : y.age <= 10 ? 'mid' : 'over10', top = Number(C2.amounts.top) || 10000;
  var base = body === 'top' ? top : Number((C2.amounts[body] || {})[band]) || 0;
  if (!base) return { none: 'no amount for this vehicle' };
  if (base < top) {
    if (!st2.cam) return { ask: 'wscam' };
    if (st2.cam === 'yes' || st2.cam === 'unsure' && band === 'under5') base = top;
  }
  var last = Number(o.x.ws) || 0;
  return { suggested: Math.max(base, last), last: last, skip: last > 0 && last >= base };
}
/** Third party vehicles: on third party, or moving to it after the warning. */
function girWaTpd_(o, wa) { return !girWaComp_(o.x) || !!(wa.tp && /accept/i.test(wa.tp.choice) && (wa.tp.vehicles || []).indexOf(o.n) >= 0); }
/** The extras the client asked for, each with its price from the row's "Extras" cell once Guardian General prices it,
 *  e.g. "PDK 1234 windscreen=689; assist=free". No price yet = still being priced. */
function girWaExtras_(st, vehicles, wa) {
  var cell = gcmText_(st.Extras), parts = cell ? cell.split(/[;\n]+/) : [], out = [], s2 = wa.s2 || {};
  var priceOf = function (kind, reg) {
    var hit = parts.map(function (p) { var m = /^\s*(.*?)\s*=\s*(.+?)\s*$/.exec(p); return m ? { k: m[1].toUpperCase().replace(/[^A-Z0-9 ]/g, ''), v: m[2] } : null; })
      .filter(function (e) { return e && e.k.indexOf(kind.toUpperCase()) >= 0 && (!reg || e.k.replace(/[^A-Z0-9]/g, '').indexOf(reg) >= 0 || e.k.replace(kind.toUpperCase(), '').replace(/[^A-Z0-9]/g, '') === ''); })[0];
    if (!hit) return null;
    return /free/i.test(hit.v) ? { free: true, price: 0 } : girNum_(hit.v) > 0 ? { price: girR_(girNum_(hit.v)) } : null;
  };
  Object.keys(s2.ws || {}).forEach(function (n) {
    var w = s2.ws[n]; if (!w || w.ans !== 'yes') return;
    var o = vehicles.filter(function (v) { return String(v.n) === String(n); })[0]; if (!o) return;
    var reg = String(o.x.vehicle || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    out.push({ kind: 'windscreen', n: o.n, label: 'Windscreen, ' + girWhole_(w.amount) + ' cover' + (vehicles.length > 1 ? ' (' + (o.x.vehicle || 'vehicle ' + o.n) + ')' : ''), p: priceOf('windscreen', reg) });
  });
  if (s2.assist === 'yes') out.push({ kind: 'assist', label: 'Motor Assist', p: priceOf('assist', '') });
  return out;
}
/** Whether this year's total is known to include tax: entered on the desk (always with tax), or a notice that states its tax. */
function girWaTaxKnown_(st, v) {
  var prem = girJ_(st.Premium, null), n = girJ_(st.Notice, null) || {};
  return !!(prem && Number(prem.total) > 0) || Number(v.tax || n.tax || 0) > 0;
}
function girWaBase_(st, v) { var prem = girJ_(st.Premium, null); return Number(prem && prem.total) || Number(v.total) || 0; }
/** Words that mean nothing on their own when matching a client's typed answer. */
var GIR_WA_STOP = { the: 1, my: 1, a: 1, an: 1, i: 1, it: 1, one: 1, is: 1, was: 1, and: 1, of: 1, to: 1, for: 1, on: 1, in: 1, vehicle: 1, car: 1, please: 1, ok: 1, would: 1, like: 1, want: 1, we: 1, have: 1, has: 1 };
function girWaWords_(s) { return String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(function (w) { return w && !GIR_WA_STOP[w]; }); }
/** The one option a client's typed words point to, or null: a registration (spaces ignored), or the most words in common. */
function girWaMatch_(said, options) {
  var t = String(said || '').trim(); if (!t) return null;
  var flat = t.toUpperCase().replace(/[^A-Z0-9]/g, ''), words = girWaWords_(t);
  var byReg = options.filter(function (o) { return o.reg && flat.indexOf(o.reg.replace(/[^A-Z0-9]/g, '')) >= 0; });
  if (byReg.length === 1) return byReg[0];
  if (!words.length) return null;
  var scored = options.map(function (o) {
    var mine = girWaWords_([o.tap, o.vehicle || '', (o.also || []).join(' ')].join(' '));
    return { o: o, s: words.filter(function (w) { return mine.indexOf(w) >= 0 || mine.some(function (m) { return m.length > 3 && w.length > 3 && (m.indexOf(w) === 0 || w.indexOf(m) === 0); }); }).length };
  }).filter(function (x) { return x.s > 0; }).sort(function (a, b) { return b.s - a.s; });
  return scored.length && (scored.length === 1 || scored[0].s > scored[1].s) ? scored[0].o : null;
}
/** The client's own agent: the Salesforce account owner while active, else the person who holds the renewal. Cached. */
function girWaAgent_(st) {
  var acct = gcmText_(st.Account), ck = 'gir_agent_' + gcmId15_(acct), dc = CacheService.getScriptCache(), have = dc.get(ck);
  if (have) { try { return JSON.parse(have); } catch (e) {} }
  var out = { name: '', email: '', id: '', via: '' };
  try {
    var a = acct ? gcmQuery_("SELECT OwnerId, Owner.Name, Owner.Email, Owner.IsActive FROM Account WHERE Id = '" + svcSoqlLit_(acct) + "' LIMIT 1")[0] : null;
    if (a && a.Owner && a.Owner.IsActive !== false && a.Owner.Name) out = { name: a.Owner.Name, email: String(a.Owner.Email || '').toLowerCase(), id: a.OwnerId || '', via: 'account owner' };
  } catch (e) {}
  if (!out.name) out = { name: gcmText_(st.Holder) || 'our renewals team', email: String(gcmText_(st['Holder e-mail']) || '').toLowerCase(), id: '', via: 'renewal holder' };
  try { dc.put(ck, JSON.stringify(out), 21600); } catch (e) {}
  return out;
}
/** Vehicles Guardian General will renew on third party only: the row's "TP only" cell, registrations with an optional
 *  premium, e.g. "PCS 1126=3200; PBX 99" (typed on the sheet by the renewal team from Guardian General's notice). */
function girWaTpOnly_(st, vehicles) {
  var cell = gcmText_(st['TP only']); if (!cell) return [];
  var want = {}; cell.split(/[;,\n]+/).forEach(function (p) { var m = /^\s*([A-Z0-9 ]+?)\s*(?:=\s*(?:TT\$)?\s*([\d,.]+))?\s*$/i.exec(p); if (m) want[m[1].toUpperCase().replace(/[^A-Z0-9]/g, '')] = girNum_(m[2] || 0); });
  return vehicles.filter(function (o) { var k = String(o.x.vehicle || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return k && Object.prototype.hasOwnProperty.call(want, k) && girWaComp_(o.x); })
    .map(function (o) { return { o: o, premium: want[String(o.x.vehicle).toUpperCase().replace(/[^A-Z0-9]/g, '')] }; });
}
/** A free-text message (inside the 24-hour window) or a comment, to the contact on HELP 868. */
function girWaText_(ph, text) { return girWaApi_('post', '/contact/phone:' + encodeURIComponent(ph) + '/message', { channelId: GIR_WA.CHANNEL, message: { type: 'text', text: String(text).slice(0, 4000) } }); }
function girWaComment_(ph, text) { return girWaApi_('post', '/contact/phone:' + encodeURIComponent(ph) + '/comment', { text: String(text).slice(0, 4000) }); }
/** The phone this chat may be answered on: the renewal's own mobile, or GIR_WA_TEST in test mode. '' otherwise. */
function girWaChatPhone_(b, v) {
  var ph = girWaPhone_(b.phone || ''), mine = girWaPhone_(v.mobile || ''), test = girWaPhone_(girWaProp_(GIR_WA.TEST_PROP));
  return ph && (ph === mine || ph === test) ? ph : '';
}
function girWaAsk_(st, v, b, key, r) {
  var ask = String(b.ask || '').toLowerCase().trim(), renY = gcmYmd_(st.Renewal), ren = tDmy_(renY), today = gcmToday_();
  var title = '', options = [], extra = {}, wa = girWaState_(st), ph = girWaChatPhone_(b, v), first = girWaFirst_(st);
  var vehicles = (v.items || []).map(function (x, i) { return { n: i + 1, x: x }; }).filter(function (o) { return o.x.kind === 'vehicle'; });
  var vName = function (o) { return girWaVehicle_(o.x) || o.x.label || 'Vehicle ' + o.n; };
  var live = girLive_() && gcmText_(st.Test) !== 'Y';
  var lastNum = function () { var yrs = v.years || [], ly = yrs[yrs.length - 1]; return Number((ly && ly.premium) || v.lastPremium || 0) || 0; };
  /* 30 Dec 2026, 2:12 PM: another subject midway (a claim, a pending case): the place is kept and the desk lets them go
     kindly; back again, the same question, with nothing asked twice */
  if (ask === 'away') {
    var topic = String(b.why || 'other question').replace(/\s+/g, ' ').trim().slice(0, 60);
    wa.away = { topic: topic, at: gcmWhen_(new Date()), from: wa.at || null }; girWaSaveState_(key, st, wa);
    girLog_(key, r, 'WhatsApp: went to another desk for ' + topic + (wa.at ? ' (renewal kept at ' + wa.at.ask + (wa.at.n ? ' ' + wa.at.n : '') + ')' : ''), 'the client', '');
    return { ok: true, sentToChat: false, kept: wa.at || null, note: 'Send: *' + girWaFill_(GIR_WA_V2.AWAY, { first: first }) + '* Then set Route To to the desk for it. Ask nothing more about the renewal until they come back to it; then ask resume.' };
  }
  if (ask === 'resume') {
    /* "Comes back" (approved): where they were, and a tap to carry on; the tap asks the very question they had reached */
    var at0 = wa.at;
    if (!at0 || !at0.ask) return { ok: true, sentToChat: false, note: 'Nothing was open. Ask card.' };
    if (!String(b.ack || '').trim()) {
      var tB = girWaFill_(GIR_WA_V2.BACK, { first: first, step: GIR_WA_V2.STEP[at0.ask] || 'working on your renewal' }), sB = false;
      if (ph && girWaOn_()) { try { girWaApi_('post', '/contact/phone:' + encodeURIComponent(ph) + '/message', { channelId: GIR_WA.CHANNEL, message: { type: 'quick_reply', title: tB, replies: GIR_WA_V2.BACK_TAPS } }); sB = true; } catch (e) {} }
      girLog_(key, r, 'WhatsApp: welcome back, at ' + at0.ask + (at0.n ? ' ' + at0.n : ''), 'the desk', '');
      return { ok: true, ask: 'resume', sentToChat: sB, question: tB, options: [{ tap: GIR_WA_V2.BACK_TAPS[0], also: ['yes', 'carry', 'go', 'ok', 'sure', 'continue'], then: 'Ask resume with ack = carry on.' }, { tap: GIR_WA_V2.BACK_TAPS[1], also: ['speak', 'agent', 'person', 'call'], then: 'Ask handover with why = wants to talk about the renewal.' }],
        note: (sB ? 'The question and its taps are ALREADY in the chat. ' : 'Ask: *' + tB + '* 1. Carry on 2. Speak to my agent. ') + 'Carry on: ask resume with ack = carry on.' };
    }
    delete wa.away; girWaSaveState_(key, st, wa);
    girLog_(key, r, 'WhatsApp: back to the renewal at ' + at0.ask + (at0.n ? ' ' + at0.n : ''), 'the client', '');
    return girWaAsk_(st, v, Object.assign({}, b, { ask: at0.ask, n: at0.n || '', ack: '', said: '' }), key, r);
  }
  if (ask === 'wrong') {
    /* "Our mistake" (approved): the client says we showed them something wrong; sorry once a renewal, then the question again from what we hold */
    var at1 = wa.at, sorry1 = !wa.sorry; if (sorry1) { wa.sorry = gcmWhen_(new Date()); girWaSaveState_(key, st, wa); }
    girLog_(key, r, 'WhatsApp: the client said we got something wrong: ' + String(b.why || '').slice(0, 120), 'the client', '');
    try { if (ph && girWaOn_()) girWaComment_(ph, 'CLIENT SAYS WE GOT IT WRONG · ' + r.client + ' · policy ' + r.policy + ': "' + String(b.why || '').slice(0, 200) + '" {{@user.76280575}}'); } catch (e) {}
    var lineW = girWaFill_(sorry1 ? GIR_WA_V2.MISTAKE : GIR_WA_V2.MISTAKE_AGAIN, { first: first });
    if (!at1 || !at1.ask) return { ok: true, sentToChat: false, note: 'Send: *' + lineW + '* Then give the right answer from Renewal details only, or ask cantanswer if it is not there.' };
    return girWaAsk_(st, v, Object.assign({}, b, { ask: at1.ask, n: at1.n || '', ack: '', said: '', why: '', pre: lineW }), key, r);
  }
  if (ask === 'cantanswer') {
    /* "Can't answer" (approved): it promises a reply from the team, so a person is told every time, and nothing says "now" */
    var qC = String(b.why || b.said || '').replace(/\s+/g, ' ').trim().slice(0, 300), lineC = girWaFill_(GIR_WA_V2.CANT, { first: first }), hC = String(gcmText_(st['Holder e-mail']) || ''), toldC = [];
    if (ph && girWaOn_()) { try { girWaText_(ph, lineC); toldC.push('line'); } catch (e) {} try { girWaComment_(ph, 'QUESTION TO ANSWER · ' + r.client + ' · policy ' + r.policy + ': "' + (qC || '(see the chat)') + '"\nPlease reply to the client in this chat. {{@user.76280575}}'); toldC.push('comment'); } catch (e) {} }
    if (live && /@/.test(hC)) { try { girInternal_(hC, 'A client question to answer on WhatsApp · ' + r.client + ' · ' + r.policy, '<p>' + tEsc_(r.client) + ' asked on WhatsApp: "' + tEsc_(qC || '(see the chat)') + '". The desk did not have the answer and told them one of our team will reply in the chat. Please reply there.</p>'); toldC.push('e-mail'); } catch (e) {} }
    girLog_(key, r, 'WhatsApp: a question the desk could not answer, passed to the team', 'the desk', qC.slice(0, 120) + (toldC.length ? ' · ' + toldC.join(', ') : ''));
    return { ok: true, sentToChat: toldC.indexOf('line') >= 0, told: toldC, note: (toldC.indexOf('line') >= 0 ? 'The line is ALREADY in the chat. ' : 'Send: *' + lineC + '* ') + 'Then wait: do not guess an answer, and do not say when the team will reply.' };
  }
  /* the desk misread a typed answer ("No, something else" on its confirm): sorry, once a renewal, then the same question */
  var sorryLine = '';
  if (String(b.sorry || '').trim() && !wa.sorry) { wa.sorry = gcmWhen_(new Date()); girWaSaveState_(key, st, wa); sorryLine = girWaFill_(GIR_WA_V2.MISREAD, { first: first }); }
  /* 30 Dec 2026: a client the desk cannot follow goes back to the Receptionist (GIR_WA_LOST); off, a person takes it, as before */
  if (ask === 'lost') { if (girSet_('GIR_WA_LOST') === 'on') return girWaLost_(st, v, b, key, r, ph, live); ask = 'handover'; }
  /* THE NEW CHAT (GIR_WA_LOOK = v2): its answers first; anything it does not take goes on as today */
  var V2 = girWaV2_(), v2noted = '', v2ctx = function () { return { st: st, v: v, b: b, ask: ask, wa: wa, key: key, r: r, first: first, today: today, ren: ren, renY: renY, vehicles: vehicles, vName: vName, live: live, ph: ph }; };
  if (V2 || ask === 'incar') {   // the in-the-car check is its own switch (its templates), not the new look's
    var a2 = girWaV2Ack_(v2ctx());
    if (a2 && a2.result) return a2.result;
    if (a2) { b = a2.b; ask = String(b.ask || ask).toLowerCase().trim(); v2noted = a2.noted || ''; }
    wa = girWaState_(st);
  }

  /* ── the acts that are not a question ── */
  if (ask === 'stop') {
    var rem = girJ_(st.Reminders, {}); rem.optout = gcmWhen_(new Date()); girSave_(key, { Reminders: rem });
    girLog_(key, r, 'WhatsApp: the client asked for no more renewal reminders', 'the client', '');
    return { ok: true, sentToChat: false, note: 'Send: *Done, ' + first + '. You will get no more renewal reminders from us. We are still here if you need us; just message.*' };
  }
  if (ask === 'proofin') {
    wa.proof = gcmWhen_(new Date()); girWaSaveState_(key, st, wa);
    girLog_(key, r, 'WhatsApp: proof of payment received in the chat', 'the client', '');
    var hp = String(gcmText_(st['Holder e-mail']) || '');
    if (live && /@/.test(hp)) { try { girInternal_(hp, 'Proof of payment on WhatsApp · ' + r.client + ' · ' + r.policy, '<p>' + tEsc_(r.client) + ' sent proof of payment for policy <b>' + tEsc_(r.policy) + '</b> (renews ' + tEsc_(ren) + ') in the HELP 868 chat. Please check it, record the payment on the renewal desk, and the client gets the receipt on WhatsApp.</p>'); } catch (e) {} }
    return { ok: true, sentToChat: false, note: 'Send: *Thank you, ' + first + '. We have your proof of payment. We will confirm here once it is checked.* Then comment PROOF OF PAYMENT ' + r.policy + ', mentioning Pawan {{@user.76280575}}.' };
  }
  if (ask === 'handover') return girWaHandover_(st, v, b, key, r, ph, live);
  if (ask === 'consent' && b.ack) {
    /* CONSENT to WhatsApp contact (CBTT 5.6.1, 5.6.5), asked before the first reminder, kept with the date */
    var remC = girJ_(st.Reminders, {}), yes = /^\W*(yes|y|ok|sure)/i.test(String(b.ack));
    remC.consent = { yes: yes, at: gcmWhen_(new Date()), how: 'WhatsApp' }; if (!yes) remC.optout = remC.optout || gcmWhen_(new Date());
    girSave_(key, { Reminders: remC }); st.Reminders = JSON.stringify(remC);
    girLog_(key, r, 'WhatsApp consent: ' + (yes ? 'yes, updates and reminders on WhatsApp' : 'no, not on WhatsApp'), 'the client', 'in the chat');
    var stg0 = gcmText_(st.Stage) || 'due', early0 = ['due', 'notice', 'drafted', 'approval'].indexOf(stg0) >= 0;
    if (!yes) {
      var hN = String(gcmText_(st['Holder e-mail']) || '');
      if (live && /@/.test(hN)) { try { girInternal_(hN, 'No WhatsApp: contact by phone or e-mail · ' + r.client + ' · ' + r.policy, '<p>' + tEsc_(r.client) + ' asked not to be contacted on WhatsApp about the renewal of policy <b>' + tEsc_(r.policy) + '</b> (renews ' + tEsc_(ren) + '). Please contact them by phone or e-mail.</p>'); } catch (e) {} }
      return { ok: true, sentToChat: false, note: 'Send: *No problem, ' + first + '. We will not message you here about this renewal. ' + (girFirst_(gcmText_(st.Holder)) || 'Our renewals team') + ' will contact you by phone or e-mail instead.* Then stop.' };
    }
    return { ok: true, sentToChat: false, note: 'Send: *Thank you, ' + first + '.* Then ' + (early0 ? 'ask firstchange.' : 'ask card.') };
  }
  if (ask === 'complaint') {
    /* COMPLAINTS (CBTT 5.7.2, 5.7.3): a named person, an answer in writing, and the Ombudsman named */
    var mgr = (girApprovers_() || [])[0] || {}, mName = mgr.name || 'our branch manager', whyC = String(b.why || b.said || '').replace(/\s+/g, ' ').trim().slice(0, 800);
    girLog_(key, r, 'WhatsApp complaint', 'the client', whyC.slice(0, 200));
    var to = live ? girApprovers_().map(function (a) { return a.email; }).concat([gcmText_(st['Holder e-mail'])]).filter(function (a, i, arr) { return /@/.test(a || '') && arr.indexOf(a) === i; }) : GIR.TEST_TO;
    to.forEach(function (a) { try { girInternal_(a, (live ? '' : '[TEST] ') + 'Complaint on WhatsApp · ' + r.client + ' · ' + r.policy, '<p>' + tEsc_(r.client) + ' raised a complaint on HELP 868 about the renewal of policy <b>' + tEsc_(r.policy) + '</b>:</p><p>' + tEsc_(whyC || '(no words yet: read the chat)') + '</p><p>Please acknowledge and answer them in writing in the chat.</p>'); } catch (e) {} });
    if (ph && girWaOn_()) { try { girWaComment_(ph, 'COMPLAINT · ' + r.client + ' · policy ' + r.policy + '\n' + (whyC || '(see the chat)') + '\nTo: ' + mName); } catch (e) {} }
    return { ok: true, sentToChat: false, note: 'Send: *Thank you for telling us, ' + first + '. I have passed your complaint to ' + mName + ', who will reply to you here in writing. If you are not satisfied with our answer, you can also contact the Office of the Financial Services Ombudsman.* Then send nothing more about it.' };
  }
  if (ask === 'early') {
    /* an answer to the first notice: kept on the renewal for the letter, and the holder told; nothing is decided */
    var remE = girJ_(st.Reminders, {}), whyE = String(b.why || b.said || '').replace(/\s+/g, ' ').trim().slice(0, 600) || 'Nothing has changed.';
    remE.first = Object.assign(remE.first || {}, { answer: whyE, answeredAt: gcmWhen_(new Date()) }); girSave_(key, { Reminders: remE });
    girLog_(key, r, 'First notice answered on WhatsApp: ' + whyE.slice(0, 200), 'the client', '');
    var hE = String(gcmText_(st['Holder e-mail']) || '');
    if (live && /@/.test(hE) && !/^nothing/i.test(whyE)) { try { girInternal_(hE, 'Early change for the renewal letter · ' + r.client + ' · ' + r.policy, '<p>' + tEsc_(r.client) + ' answered the first notice for policy <b>' + tEsc_(r.policy) + '</b> (renews ' + tEsc_(ren) + '):</p><p>' + tEsc_(whyE) + '</p><p>Please allow for it in the letter.</p>'); } catch (e) {} }
    if (V2) return { ok: true, sentToChat: false, note: (/^nothing/i.test(whyE) ? '' : 'Send: *Thank you, ' + first + '. I have noted it for ' + (girFirst_(gcmText_(st.Holder)) || 'our renewals team') + '.* Then ') + 'Ask review (a short, optional look at their policy).' };
    return { ok: true, sentToChat: false, note: /^nothing/i.test(whyE) ? 'Ask cover (step 2: their cover and the extras).' : 'Send: *Thank you, ' + first + '. I have noted it for ' + (girFirst_(gcmText_(st.Holder)) ? girFirst_(gcmText_(st.Holder)) + ' on our renewals team' : 'our renewals team') + '.* Then ask cover (step 2: their cover and the extras).' };
  }
  if (ask === 'xsellyes' || ask === 'xsellno') {
    var off = wa.xsell && wa.xsell.offer ? GIR_WA_ASK.OFFERS[wa.xsell.offer] : null;
    if (!off) return { ok: false, sentToChat: false, note: 'No offer was made in this chat. Thank them and carry on.' };
    wa.xsell.answer = ask === 'xsellyes' ? 'yes' : 'no'; wa.xsell.at2 = gcmWhen_(new Date()); girWaSaveState_(key, st, wa);
    girLog_(key, r, 'WhatsApp cross-sell (' + off.line + '): ' + (ask === 'xsellyes' ? 'wants a quote' : 'not now'), 'the client', '');
    if (ask === 'xsellno') return { ok: true, sentToChat: false, note: 'Send: *No problem, ' + first + '. Thank you again for renewing with us.* Make no other offer.' };
    var opp = girWaOpp_(st, r, off, live);
    return girWaHandover_(st, v, { why: 'Wants a ' + off.line.toLowerCase() + ' quote (offered after the motor renewal was paid). ' + (opp.id ? 'Opportunity ' + opp.id + '.' : opp.note), said: b.said || '' }, key, r, ph, live);
  }

  /* ── STEP 2's answers (25 Dec 2026): each tap is kept, then the next step 2 question goes in the same call ── */
  var noted2 = [String(b.pre || ''), sorryLine, v2noted].filter(String).join(' '), addChange = '';
  if (['windscreen', 'wsbody', 'wscam', 'assist'].indexOf(ask) >= 0 && b.ack) {
    var C2a = girWaCover_(); wa.s2 = wa.s2 || {}; wa.s2.ws = wa.s2.ws || {};
    var ackA = String(b.ack).toLowerCase(), oA = vehicles.filter(function (o) { return String(o.n) === String(b.n); })[0];
    if (ask !== 'assist' && !oA) return { ok: false, sentToChat: false, note: 'No such vehicle. Ask cover.' };
    if (ask === 'assist') {
      wa.s2.assist = /yes|check/.test(ackA) ? 'yes' : 'no';
      girLog_(key, r, 'WhatsApp extra: Motor Assist: ' + (wa.s2.assist === 'yes' ? 'check and price it' : 'not this year'), 'the client', '');
      if (wa.s2.assist === 'yes') { noted2 = C2a.noted; addChange = 'Wants Motor Assist: check whether they qualify, and any cost'; }
    } else {
      var wsA = wa.s2.ws[oA.n] = wa.s2.ws[oA.n] || {};
      if (ask === 'wsbody') wsA.body = /suv|pickup|van/.test(ackA) ? 'suv' : 'car';
      else if (ask === 'wscam') wsA.cam = /sure|know/.test(ackA) ? 'unsure' : /^\W*(yes|y)\b/.test(ackA) ? 'yes' : 'no';
      else {
        var amtA = /amount\s*:?\s*\$?\s*([\d,]+)/.exec(ackA), sgA = girWaWsSuggest_(oA, C2a, wsA);
        wsA.ans = amtA || /^\W*(yes|price|get)/.test(ackA) ? 'yes' : /keep/.test(ackA) ? 'keep' : 'no';
        if (wsA.ans === 'yes') wsA.amount = amtA ? girNum_(amtA[1]) : (sgA.suggested || 0);
        if (wsA.ans === 'yes' && !(wsA.amount > 0)) { delete wsA.ans; delete wsA.amount; } /* no amount yet: step 2 offers it again */
        else if (wsA.ans === 'yes') { noted2 = C2a.noted; addChange = 'Wants windscreen cover of ' + girWhole_(wsA.amount) + ' for ' + vName(oA) + ': to be priced'; }
        girLog_(key, r, 'WhatsApp extra: windscreen for ' + vName(oA) + ': ' + (wsA.ans === 'yes' ? girWhole_(wsA.amount) + ', to be priced' : wsA.ans === 'keep' ? 'keeps ' + girWhole_(oA.x.ws) : 'not this year'), 'the client', '');
      }
    }
    if (noted2 && wa.s2.noted) noted2 = ''; /* "nothing is added until you say yes" is said once a renewal */
    else if (noted2) wa.s2.noted = true;
    girWaSaveState_(key, st, wa); ask = 'cover'; b = Object.assign({}, b, { ack: '', said: '', n: '' });
  }
  if (ask === 'cert' && b.ack) {
    /* step 6: how they want the certificate, kept on their answer */
    var howC = /here|send|copy|whatsapp/i.test(String(b.ack)) ? 'copy' : /deliver/i.test(String(b.ack)) ? 'deliver' : 'collect';
    var ansC = girJ_(st['Client answer'], null) || {}; ansC.delivery = { how: howC, where: String(b.why || '').slice(0, 200) };
    girSave_(key, { 'Client answer': ansC }); st['Client answer'] = JSON.stringify(ansC);
    girLog_(key, r, 'WhatsApp: certificate ' + (howC === 'copy' ? 'sent in the chat' : howC === 'deliver' ? 'delivered' : 'collected at the branch'), 'the client', '');
    return { ok: true, sentToChat: false, note: (howC === 'deliver' ? 'Ask *What is the full address, street and town?* then ask cert again with ack = deliver and why = the address. ' : howC === 'collect' && !b.why ? 'Ask which office (show the offices); then ask cert again with ack = collect and why = the office. ' : '') + 'Then the permit check (PERMIT in the instruction).' };
  }
  if (ask === 'paylater' && b.ack) {
    var dayL = /2|two/.test(String(b.ack)) ? girAddWorking_(today, 2) : girNextWorking_(today);
    wa.payLater = { on: dayL, at: gcmWhen_(new Date()) }; girWaSaveState_(key, st, wa);
    girLog_(key, r, 'WhatsApp: will pay later, reminder on ' + tDmy_(dayL), 'the client', '');
    return { ok: true, sentToChat: false, note: 'Send: *That\u2019s fine, ' + first + '. We\u2019ll remind you here on ' + tDmy_(dayL) + '.*' };
  }
  if (ask === 'paidonline' && b.ack) {
    /* "were they successful getting the payment in right? And once they say yes, then we liaise with Guardian General,
       not producing the receipt because they should have it on record" (25 Dec 2026). Their yes is not a confirmed
       payment: Paid stays empty, so the receipt and certificate wait for the team; the payment chase gives way to one
       task to confirm it with Guardian General, so the renewal stays in sight. */
    var yesP = /^\W*(yes|y|paid|done)/i.test(String(b.ack));
    if (/later/i.test(String(b.ack))) return { ok: true, sentToChat: false, note: 'Ask paylater.' };
    if (!yesP) {
      girLog_(key, r, 'WhatsApp: online payment ' + (/unsure|sure|know/i.test(String(b.ack)) ? 'not sure it went through' : 'did not go through'), 'the client', '');
      return { ok: true, sentToChat: false, note: 'Ask payhelp.' };
    }
    if (gcmText_(st.Paid)) return { ok: true, sentToChat: false, note: 'Send: *Thank you, ' + first + '. Your payment is already recorded.*' };
    wa.paidSaid = { at: gcmWhen_(new Date()), on: today, how: 'online' }; girWaSaveState_(key, st, wa);
    var remP = girJ_(st.Reminders, {}), ptid2 = '';
    if (!remP.pay) {
      try {
        if (live && tSfOn_()) {
          var pown2 = girUserId_(gcmText_(st['Holder e-mail']));
          var ptk2 = { Subject: 'Confirm online payment with Guardian General: ' + r.client + ' · renewal ' + girMdy_(r.ren) + ' Policy # ' + r.policy,
            WhatId: r.trans[0] || undefined, ActivityDate: girNextWorking_(today), Priority: 'High', Status: 'Not Started', Task_Type__c: 'Renewa/PDl/Bill',
            Description: r.client + ' said on WhatsApp on ' + tDmy_(today) + ' that their MyGG Online payment went through. No receipt was asked for. Confirm it with Guardian General, then record the payment on the renewal desk: the client then gets the receipt and the certificate.' };
          if (pown2) ptk2.OwnerId = pown2;
          if (!ptk2.WhatId) delete ptk2.WhatId;
          ptid2 = String(gblSfwSave_('post', '/sobjects/Task', ptk2).res.id || '');
        }
      } catch (e) {}
      remP = girJ_(st.Reminders, {}); remP.pay = { at: gcmWhen_(new Date()), task: ptid2, said: 'online' }; girSave_(key, { Reminders: remP }); st.Reminders = JSON.stringify(remP);
    }
    girLog_(key, r, 'WhatsApp: client says the online payment went through; to confirm with Guardian General', 'the client', live ? (ptid2 ? 'task ' + ptid2 : 'no task made') : 'TEST: would create the confirm task');
    /* 30 Dec 2026 (GIR_PAY_CONFIRM): the desk asks Guardian General itself, and reads their answer */
    try { girPayConfirmAsk_(st, r, today); } catch (eA) { girLog_(key, r, 'payment confirmation not asked', 'the desk', String(eA && eA.message ? eA.message : eA).slice(0, 160)); }
    return { ok: true, sentToChat: false, note: 'Send: *Wonderful, thank you! You don\u2019t need to send a receipt. We\u2019ll confirm it with Guardian General and message you here.* Then comment PAID ONLINE, TO CONFIRM ' + r.policy + ', mentioning Pawan {{@user.76280575}}. Then ask cert.' };
  }
  /* ── STEP 2, YOUR COVER (25 Dec 2026): the next question not yet asked, in the Doc's order ── */
  if (ask === 'card' && !b.ack && !String(b.said || '').trim() && !(wa.s2 && wa.s2.done) && girJ_(st.Reminders, {}).consent && !(girWaTpOnly_(st, vehicles).length && !wa.tp)) ask = 'cover';
  if (ask === 'cover' || ask === 'addons') {
    var C2 = girWaCover_(); wa.s2 = wa.s2 || {}; wa.s2.ws = wa.s2.ws || {};
    var s2 = wa.s2, compV = vehicles.filter(function (o) { return !girWaTpd_(o, wa); }), tpV = vehicles.filter(function (o) { return girWaTpd_(o, wa); });
    var nextWs = null, nextKind = '';
    var needV = V2 ? compV.filter(function (o) { return !(s2.vals || {})[o.n]; }) : (s2.val ? [] : compV);
    if (needV.length) { ask = 'valcheck'; b = Object.assign({}, b, { n: String(needV[0].n) }); }
    else if (tpV.length && !s2.tp) ask = 'tpcover';
    else {
      vehicles.some(function (o) {
        var w = s2.ws[o.n] = s2.ws[o.n] || {}; if (w.ans) return false;
        var sg = girWaWsSuggest_(o, C2, w);
        if (sg.none || sg.skip) { w.ans = 'skip'; w.why = sg.none || 'already has the suggested amount or more'; return false; }
        nextWs = o; nextKind = sg.ask || 'wsoffer'; return true;
      });
      if (nextWs) { ask = nextKind; b = Object.assign({}, b, { n: String(nextWs.n) }); }
      else if (!s2.assist && vehicles.length && !V2) ask = 'assistq';
      else {
        /* Motor Assist (30 Dec 2026): included on every vehicle up to 3 tons and asked for in the quote; heavier ones go to the team. Never "free". */
        if (V2 && !s2.assist && vehicles.length) {
          var heavyV = vehicles.filter(function (o) { return !girWaAssistOk_(o); });
          s2.assist = heavyV.length === vehicles.length ? 'team' : 'included'; s2.assistTeam = heavyV.map(function (o) { return o.n; });
          noted2 = (noted2 ? noted2 + '\n\n' : '') + (s2.assist === 'included' ? GIR_WA_V2.ASSIST : '');
          if (heavyV.length) addChange = (addChange ? addChange + '; ' : '') + 'Motor Assist to check (over 3 tons): ' + heavyV.map(vName).join(', ');
        }
        s2.done = gcmWhen_(new Date()); girWaSaveState_(key, st, wa);
        try { girCrmsQuote_(st, r, v, wa); } catch (eQ) { girLog_(key, r, 'quote request to CRMS failed', 'the desk', String(eQ && eQ.message ? eQ.message : eQ).slice(0, 160)); }
        var priced = girWaBase_(st, v) > 0 && ['sent', 'changes'].indexOf(gcmText_(st.Stage) || 'due') >= 0;
        if (priced) ask = 'card';
        else return { ok: true, sentToChat: false, options: [], note: (addChange ? 'Add to changes: ' + addChange + '. ' : '') + 'Send: *' + (noted2 ? noted2 + ' ' : 'Thank you, ' + first + '. ') + 'We\u2019ll send your price here by ' + tDmy_(gcmAddDays_(renY, -girLetterBy_())) + '.*' };
      }
    }
    girWaSaveState_(key, st, wa);
  }

  /* ── the questions ── */
  if (ask === 'card') {
    var flagged = girWaTpOnly_(st, vehicles);
    if (b.ack) {
      wa.tp = { choice: String(b.ack).slice(0, 40), at: gcmWhen_(new Date()), vehicles: flagged.map(function (f) { return f.o.n; }) }; girWaSaveState_(key, st, wa);
      girLog_(key, r, 'WhatsApp: third party only, the client chose ' + String(b.ack).slice(0, 40) + ' for ' + flagged.map(function (f) { return vName(f.o); }).join('; '), 'the client', 'in writing, in the chat');
      if (/accept/i.test(String(b.ack)) && ph && girWaOn_()) {
        try { girWaText_(ph, '✅ *Confirmed in writing, ' + first + '*\n' + flagged.map(function (f) { return vName(f.o) + ' renews on *third party cover only* from ' + ren + (f.premium ? ', premium ' + girMoney_(f.premium) : '') + '. Third party covers damage to others, not to your own vehicle.'; }).join('\n') + '\nYou chose this on ' + tDmy_(today) + '. Keep this message for your records.\n\n' + GIR_WA.UNDER); } catch (e) {}
      }
      if (!(wa.s2 && wa.s2.done)) return { ok: true, sentToChat: false, note: 'Ask cover.' };
    } else if (flagged.length && !wa.tp) { ask = 'tponly'; }
    var remK = girJ_(st.Reminders, {});
    if (!remK.consent && !b.ack) ask = 'consent';
  }
  var q2 = V2 || ask === 'incar' ? girWaV2Q_(Object.assign(v2ctx(), { ask: ask, b: b, wa: wa })) : null;
  if (q2 && q2.result) return q2.result;
  if (q2) { title = q2.title; options = q2.options; extra = q2.extra || {}; }
  else if (ask === 'tponly') {
    var fl = girWaTpOnly_(st, vehicles);
    if (!fl.length) return { ok: true, sentToChat: false, note: 'No vehicle is marked third party only. Ask card.' };
    title = fl.map(function (f) { return 'Guardian General has advised that your *' + vName(f.o) + '* can renew on *third party cover only* from ' + ren + '. Third party covers damage to others, not to your own vehicle.' + (f.premium ? ' Your premium would be *' + girMoney_(f.premium) + '*.' : ''); }).join('\n\n') + '\n\n*What would you like to do?*';
    options = GIR_WA_ASK.TPONLY.map(function (t, i) { return { tap: t, also: [['accept', 'ok', 'fine', 'yes', 'third'], ['options', 'other', 'comprehensive', 'why', 'ask'], ['speak', 'agent', 'call', 'person', 'talk']][i],
      then: ['Note tp = ' + fl.map(function (f) { return f.o.n; }).join(',') + ' for Renewal answer, then ask card with ack = Accept third party (it confirms the change in writing).', 'Ask handover with why = asking about options other than third party only; also ask card with ack = Ask about options.', 'Ask card with ack = Speak to my agent, then ask handover.'][i] }; });
    extra = { vehicles: fl.map(function (f) { return { n: f.o.n, vehicle: vName(f.o), premium: f.premium || '' }; }) };
  } else if (ask === 'card') {
    /* STEP 3, YOUR PRICE: last year, this year, each extra, and one total, tax included. A total not known to include
       tax goes to the team first; an extra not yet priced never holds up the renewal price. */
    var base = girWaBase_(st, v), last = lastNum(), agent = girWaAgent_(st), exs = girWaExtras_(st, vehicles, wa);
    if (base > 0 && !girWaTaxKnown_(st, v)) {
      var hT = String(gcmText_(st['Holder e-mail']) || '');
      girLog_(key, r, 'WhatsApp: price held back, the total is not known to include tax', 'the desk', girMoney_(base));
      if (live && /@/.test(hT)) { try { girInternal_(hT, 'Check the tax before the client sees the price · ' + r.client + ' · ' + r.policy, '<p>The renewal total for ' + tEsc_(r.client) + ', policy <b>' + tEsc_(r.policy) + '</b>, is ' + tEsc_(girMoney_(base)) + ', but Guardian General\'s notice states no tax. Please confirm the total with tax and enter it on the renewal desk; the client then gets their price and the way to pay.</p>'); } catch (e) {} }
      return { ok: true, sentToChat: false, held: 'tax', note: 'Send: *Thank you, ' + first + '. Our team is confirming your final total and will message you here shortly.* Then comment PRICE HELD: CONFIRM TAX ' + r.policy + ', mentioning Pawan {{@user.76280575}}.' };
    }
    /* the premium check (GIR_PREM_CHECK): held for the team when it does not line up; repriced when the client chose another value */
    var pck = base > 0 ? girPremCheck_(st, v, wa, vehicles, last) : {};
    if (pck.hold) {
      var hP = String(gcmText_(st['Holder e-mail']) || '');
      girLog_(key, r, 'WhatsApp: price held back for the team: ' + pck.hold, 'the desk', girMoney_(base));
      if (live && /@/.test(hP)) { try { girInternal_(hP, 'Check the premium before the client sees it · ' + r.client + ' · ' + r.policy, '<p>The renewal premium for ' + tEsc_(r.client) + ', policy <b>' + tEsc_(r.policy) + '</b>, was not shown to the client: ' + tEsc_(pck.hold) + '. Please check it and enter the right total, tax included, on the renewal desk.</p>'); } catch (e) {} }
      return { ok: true, sentToChat: false, held: 'premium', why: pck.hold, note: 'Send: *Thank you, ' + first + '. Our team is confirming your final total and will message you here shortly.* Then comment PRICE HELD: ' + pck.hold + ' ' + r.policy + ', mentioning Pawan {{@user.76280575}}.' };
    }
    if (pck.repriced) base = 0;   // Guardian General prices the value the client chose; last year's paid still shows
    var pricedSum = exs.reduce(function (a, e) { return a + (e.p && e.p.price || 0); }, 0), late = exs.filter(function (e) { return !e.p; });
    var covers = vehicles.map(function (o) { return girWaTpd_(o, wa) ? 'Third party' : 'Comprehensive'; }).filter(function (c, i, a) { return a.indexOf(c) === i; });
    title = [first + ', your renewal is ready.', '']
      .concat(vehicles.map(function (o) { return 'Vehicle: ' + vName(o); }))
      .concat(['Cover: ' + (covers.join(' and ') || 'Motor').toLowerCase().replace(/^./, function (c) { return c.toUpperCase(); }), 'Last year: ' + girWaLastPaid_(v),
        'This year: ' + (base > 0 ? girMoney_(base) : 'Guardian General is confirming it; we will tell you here')])
      .concat(exs.map(function (e) { return e.label + ': ' + (e.p ? (e.p.free ? 'free' : girMoney_(e.p.price)) : 'being priced'); }))
      .concat(base > 0 ? ['*Total to pay: ' + girMoney_(base + pricedSum) + ', tax included*'] : [])
      .concat(late.length ? ['We are still pricing ' + (late.length === 1 ? 'your extra' : 'your extras') + ' and will message you here; it is not in the total yet.'] : [])
      .concat(['', 'It renews on ' + ren + '. Nothing renews without your yes.', '', GIR_WA.UNDER]).join('\n');
    if (V2) {
      var s2c = wa.s2 || {};
      title = ['*Here it is, ' + first + '. Your renewal is ready.*', '', 'Please take a moment to check it.', '']
        .concat(vehicles.map(function (o) { return '🚗 ' + vName(o); }))
        .concat(vehicles.map(function (o) { return girWaTpd_(o, wa) ? '🛡️ Third party' : '🛡️ Comprehensive, value ' + girWhole_((s2c.vals || {})[o.n] || o.x.value); }).filter(function (c, i, a) { return a.indexOf(c) === i; }))
        .concat(['📅 Renews ' + ren, ''])
        .concat(pck.repriced ? (last ? ['Last year you paid: ' + girMoney_(last)] : []).concat(['Guardian General will confirm this year\u2019s premium for the value you chose, and we\u2019ll send it here.'])
          : ['Premium: ' + (base > 0 ? girMoney_(base) : 'Guardian General is confirming it') + (last ? ' (last year ' + girMoney_(last) + ')' : '')])
        .concat(exs.map(function (e) { return (e.kind === 'windscreen' ? '🪟 ' : '') + e.label + ': ' + (e.p ? (e.p.free ? 'included' : girMoney_(e.p.price)) : 'being priced'); }))
        .concat(s2c.assist === 'included' ? ['🛟 Motor Assist: included'] : [])
        .concat(base > 0 ? ['*Total to pay: ' + girMoney_(base + pricedSum) + ', tax included*'] : [])
        .concat(late.length ? ['We are still pricing ' + (late.length === 1 ? 'your extra' : 'your extras') + ' and will message you here.'] : [])
        .concat(['', 'Nothing renews without your yes.', '', GIR_WA.UNDER]).join('\n');
    }
    options = (V2 ? GIR_WA_V2.CARD : GIR_WA_ASK.CARD).map(function (t, i) { return { tap: t, also: [['renew', 'yes', 'same', 'as', 'is', 'go', 'ahead'], ['change', 'changed', 'cover', 'different', 'cheaper', 'lower', 'something'], ['speak', 'call', 'talk', 'someone', 'person', 'agent']][i],
      then: [base > 0 ? 'Ask pay (it comes straight after the yes).' : 'Follow YES.', 'Ask lower.', 'Ask handover.'][i] }; });
    extra = { total: base > 0 ? String(girR_(base + pricedSum)) : '', extrasBeingPriced: String(late.length), agent: agent.name };
  } else if (ask === 'valcheck') {
    var C2v = girWaCover_(), comp = vehicles.filter(function (o) { return !girWaTpd_(o, wa); }), one = comp.filter(function (o) { return String(o.n) === String(b.n); })[0] || comp[0];
    if (!one) { wa.s2 = wa.s2 || {}; wa.s2.val = true; girWaSaveState_(key, st, wa); return { ok: true, sentToChat: false, options: [], note: 'No comprehensive vehicle to value. Ask cover.' }; }
    var left = comp.length - comp.indexOf(one) - 1;
    if (!left) { wa.s2 = wa.s2 || {}; wa.s2.val = true; girWaSaveState_(key, st, wa); }
    title = [girWaFill_(C2v.comp.cover, { first: first, vehicle: vName(one) }), '', girWaFill_(C2v.comp.value, { value: girWhole_(one.x.value) })].join('\n');
    var nxt = left > 0 ? 'Then ask valcheck with n = ' + comp[comp.indexOf(one) + 1].n + '.' : 'Then ask cover.';
    options = [{ tap: C2v.comp.valueTaps[0], n: one.n, value: one.x.value, also: ['keep', 'fine', 'ok', 'good', 'same', 'agree', 'yes', 'right'], then: 'values gets ' + one.n + '=' + one.x.value + '. ' + nxt },
      { tap: C2v.comp.valueTaps[1], n: one.n, also: ['update', 'change', 'different', 'higher', 'lower', 'more', 'less'], then: 'Ask *What value would you like, in TT$?*; values gets ' + one.n + '=<their figure>. More than 20% from last year\'s: Guardian General will need a valuation; we arrange it. ' + nxt },
      { tap: C2v.comp.valueTaps[2], n: one.n, also: ['sure', 'dont', 'know', 'maybe'], then: 'values gets ' + one.n + '=' + one.x.value + ' for now; add to changes: not sure of the value of ' + vName(one) + ', our team to advise. ' + nxt }];
    extra = { n: one.n, vehicle: vName(one), proposedValue: String(one.x.value), lastYearValue: String(one.x.lastValue || one.x.value), left: String(left) };
  } else if (ask === 'tpcover' || ask === 'limits') {
    var C2t = girWaCover_(), tpv = vehicles.filter(function (o) { return girWaTpd_(o, wa); });
    if (!tpv.length) return { ok: true, sentToChat: false, note: 'No vehicle on third party. Ask cover.' };
    wa.s2 = wa.s2 || {}; wa.s2.tp = true; girWaSaveState_(key, st, wa);
    if (ask === 'tpcover') {
      var names = tpv.map(vName), cv = girWaFill_(C2t.tp.cover, { first: first, vehicle: names.join(' and ') });
      if (names.length > 1) cv = cv.replace(' is on third party cover', ' are on third party cover');
      title = cv;
      options = C2t.tp.coverTaps.map(function (t, i) { return { tap: t, also: [['understand', 'ok', 'fine', 'got', 'yes'], ['limits', 'limit', 'how', 'much', 'see'], ['more', 'cover', 'comprehensive', 'upgrade', 'ask']][i],
        then: ['Ask cover.', 'Ask limits.', 'Ask handover with why = wants to ask about more cover than third party.'][i] }; });
    } else {
      var own = gcmText_(st['TP limits']);
      title = (own ? own : C2t.tp.limits + '\n' + C2t.tp.limitsStandard);
      options = C2t.tp.limitsTaps.map(function (t, i) { return { tap: t, also: [['understand', 'ok', 'fine', 'got', 'yes'], ['more', 'cover', 'comprehensive', 'upgrade', 'ask']][i],
        then: ['Ask cover.', 'Ask handover with why = wants to ask about more cover than third party.'][i] }; });
    }
  } else if (['wsbody', 'wscam', 'wsoffer', 'wsmore', 'wsamount'].indexOf(ask) >= 0) {
    var C2w = girWaCover_(), ow = vehicles.filter(function (o) { return String(o.n) === String(b.n); })[0];
    if (!ow) return { ok: true, sentToChat: false, note: 'No such vehicle. Ask cover.' };
    wa.s2 = wa.s2 || {}; wa.s2.ws = wa.s2.ws || {};
    var w2 = wa.s2.ws[ow.n] = wa.s2.ws[ow.n] || {}, tpw = girWaTpd_(ow, wa), set = tpw ? C2w.tp : C2w.comp, sg2 = girWaWsSuggest_(ow, C2w, w2);
    var ack2 = function (a) { return 'Ask ' + (ask === 'wsbody' ? 'wsbody' : ask === 'wscam' ? 'wscam' : 'windscreen') + ' with n = ' + ow.n + ' and ack = ' + a + '.'; };
    if (ask === 'wsbody') {
      title = girWaFill_(C2w.body, { vehicle: vName(ow) });
      options = C2w.bodyTaps.map(function (t, i) { return { tap: t, n: ow.n, also: [['car', 'sedan', 'hatchback', 'small'], ['suv', 'pickup', 'van', 'jeep', 'truck']][i], then: ack2(i ? 'suv' : 'car') }; });
    } else if (ask === 'wscam') {
      title = C2w.camera;
      options = C2w.cameraTaps.map(function (t, i) { return { tap: t, n: ow.n, also: [['yes', 'camera', 'sensor', 'has'], ['no', 'none', 'nothing'], ['sure', 'dont', 'know', 'maybe']][i], then: ack2(['yes', 'no', 'unsure'][i]) }; });
    } else if (ask === 'wsoffer' || ask === 'wsmore') {
      if (!sg2.suggested) return { ok: true, sentToChat: false, note: 'Ask cover.' };
      var have = Number(ow.x.ws) > 0, fill = { first: first, vehicle: vName(ow), amount: girWhole_(ow.x.ws), suggested: girWhole_(sg2.suggested) };
      var txt = ask === 'wsmore' ? set.wsMore : have ? set.wsHave : set.wsNone, taps = ask === 'wsmore' ? set.wsMoreTaps : have ? set.wsHaveTaps : set.wsNoneTaps;
      title = girWaFill_(txt, fill);
      options = taps.map(function (t) {
        var low = t.toLowerCase();
        var yesT = /yes|get my price|price it/.test(low);
        return { tap: t, n: ow.n, suggested: sg2.suggested, also: yesT ? ['yes', 'price', 'get', 'sure', 'add'] : /more/.test(low) ? ['more', 'tell', 'what', 'how'] : /keep/.test(low) ? ['keep', 'have', 'same', 'enough'] : /another|pick/.test(low) ? ['another', 'pick', 'different', 'smaller', 'less', 'amount'] : ['no', 'not', 'year', 'thanks', 'skip'],
          then: yesT ? ack2('yes') : /more/.test(low) ? 'Ask wsmore with n = ' + ow.n + '.' : /keep/.test(low) ? ack2('keep') : /another|pick/.test(low) ? 'Ask wsamount with n = ' + ow.n + '.' : ack2('no') };
      });
      extra = { n: ow.n, vehicle: vName(ow), suggested: String(sg2.suggested), current: String(Number(ow.x.ws) || 0) };
    } else {
      var floor = Number(ow.x.ws) || 0, amts = (set.wsAmounts || C2w.tp.wsAmounts).filter(function (a) { return a >= floor; });
      title = V2 ? '🔢 *Which amount suits you best?*' : 'Which amount would you like us to price?';
      options = amts.map(function (a) { return { tap: girWhole_(a), n: ow.n, amount: a, also: [String(a), String(a / 1000) + 'k'], then: ack2('amount ' + a) }; });
      options.push({ tap: 'Not this year', n: ow.n, also: ['no', 'not', 'year'], then: ack2('no') });
    }
  } else if (ask === 'assistq') {
    var C2m = girWaCover_(), anyTp = vehicles.length && vehicles.every(function (o) { return girWaTpd_(o, wa); });
    title = anyTp ? C2m.tp.assist : C2m.comp.assist;
    options = C2m.assistTaps.map(function (t, i) { return { tap: t, also: [['yes', 'check', 'sure', 'add', 'please'], ['no', 'not', 'year', 'thanks']][i], then: 'Ask assist with ack = ' + (i ? 'no' : 'yes') + '.' }; });
  } else if (GIR_WA_ASK.VEHICLE[ask]) {
    var all = vehicles.filter(function (o) { return ask !== 'value' || girWaComp_(o.x); });
    if (!all.length) return { ok: true, sentToChat: false, options: [], note: 'No vehicle on this renewal fits. Ask *Which vehicle is it?* and put its registration in changes.' };
    var seen = {};
    options = all.map(function (o) {
      var reg = String(o.x.vehicle || '').trim().toUpperCase(), name = vName(o), tap = (reg || (o.n + '. ' + name)).slice(0, 20);
      if (seen[tap]) tap = (o.n + '. ' + tap).slice(0, 20);
      seen[tap] = 1;
      return { n: o.n, tap: tap, vehicle: name, reg: reg, renews: ren, then: ask === 'sold' ? 'sold gets ' + o.n + '; then ask when.' : ask === 'tp' ? 'tp gets ' + o.n + '.' : ask === 'value' ? 'Ask valcheck with n = ' + o.n + '.' : 'Ask the lender, or the date the loan was paid off.' };
    });
    if (options.length > GIR_WA_ASK.MAX)
      return { ok: true, sentToChat: false, question: GIR_WA_ASK.VEHICLE[ask], options: options, note: 'Too many vehicles for taps. Ask *' + GIR_WA_ASK.VEHICLE[ask] + '* with each vehicle as a numbered option, and Not listed.' };
    if (options.length === 1) {
      var o1 = options[0];
      title = '*Is it your ' + o1.vehicle + '?*\nIt renews on ' + ren + '.';
      options = [{ n: o1.n, tap: '✅ Yes, that one', vehicle: o1.vehicle, reg: o1.reg, also: ['yes', 'that', 'it'], then: o1.then }, { n: 0, tap: 'Another vehicle', vehicle: '', also: ['another', 'other', 'different', 'no', 'not'], then: 'Ask *What is its registration?* and put it in changes.' }];
    } else {
      options.push({ n: 0, tap: GIR_WA_ASK.NOT_LISTED, vehicle: '', then: 'Ask *What is its registration?* and put it in changes.', also: ['other', 'another', 'not', 'listed', 'new'] });
      title = ['*' + GIR_WA_ASK.VEHICLE[ask] + '*', ''].concat(options.filter(function (o) { return o.n; }).map(function (o) { return '🚗 ' + o.vehicle + ' · renews ' + o.renews; })).concat(['', 'Tap its registration below.']).join('\n');
    }
  } else if (ask === 'when') {
    var m = /^(\d{4})-(\d{2})/.exec(today), y = Number(m[1]), mo = Number(m[2]), lm = mo === 1 ? 12 : mo - 1, ly = mo === 1 ? y - 1 : y;
    title = '*When did it go?*';
    options = [{ tap: '📅 ' + GIR_MONTHS[mo - 1], soldWhen: GIR_MONTHS[mo - 1] + ' ' + y, also: ['this', 'month', 'recently', 'week', 'today', 'yesterday'] },
      { tap: '📅 ' + GIR_MONTHS[lm - 1], soldWhen: GIR_MONTHS[lm - 1] + ' ' + ly, also: ['last', 'month'] },
      { tap: '📅 Earlier', soldWhen: '', then: 'Ask *Which month and year?*', also: ['earlier', 'before', 'ago', 'year'] }];
    options.forEach(function (o) { if (!o.then) o.then = 'soldWhen = ' + o.soldWhen + '. Then send: *Please return its certificate to us, so we can pass it to Guardian General.*'; });
    options[2].then += ' Then send: *Please return its certificate to us, so we can pass it to Guardian General.*';
  } else if (ask === 'paywhen') {
    var tom = girNextWorking_(today), fri = today;
    do { fri = gcmAddDays_(fri, 1); } while (gcmDow_(fri) !== 5);
    if (!girWorking_(fri)) fri = girPrevWorking_(fri);
    var before = renY ? girPrevWorking_(renY) : '';
    title = '*By when would you like to pay?*' + (renY ? '\nYour cover renews on ' + ren + ', so please pay before then.' : '');
    options = [{ tap: '📅 Tomorrow', day: tom, also: ['tomorrow'] }];
    if (fri > tom) options.push({ tap: '📅 By Friday', day: fri, also: ['friday', 'week'] });
    if (before && before > options[options.length - 1].day) options.push({ tap: ('📅 By ' + tDmy_(before).replace(/ \d{4}$/, '')).slice(0, 20), day: before, also: ['before', 'renewal', 'later'] });
    options.forEach(function (o) { o.then = 'payWhen = ' + o.day + '.'; });
  } else if (ask === 'pay') {
    /* STEP 4, PAY: online first, the fastest way, straight to Guardian General */
    var tot4 = girWaBase_(st, v) + girWaExtras_(st, vehicles, wa).reduce(function (a, e) { return a + (e.p && e.p.price || 0); }, 0), known4 = tot4 > 0 && girWaTaxKnown_(st, v);
    title = known4 ? ['Thank you, ' + first + '! The fastest way to pay is online, straight to Guardian General.', '', 'Policy number: ' + (v.policy || gcmText_(st.Policy)), 'Amount: ' + girMoney_(tot4), '',
        'Choose Trinidad and Tobago, then *Make a Custom Payment*, then motor. Have your email open, because a code goes there.'].join('\n')
      : 'Once Guardian General confirms the premium, how would you like to pay?\nOnline is the fastest: we send the link with your confirmed premium.';
    options = GIR_WA_ASK.PAY.map(function (t, i) { return { tap: t, also: [['online', 'now', 'mygg', 'link', 'fastest', 'website'], ['other', 'another', 'transfer', 'branch', 'cheque', 'card', 'cash'], ['speak', 'agent', 'call', 'person', 'help']][i],
      then: [known4 ? 'Note pay = online. Send: *Here is Guardian General\u2019s payment page: ' + GIR.PAY.ONLINE + '* Then call Renewal answer. Then ask paidonline.' : 'Note pay = online. No paywhen: the link comes with the confirmed premium. Then call Renewal answer.', 'Ask payother.', 'Ask handover with why = wants to talk about paying.'][i] }; });
    extra = { amount: known4 ? String(girR_(tot4)) : '', link: known4 ? GIR.PAY.ONLINE : '' };
  } else if (ask === 'payhelp') {
    /* "If they need help twice, the chat goes to a person." */
    wa.help = (wa.help || 0) + 1; girWaSaveState_(key, st, wa);
    if (wa.help >= 2) { girLog_(key, r, 'WhatsApp: needed help paying online twice, handed to a person', 'the desk', ''); return { ok: true, sentToChat: false, handover: true, note: 'Ask handover with why = needed help paying online twice.' }; }
    var pol = v.policy || gcmText_(st.Policy), ag = girWaAgent_(st);
    title = 'No problem, let\u2019s sort it out. What happened?';
    options = GIR_WA_ASK.HELP.map(function (t, i) { return { tap: t, also: [['code', 'otp', 'email'], ['policy', 'find', 'number'], ['card', 'declined', 'bank'], ['page', 'open', 'load', 'site', 'website'], ['another', 'other', 'way', 'transfer', 'branch'], ['call', 'phone', 'speak', 'person']][i],
      then: ['Send: *Please check your junk mail. If it isn\u2019t there, we\u2019ll check the email on your policy and message you here.* Then comment PAYMENT CODE NOT RECEIVED ' + r.policy + ', mentioning Pawan {{@user.76280575}}. When they come back, ask paidonline.',
        'Send: *Your policy number is ' + pol + '. Please choose Trinidad and Tobago, then Make a Custom Payment, then motor.* When they come back, ask paidonline.',
        'Send: *Your bank may have stopped it. Before you try again, check with the bank that nothing was taken. You can also pay another way.* When they come back, ask paidonline.',
        'Send: *Please try once more, or choose another way to pay.* and the link again: ' + GIR.PAY.ONLINE + ' When they come back, ask paidonline.',
        'Ask payother.',
        'Send: *' + girFirst_(ag.name) + ' will call you. Is morning or afternoon better?*; ask slot; then ask handover with why = wants a call about paying, and the slot.'][i] }; });
  } else if (ask === 'paylater') {
    title = 'That\u2019s fine. When should we remind you? Your cover ends on ' + ren + ' if it isn\u2019t renewed.';
    options = GIR_WA_ASK.LATER.map(function (t, i) { return { tap: t, also: [['tomorrow'], ['2', 'two', 'days'], ['speak', 'agent', 'call', 'person']][i], then: ['Ask paylater with ack = tomorrow.', 'Ask paylater with ack = 2 days.', 'Ask handover with why = wants to talk about paying.'][i] }; });
  } else if (GIR_WA_ASK.FIXED[ask]) {
    var f = GIR_WA_ASK.FIXED[ask], al = GIR_WA_ASK.ALSO[ask] || [], th = GIR_WA_ASK.THEN[ask] || [];
    title = f[0].split('\n').map(function (l, i) { return i === 0 ? '*' + l + '*' : l; }).join('\n');   // bold never spans a line in WhatsApp
    options = f[1].map(function (t, i) { return { tap: t, also: al[i] || [], then: th[i] || '' }; });
    if (ask === 'payother') {
      var bank = girWaProp_('GIR_BANK_DETAILS');
      options[0].then = (bank ? 'Send the bank details exactly as given here, with the reference: ' + bank.replace(/\s*\n\s*/g, ' / ') + ' · Reference: ' + gcmText_(st.Policy) + '. ' : 'Say our team will send the bank details here. ') + options[0].then;
      title += '\n_Card by phone means we call you. No one types a card number in the chat._';
    }
    if (ask === 'lower' && !vehicles.some(function (o) { return girWaComp_(o.x) && !(wa.tp && /accept/i.test(wa.tp.choice) && (wa.tp.vehicles || []).indexOf(o.n) >= 0); }))
      options = options.filter(function (o) { return ['Raise my excess', 'Update value', 'Third party only'].indexOf(o.tap) < 0; });   // third party: no own-damage excess, no value, already third party
    if (ask === 'proof') { options[0].then = 'Wait for the photo or PDF, then ask proofin.'; options[1].then = 'Send: *No problem. Send it here whenever you are ready.* When it comes, ask proofin.'; }
  } else if (ask === 'xsell') {
    var paid = !!gcmText_(st.Paid), stg = gcmText_(st.Stage);
    if (girWaProp_('GIR_WA_XSELL') !== 'on') return { ok: true, sentToChat: false, note: 'The offer is switched off. Thank them and stop.' };
    if (!paid || ['approved', 'instructed', 'confirmed', 'delivered', 'done', 'renewed'].indexOf(stg) < 0) return { ok: true, sentToChat: false, note: 'Not yet renewed and paid: make no offer. Thank them and stop.' };
    if (wa.xsell) return { ok: true, sentToChat: false, note: 'An offer was already made on this renewal. Make no other. Thank them and stop.' };
    var pick = girWaGap_(st, v);
    if (!pick) { wa.xsell = { offer: '', at: gcmWhen_(new Date()) }; girWaSaveState_(key, st, wa); return { ok: true, sentToChat: false, note: 'No gap to offer. Send: *Thank you, ' + first + '. We are glad to have you with us for another year.*' }; }
    wa.xsell = { offer: pick, at: gcmWhen_(new Date()) }; girWaSaveState_(key, st, wa);
    girLog_(key, r, 'WhatsApp cross-sell offered: ' + GIR_WA_ASK.OFFERS[pick].line, 'the desk', pick);
    title = '*' + GIR_WA_ASK.OFFERS[pick].q + '*';
    options = GIR_WA_ASK.XSELL.map(function (t, i) { return { tap: t, also: [['yes', 'quote', 'sure', 'interested', 'ok'], ['no', 'not', 'later', 'thanks']][i], then: ['Ask xsellyes.', 'Ask xsellno.'][i] }; });
    extra = { offer: pick, line: GIR_WA_ASK.OFFERS[pick].line };
  } else return { ok: false, sentToChat: false, note: 'Unknown ask: ' + ask + '.' };

  /* ── they typed instead of tapping ── */
  wa.miss = wa.miss || {};
  var again = false;
  if (!String(b.said || '').trim() && wa.miss[ask]) { wa.miss[ask] = 0; girWaSaveState_(key, st, wa); }   // a fresh ask starts its count again
  if (String(b.said || '').trim()) {
    var hit = girWaMatch_(b.said, options);
    if (hit) {
      wa.miss[ask] = 0; girWaSaveState_(key, st, wa);
      var mean = GIR_WA_ASK.MEAN[ask] && hit.vehicle ? GIR_WA_ASK.MEAN[ask] + ' your ' + hit.vehicle : '*' + hit.tap.replace(/^[^A-Za-z0-9]+/, '') + '*';
      var cq = 'Just to confirm, ' + mean + '?', sentC = false;
      if (ph && girWaOn_()) { try { girWaApi_('post', '/contact/phone:' + encodeURIComponent(ph) + '/message', { channelId: GIR_WA.CHANNEL, message: { type: 'quick_reply', title: cq, replies: GIR_WA_ASK.CONFIRM } }); sentC = true; } catch (e) {} }
      girLog_(key, r, 'WhatsApp: typed "' + String(b.said).slice(0, 60) + '" read as ' + hit.tap + ' (' + ask + '), confirming', 'the desk', '');
      return Object.assign({ ok: true, ask: ask, sentToChat: sentC, pending: hit, options: options, question: cq,
        note: (sentC ? 'A confirm question is in the chat. ' : 'Ask: *' + cq + '* 1. Yes, that\'s right 2. No, something else. ') + 'Yes → take pending as their tap and follow its then. No → ask ' + ask + ' again without said' + (V2 ? ', with sorry = 1' : '') + '.' }, extra);
    }
    wa.miss[ask] = (wa.miss[ask] || 0) + 1; girWaSaveState_(key, st, wa);
    if (wa.miss[ask] >= 2) {
      girLog_(key, r, 'WhatsApp: two typed answers not understood (' + ask + '), handed to a person', 'the desk', String(b.said).slice(0, 80));
      if (girSet_('GIR_WA_LOST') === 'on') return girWaLost_(st, v, Object.assign({}, b, { said: b.said }), key, r, ph, live);   // "Didn't follow" (approved), after the one short question with taps
      return { ok: true, ask: ask, sentToChat: false, handover: true, note: 'Two answers in their own words were not clear. Ask handover with why = could not tell what they meant at ' + ask + ', and said = their words.' };
    }
    again = true;
    title = title.split('\n').filter(function (l) { return /^\*/.test(l); }).slice(-1)[0] || title.split('\n')[0];
    title += '\nPlease tap one of these:';
  }

  if (noted2 && !again) title = noted2 + '\n\n' + title;
  if (V2 && !again) title = girWaV2Head_(ask) + title;   // the step's label, the progress bar with the vehicle, "n of 6"
  var replies = options.map(function (o) { return o.tap; }), sent = false, why = '';
  if (!girWaOn_()) why = 'WhatsApp is off (GIR_WA)';
  else if (!ph) why = 'this chat is not the renewal\'s own number';
  else {
    try {
      /* the same question with the same words to the same number inside 45 seconds is sent once (a double fire from
         the desk); a changed question, like the card after a third party choice, still goes */
      var hsh = 0; for (var hi = 0; hi < title.length; hi++) hsh = (hsh * 31 + title.charCodeAt(hi)) | 0;
      var dk = 'gir_ask_' + ph + '_' + ask + '_' + (b.n || '') + (again ? '_again' : '') + '_' + hsh, dc = CacheService.getScriptCache();
      if (dc.get(dk)) sent = true;
      else {
        girWaApi_('post', '/contact/phone:' + encodeURIComponent(ph) + '/message', { channelId: GIR_WA.CHANNEL, message: { type: 'quick_reply', title: title.slice(0, 1000), replies: replies } });
        dc.put(dk, '1', 45); sent = true;
      }
    } catch (e) { why = String(e && e.message ? e.message : e).slice(0, 160); }
  }
  girLog_(key, r, 'WhatsApp: asked ' + ask + (again ? ' again (typed: ' + String(b.said).slice(0, 60) + ')' : '') + (sent ? ', as taps' : ', not sent: ' + why), 'the desk', '');
  /* the place in the renewal (30 Dec 2026): the last question put to them, kept through a trip to another desk */
  if (['handover', 'complaint', 'stop', 'xsell', 'resume'].indexOf(ask) < 0) { var waP = girWaState_(girState_()[key] || st); waP.at = { ask: ask, n: String(b.n || ''), at: gcmWhen_(new Date()) }; girWaSaveState_(key, girState_()[key] || st, waP); }
  return Object.assign({ ok: true, ask: ask, sentToChat: sent, options: options, question: title,
    note: (addChange ? 'Add to changes: ' + addChange + '. ' : '') + (sent ? 'The question and its taps are ALREADY in the chat. ' + (again ? 'If they asked something, answer it in one short line, then ' : '') + 'wait for the tap.'
               : 'Ask this with its options numbered: ' + replies.join(', ') + '.') + ' Their tap is the option with that tap: follow its then.' }, extra);
}
/** HANDOVER (research 3): the client's own agent takes the chat, with the facts in front of them, so the client never repeats
 *  themselves. In test mode nothing is assigned and nobody is e-mailed: the comment says who it would go to. */
function girWaHandover_(st, v, b, key, r, ph, live) {
  var agent = girWaAgent_(st), first = girWaFirst_(st), total = Number(v.total) || 0;
  var veh = (v.items || []).filter(function (x) { return x.kind === 'vehicle'; }).map(function (x) { return (girWaVehicle_(x) || x.label) + (girWaComp_(x) ? ' (insured ' + girWhole_(x.lastValue || x.value) + ', proposed ' + girWhole_(x.value) + ')' : ' (third party)'); });
  var why = String(b.why || '').trim() || 'Asked to speak to someone.';
  var note = ['HANDOVER' + (live ? '' : ' (TEST: would go to ' + agent.name + (agent.email ? ', ' + agent.email : '') + ')') + ' · ' + r.client + ' · policy ' + r.policy + ' · renews ' + tDmy_(r.ren),
    'Vehicles: ' + (veh.join('; ') || 'none on file'), 'Last year paid: ' + girWaLastPaid_(v) + ' · This year: ' + (total ? girMoney_(total) : 'not confirmed yet'),
    'Why: ' + why + (b.said ? ' · Their words: "' + String(b.said).slice(0, 300) + '"' : ''), 'Agent: ' + agent.name + ' (' + agent.via + ')'].join('\n');
  var done = [];
  if (ph && girWaOn_()) {
    try { girWaComment_(ph, note); done.push('comment'); } catch (e) {}
    if (live && agent.email) { try { girWaApi_('post', '/contact/phone:' + encodeURIComponent(ph) + '/conversation/assignee', { assignee: agent.email }); done.push('assigned'); } catch (e2) {} }
  }
  if (live && /@/.test(agent.email)) { try { girInternal_(agent.email, 'WhatsApp: ' + r.client + ' would like to speak to you · ' + r.policy, '<p>' + tEsc_(note).replace(/\n/g, '<br>') + '</p><p>The chat is on HELP 868 in respond.io' + (done.indexOf('assigned') >= 0 ? ', assigned to you' : '') + '.</p>'); done.push('e-mailed'); } catch (e3) {} }
  var ans = girJ_(st['Client answer'], null);
  if (!ans || !ans.decision) { try { girTakeAnswer_(st, { decision: 'question', comment: 'Asked on WhatsApp to speak to someone: ' + why }, first + ' (WhatsApp)', 'on WhatsApp'); done.push('recorded'); } catch (e4) {} }
  girLog_(key, r, 'WhatsApp handover to ' + agent.name + (live ? '' : ' (test)'), 'the desk', why.slice(0, 160) + (done.length ? ' · ' + done.join(', ') : ''));
  return { ok: true, sentToChat: false, handover: true, agent: agent.name, done: done.join(', '),
    note: 'Send: *Thank you, ' + first + '. ' + girFirst_(agent.name) + ' will reply here shortly.* Then send nothing more: a person has the chat.' + (done.indexOf('comment') < 0 ? ' Add the comment: ' + note.replace(/\n/g, ' · ') + ', mentioning Pawan {{@user.76280575}}.' : '') };
}
/** THE ONE OFFER (19 Dec 2026, "only after the client has renewed and payment is confirmed, never before"): a life event in
 *  this renewal first (a new address, a new driver), then the household's first gap in Salesforce: no home cover, a lapsed
 *  Guardian Life policy, no life cover, no health cover. Read only. '' when there is nothing to offer or it cannot tell. */
function girWaGap_(st, v) {
  var ans = girJ_(st['Client answer'], null) || {}, said = [ans.comment, ans.changes].concat((ans.notes || [])).join(' ').toLowerCase();
  if (/new address|moved|address/.test(said)) return 'newhome';
  if (/driver/.test(said) && /under 25|under 2 years|young/.test(said)) return 'driver';
  var acct = gcmText_(st.Account); if (!acct) return '';
  try {
    var lit = svcSoqlLit_(acct);
    var homes = gcmQuery_("SELECT Id FROM Risk_Details__c WHERE Client_Portfolio_Look_Up__r.Account__c = '" + lit + "' AND RecordType.Name = 'Property' LIMIT 1");
    if (!homes.length) return 'home';
    var pols = gcmQuery_("SELECT RecordType.DeveloperName, RecordType.Name, Policy_Status_Description_R__c, Policy_Status_Description__c FROM CLIENT_PORTFOLIO__c WHERE Account__c = '" + lit + "' LIMIT 200");
    var st0 = function (p) { return String(p.Policy_Status_Description_R__c || p.Policy_Status_Description__c || '').toLowerCase(); };
    var kind = function (p) { return String((p.RecordType && (p.RecordType.DeveloperName || p.RecordType.Name)) || '').toUpperCase(); };
    var life = pols.filter(function (p) { return /LIFE/.test(kind(p)) && !/GROUP/.test(kind(p)); }), health = pols.filter(function (p) { return /HEALTH/.test(kind(p)) && !/GROUP/.test(kind(p)); });
    if (life.some(function (p) { return /laps/.test(st0(p)); }) && !life.some(function (p) { return /in force|inforce|active|premium paying/.test(st0(p)); })) return 'lapsed';
    if (!life.length) return 'life';
    if (!health.length) return 'health';
  } catch (e) { return ''; }
  return '';
}
/** The Opportunity for a "Get a quote" on the offer: live only (test mode says what it would create). */
function girWaOpp_(st, r, off, live) {
  var agent = girWaAgent_(st), vals = girJ_(girWaProp_('GIR_XSELL_VALUES'), null) || GIR_WA_ASK.VALUE, amount = Number(vals[off.line]) || 0;
  var body = { Name: ('OPP ' + off.line + ' - ' + r.client + ' (Motor Desk, after the motor renewal)').slice(0, 120), StageName: girWaProp_('GIR_XSELL_STAGE') || (typeof MQ !== 'undefined' && MQ.OPP_STAGE) || 'Prospecting',
    CloseDate: gcmAddDays_(gcmToday_(), 30), Amount: amount, Type: 'New Business', LeadSource: 'Existing Client', AccountId: gcmText_(st.Account) || undefined,
    OwnerId: agent.id || undefined, NextStep: ('Call ' + girFirst_(r.client) + ': asked for a ' + off.line.toLowerCase() + ' quote on WhatsApp').slice(0, 255),
    Description: ('Asked on WhatsApp (HELP 868, Motor Desk) for a ' + off.line.toLowerCase() + ' quote, offered once the motor renewal of policy ' + r.policy + ' was paid. Offer: "' + off.q + '"').slice(0, 31000) };
  Object.keys(body).forEach(function (k) { if (body[k] === undefined) delete body[k]; });
  if (!live || !tSfOn_()) { girLog_(r.key, r, 'would create an Opportunity (test mode)', 'the desk', body.Name + ' · TT$' + amount); return { id: '', note: 'Opportunity not created (test mode): ' + body.Name + ', TT$' + amount + '.' }; }
  try { var res = tSfSend_('post', '/sobjects/Opportunity', body); girLog_(r.key, r, 'Opportunity created', 'the desk', String(res.id || '')); return { id: String(res.id || ''), note: '' }; }
  catch (e) {
    ['LeadSource', 'Type', 'OwnerId'].forEach(function (k) { delete body[k]; });
    try { var res2 = tSfSend_('post', '/sobjects/Opportunity', body); return { id: String(res2.id || ''), note: '' }; }
    catch (e2) { girLog_(r.key, r, 'Opportunity not created', 'the desk', String(e2 && e2.message ? e2.message : e2).slice(0, 160)); return { id: '', note: 'Opportunity not created: ' + String(e2 && e2.message ? e2.message : e2).slice(0, 120) + '.' }; }
  }
}
function girWa_(b) {
  var key = String(b.key || '').trim(), sig = String(b.sig || '').trim();
  if (!key || key === '-' || sig !== girRateSig_(key)) return { ok: false, route: 'unknown', said: 'Thank you. A member of our team will message you here shortly.' };
  var st = girState_()[key];
  if (!st) return { ok: false, route: 'unknown', said: 'Thank you. A member of our team will message you here shortly.' };
  var v = girJ_(st['Client view'], null) || {}, wa = girWaState_(st), act = String(b.act || ''), r = { key: key, policy: gcmText_(st.Policy), client: gcmText_(st.Client), ren: gcmYmd_(st.Renewal) };
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, route: 'unknown', said: 'Sorry, we are busy for a moment. A member of our team will message you here shortly.' };
  try {
    /* THE MOTOR DESK ASSISTANT'S CALLS (5 Dec 2026). The workflow's web-request step cannot read an Apps Script reply
       (it does not follow Google's redirect), so the assistant, which can, holds the renewal conversation itself. */
    if (act === 'brief') { girLog_(key, r, 'WhatsApp: the assistant opened the renewal' + (b.tap ? ' (' + b.tap + ')' : ''), 'the desk', ''); return girWaBrief_(st, key); }
    if (act === 'ai') {
      var items0 = v.items || [], byN = function (list) { var out = {}; String(list || '').split(/[^0-9]+/).filter(String).forEach(function (n) { var x = items0[Number(n) - 1]; if (x) out[x.id] = true; }); return out; };
      var dec = String(b.decision || '').toLowerCase(), vals0 = {}, tpIds = byN(b.tp), cov0 = {};
      String(b.values || '').split(/[;\n]+|,\s*(?=\d+\s*[=:])/).forEach(function (pair) { var m = /^\s*(\d+)\s*[=:]\s*(?:TT\$)?\s*([\d,.]+)/i.exec(pair); if (m) { var x = items0[Number(m[1]) - 1], n0 = girNum_(m[2]); if (x && n0 > 0) vals0[x.id] = n0; } });
      Object.keys(tpIds).forEach(function (id) { cov0[id] = 'tp'; });
      var ph = String(b.pay || '').toLowerCase(), pay0 = null;
      if (/online|mygg/.test(ph)) pay0 = { how: 'online' };
      else if (/card|phone/.test(ph)) pay0 = { how: 'card', slot: /after/i.test(String(b.slot || '')) ? 'afternoon' : 'morning' };
      else if (/cash/.test(ph)) pay0 = b.day && b.address ? { how: 'cash', day: b.day, slot: /after/i.test(String(b.slot || '')) ? 'afternoon' : 'morning', address: b.address } : null;
      else if (/cheque|check|collect/.test(ph)) pay0 = b.day && b.address ? { how: 'cheque', day: b.day, slot: /after/i.test(String(b.slot || '')) ? 'afternoon' : 'morning', address: b.address } : null;
      else if (/person|office|branch|location/.test(ph)) pay0 = { how: 'location', any: true };
      /* 19 Dec 2026: a bank transfer is not one of the desk's ways to pay, so it is noted for the team, who send the
         branch's transfer details; collection is the cheque collected (its day comes from paywhen, its slot from slot). */
      if (!pay0 && /transfer|bank/.test(ph)) pay0 = { how: 'transfer' };
      var payWhenNote = String(b.payWhen || '').trim() && !(pay0 && pay0.how === 'cheque') ? 'Will pay ' + (pay0 ? girPayWords_(pay0) : 'as chosen') + ' by ' + (/^\d{4}-\d{2}-\d{2}$/.test(String(b.payWhen).trim()) ? tDmy_(String(b.payWhen).trim()) : String(b.payWhen).trim().slice(0, 40)) + '.' : '';
      var soldNames = String(b.sold || '').split(/[^0-9]+/).filter(String).map(function (n) { var x = items0[Number(n) - 1]; return x ? girWaVehicle_(x) || x.label : ''; }).filter(String);
      var soldNote = soldNames.length ? 'Sold or no longer theirs: ' + soldNames.join('; ') + (String(b.soldWhen || '').trim() ? ' (' + String(b.soldWhen).trim().slice(0, 40) + ')' : '') + '.' : '';
      var notes = [soldNote, String(b.changes || '').trim(), String(b.comment || '').trim(), payWhenNote,
 /cheque|check|collect/.test(ph) && !pay0 ? 'Would like to pay by cheque, collected: please book the collection.' : '', b.when ? 'Best time to call: ' + b.when + '.' : ''].filter(String).join(' ');
      if (dec === 'notrenewing') { dec = 'changes'; notes = 'NOT RENEWING. ' + (notes || 'Did not say why.'); }
      if (dec === 'call') dec = 'question';
      if (['approve', 'changes', 'question'].indexOf(dec) < 0) return { ok: false, said: 'Please choose approve, changes, call or notrenewing.' };
      if (dec === 'question' && notes.length < 3) notes = 'Please call me (asked on WhatsApp).';
      var res0 = girTakeAnswer_(st, { decision: dec, values: vals0, off: byN(b.sold), cover: cov0, pay: pay0 ? pay0 : (dec === 'approve' && /cheque|check|collect/.test(ph) ? { how: 'location', any: true } : null),
        delivery: b.delivery ? { how: b.delivery, where: b.where || '' } : null, comment: notes }, girWaFirst_(st) + ' (WhatsApp)', 'on WhatsApp');
      if (!res0.ok) return { ok: false, said: res0.error || 'Not taken.' };
      var stNow = girState_()[key] || st, stage0 = gcmText_(stNow.Stage);
      return { ok: true, outcome: stage0 === 'approved' || stage0 === 'instructed' ? 'sent to Guardian General' : stage0 === 'changes' ? 'with the team to review' : 'call requested',
        said: res0.said || 'Thank you. It is noted.' };
    }
    if (act === 'tap') {
      var tap = String(b.tap || '').trim().toLowerCase().replace(/^[^a-z]+/, ''), route = 'unknown';
      if (/^yes|^renew as is/.test(tap)) route = /fleet/.test(tap) ? 'fleet' : 'yes';
      else if (/^something|^changes|^change cover/.test(tap)) route = 'changes';
      else if (/^please call|^speak to/.test(tap)) route = 'call';
      else if (/^see my renewal|^renew now|^review my renewal/.test(tap)) route = 'card';
      else if (/^nothing has changed/.test(tap)) route = 'first';
      else if (/^excellent|^good/.test(tap)) route = 'rate';
      else if (/^thank you$|^thanks$/.test(tap)) route = 'thanks';
      else if (/^lower/.test(tap)) route = 'ratelow';
      wa = { tap: tap, at: gcmWhen_(new Date()), i: 0, values: {} };
      girWaSaveState_(key, st, wa);
      try { girTeamReply_(st, r, girWaPhone_(b.phone || ''), b.tap || ''); } catch (eR) {}
      girLog_(key, r, 'WhatsApp tap: ' + (b.tap || ''), 'the client', '');
      var q = girWaQuestion_(v, wa);
      return { ok: true, route: route, n: q.n, many: Number(q.n) > 1 ? 'yes' : 'no' };
    }
    if (act === 'ask') return girWaAsk_(st, v, b, key, r);
    if (act === 'pawan') {
      /* Pawan's tap on a collection (30 Dec 2026): logged on the renewal. It records Paid only while GIR_PAWAN_COUNTS
         reads on; off (the safer choice until the branch manager says), a person records Paid. */
      var pt = String(b.tap || '').toLowerCase(), okP = /delivered|collected|done/.test(pt);
      girLog_(key, r, 'Pawan: collection ' + (okP ? 'done' : 'not done yet'), 'Pawan', String(b.receipt || b.tap || '').slice(0, 80));
      if (okP && girSet_('GIR_PAWAN_COUNTS') === 'on' && girLive_() && !gcmText_(st.Paid)) girSave_(key, { Paid: gcmWhen_(new Date()) + ' · Pawan · collected' + (b.receipt ? ' · receipt ' + String(b.receipt).slice(0, 40) : '') });
      return { ok: true, said: okP ? 'Thank you, Pawan. Noted.' + (girSet_('GIR_PAWAN_COUNTS') === 'on' ? '' : ' The team records the payment.') : 'Thank you, Pawan. Noted.' };
    }
    if (act === 'next') return Object.assign({ ok: true }, girWaQuestion_(v, wa));
    if (act === 'val' || act === 'all') {
      var comp = (v.items || []).filter(girWaComp_), i = wa.i || 0, said = '';
      if (act === 'all') { wa.i = comp.length; said = 'Thank you. We have used the proposed value for every comprehensive vehicle.'; }
      else if (i < comp.length) {
        var x = comp[i], c = String(b.choice || '').trim(), n = girNum_(c);
        var val = /^use/i.test(c) ? x.value : /^keep/i.test(c) ? (x.lastValue || x.value) : n;
        if (!(val > 0)) return { ok: true, done: 'no', said: 'Please type the value in TT$, for example 75000.', again: 'yes' };
        wa.values = wa.values || {}; wa.values[x.id] = val; wa.i = i + 1;
        var far = x.lastValue && Math.abs(val - x.lastValue) / x.lastValue > 0.2;
        said = (far ? 'Noted: ' + girWhole_(val) + '. That is more than 20% from last year\'s value, so Guardian General will need a valuation; we will call you about it.' : 'Noted: ' + girWhole_(val) + '.');
        if (far) wa.valuation = (wa.valuation || []).concat([girWaVehicle_(x)]);
      }
      girWaSaveState_(key, st, wa);
      return Object.assign({ ok: true, said: said, again: 'no' }, girWaQuestion_(v, wa));
    }
    if (act === 'answer') {
      var decision = String(b.decision || 'approve'), pay = null, how = String(b.how || '').toLowerCase();
      if (decision === 'approve') {
        if (/online/.test(how)) pay = { how: 'online' };
        else if (/card/.test(how)) pay = { how: 'card', slot: /after/i.test(String(b.slot || '')) ? 'afternoon' : 'morning' };
        else pay = { how: 'location', any: true };
      }
      var comment = decision === 'question' ? 'Please call me (tapped on WhatsApp).' : String(b.comment || '').trim();
      if (wa.valuation && wa.valuation.length) comment = (comment ? comment + ' ' : '') + 'Valuation needed (more than 20% from last year): ' + wa.valuation.join('; ') + '.';
      var res = girTakeAnswer_(st, { decision: decision === 'approve' && Object.keys(wa.values || {}).some(function (id) { var it = (v.items || []).filter(function (x) { return x.id === id; })[0]; return it && Math.abs(wa.values[id] - it.value) >= 1; }) ? 'changes' : decision,
        values: wa.values || {}, pay: pay, comment: comment }, girWaFirst_(st) + ' (WhatsApp)', 'on WhatsApp');
      wa.done = gcmWhen_(new Date()); girWaSaveState_(key, girState_()[key] || st, wa);
      return { ok: !!res.ok, said: res.ok ? res.said.replace(/ When Guardian General confirms it, we will send you the link to pay online\./, ' When Guardian General confirms the premium, we will tell you here and send the link to pay online.') : 'Thank you. ' + (res.error || '') + ' A member of our team will message you here shortly.' };
    }
    if (act === 'rate') {
      /* the Motor Desk sends a lower rating's follow-up as "Okay | It took too long; Nobody kept me informed | their words" */
      var parts = String(b.pick || '').split('|'), pick = String(parts[0] || '').trim().toLowerCase();
      var whyP = String(parts[1] || b.why || '').trim(), commentP = String(parts.slice(2).join('|') || b.comment || '').trim();
      var stars = /^excellent/.test(pick) ? 5 : /^good/.test(pick) ? 4 : /^okay/.test(pick) ? 3 : /^very/.test(pick) ? 1 : /^poor/.test(pick) ? 2 : Math.round(Number(b.stars));
      if (!(stars >= 1 && stars <= 5)) return { ok: false, said: 'Thank you. A member of our team will message you here shortly.' };
      var rr = girRateTake_({ key: key, sig: sig, stars: stars, comment: commentP, why: whyP });
      return { ok: !!rr.ok, said: rr.ok ? rr.said : 'Thank you. A member of our team will message you here shortly.' };
    }
    if (act === 'done') {
      /* End of a WhatsApp answer: clear Renewal Tap to - so the next tap (even the same button) starts the flow again.
         respond.io refuses a flow that writes the field it is triggered by, so the desk writes it. */
      var ph = girWaPhone_(b.phone || '');
      if (!ph || !girWaOn_()) return { ok: false };
      try { girWaApi_('post', '/contact/create_or_update/' + encodeURIComponent('phone:' + ph), { custom_fields: [{ name: 'rrb_renewal_tap', value: '-' }] }); return { ok: true }; }
      catch (e) { girLog_(key, r, 'WhatsApp tap not cleared', 'the desk', String(e && e.message ? e.message : e).slice(0, 200)); return { ok: false }; }
    }
    return { ok: false, route: 'unknown', said: 'Thank you. A member of our team will message you here shortly.' };
  } finally { try { lock.releaseLock(); } catch (e) {} }
}

/* ══ THE NEW CHAT AND WHAT HAPPENS BEHIND IT (30 Dec 2026) ═══════════════════════════════════════════════════════════
   The motor-renewals channel's list, on the branch manager's "All right. So go ahead and build it in" (30 Dec, 1:34 PM),
   built SWITCHED OFF: every piece below is behind a Script property that is off (or at today's figure) until he says go
   live. Nothing here is live on its own. The chat models are the motor-renewals channel's two respond.io test drafts
   ("Motor renewal — comprehensive / third party, new look"); the words are theirs.
   ONE PLACE FOR THE SETTINGS: GIR_SET. Each Script property, if set, replaces its default; a default is today's behaviour. */
var GIR_SET = {
  GIR_WA_LOOK: 'v1',          // 'v2': the new look (progress bar, vehicle icon, warmer words), the policy review, the value step, one payment list, print / deliver / collect
  GIR_WA_AVERAGE: 'off',      // 'on': the partial repair (average) example in "Why value matters", only once Guardian General confirms it
  GIR_WA_LOST: 'off',         // 'on': a client the desk cannot follow gets a friendly line and goes back to the Receptionist (a second time: a person)
  GIR_WA_INVITE: 'off',       // 'on': rrb_motor_renewal_review brings a client back to their price (also needs it in GIR_WA_NEW)
  GIR_CRMS_AUTO: 'off',       // 'test': the test inbox, marked TEST; 'crms-test': CRMS itself with TESTING in the subject, support@ and sales support
                              // copied (29 Dec 2026); 'on': to CRMS once the desk is live (girGoLive)
  GIR_CRMS_READ: 'off',       // 'test' or 'on': CRMS's reply is read, matched by policy number, and the price kept (Salesforce written only when live)
  GIR_PAWAN: 'off',           // 'on': a cash or cheque collection goes on Pawan's Salesforce calendar with the amount, and he is told on respond.io
  GIR_PAWAN_PHONE: '',        // Pawan's own WhatsApp, for the Delivered tap (no number is guessed)
  GIR_PAWAN_COUNTS: 'off',    // 'on': Pawan's Collected tap records Paid. Off (30 Dec 2026, the safer choice): it is logged, a person records Paid
  GIR_PAY_FIRST: 'off',       // 'on': the certificate is delivered only after Paid is recorded, on a later visit than the collection
  GIR_PAY_CONFIRM: 'off',     // an online payment the client says went through: the desk asks Guardian General itself and reads the answer.
                              // 'test': the test inbox; 'crms-test': Guardian General with TESTING in the subject, support@ and sales support copied; 'on': live
  GIR_ONLY_POLICIES: '',      // once live (girGoLive), only these policy numbers are contacted (comma-separated; 'all' = everyone). Empty: nobody
  GIR_HOLD_NO_CONSENT: 'on',  // a reminder waits until the client has said yes to WhatsApp (30 Dec 2026)
  /* TIMING (30 Dec 2026, 1:43 PM, his voice in motor-renewals: "Yeah, 14 ... so I'll go with yours"): 14, 7 and 5; the
     premium to the client by day 10; a day 7 message if it is late; the payment follow-up after 2 working days. Settings,
     in case he corrects one. */
  GIR_WA_FIRST_AT: '14',      // the first notice, days out (was 12)
  GIR_LETTER_BY: '10',        // Guardian General's premium to the client by this many days before the renewal
  GIR_PAY_FOLLOW_WD: '2',     // no payment this many working days after the choice: the follow-up (was 3)
  GIR_WA_LATE7: 'on',         // at day 7, a short message when the premium is still not in (goes only once rrb_renewal_late is approved and in GIR_WA_NEW)
  GIR_RATE_VIA: 'auto',       // the star rating the day after: on WhatsApp, by e-mail only for a client not on it (30 Dec 2026, "Yes"); whatsapp, email
  /* STILL OPEN WITH THE BRANCH MANAGER: each keeps today's behaviour until motor-renewals brings his answer */
  GIR_VALUE_DROP: '10',       // the suggested value, this many % under last year's: 10 (today); 0 keeps last year's
  GIR_CERT_FIELDS: '',        // JSON { how, at, incar }: the three certificate fields on the new Transaction once they exist (none is created here)
  GIR_FINE_LINE: 'off',       // 'on': rrb_renewal_week may go; its approved text names the TT$10,000 fine for driving uninsured (still open)
  /* THE TEAM IN THE LOOP (30 Dec 2026, 1:59 PM: "Pawan gets a copy ... Pawan, Sasha, Azar ... as we are testing"):
     each renewal message the desk sends is copied as an internal comment in the client's chat, tagging these people (a
     tag notifies them and adds them as collaborators; it never assigns the chat, which would silence the desk). The
     ids were checked in respond.io's user list on 30 Dec: Pawan Probhu 76280575, Sasha Lalla-Jagassar 76264126,
     Azariah Griffith 76264124. */
  GIR_TEAM_COPY: 'off',
  GIR_TEAM_IDS: '76280575,76264126,76264124',
  GIR_TEAM_REPLY: 'first',    // the client answers: Pawan is tagged on their first reply to each message (first), on every tap (all), or never (off)
  GIR_CHAT_LINK: '',          // a link to the chat, if one is confirmed, with {contactId} (none is guessed)
  /* THE PREMIUM CHECK (30 Dec 2026, 2:01 PM: "review the email that they sent to us to ensure that the premiums are
     aligned"): before the client sees this year's price, the notice is checked against Salesforce and last year. */
  GIR_PREM_CHECK: 'off',
  GIR_PREM_CHANGE_PCT: '15',  // a change from last year's premium beyond this % goes to the team first; a smaller one goes straight to the client
  GIR_INCAR_MAX: '3',         // a client who prints the certificate is asked at most this many times whether it is printed in colour and in the car
  GIR_INCAR_EVERY_WD: '3'     // ... the working day after the certificate, then every this many working days
};
function girSet_(k) { var v = girWaProp_(k); return v !== '' ? v : String(GIR_SET[k] === undefined ? '' : GIR_SET[k]); }
function girSetNum_(k) { var n = Number(girSet_(k)); return isFinite(n) ? n : Number(GIR_SET[k]); }
function girWaV2_() { return girSet_('GIR_WA_LOOK') === 'v2'; }
function girLetterBy_() { var n = girSetNum_('GIR_LETTER_BY'); return n > 0 ? n : GIR.LETTER_BY; }
function girPayFollowWd_() { var n = girSetNum_('GIR_PAY_FOLLOW_WD'); return n > 0 ? n : GIR.PAY.CHASE_WD; }
function girFirstAt_() { var n = girSetNum_('GIR_WA_FIRST_AT'); return n > 0 ? n : GIR_WA.FIRST_AT; }
function girSuggestPct_() { var n = girSetNum_('GIR_VALUE_DROP'); return n >= 0 && n < 50 ? n : GIR.SUGGEST_PCT; }

/* THE NEW LOOK: a short step label, a ten-square progress bar with the vehicle moving along it (orange, then yellow,
   then green), and "n of 6". The questions that start a step carry it; the follow-ups inside a step do not. */
var GIR_WA_V2 = {
  HEAD: { firstchange: [1, '🚗', 'Any changes'], valcheck: [2, '💰', 'Your cover'], tpcover: [2, '🛡️', 'Your cover'],
          wsbody: [3, '🪟', 'Extras'], wscam: [3, '🪟', 'Extras'], wsoffer: [3, '🪟', 'Extras'], card: [4, '🧾', 'Your price'],
          pay: [5, '💳', 'Payment'], cert: [6, '📄', 'Certificate'], permit: [7, '🪪', 'Driver\'s permit'] },
  FILL: { 1: 1, 2: 3, 3: 4, 4: 6, 5: 7, 6: 8, 7: 9 },
  /* the motor-renewals drafts' taps (a WhatsApp button holds 20 characters) */
  FIRSTCHANGE: ['✅ Nothing changed', '📝 Something changed', '🙋 Speak to my agent'],
  REVIEW: ['📘 My key benefits', '💰 Why value matters', '⏭️ Skip for now'],
  BENEFITS: ['💰 Why value matters', '➡️ Carry on'],
  WHYVALUE: ['✅ Check my value'],
  TPCOVER: ['👍 I understand', '📘 My key benefits', '🛡️ Get more cover'],
  LIMITS: ['👍 I understand', '🛡️ Get more cover'],
  WSNONE: ['✅ Get my price', '💡 Tell me more', 'Not this year'],
  WSMORE_COMP: ['✅ Get my price', 'Not this year'],
  WSMORE_TP: ['✅ Get my price', '🔢 Pick an amount', 'Not this year'],
  WSAMOUNTS: [1500, 2500, 3500, 5000, 7500, 10000],
  CARD: ['✅ Yes, renew it', '📝 Change something', '🙋 Speak to my agent'],
  PAY: ['⚡ MyGG Online', '💵 Cash', '🧾 Cheque', '🏦 Bank transfer', '📞 Card by phone', '⏰ I\'ll pay later', '🙋 Speak to my agent'],
  PAIDQ: ['✅ It went through', '🙋 No, I need help', '⏰ I\'ll pay later'],
  HELP: ['📧 No code came', '🔎 Policy not found', '💳 Card didn\'t work', '🌐 Page didn\'t open', '🔁 Pay another way', '📞 Please call me'],
  LATER: ['Tomorrow', 'In 2 days', '🙋 Speak to my agent'],
  COLLECT: ['🌅 Tomorrow, AM', '🌇 Tomorrow, PM', '🌅 In 2 days, AM', '🌇 In 2 days, PM'],
  ADDR: ['✅ Yes, that\'s right', '📝 Another address'],
  CERT: ['🖨️ I\'ll print it', '📦 Deliver it to me', '🏢 Collect at branch'],
  INCAR: ['✅ Colour, in my car', '🚗 Not in car yet', '⏰ Not printed yet'],
  INCARONLY: ['✅ It\u2019s in my car', '⏰ Not yet'],
  /* the printed certificate's words (30 Dec 2026): easy to swap when motor-renewals brings the final wording */
  INCAR_Q: '🚗 *{first}, is your certificate printed in colour and in your car?*\n\nThe law says it must be in the car, and the police can ask to see it. A picture on your phone isn\u2019t enough.',
  INCAR_Q_CAR: '🚗 *{first}, is your certificate in your car now?*\n\nThe law says it must be there, and the police can ask to see it.',
  INCAR_YES: 'Thank you, {first}. Drive safely.',
  INCAR_FINE: 'No problem, {first}. We\u2019ll ask you again in a few days. You can be fined for driving without it, so if printing is a bother, we can print it and bring it to you.',
  INCAR_AGAIN: 'No problem, {first}. We\u2019ll ask you again in a few days.',
  /* Motor Assist goes with every vehicle up to 3 tons; a heavier one, or one these words name, goes to the team */
  HEAVY: /\b(truck|lorry|tipper|tanker|bus|coaster|rosa|canter|dyna|elf|npr|nqr|fuso|hino|forward|condor|tractor|trailer|crane|excavator|backhoe|dump|flatbed|\d{1,2}\s*-?\s*tons?)\b/i,
  WHO: /\b(are|r) (you|u) (a |an )?(bot|robot|machine|computer|real|human|person|ai|artificial)|\bwho (is|am i) (this|talking|speaking|chatting)|\b(is this|am i talking to) (a )?(bot|robot|person|human|real)/i,
  WHO_SAY: 'I\u2019m the Ricky Rampersad Branch\u2019s motor renewal assistant, not a person. If you\u2019d like one of our team, just tap Speak to my agent.',
  /* MOVING BETWEEN DESKS (30 Dec 2026, 2:12 PM: "switching, apologies and a very nice tone. So it almost feels human
     like"): the client's place in the renewal is kept when they go to another desk, and picked up when they come back.
     Sorry is said once a renewal, and only when the desk got something wrong. These words are for review. */
  /* APPROVED by the branch manager, 30 Dec 2026, 3:53 PM ("Use the friendlier lines"), exactly as given */
  AWAY: 'Of course, {first}. Let\u2019s sort that out first. Your renewal will be here when you\u2019re ready.',
  BACK: 'Welcome back, {first}. We were {step}. Shall we carry on?',
  MISTAKE: 'You\u2019re right, {first}, and I\u2019m sorry about that. Here\u2019s the correct one.',
  MISTAKE_AGAIN: 'You\u2019re right, {first}. Here\u2019s the correct one.',   // sorry is said once a renewal (not approved separately)
  CANT: 'I don\u2019t have that answer, {first}, and I don\u2019t want to guess. One of our team will reply to you here.',
  /* not in the approved five, so still for review */
  MISREAD: 'Sorry, {first}, I misread that.',
  BACK_TAPS: ['✅ Carry on', '🙋 Speak to my agent'],
  /* "Comes back": where they were, in a few words, for every step */
  STEP: { firstchange: 'checking whether anything has changed', early: 'checking whether anything has changed', anychange: 'checking whether anything has changed', what: 'going through what has changed',
    lower: 'going through what you\u2019d like to change', sold: 'going through the vehicle you sold', when: 'going through the vehicle you sold', value: 'checking your car\u2019s value', loan: 'going through your loan',
    tp: 'going through your cover', driver: 'adding a driver', driveryears: 'adding a driver', use: 'checking how the vehicle is used', consent: 'asking how to keep you updated',
    review: 'looking at your policy', benefits: 'looking at your policy', whyvalue: 'looking at your policy', cover: 'looking at your cover', valcheck: 'choosing your car\u2019s value', valpick: 'choosing your car\u2019s value',
    tpcover: 'looking at your cover', limits: 'looking at your cover', tponly: 'looking at your cover', wsbody: 'looking at windscreen cover', wscam: 'looking at windscreen cover', wsoffer: 'looking at windscreen cover',
    wsmore: 'looking at windscreen cover', wsamount: 'looking at windscreen cover', windscreen: 'looking at windscreen cover', assistq: 'looking at Motor Assist', card: 'checking your renewal price',
    pay: 'choosing how you\u2019d like to pay', payother: 'choosing how you\u2019d like to pay', paywhen: 'choosing how you\u2019d like to pay', collect: 'choosing how you\u2019d like to pay', colladdr: 'choosing how you\u2019d like to pay',
    paidonline: 'checking your payment', payhelp: 'checking your payment', paylater: 'checking your payment', proof: 'checking your payment', cert: 'choosing how you\u2019d like your certificate', slot: 'choosing a time',
    permit: 'checking your driver\u2019s permit', incar: 'checking your certificate is in your car', done: 'finishing your renewal' },
  ASSIST: '🛟 *We\u2019re including Motor Assist for you too.*\nIt\u2019s Guardian General\u2019s 24-hour roadside help, so you have someone to call, day or night. Your price will show any cost.',
  DONE: '✅ _All done_\n🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩\n\n*Thank you, {first}. That\u2019s everything we need.*\n\n🚗 Once Guardian General confirms your payment, your certificate comes the way you chose. Drive safely.',
  LOST: 'Sorry, {first}, I didn\u2019t quite get that. Our Receptionist will take you to the right desk from here. Your renewal stays open, so we can pick up right where we left off.',   // APPROVED 30 Dec 2026
  RECEPTIONIST: 76261227
};
function girWaV2Bar_(step) {
  var fill = GIR_WA_V2.FILL[step] || 1, colour = step <= 2 ? '🟧' : step <= 4 ? '🟨' : '🟩', out = '';
  for (var i = 0; i < fill; i++) out += colour;
  out += '🚗'; for (var j = fill + 1; j < 10; j++) out += '⬜';
  return out;
}
function girWaV2Head_(ask) {
  var h = GIR_WA_V2.HEAD[ask]; if (!h) return '';
  return h[1] + ' _' + h[2] + '_\n' + girWaV2Bar_(h[0]) + ' ' + Math.min(h[0], 6) + ' of 6\n\n';
}
/** The new look's wording for step 2, laid over GIR_WA_COVER (the drafts' words; the Script property still wins). */
var GIR_WA_COVER_V2 = {
  comp: {
    wsNone: 'Thank you, {first}, that\u2019s noted. Here\u2019s one extra that\u2019s worth having.\n\n*Would you like windscreen cover?* We recommend it.\n\nOne stone on the highway can crack the glass. This pays to repair or replace it, and for your car we suggest *{suggested}* of cover.',
    wsMore: '💡 *It covers all the glass, not only the windscreen.*\n\nIf glass is the only damage, you pay no excess and your no claim discount stays as it is, so it\u2019s one less worry for you.',
    benefits: '📘 *What your comprehensive policy does for you*\n\n🚗 *Your car:* pays for accidental damage, loss or theft\n👤 *Injury to other people:* up to TT$2 million for one person, TT$4 million for one accident\n🏠 *Damage to their property:* up to TT$1 million for one claim, TT$2.5 million for one accident\n🛟 *Motor Assist:* 24-hour roadside help, if your car qualifies\n\nYour excess is the part of a claim that you pay yourself. Your schedule shows yours.',
    /* total loss only: the partial repair (average) example waits for Guardian General (GIR_WA_AVERAGE) */
    whyValue: '💰 *Insure your car for less than it\u2019s worth, and you pay the difference yourself.*\n\nSay it\u2019s worth TT$100,000, but it\u2019s insured for TT$70,000.\n\n*If it\u2019s a total loss*\nThe most you get is TT$70,000, less your excess. The other TT$30,000 is yours to find.',
    average: '\n\n*If it needs a TT$20,000 repair*\nThis is where average comes in. You insured 70% of the value, so you get 70% of the repair: TT$14,000, less an excess of TT$2,000. You pay the other TT$8,000.',
    value: 'Let\u2019s make sure your car is covered for the right amount.\n\n*Last year*\nCover: Comprehensive\nValue: {last}\nPremium: {lastPremium}\n\n{suggestLine}\n\n*Which value would you like?*',
    valuePick: '💰 *Of course. Which value suits your car?*\n\nTap the button and choose one. If it changes by more than 20%, Guardian General needs a valuation, and we\u2019ll arrange it for you.'
  },
  tp: {
    cover: 'Let\u2019s look at what your cover does for you.\n\n*Last year*\nCover: Third party\nPremium: {lastPremium}\n\nIf you cause an accident, third party cover looks after the other person\u2019s injuries and property, up to your policy\u2019s limits.\n\n*It does not fix or replace your own vehicle.* We\u2019d rather you know that now than find out after an accident.',
    limits: '📘 *What your third party policy does for you*\n\n👤 *Injury to other people:* up to TT$2 million for one person, TT$4 million for one accident\n🏠 *Damage to their property:* up to TT$1 million for one claim, TT$2.5 million for one accident\n🛟 *Motor Assist:* 24-hour roadside help, if your car qualifies\n🪟 *Windscreen:* you can add cover for your front and back glass\n\nAnything above those limits is yours to pay.',
    limitsStandard: 'These are Guardian General\u2019s standard limits, and your schedule shows yours.',
    wsNone: 'Thank you for reading that, {first}. Here\u2019s one way to protect your own car.\n\n*Would you like windscreen cover?* We recommend it.\n\nThird party does not pay for your own glass. This pays for the front and back glass, and for your car we suggest *{suggested}* of cover.',
    wsMore: '💡 *You choose the amount*\n\nIt can be from TT$1,500 to TT$10,000, and a smaller amount costs less. We\u2019ll price whichever suits you.'
  }
};
/** Motor Assist (30 Dec 2026): included on every vehicle up to 3 tons and asked for in the quote; never called free. */
function girWaAssistOk_(o) {
  var x = o.x || {}, t = Number(x.tons || x.weight || 0);
  if (t > 0) return t <= 3;
  return !GIR_WA_V2.HEAVY.test([x.label, x.make, x.model, x.coverage, x.use].join(' '));
}

/* ── LOST CLIENT (30 Dec 2026, the branch manager: "So a friendly [line], always revert back to the receptionist and
   reassign to the desk. And if the desk can't help, it's reassigned to the person.") The motor side: a friendly line,
   sent BEFORE the chat moves, so the last message in the chat is ours and the Receptionist does not answer an old one
   by itself; then the Receptionist. The second time in one renewal it goes to the client's own agent instead. ── */
function girWaLost_(st, v, b, key, r, ph, live) {
  var wa = girWaState_(st), first = girWaFirst_(st);
  wa.lost = (wa.lost || 0) + 1; girWaSaveState_(key, st, wa);
  if (wa.lost >= 2) return girWaHandover_(st, v, { why: 'The desk could not follow them twice (lost client).', said: b.said || '' }, key, r, ph, live);
  var line = girWaFill_(GIR_WA_V2.LOST, { first: first }), done = [];
  if (ph && girWaOn_()) {
    try { girWaText_(ph, line); done.push('line'); } catch (e) {}
    try { girWaComment_(ph, 'LOST · ' + r.client + ' · policy ' + r.policy + ' · the Motor Desk could not follow: "' + String(b.said || '').slice(0, 200) + '". Back to the Receptionist' + (live ? '' : ' (TEST: not moved)') + '.'); done.push('comment'); } catch (e) {}
    if (live) { try { girWaApi_('post', '/contact/phone:' + encodeURIComponent(ph) + '/conversation/assignee', { assignee: GIR_WA_V2.RECEPTIONIST }); done.push('to the Receptionist'); } catch (e) {} }
  }
  girLog_(key, r, 'WhatsApp: lost client, back to the Receptionist' + (live ? '' : ' (test)'), 'the desk', String(b.said || '').slice(0, 120) + (done.length ? ' · ' + done.join(', ') : ''));
  return { ok: true, sentToChat: done.indexOf('line') >= 0, lost: true, done: done.join(', '),
    note: (done.indexOf('line') >= 0 ? 'The friendly line is ALREADY in the chat. ' : 'Send: *' + line + '* ') + 'Then send nothing more: the Receptionist has the chat.' };
}

/* ── THE QUOTE REQUEST TO CRMS (30 Dec 2026; the branch manager, 29 Dec: "minimum human intervention"). Once the client
   has picked the value and the extras (step 2 done), the request goes by itself to Guardian General's renewal desks
   (GIR.GG_TO: CRMS Renewals and CRMS SAL Support or Commercial), copying support@ and sales support (GIR.CC), with last
   year's history: each vehicle's cover and value last year, last year's premium, the years on record. Off until
   GIR_CRMS_AUTO: 'test' sends a TEST copy to the test inbox, 'on' sends to CRMS only once the desk is live. ── */
function girCrmsMode_() { return girMailMode_('GIR_CRMS_AUTO'); }
/** off | test (the test inbox) | crms-test (Guardian General, TESTING in the subject, support@ and sales support copied) | on (live only) */
function girMailMode_(k) { var m = girSet_(k); return m === 'on' ? (girLive_() ? 'on' : 'off') : m === 'test' || m === 'crms-test' ? m : 'off'; }
/** Who a desk e-mail to Guardian General goes to in each mode, and its subject's mark. */
function girMailTo_(mode, line) {
  var gg = girGgTo_(line || 'motor');
  if (mode === 'on') return { to: gg, cc: GIR.CC.slice(), mark: '' };
  if (mode === 'crms-test') return { to: gg, cc: GIR.CC.slice(), mark: 'TESTING ' };
  return { to: girTestTo_({ email: '' }), cc: [], mark: '[TEST] ' };
}
function girCrmsQuote_(st, r, v, wa) {
  var mode = girCrmsMode_(), key = gcmText_(st.Key) || r.key, rem = girJ_(st.Reminders, {});
  if (mode === 'off' || rem.crms) return { ok: false, skipped: mode === 'off' ? 'switched off' : 'already sent' };
  var s2 = (wa && wa.s2) || {}, items = (v.items || []).map(function (x, i) { return { n: i + 1, x: x }; }).filter(function (o) { return o.x.kind === 'vehicle'; });
  var tpOf = function (o) { return girWaTpd_(o, wa || {}); }, policy = v.policy || r.policy || gcmText_(st.Policy), client = r.client || gcmText_(st.Client);
  var regs = items.map(function (o) { return o.x.vehicle; }).filter(String), ren = r.ren || gcmYmd_(st.Renewal);
  var subject = 'Renewal Quote Request - Renewal Due -' + girMdy_(ren) + ' Policy #' + policy + '- Vehicle # - ' + (regs.length > 3 ? regs.length + ' vehicles' : regs.join(', ')) + ' - Insured - ' + String(client).toUpperCase();
  var heavy = items.filter(function (o) { return !girWaAssistOk_(o); });
  var li = items.map(function (o) {
    var x = o.x, tp = tpOf(o), val = (s2.vals || {})[o.n] || x.value, ws = (s2.ws || {})[o.n] || {};
    return '<li><b>' + tEsc_(girWaVehicle_(x) || x.label) + '</b>: ' + (tp ? 'third party' : 'comprehensive, value ' + tEsc_(girWhole_(val)) + ' (last year ' + tEsc_(girWhole_(x.lastValue || x.value)) + ')') +
      (ws.ans === 'yes' ? '; windscreen cover of ' + tEsc_(girWhole_(ws.amount)) + ' please' : x.ws ? '; windscreen ' + tEsc_(girWhole_(x.ws)) + ' as last year' : '') +
      (girWaAssistOk_(o) ? '; Motor Assist included please' : '; over 3 tons: Motor Assist for our team to check') + '</li>';
  }).join('');
  var yrs = (v.years || []).slice(-3).map(function (y) { return '<li>' + tEsc_(String(y.year || y.term || '')) + ': ' + tEsc_(girMoney_(y.premium || 0)) + (y.cover ? ', cover ' + tEsc_(girWhole_(y.cover)) : '') + '</li>'; }).join('');
  var html = '<p>Dear Team,</p><p>Please prepare the renewal quote for <b>' + tEsc_(client) + '</b>, policy <b>' + tEsc_(policy) + '</b>, due <b>' + tEsc_(tDmy_(ren)) +
    '</b>, at the cover and values below, chosen by the client on WhatsApp. Please include Motor Assist on each vehicle up to 3 tons.</p><ul>' + li + '</ul>' +
    '<p><b>Last year</b>: premium ' + tEsc_(girMoney_(v.lastPremium || 0)) + ', tax included.</p>' + (yrs ? '<p>The years on our record:</p><ul>' + yrs + '</ul>' : '') +
    (heavy.length ? '<p>' + heavy.length + ' vehicle' + (heavy.length === 1 ? ' is' : 's are') + ' over 3 tons: our team will confirm Motor Assist for ' + (heavy.length === 1 ? 'it' : 'them') + '.</p>' : '') +
    '<p>Please reply with the premium for each vehicle and the total with the tax, quoting the policy number.</p><p>Regards,<br>Renewal Support · Ricky Rampersad Branch</p>';
  var mt = girMailTo_(mode, r.line), to = mt.to, cc = mt.cc;
  var banner = mode !== 'test' ? '' : '<div style="background:#fff4d6;border:1px solid #e3c25b;padding:10px 14px;font:13px Arial,sans-serif;margin-bottom:12px"><b>TEST</b> · live, this goes to ' + tEsc_(girGgTo_(r.line || 'motor').join(', ')) + ' with ' + tEsc_(GIR.CC.join(', ')) + ' copied.</div>';
  if (!girAllowed_(st, r)) { girLog_(key, r, 'quote request to CRMS not sent', 'the desk', 'not on the go-live list (GIR_ONLY_POLICIES)'); return { ok: false, skipped: 'not on the go-live list' }; }
  var sent = girMail_(to[0], mt.mark + subject, banner + html, { cc: to.slice(1).concat(cc) });
  rem = girJ_(st.Reminders, {});
  rem.crms = { at: gcmWhen_(new Date()), ymd: gcmToday_(), ts: Date.now(), subject: subject, to: to.join(', '), mode: mode, html: html, chases: [], ok: !!sent || sent === undefined };
  girSave_(key, { Reminders: rem }); st.Reminders = JSON.stringify(rem);
  girLog_(key, r, 'quote request to CRMS' + (mode === 'on' ? '' : ' (' + mode + ')'), 'the desk', to.join(', ') + (heavy.length ? '; Motor Assist to check on ' + heavy.length + ' vehicle(s) over 3 tons' : ''));
  if (heavy.length) { var hh = String(gcmText_(st['Holder e-mail']) || ''); if (mode === 'on' && /@/.test(hh)) { try { girInternal_(hh, 'Motor Assist to check (over 3 tons) · ' + client + ' · ' + policy, '<p>' + heavy.map(function (o) { return tEsc_(girWaVehicle_(o.x)); }).join('<br>') + '</p><p>The quote request asked CRMS for Motor Assist on the others.</p>'); } catch (e) {} } }
  return { ok: true, mode: mode, to: to };
}
/** An automatic "we received it" is not an answer (30 Dec 2026). */
var GIR_AUTO_REPLY = /auto(matic)?[ -]?(reply|response|generated)|out of (the )?office|(we|i) (have |'ve )?received your|thank you for (your|contacting)|acknowledg|this (is an|mailbox is) (automated|not monitored)|do not reply to this|noreply|no-reply/i;
var GIR_QUOTE_IN = /(quot|premium|renewal notice|schedule|total)[^\n]{0,80}(TT\$|\$)?\s?\d{1,3}(,\d{3})*(\.\d{2})/i;
/** CRMS's answer to the quote request since it went: { msg, auto, quote } for the newest, or null. */
function girCrmsReply_(r, st, crms) {
  if (!tMsCreds_() || !girDigits_(r.policy)) return null;
  var team = {};
  try { tTeam_().people.forEach(function (p) { if (p.email) team[String(p.email).toLowerCase()] = 1; }); } catch (e) {}
  var hits = girSearchPol_(r.policy).sort(function (a, b) { return b.ts - a.ts; }).filter(function (m) { return m.ts > (crms.ts || 0) && /@myguardiangroup\.com$/i.test(m.from) && !GIR_OURS.test(m.from) && !team[m.from]; });
  var real = hits.filter(function (m) { return !GIR_AUTO_REPLY.test(m.subject + ' ' + m.preview + ' ' + m.from); });
  var m = real[0];
  if (!m) return hits.length ? { auto: true, msg: hits[0] } : null;
  return { msg: m, quote: GIR_QUOTE_IN.test(m.subject + ' ' + m.preview) || m.att };
}
/** The follow-up to CRMS at 10 AM the next working day with no answer, the trail below it; after an answer with no quote
 *  in it, the follow-ups carry on. Each answer is noted once, never again every hour. */
function girCrmsTick_(st, r, today, h, now) {
  var key = gcmText_(st.Key) || r.key, rem = girJ_(st.Reminders, {}), c = rem.crms;
  if (!c || c.done || girCrmsMode_() === 'off' && c.mode === 'on') return '';
  var rep = null; try { rep = girCrmsReply_(r, st, c); } catch (e) { rep = null; }
  var fp = rep && rep.msg ? rep.msg.id || rep.msg.at + rep.msg.subject : '', did = '';
  if (rep && fp && c.seen !== fp) {
    c.seen = fp; c.seenAt = gcmWhen_(now); if (!rep.auto) c.replyYmd = today;   // a real reply: the next follow-up counts from it
    girLog_(key, r, rep.auto ? 'CRMS sent an automatic receipt (not an answer)' : rep.quote ? 'CRMS answered with a quote' : 'CRMS answered without a quote', 'the desk', String(rep.msg.subject || '').slice(0, 160));
    did = 'seen';
    if (!rep.auto && rep.quote) {
      c.answered = c.seenAt;
      var rd = girCrmsRead_(st, r, rep.msg);
      c.read = rd.state; if (rd.state === 'kept') c.done = c.seenAt;
    }
  }
  if (!c.done && !(rep && !rep.auto && rep.quote) && h >= 10) {
    var last = c.chases.length ? c.chases[c.chases.length - 1].ymd : c.ymd;
    if (c.replyYmd && c.replyYmd > last) last = c.replyYmd;
    if (girWdBetween_(last, today) >= 1 && c.chases.length < GIR.CHASE_MAX + 2) {
      var n = c.chases.length + 1, to = String(c.to).split(/\s*,\s*/).filter(String), test = c.mode === 'test', mk = c.mode === 'crms-test' ? 'TESTING ' : test ? '[TEST] ' : '';
      var trail = c.chases.slice().reverse().map(function (x) { return '<p style="color:#555">— Follow-up ' + x.n + ' sent ' + tEsc_(x.at) + '</p>'; }).join('');
      var html = '<p>Dear Team,</p><p>' + (c.answered || rep && !rep.auto ? 'Thank you for your reply. We still need the renewal quote' : 'We have not had a reply to our quote request') + ' for <b>' + tEsc_(r.client) + '</b>, policy <b>' + tEsc_(r.policy) + '</b>, renewing <b>' + tEsc_(tDmy_(r.ren)) +
        '</b> (below). Please send the premium for each vehicle and the total with the tax.</p><p>Regards,<br>Renewal Support · Ricky Rampersad Branch</p><hr>' + trail +
        '<p style="color:#555">— Our quote request, ' + tEsc_(c.at) + ', to ' + tEsc_(c.to) + '<br>Subject: ' + tEsc_(c.subject) + '</p><blockquote style="border-left:3px solid #ccc;margin:0;padding-left:12px">' + c.html + '</blockquote>';
      girMail_(to[0], mk + 'Follow up' + (n > 1 ? ' ' + n : '') + ': ' + c.subject, html, { cc: to.slice(1).concat(test ? [] : GIR.CC) });
      c.chases.push({ n: n, at: gcmWhen_(now), ymd: today });
      girLog_(key, r, 'follow-up ' + n + ' to CRMS' + (c.mode === 'on' ? '' : ' (' + c.mode + ')'), 'the desk', to.join(', '));
      did = 'chase';
    }
  }
  if (did) { rem = girJ_(girState_()[key] ? girState_()[key].Reminders : st.Reminders, {}); rem.crms = c; girSave_(key, { Reminders: rem }); }
  return did;
}
/** READING CRMS'S QUOTE (30 Dec 2026): from the e-mail itself, matched by the policy number. The premium is kept on the
 *  renewal (and on the new cover term in Salesforce, when there is one and the desk is live) and the client is told; when
 *  the policy, a vehicle, the tax or the total is not clear, nothing is kept and the team is asked to look. A quote only in
 *  a PDF is held for the team too: the PDF is read on the desk's notice reader, not here. */
function girCrmsParse_(text, r, regs) {
  var t = String(text || '').replace(/\u00a0/g, ' '), digits = girDigits_(r.policy), num = function (s) { return girR_(girNum_(s)); };
  var why = [];
  if (!digits || t.replace(/\D/g, ' ').split(/\s+/).indexOf(digits) < 0 && t.replace(/\s/g, '').toUpperCase().indexOf(String(r.policy).replace(/\s/g, '').toUpperCase()) < 0) why.push('the policy number');
  var tot = /total[^\d$]{0,40}(?:TT\$|\$)?\s?(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)/i.exec(t), tax = /(?:tax|vat)[^\d$]{0,30}(?:TT\$|\$)?\s?(\d{1,3}(?:,\d{3})*(?:\.\d{2}))/i.exec(t);
  var incl = /tax(es)? included|inclusive of (the )?tax|incl\.? tax/i.test(t);
  if (!tot) why.push('the total'); if (!tax && !incl) why.push('the tax');
  var per = {};
  (regs || []).forEach(function (g) {
    var re = new RegExp(String(g).replace(/\s+/g, '\\s*') + '[^\\d$]{0,60}(?:TT\\$|\\$)?\\s?(\\d{1,3}(?:,\\d{3})*(?:\\.\\d{2}))', 'i'), m = re.exec(t);
    if (m) per[g] = num(m[1]); else if (regs.length > 1) why.push('vehicle ' + g);
  });
  return { ok: !why.length, why: why, total: tot ? num(tot[1]) : 0, tax: tax ? num(tax[1]) : 0, per: per };
}
function girCrmsRead_(st, r, msg) {
  var mode = girSet_('GIR_CRMS_READ'), key = gcmText_(st.Key) || r.key;
  if (mode === 'off') return { state: 'off' };
  var body = String(msg.preview || '');
  try { if (msg.id && tMsCreds_()) { var full = girGraph_('/messages/' + encodeURIComponent(msg.id) + '?$select=body'); body = String((full.body || {}).content || body).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' '); } } catch (e) {}
  var v = girJ_(st['Client view'], null) || {}, regs = (v.items || []).filter(function (x) { return x.kind === 'vehicle' && x.vehicle; }).map(function (x) { return x.vehicle; });
  var p = girCrmsParse_(body, r, regs);
  if (!p.ok || !(p.total > 0)) {
    var whyH = p.ok ? 'no total in the e-mail' : 'not clear: ' + p.why.join(', ') + (msg.att ? ' (the quote may be in its PDF)' : '');
    girLog_(key, r, 'CRMS quote held for the team', 'the desk', whyH);
    var hh = String(gcmText_(st['Holder e-mail']) || '');
    if (girLive_() && /@/.test(hh)) { try { girInternal_(hh, 'CRMS quote to check · ' + r.client + ' · ' + r.policy, '<p>CRMS answered the quote request ("' + tEsc_(msg.subject) + '"), but the desk could not read it safely: ' + tEsc_(whyH) + '. Please enter the premium on the renewal desk; the client is told from there.</p>'); } catch (e) {} }
    return { state: 'held', why: whyH };
  }
  var prem = { total: p.total, tax: p.tax || 0, per: p.per, by: 'the desk, from CRMS\'s e-mail', at: gcmWhen_(new Date()), quote: String(msg.subject || '').slice(0, 120), src: 'crms' };
  girSave_(key, { Premium: prem }); st.Premium = JSON.stringify(prem);
  var wrote = 0, risks = girJ_(st['New risks'], []).filter(String);
  if (mode === 'on' && girLive_() && tSfOn_() && risks.length === 1) {
    try { gblSfwSave_('patch', '/sobjects/Risk_Details__c/' + risks[0], { Premium_01_Cover_01__c: girR_(p.total - (p.tax || 0)), Total_Premiums_Gov_t_Inclusive__c: p.total }); wrote = 1; } catch (e) {}
  }
  var told = false; try { told = girPremTold_(r, st, p.total); } catch (e) {}
  girLog_(key, r, 'CRMS quote read: ' + girMoney_(p.total) + ' tax included', 'the desk', (wrote ? 'on the cover term in Salesforce; ' : 'Salesforce not written; ') + (told ? 'client told' : 'client not told yet'));
  return { state: 'kept', total: p.total, wrote: wrote, told: told };
}

/* ── PAWAN'S COLLECTION (30 Dec 2026): a cash or cheque collection on his Salesforce calendar with the amount and the
   confirmed address, and a word on respond.io with a Delivered tap. The word is a comment on the client's chat that
   mentions him (a comment never takes the chat from the desk), and, when GIR_PAWAN_PHONE is set, the same on his own
   WhatsApp with the taps. Off until GIR_PAWAN reads on. ── */
function girPawanTell_(st, r, pay, amount, ph) {
  if (girSet_('GIR_PAWAN') !== 'on' || !pay || ['cheque', 'cash'].indexOf(pay.how) < 0) return { ok: false, skipped: 'switched off' };
  var words = 'COLLECTION · ' + (pay.how === 'cash' ? 'cash' : 'cheque') + (amount ? ' ' + girMoney_(amount) : '') + ' · ' + r.client + ' · policy ' + r.policy + '\n' + tDmy_(pay.day) + ', ' + pay.slot + ' · ' + pay.address +
    '\nPlease give a receipt, then tap Delivered.', done = [];
  if (ph && girWaOn_()) { try { girWaComment_(ph, words + ' {{@user.76280575}}'); done.push('comment'); } catch (e) {} }
  var pp = girWaPhone_(girSet_('GIR_PAWAN_PHONE'));
  if (!girLive_() || gcmText_(st.Test) === 'Y') words = 'TEST, nothing to collect · ' + words;   // a practice row never reads as a real collection
  if (pp && girWaOn_()) { try { girWaApi_('post', '/contact/phone:' + encodeURIComponent(pp) + '/message', { channelId: GIR_WA.CHANNEL, message: { type: 'quick_reply', title: words.slice(0, 1000), replies: ['✅ Delivered', '⏰ Not yet'] } }); done.push('his WhatsApp'); } catch (e) {} }
  return { ok: done.length > 0, done: done.join(', ') };
}

/* ── THE GO-LIVE LIST (30 Dec 2026): a small first launch. Once the desk is live, only the renewals whose policy number
   is in GIR_ONLY_POLICIES hear from it (WhatsApp, e-mail, and the e-mails to Guardian General and CRMS the desk sends
   by itself). Empty means nobody; 'all' means everyone. Test mode is unchanged. Staff pressing a button on the desk
   are not stopped. ── */
function girPolNorm_(p) { return String(p || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function girAllowed_(st, r) {
  if (!girLive_()) return true;
  var list = girSet_('GIR_ONLY_POLICIES');
  if (/^\s*(all|\*)\s*$/i.test(list)) return true;
  var pol = girPolNorm_((r && r.policy) || (st && gcmText_(st.Policy)));
  return !!pol && list.split(/[,;\n]+/).map(girPolNorm_).filter(String).indexOf(pol) >= 0;
}
/** A reminder waits for the client's yes to WhatsApp (CBTT 5.6.1). The first notice asks that yes; the letter, the price,
 *  the receipt and the certificate are the renewal itself, not reminders. */
var GIR_REMINDERS = ['rrb_renewal_reminder', 'rrb_renewal_week', 'rrb_renewal_endstoday', 'rrb_renewal_late', 'rrb_renewal_lapsed', 'rrb_certificate_incar', 'rrb_certificate_incar_car', 'rrb_motor_renewal_review'];
function girHoldNoConsent_(name, st) { return girSet_('GIR_HOLD_NO_CONSENT') === 'on' && GIR_REMINDERS.indexOf(name) >= 0 && !girWaConsented_(girJ_(st.Reminders, {})); }
/** DAY 7, THE PREMIUM LATE (30 Dec 2026): Guardian General's premium should reach the client by day 10; at day 7 with
 *  none, one short message, once. Waits for rrb_renewal_late to be approved and in GIR_WA_NEW. */
function girWaLate7_(st, r, stage, today, now) {
  if (girSet_('GIR_WA_LATE7') !== 'on' || !girWaTplOn_('rrb_renewal_late')) return false;
  var rem = girJ_(st.Reminders, {}), days = gcmDays_(today, r.ren);
  if (rem.late7 || rem.optout || days === null || days > 7 || days <= 5 || gcmText_(st.Line) && !/motor/i.test(gcmText_(st.Line))) return false;
  var noLetter = ['due', 'notice', 'drafted', 'approval'].indexOf(stage) >= 0, noPrice = rem.crms && !(girJ_(st.Premium, null) || {}).total;
  if (!noLetter && !noPrice) return false;
  var v = girJ_(st['Client view'], null) || {}, w = girWaSend_(st, r, 'rrb_renewal_late', [girWaFirst_(st), v.policy || r.policy, tDmy_(r.ren)]);
  rem = girJ_(girState_()[gcmText_(st.Key) || r.key] ? girState_()[gcmText_(st.Key) || r.key].Reminders : st.Reminders, {}); rem.late7 = { at: gcmWhen_(now), ok: !!w.ok };
  girSave_(gcmText_(st.Key) || r.key, { Reminders: rem });
  girLog_(gcmText_(st.Key) || r.key, r, 'day 7: premium not in yet, client told' + (w.ok ? '' : ' (not sent)'), 'the desk', w.ok ? '' : String(w.skipped || w.error || ''));
  return !!w.ok;
}

/* ── GUARDIAN GENERAL CONFIRMS AN ONLINE PAYMENT (30 Dec 2026, the branch manager: "I'll go with your recommendation").
   The client says it went through; the desk never asks them for a receipt. It asks Guardian General itself and reads the
   answer. Paid is recorded only when the answer comes from Guardian General's own address, on the thread the desk
   started (its reference in the subject), names the policy, clearly says the payment was received, and, where it gives
   an amount, the amount matches. An automatic receipt is not an answer. Anything unclear, declined or unmatched goes to
   the team, and the certificate waits. Off until GIR_PAY_CONFIRM. Transfer, cash and cheque keep a person recording Paid. ── */
var GIR_PAY_OK = /(payment|premium|amount|funds?)[^\n]{0,80}\b(received|confirmed|applied|posted|credited|reflect(s|ed)?|been paid)\b|\b(received|confirmed|applied|posted)\b[^\n]{0,40}\b(payment|premium)/i;
var GIR_PAY_BAD = /\bnot\b[^\n]{0,30}\b(received|found|reflect|paid|confirmed|seen)|declin|fail|unable|reject|outstanding|no record|reversed|pending|insufficient/i;
function girPayRef_(policy) { return 'RRB-PAY-' + girPolNorm_(policy); }
function girPayConfirmAsk_(st, r, said) {
  var mode = girMailMode_('GIR_PAY_CONFIRM'), key = gcmText_(st.Key) || r.key, rem = girJ_(st.Reminders, {});
  if (mode === 'off' || rem.payConfirm) return { ok: false, skipped: mode === 'off' ? 'switched off' : 'already asked' };
  if (!girAllowed_(st, r)) return { ok: false, skipped: 'not on the go-live list' };
  var v = girJ_(st['Client view'], null) || {}, pol = v.policy || r.policy, total = Number((girJ_(st.Premium, null) || {}).total) || 0, mt = girMailTo_(mode, r.line);
  var subject = mt.mark + 'Payment confirmation request · Policy # ' + pol + ' · ' + String(r.client).toUpperCase() + ' · ' + girPayRef_(pol);
  var html = '<p>Dear Team,</p><p>Our client <b>' + tEsc_(r.client) + '</b> tells us they paid the motor renewal premium for policy <b>' + tEsc_(pol) + '</b>' +
    (total ? ', <b>' + tEsc_(girMoney_(total)) + '</b>,' : '') + ' online on MyGG Online on ' + tEsc_(tDmy_(said || gcmToday_())) + '. The policy renews on ' + tEsc_(tDmy_(r.ren)) + '.</p>' +
    '<p>Could you please confirm whether the payment has been received? Please reply on this e-mail, keeping the reference ' + tEsc_(girPayRef_(pol)) + ' in the subject.</p><p>Regards,<br>Renewal Support · Ricky Rampersad Branch</p>';
  girMail_(mt.to[0], subject, html, { cc: mt.to.slice(1).concat(mt.cc) });
  rem = girJ_(st.Reminders, {}); rem.payConfirm = { at: gcmWhen_(new Date()), ymd: gcmToday_(), ts: Date.now(), subject: subject, ref: girPayRef_(pol), to: mt.to.join(', '), from: girGgTo_(r.line || 'motor').concat(girSet_('GIR_PAY_CONFIRM_FROM').split(/[,;\s]+/)).filter(function (a) { return /@/.test(a); }).map(function (a) { return a.toLowerCase(); }), mode: mode, total: total, chases: [] };
  girSave_(key, { Reminders: rem }); st.Reminders = JSON.stringify(rem);
  girLog_(key, r, 'online payment: confirmation asked of Guardian General' + (mode === 'on' ? '' : ' (' + mode + ')'), 'the desk', mt.to.join(', '));
  return { ok: true, mode: mode };
}
/** Reads an answer to the confirmation request: { state: confirmed | held | none, why } */
function girPayConfirmRead_(st, r, pc, msgs) {
  var pol = girPolNorm_(r.policy), out = { state: 'none' };
  (msgs || []).filter(function (m) { return m.ts > (pc.ts || 0); }).some(function (m) {
    if (GIR_AUTO_REPLY.test(m.subject + ' ' + m.preview + ' ' + m.from)) return false;
    var known = (pc.from || []).indexOf(String(m.from || '').toLowerCase()) >= 0, ours = String(m.subject || '').toUpperCase().indexOf(String(pc.ref).toUpperCase()) >= 0;
    if (!ours) return false;                                   // not on the desk's own thread: not an answer to it
    var body = String(m.body || m.preview || ''), flat = body.toUpperCase().replace(/[^A-Z0-9]/g, '');
    var why = [];
    if (!known) why.push('it did not come from Guardian General\'s known address (' + m.from + ')');
    if (flat.indexOf(pol) < 0 && String(m.subject || '').toUpperCase().replace(/[^A-Z0-9]/g, '').indexOf(pol) < 0) why.push('it does not name the policy');
    if (GIR_PAY_BAD.test(body)) why.push('it does not say the payment was received');
    else if (!GIR_PAY_OK.test(body)) why.push('it does not clearly say the payment was received');
    var amts = (body.match(/(?:TT\$|\$)\s?\d{1,3}(?:,\d{3})*(?:\.\d{2})?/g) || []).map(function (a) { return girR_(girNum_(a)); });
    if (pc.total && amts.length && !amts.some(function (a) { return Math.abs(a - pc.total) <= 1; })) why.push('its amount does not match ' + girMoney_(pc.total));
    out = why.length ? { state: 'held', why: why.join('; '), msg: m } : { state: 'confirmed', msg: m };
    return true;
  });
  return out;
}
function girPayConfirmTick_(st, r, today, h, now) {
  var key = gcmText_(st.Key) || r.key, rem = girJ_(st.Reminders, {}), pc = rem.payConfirm;
  if (!pc || pc.done || gcmText_(st.Paid) || !tMsCreds_()) return '';
  var msgs = [];
  try { msgs = girSearchPol_(r.policy).map(function (m) {
    if (m.ts > (pc.ts || 0) && String(m.subject || '').toUpperCase().indexOf(String(pc.ref).toUpperCase()) >= 0) {
      try { var full = girGraph_('/messages/' + encodeURIComponent(m.id) + '?$select=body'); m.body = String((full.body || {}).content || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' '); } catch (e) {}
    }
    return m; }); } catch (e) { return ''; }
  var rd = girPayConfirmRead_(st, r, pc, msgs), fp = rd.msg ? rd.msg.id || rd.msg.at + rd.msg.subject : '';
  if (rd.state === 'none' || fp === pc.seen) return '';
  pc.seen = fp; pc.seenAt = gcmWhen_(now);
  if (rd.state === 'confirmed') {
    pc.done = pc.seenAt;
    if (pc.mode === 'on' && girLive_()) {
      girSave_(key, { Paid: gcmWhen_(now) + ' · the desk · Guardian General confirmed by e-mail: ' + String(rd.msg.subject || '').slice(0, 120), Reminders: Object.assign(rem, { payConfirm: pc }) });
      girLog_(key, r, 'online payment confirmed by Guardian General: Paid recorded', 'the desk', rd.msg.from);
    } else {
      girSave_(key, { Reminders: Object.assign(rem, { payConfirm: pc }) });
      girLog_(key, r, 'online payment confirmed by Guardian General (' + pc.mode + '): Paid would be recorded', 'the desk', rd.msg.from);
    }
    return 'confirmed';
  }
  pc.held = rd.why; girSave_(key, { Reminders: Object.assign(rem, { payConfirm: pc }) });
  girLog_(key, r, 'online payment answer held for the team, certificate waits', 'the desk', rd.why);
  var hh = String(gcmText_(st['Holder e-mail']) || '');
  if (girLive_() && /@/.test(hh)) { try { girInternal_(hh, 'Payment answer to check · ' + r.client + ' · ' + r.policy, '<p>Guardian General answered the desk\'s payment confirmation for policy <b>' + tEsc_(r.policy) + '</b>, but it was not taken as a confirmation: ' + tEsc_(rd.why) + '. Please check it, and record the payment on the renewal desk if it was received. The certificate waits until then.</p>'); } catch (e) {} }
  return 'held';
}

/* ── THE NEW CHAT (30 Dec 2026, behind GIR_WA_LOOK = v2). The motor-renewals drafts' words, the client's choices kept as
   before. Only the asks below change; every other ask is today's. ── */
function girWaAddress_(st) {
  var v = girJ_(st['Client view'], null) || {};
  if (v.address) return String(v.address);
  var acct = gcmText_(st.Account);
  if (!acct || !tSfOn_()) return '';
  try {
    var a = gcmQuery_("SELECT BillingStreet, BillingCity FROM Account WHERE Id = '" + svcSoqlLit_(acct) + "' LIMIT 1")[0] || {};
    return [a.BillingStreet, a.BillingCity].map(function (x) { return String(x || '').replace(/\s+/g, ' ').trim(); }).filter(String).join(', ');
  } catch (e) { return ''; }
}
/** A typed date, as people write it: "15 March 2029", "15/03/2029", "March 2029" (the end of that month), "2029-03-15". */
function girDateTyped_(s) {
  var t = String(s || '').trim().toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, '$1'), m, mi = function (w) { for (var i = 0; i < 12; i++) if (GIR_MONTHS[i].toLowerCase().indexOf(w.slice(0, 3)) === 0) return i + 1; return 0; };
  var pad = function (n) { return (n < 10 ? '0' : '') + n; }, ok = function (y, mo, d) { var dt = new Date(Date.UTC(y, mo - 1, d)); return dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d ? y + '-' + pad(mo) + '-' + pad(d) : ''; };
  if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t))) return ok(+m[1], +m[2], +m[3]);
  if ((m = /^(\d{1,2})[\/.\- ](\d{1,2})[\/.\- ](\d{4})$/.exec(t))) return ok(+m[3], +m[2], +m[1]);
  if ((m = /^(\d{1,2})\s+([a-z]+)\.?,?\s+(\d{4})$/.exec(t)) && mi(m[2])) return ok(+m[3], mi(m[2]), +m[1]);
  if ((m = /^([a-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/.exec(t)) && mi(m[1])) return ok(+m[3], mi(m[1]), +m[2]);
  if ((m = /^([a-z]+)\.?,?\s+(\d{4})$/.exec(t)) && mi(m[1])) return girMonthEnd_(m[2] + '-' + pad(mi(m[1])));
  return '';
}
/** Whether the in-the-car check is due today, and which template asks it (30 Dec 2026). */
function girInCarHow_(st) { var d = ((girJ_(st['Client answer'], null) || {}).delivery || {}).how; return d === 'print' ? 'print' : 'handed'; }
function girInCarTpl_(st, rem) { return girInCarHow_(st) === 'print' && !(rem.incar && rem.incar.colour) ? 'rrb_certificate_incar' : 'rrb_certificate_incar_car'; }
function girInCarDue_(st, rem, today) {
  if (!girWaConsented_(rem) || rem.incar && (rem.incar.yes || (rem.incar.n || 0) >= girSetNum_('GIR_INCAR_MAX'))) return false;
  var start = '';
  if (girInCarHow_(st) === 'print') start = rem.cert && rem.cert.ok ? rem.cert.ymd || '' : '';
  else if (gcmText_(st.Delivered)) { if (!rem.handed) { rem.handed = today; girSave_(gcmText_(st.Key), { Reminders: rem }); return false; } start = rem.handed; }   // the day the delivery was logged counts from tomorrow
  if (!start) return false;
  if (girWdBetween_((rem.incar && rem.incar.ymd) || start, today) < (rem.incar ? girSetNum_('GIR_INCAR_EVERY_WD') : 1)) return false;
  return girWaTplOn_(girInCarTpl_(st, rem));
}
/** Answers in the new chat: kept, then the next question. Returns { result } to answer now, or { ask, b } to go on. */
function girWaV2Ack_(c) {
  var st = c.st, b = c.b, ask = c.ask, wa = c.wa, key = c.key, r = c.r, first = c.first, today = c.today, ack = String(b.ack || '').toLowerCase();
  /* "If asked, it says it's the branch's assistant" */
  if (GIR_WA_V2.WHO.test(String(b.said || ''))) {
    if (c.ph && girWaOn_()) { try { girWaText_(c.ph, GIR_WA_V2.WHO_SAY); } catch (e) {} }
    return { result: { ok: true, sentToChat: !!(c.ph && girWaOn_()), note: (c.ph && girWaOn_() ? 'The answer is ALREADY in the chat. ' : 'Send: *' + GIR_WA_V2.WHO_SAY + '* ') + 'Then ask ' + (ask || 'the last question') + ' again, without said.' } };
  }
  if (ask === 'valcheck' && b.ack) {
    var o = c.vehicles.filter(function (x) { return String(x.n) === String(b.n); })[0];
    if (!o) return { result: { ok: false, sentToChat: false, note: 'No such vehicle. Ask cover.' } };
    var amt = /([\d,]{4,})/.exec(ack), val = /^\W*use/.test(ack) ? o.x.value : /^\W*keep/.test(ack) ? (o.x.lastValue || o.x.value) : amt ? girNum_(amt[1]) : 0;
    if (!(val > 0)) return { result: { ok: true, sentToChat: false, note: 'Ask valpick with n = ' + o.n + '.' } };
    wa.s2 = wa.s2 || {}; wa.s2.vals = wa.s2.vals || {}; wa.s2.vals[o.n] = val;
    var comp = c.vehicles.filter(function (x) { return !girWaTpd_(x, wa); });
    if (comp.every(function (x) { return wa.s2.vals[x.n]; })) wa.s2.val = true;
    var last = o.x.lastValue || o.x.value, far = last && Math.abs(val - last) / last > 0.2;
    if (far) wa.valuation = (wa.valuation || []).concat([c.vName(o)]);
    girWaSaveState_(key, st, wa);
    girLog_(key, r, 'WhatsApp: value for ' + c.vName(o) + ': ' + girWhole_(val) + (far ? ' (more than 20% from last year: valuation)' : ''), 'the client', '');
    return { ask: 'cover', b: Object.assign({}, b, { ask: 'cover', ack: '', said: '', n: '' }), noted: 'Thank you, ' + first + ', that\u2019s noted.' + (far ? ' As it changes by more than 20%, Guardian General needs a valuation, and we\u2019ll arrange it for you.' : '') };
  }
  if (ask === 'paidonline' && b.ack) {
    var a2 = /went through|^\W*yes/.test(ack) ? 'yes' : /later/.test(ack) ? 'later' : /help|^\W*no/.test(ack) ? 'no' : ack;
    return { ask: ask, b: Object.assign({}, b, { ack: a2 }) };
  }
  if (ask === 'collect' && b.ack) {
    var how = /cash/.test(String(b.how || '')) ? 'cash' : 'cheque', two = /2|two/.test(ack), pm = /pm|after/.test(ack);
    wa.collect = { how: how, day: two ? girAddWorking_(today, 2) : girNextWorking_(today), slot: pm ? 'afternoon' : 'morning' }; girWaSaveState_(key, st, wa);
    return { result: { ok: true, sentToChat: false, note: 'Ask colladdr.' } };
  }
  if (ask === 'colladdr' && (b.ack || b.why)) {
    if (!wa.collect) return { result: { ok: true, sentToChat: false, note: 'Ask pay.' } };
    var held = girWaAddress_(st), addr = String(b.why || '').replace(/\s+/g, ' ').trim();
    if (!addr && /yes|right/.test(ack)) addr = held;
    if (addr.length < 6) return { result: { ok: true, sentToChat: false, note: 'Ask *What address should Pawan come to? Please type the street and town.* then ask colladdr with why = the address.' } };
    wa.collect.address = addr.slice(0, 200); girWaSaveState_(key, st, wa);
    var k = wa.collect;
    return { result: { ok: true, sentToChat: false, note: 'Call Renewal answer with pay = ' + k.how + ', day = ' + k.day + ', slot = ' + k.slot + ', address = ' + k.address + '. Then send: *👍 Thank you. We\u2019ve noted your collection.* Pawan collects it on ' + tDmy_(k.day) + ' in the ' + k.slot + ' and gives a receipt. Then ask cert.' } };
  }
  if (ask === 'cert' && b.ack) {
    var hC = /print/.test(ack) ? 'print' : /deliver/.test(ack) ? 'deliver' : 'collect';
    var ansC = girJ_(st['Client answer'], null) || {}; ansC.delivery = { how: hC, where: String(b.why || '').slice(0, 200), at: gcmWhen_(new Date()) };
    girSave_(key, { 'Client answer': ansC }); st['Client answer'] = JSON.stringify(ansC);
    girLog_(key, r, 'WhatsApp: certificate ' + (hC === 'print' ? 'printed at home (sent here once paid)' : hC === 'deliver' ? 'delivered once paid' : 'collected at the branch once paid'), 'the client', '');
    if (hC === 'deliver' && !b.why) { var a3 = girWaAddress_(st); return { result: { ok: true, sentToChat: false, note: a3 ? 'Ask *Shall we deliver it to ' + a3 + '?* 1. Yes, that\u2019s right 2. Another address; then ask cert again with ack = deliver and why = the address.' : 'Ask *What is the full address, street and town?* then ask cert again with ack = deliver and why = the address.' } }; }
    return { result: { ok: true, sentToChat: false, note: 'Ask permit.' } };
  }
  if (ask === 'permit' && (b.ack || b.said)) {
    var t = String(b.ack || b.said || '').trim();
    if (/skip|later|dont|don\u2019t|not sure/i.test(t)) { girLog_(key, r, 'WhatsApp: permit expiry skipped', 'the client', ''); return { result: { ok: true, sentToChat: false, note: 'Ask done.' } }; }
    var exp = girDateTyped_(t);
    if (!exp) return { result: { ok: true, sentToChat: false, note: 'Send: *Sorry, I didn\u2019t catch that date. Please type it like 15 March 2029, or Skip.*' } };
    var ansP = girJ_(st['Client answer'], null) || {}; ansP.permit = Object.assign(ansP.permit || {}, { exp: exp, at: gcmWhen_(new Date()), via: 'WhatsApp' });
    girSave_(key, { 'Client answer': ansP }); st['Client answer'] = JSON.stringify(ansP);
    var sv = girPermitSave_(gcmText_(st.Contact), { exp: exp }, !c.live);
    girLog_(key, r, 'WhatsApp: permit expires ' + tDmy_(exp), 'the client', (sv && sv.note) || 'saved to Salesforce');
    return { result: { ok: true, sentToChat: false, note: (exp < today ? 'Send: *Thank you. That date has passed, so please renew your permit before you drive.* ' : '') + 'Ask done.' } };
  }
  if (ask === 'incar' && b.ack) {
    /* printed in colour AND in the car; one tap can confirm both, and a partial answer leaves only the car to ask */
    var remI = girJ_(st.Reminders, {}), inc = remI.incar = remI.incar || {}, now2 = gcmWhen_(new Date());
    if (girInCarHow_(st) !== 'print' && !inc.colour) inc.colour = 'delivered or collected';   // handed over by us: the car is all that is asked
    if (/colour|color/.test(ack) && /in my car/.test(ack) || inc.colour && (/in my car/.test(ack) || /^\W*yes/.test(ack))) { inc.colour = inc.colour || now2; inc.yes = now2; }
    else if (/not in (my )?car/.test(ack)) inc.colour = inc.colour || now2;
    inc.answers = (inc.answers || 0) + 1;
    var sayFine = !inc.yes && !inc.fineSaid; if (sayFine) inc.fineSaid = now2;
    girSave_(key, { Reminders: remI });
    var said3 = inc.yes ? (girInCarHow_(st) === 'print' ? 'printed in colour and in the car' : 'in the car') : inc.colour ? 'not in the car yet' : 'not printed yet';
    girLog_(key, r, 'WhatsApp: certificate ' + said3, 'the client', now2);
    /* on record with the date and time: the renewal's log, and its follow-up task in Salesforce (no new field) */
    if (c.live && gcmText_(st['Follow task'])) { try { girFeed_(gcmText_(st['Follow task']), 'Renewal desk · the client confirmed on WhatsApp, ' + now2 + ': certificate ' + said3 + '.'); } catch (e) {} }
    var V3 = GIR_WA_V2, say = girWaFill_(inc.yes ? V3.INCAR_YES : sayFine ? V3.INCAR_FINE : V3.INCAR_AGAIN, { first: first });
    return { result: { ok: true, sentToChat: false, note: 'Send: *' + say + '*' + (inc.yes ? ' The reminders stop.' : '') } };
  }
  return null;
}
/** The new chat's questions. Returns { title, options, extra } or { result } or null (today's question). */
function girWaV2Q_(c) {
  var st = c.st, v = c.v, wa = c.wa, ask = c.ask, b = c.b, first = c.first, V = GIR_WA_V2, C = girWaCover_(), key = c.key, r = c.r;
  var opts = function (taps, thens, alsos) { return taps.map(function (t, i) { return { tap: t, also: (alsos || [])[i] || [], then: thens[i] }; }); };
  var lastPrem = girWaLastPaid_(v).replace(/ on .*$/, '');
  if (ask === 'firstchange') return { title: 'Thank you, ' + first + '. I\u2019m the branch\u2019s motor renewal assistant, and I\u2019ll take you through this one step at a time.\n\n*Has anything changed since last year?*\n\nIt could be the vehicle, its drivers, its use or your address. We ask because incorrect details can affect a claim.',
    options: opts(V.FIRSTCHANGE, GIR_WA_ASK.THEN.firstchange, GIR_WA_ASK.ALSO.firstchange) };
  if (ask === 'review') return { title: '📘 *Would you like a quick look at your policy first, ' + first + '?*\n\nIt\u2019s short, and you can skip it.',
    options: opts(V.REVIEW, ['Ask benefits.', 'Ask whyvalue.', 'Ask cover.'], [['benefits', 'policy', 'cover', 'what'], ['value', 'why', 'worth'], ['skip', 'no', 'later', 'next']]) };
  if (ask === 'benefits') {
    var tpOnly = c.vehicles.length && c.vehicles.every(function (o) { return girWaTpd_(o, wa); });
    if (tpOnly) return { title: (gcmText_(st['TP limits']) || C.tp.limits + '\n\n' + C.tp.limitsStandard), options: opts(V.LIMITS, ['Ask cover.', 'Ask handover with why = wants to ask about more cover than third party.'], [['understand', 'ok', 'fine'], ['more', 'cover', 'comprehensive']]) };
    return { title: C.comp.benefits, options: opts(V.BENEFITS, ['Ask whyvalue.', 'Ask cover.'], [['value', 'why'], ['carry', 'on', 'next', 'ok']]) };
  }
  if (ask === 'whyvalue') return { title: C.comp.whyValue + (girSet_('GIR_WA_AVERAGE') === 'on' ? C.comp.average : ''), options: opts(V.WHYVALUE, ['Ask cover.'], [['check', 'value', 'ok', 'next']]) };
  if (ask === 'valcheck' || ask === 'valpick') {
    var comp = c.vehicles.filter(function (o) { return !girWaTpd_(o, wa); }), vals = (wa.s2 && wa.s2.vals) || {};
    var one = comp.filter(function (o) { return String(o.n) === String(b.n); })[0] || comp.filter(function (o) { return !vals[o.n]; })[0];
    if (!one) { wa.s2 = wa.s2 || {}; wa.s2.val = true; girWaSaveState_(key, st, wa); return { result: { ok: true, sentToChat: false, options: [], note: 'No comprehensive vehicle to value. Ask cover.' } }; }
    var lastV = one.x.lastValue || one.x.value, pct = girSuggestPct_(), sug = one.x.value;
    var ack2 = function (a) { return 'Ask valcheck with n = ' + one.n + ' and ack = ' + a + '.'; };
    if (ask === 'valpick') {
      var steps = [0.95, 0.85, 0.8].map(function (f) { return Math.round(lastV * f / 1000) * 1000; }).filter(function (a, i, arr) { return a > 0 && a !== sug && arr.indexOf(a) === i; });
      return { title: C.comp.valuePick, options: steps.map(function (a) { return { tap: girWhole_(a), n: one.n, also: [String(a), String(a / 1000) + 'k'], then: ack2('amount ' + a) }; })
        .concat([{ tap: '📝 Another amount', n: one.n, also: ['another', 'other', 'type'], then: 'Ask *Which value, in TT$?* then ask valcheck with n = ' + one.n + ' and ack = amount <their figure>.' }]), extra: { n: one.n, vehicle: c.vName(one) } };
    }
    var line = sug && sug !== lastV ? 'A vehicle loses value each year, so we recommend *' + girWhole_(sug) + '* this year, ' + pct + '% lower.' : 'We recommend keeping it at *' + girWhole_(lastV) + '* this year.';
    var t = (comp.length > 1 ? '🚗 *' + c.vName(one) + '*\n\n' : '') + girWaFill_(C.comp.value, { last: girWhole_(lastV), lastPremium: lastPrem, suggestLine: line });
    var o2 = sug && sug !== lastV
      ? [{ tap: ('✅ Use ' + girWhole_(sug)).slice(0, 20), n: one.n, also: ['use', 'recommended', 'yes', 'ok', 'fine'], then: ack2('use') }, { tap: ('Keep ' + girWhole_(lastV)).slice(0, 20), n: one.n, also: ['keep', 'same', 'last'], then: ack2('keep') }]
      : [{ tap: ('✅ Keep ' + girWhole_(lastV)).slice(0, 20), n: one.n, also: ['keep', 'same', 'yes', 'ok'], then: ack2('keep') }];
    o2.push({ tap: '✏️ Another value', n: one.n, also: ['another', 'other', 'different', 'change'], then: 'Ask valpick with n = ' + one.n + '.' });
    return { title: t, options: o2, extra: { n: one.n, vehicle: c.vName(one), proposedValue: String(sug), lastYearValue: String(lastV) } };
  }
  if (ask === 'tpcover' || ask === 'limits') {
    var tpv = c.vehicles.filter(function (o) { return girWaTpd_(o, wa); });
    if (!tpv.length) return { result: { ok: true, sentToChat: false, note: 'No vehicle on third party. Ask cover.' } };
    wa.s2 = wa.s2 || {}; wa.s2.tp = true; girWaSaveState_(key, st, wa);
    if (ask === 'tpcover') return { title: girWaFill_(C.tp.cover, { lastPremium: lastPrem }), options: opts(V.TPCOVER, ['Ask cover.', 'Ask limits.', 'Ask handover with why = wants to ask about more cover than third party.'], [['understand', 'ok', 'fine', 'got'], ['benefits', 'limits', 'see'], ['more', 'cover', 'comprehensive']]) };
    return { title: (gcmText_(st['TP limits']) || C.tp.limits + '\n\n' + C.tp.limitsStandard), options: opts(V.LIMITS, ['Ask cover.', 'Ask handover with why = wants to ask about more cover than third party.'], [['understand', 'ok', 'fine', 'got'], ['more', 'cover', 'comprehensive']]) };
  }
  if (ask === 'pay') {
    var tot = girWaBase_(st, v) + girWaExtras_(st, c.vehicles, wa).reduce(function (a, e) { return a + (e.p && e.p.price || 0); }, 0), known = tot > 0 && girWaTaxKnown_(st, v);
    var bank = girWaProp_('GIR_BANK_DETAILS');
    return { title: 'Thank you for staying with us, ' + first + '.\n\n*How would you like to pay?*\n\n' + (known ? 'Total: ' + girMoney_(tot) + '\n' : '') + '⚡ MyGG Online is the fastest, straight to Guardian General.\n\nTap the button to see every way. To keep you safe, please never type a card number here.',
      options: opts(V.PAY, [
        known ? 'Note pay = online. Call Renewal answer. Then send: *⚡ Here\u2019s your link to pay on MyGG Online*\n' + GIR.PAY.ONLINE + '\n\nPolicy number: *' + (v.policy || gcmText_(st.Policy)) + '*\nAmount: *' + girMoney_(tot) + '*\n\n1️⃣ Choose Trinidad and Tobago\n2️⃣ Tap *Make a Custom Payment*, then motor\n3️⃣ Fill in your details. A code goes to your email. Then ask paidonline.' : 'Note pay = online. No link yet: it comes with the confirmed premium. Call Renewal answer. Then ask cert.',
        'Ask collect with how = cash.', 'Ask collect with how = cheque.',
        (bank ? 'Send the bank details exactly as given here, with the reference: ' + bank.replace(/\s*\n\s*/g, ' / ') + ' · Reference: ' + gcmText_(st.Policy) + '. ' : 'Say our team will send the bank details here. ') + 'Note pay = transfer. Call Renewal answer. Never ask for a receipt or proof: our team confirms it. Then ask cert.',
        'Note pay = card; ask slot. Never take a card number here. Then call Renewal answer. Then ask cert.',
        'Ask paylater.', 'Ask handover with why = wants to talk about paying.'],
        [['online', 'mygg', 'link', 'fastest', 'website'], ['cash'], ['cheque', 'check'], ['bank', 'transfer', 'wire', 'deposit'], ['card', 'phone', 'credit', 'debit'], ['later', 'tomorrow', 'payday'], ['speak', 'agent', 'call', 'person']]),
      extra: { amount: known ? String(girR_(tot)) : '', link: known ? GIR.PAY.ONLINE : '' } };
  }
  if (ask === 'paidonline') return { title: '💳 *Did your payment go through?*\n\nThere\u2019s no rush. Tap here when you\u2019re done, and if anything goes wrong, we\u2019ll help you.',
    options: opts(V.PAIDQ, ['Ask paidonline with ack = yes.', 'Ask payhelp.', 'Ask paylater.'], GIR_WA_ASK.ALSO.paidonline) };
  if (ask === 'payhelp') {
    wa.help = (wa.help || 0) + 1; girWaSaveState_(key, st, wa);
    if (wa.help >= 2) { girLog_(key, r, 'WhatsApp: needed help paying online twice, handed to a person', 'the desk', ''); return { result: { ok: true, sentToChat: false, handover: true, note: 'Ask handover with why = needed help paying online twice.' } }; }
    var pol = v.policy || gcmText_(st.Policy);
    return { title: '🙋 *I\u2019m sorry about that, ' + first + '. Let\u2019s sort it out together. What happened?*',
      options: opts(V.HELP, ['Send: *📧 Please check your junk mail first, as it sometimes lands there. If the code isn\u2019t there, we\u2019ll check the email on your policy and message you here.* Then comment PAYMENT CODE NOT RECEIVED ' + r.policy + ', mentioning Pawan {{@user.76280575}}. When they come back, ask paidonline.',
        'Send: *🔎 Let\u2019s find it together. Your policy number is ' + pol + '. Choose Trinidad and Tobago, then Make a Custom Payment, then motor.* When they come back, ask paidonline.',
        'Send: *💳 I know that\u2019s frustrating. Your bank may have stopped it. Before you try again, please check with the bank that nothing was taken.* When they come back, ask paidonline.',
        'Send: *🌐 Thank you for telling us. Please try once more:* ' + GIR.PAY.ONLINE + ' When they come back, ask paidonline.',
        'Ask pay.', 'Ask handover with why = wants a call about paying.'], [['code', 'otp', 'email'], ['policy', 'find', 'number'], ['card', 'declined', 'bank'], ['page', 'open', 'load', 'site'], ['another', 'other', 'way'], ['call', 'phone', 'person']]) };
  }
  if (ask === 'paylater') return { title: '⏰ *That\u2019s no problem at all. When should we remind you?*\n\nYour cover ends on ' + c.ren + ' if it isn\u2019t renewed, and your certificate is released once you\u2019ve paid. If you need it sooner, please tap Speak to my agent.',
    options: opts(V.LATER, ['Ask paylater with ack = tomorrow. Then send: *👍 Done. We\u2019ll send you the payment link again on that day, so you don\u2019t have to remember. Your certificate follows once you\u2019ve paid.*', 'Ask paylater with ack = 2 days. Then send: *👍 Done. We\u2019ll send you the payment link again on that day, so you don\u2019t have to remember. Your certificate follows once you\u2019ve paid.*', 'Ask handover with why = wants to talk about paying.'], GIR_WA_ASK.ALSO.paylater || [['tomorrow'], ['2', 'two', 'days'], ['speak', 'agent']]) };
  if (ask === 'collect') {
    var how = /cash/.test(String(b.how || '')) ? 'cash' : 'cheque', d1 = girNextWorking_(c.today), d2 = girAddWorking_(c.today, 2);
    var th = function (a) { return 'Ask collect with how = ' + how + ' and ack = ' + a + '.'; };
    return { title: '📅 *When is a good time for us to come to you?*\n\nPawan from our branch will collect it and give you a receipt. Tap the button and choose what suits you.',
      options: opts(V.COLLECT, [th('tomorrow am'), th('tomorrow pm'), th('2 days am'), th('2 days pm')], [['tomorrow', 'morning'], ['tomorrow', 'afternoon'], ['2', 'two', 'morning'], ['2', 'two', 'afternoon']]), extra: { how: how, days: [d1, d2].join(',') } };
  }
  if (ask === 'colladdr') {
    var ad = girWaAddress_(st);
    if (!ad) return { result: { ok: true, sentToChat: false, note: 'Ask *What address should Pawan come to? Please type the street and town.* then ask colladdr with why = the address.' } };
    return { title: '📍 *Is this the right address for Pawan?*\n\n' + ad, options: opts(V.ADDR, ['Ask colladdr with ack = yes.', 'Ask *What address should Pawan come to? Please type the street and town.* then ask colladdr with why = the address.'], [['yes', 'right', 'correct'], ['another', 'other', 'different', 'no']]) };
  }
  if (ask === 'cert') return { title: 'We\u2019re almost there.\n\n*How would you like to get your certificate?*\n\nIt\u2019s released once your payment is confirmed. If you print it at home, we\u2019ll send it here with a jacket to keep it in. A colour printer is best for the jacket.',
    options: opts(V.CERT, ['Ask cert with ack = print.', 'Ask cert with ack = deliver.', 'Ask cert with ack = collect.'], [['print', 'home', 'myself'], ['deliver', 'bring', 'drop'], ['collect', 'branch', 'office', 'pick']]) };
  if (ask === 'permit') {
    var p = v.permit || {};
    if (p.exp && p.exp > c.today) return { result: { ok: true, sentToChat: false, note: 'Their permit is on file until ' + tDmy_(p.exp) + ': never ask for it. Ask done.' } };
    var t2 = girWaV2Head_('permit') + 'This is the last question, and thank you for your patience.\n\n*When does your driver\u2019s permit expire?*\n\nPlease type the full date, like 15 March 2029, or Skip.';
    if (c.ph && girWaOn_()) { try { girWaApi_('post', '/contact/phone:' + encodeURIComponent(c.ph) + '/message', { channelId: GIR_WA.CHANNEL, message: { type: 'quick_reply', title: t2, replies: ['⏭️ Skip'] } }); } catch (e) {} }
    girLog_(key, r, 'WhatsApp: asked permit', 'the desk', '');
    return { result: { ok: true, ask: 'permit', sentToChat: !!(c.ph && girWaOn_()), question: t2, note: (c.ph && girWaOn_() ? 'The question is ALREADY in the chat. ' : 'Ask: ' + t2 + ' ') + 'When they type a date, ask permit with ack = their words. Skip: ask permit with ack = skip.' } };
  }
  if (ask === 'done') {
    if (c.ph && girWaOn_()) { try { girWaText_(c.ph, girWaFill_(V.DONE, { first: first })); } catch (e) {} }
    girLog_(key, r, 'WhatsApp: all done', 'the desk', '');
    return { result: { ok: true, sentToChat: !!(c.ph && girWaOn_()), note: (c.ph && girWaOn_() ? 'The last message is ALREADY in the chat.' : 'Send: *' + girWaFill_(V.DONE, { first: first }) + '*') + ' Then stop.' } };
  }
  if (ask === 'incar') {
    var incQ = (girJ_(st.Reminders, {}) || {}).incar || {};
    if (incQ.yes) return { result: { ok: true, sentToChat: false, note: 'They already confirmed it is printed in colour and in the car. Ask nothing more about it.' } };
    if (incQ.colour || girInCarHow_(st) !== 'print') return { title: girWaFill_(V.INCAR_Q_CAR, { first: first }), options: opts(V.INCARONLY, ['Ask incar with ack = in my car.', 'Ask incar with ack = not yet.'], [['yes', 'car', 'in'], ['not', 'yet', 'no']]) };
    return { title: girWaFill_(V.INCAR_Q, { first: first }), options: opts(V.INCAR, ['Ask incar with ack = colour, in my car.', 'Ask incar with ack = not in my car yet.', 'Ask incar with ack = not printed yet.'], [['yes', 'colour', 'color', 'car'], ['not', 'car', 'yet'], ['not', 'printed', 'print']]) };
  }
  return null;
}

/** The team's copy of a renewal message, as an internal comment in the client's chat (GIR_TEAM_COPY). */
function girTeamTags_(ids) { return String(ids || '').split(/[,;\s]+/).filter(function (x) { return /^\d{6,}$/.test(x); }).map(function (x) { return '{{@user.' + x + '}}'; }).join(' '); }
function girTeamCopy_(st, r, phone, name, params, t) {
  if (girSet_('GIR_TEAM_COPY') !== 'on' || !phone) return false;
  var body = String(t.body || '').replace(/\{\{(\d+)\}\}/g, function (m, n) { return girWaVar_(params[Number(n) - 1]); });
  var rem = girJ_(st.Reminders, {}), key = gcmText_(st.Key) || r.key; rem.team = rem.team || {}; rem.team.lastSent = { name: name, at: gcmWhen_(new Date()) }; rem.team.replied = '';
  girSave_(key, { Reminders: rem }); st.Reminders = JSON.stringify(rem);
  var link = girSet_('GIR_CHAT_LINK');
  girWaComment_(phone, 'SENT TO THE CLIENT · ' + name + ' · ' + (r.client || gcmText_(st.Client)) + ' · policy ' + (r.policy || gcmText_(st.Policy)) + '\n' + body.slice(0, 3000) + (link && rem.team.contactId ? '\n' + link.replace('{contactId}', rem.team.contactId) : '') + '\n' + girTeamTags_(girSet_('GIR_TEAM_IDS')));
  return true;
}
/** The client answered: Pawan is told (GIR_TEAM_REPLY: their first reply to each message, or every tap). */
function girTeamReply_(st, r, phone, said) {
  var mode = girSet_('GIR_TEAM_REPLY'); if (girSet_('GIR_TEAM_COPY') !== 'on' || mode === 'off') return false;
  var rem = girJ_(st.Reminders, {}), key = gcmText_(st.Key) || r.key; rem.team = rem.team || {};
  if (mode === 'first' && rem.team.replied) return false;
  var ph = phone || (gcmText_(st.Test) === 'Y' || !girLive_() ? girWaPhone_(girWaProp_(GIR_WA.TEST_PROP)) : girWaPhone_((girJ_(st['Client view'], null) || {}).mobile || ''));
  if (!ph) return false;
  rem.team.replied = gcmWhen_(new Date()); girSave_(key, { Reminders: rem }); st.Reminders = JSON.stringify(rem);
  girWaComment_(ph, 'CLIENT REPLIED · ' + (r.client || gcmText_(st.Client)) + ' · policy ' + (r.policy || gcmText_(st.Policy)) + ': "' + String(said || '').slice(0, 120) + '"' + (rem.team.lastSent ? ' (to ' + rem.team.lastSent.name + ')' : '') + '\n{{@user.76280575}}');
  return true;
}

/* ── THE PREMIUM CHECK (30 Dec 2026, behind GIR_PREM_CHECK). Like with like, tax included. Held for the team when the
   notice has no tax line (that check runs whatever the switch: girWaTaxKnown_), when the notice and Salesforce differ,
   when the policy or a vehicle on the notice does not match, or when the change from last year passes
   GIR_PREM_CHANGE_PCT. A normal change goes straight to the client. A value the client changed is repriced by Guardian
   General, so this year's figure is not shown. Last year's figure is a payment or premium on record, never a quote; with
   none it is left out and the client is not asked. ── */
/** Salesforce's own total, tax included, for this renewal: its new cover terms, once made. 0 when there is none to compare. */
function girPremSf_(st) {
  var risks = girJ_(st['New risks'], []).filter(String);
  if (!risks.length || !tSfOn_()) return 0;
  try { return girR_(gcmQuery_('SELECT Total_Premiums_Gov_t_Inclusive__c FROM Risk_Details__c WHERE Id IN (' + gcmIn_(risks) + ')').reduce(function (a, x) { return a + girNum_(x.Total_Premiums_Gov_t_Inclusive__c); }, 0)); } catch (e) { return 0; }
}
function girPremCheck_(st, v, wa, vehicles, last) {
  if (girSet_('GIR_PREM_CHECK') !== 'on') return {};
  var n = girJ_(st.Notice, null) || {}, prem = girJ_(st.Premium, null) || {}, total = Number(prem.total) || Number(v.total) || Number(n.total) || 0;
  var s2 = (wa && wa.s2) || {}, vals = s2.vals || {};
  var changed = (vehicles || []).some(function (o) { var c = vals[o.n]; if (!c) return false; var priced = (n.items || []).filter(function (it) { return it.reg && o.x.vehicle && it.reg.replace(/\W/g, '') === String(o.x.vehicle).replace(/\W/g, ''); })[0]; return Math.abs(c - ((priced && priced.value) || o.x.value)) >= 1; });
  if (changed) return { repriced: true };
  if (!(prem.total > 0) && !(Number(v.tax || n.tax || 0) > 0)) return { hold: 'the notice shows no tax line, so its total may be before tax' };
  if (n.policy && v.policy && girPolNorm_(n.policy) !== girPolNorm_(v.policy)) return { hold: 'the notice is for another policy (' + n.policy + ')' };
  var regs = (n.items || []).map(function (it) { return String(it.reg || '').replace(/\W/g, ''); }).filter(String);
  var missing = regs.length ? (vehicles || []).filter(function (o) { return o.x.vehicle && regs.indexOf(String(o.x.vehicle).replace(/\W/g, '')) < 0; }) : [];
  if (missing.length) return { hold: 'the notice does not list ' + missing.map(function (o) { return o.x.vehicle; }).join(', ') };
  var sf = girPremSf_(st);
  if (sf > 0 && Math.abs(sf - total) > 1) return { hold: 'the notice says ' + girMoney_(total) + ' and Salesforce ' + girMoney_(sf) + (Math.abs(sf / total - 1.06) < 0.002 ? ' (6% apart: the notice looks before tax)' : '') };
  var pct = girSetNum_('GIR_PREM_CHANGE_PCT');
  if (last > 0 && pct > 0 && Math.abs(total - last) / last * 100 > pct) return { hold: 'this year\'s ' + girMoney_(total) + ' is more than ' + pct + '% from last year\'s ' + girMoney_(last) };
  return { ok: true };
}
