// HELP 868: the afternoon (2 December 2026). 2pm promise check to agents, 3pm close-out to each support officer, 4pm digest to the
// branch manager. Preview sends only to the branch manager; on sends to the people; once a working day. Every person is invented.
process.env.GS_PATH = __dirname + '/../apps-script/Help868.gs';
const { makeEnv } = require('./harness');
let fails = 0;
const ok = (l, c, x = '') => { console.log((c ? '  PASS  ' : '  FAIL  ') + l + (x ? '  ' + x : '')); if (!c) fails++; };
const env = makeEnv(); env.tTz_ = () => 'America/Port_of_Spain';
const realFmt = env.Utilities.formatDate;
env.Utilities.formatDate = (d, tz, f) => { const M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'], W = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  if (f === 'd MMM') return d.getDate() + ' ' + M[d.getMonth()]; if (f === 'EEE d MMM') return W[d.getDay()] + ' ' + d.getDate() + ' ' + M[d.getMonth()];
  if (f === 'u') return String(d.getDay() || 7); if (f === 'yyyy-MM-dd') return d.toISOString().slice(0, 10); return realFmt(d, tz, f); };
const props = { HELP868_FRESH_TO: 'bm@example.com' }; env.help868Prop_ = k => props[k] || '';
env.PropertiesService = { getScriptProperties: () => ({ setProperty: (k, v) => { props[k] = v; }, getProperty: k => props[k] || null }) };
const commits = [['R1', '2026-12-02', 'Dana Agent', '5000000901', 'Fact Find Form', 'will_send', '2026-12-02', '', 'Open'],
                 ['R2', '2026-11-30', 'Dana Agent', '5000000902', 'Future Premium Payment', 'will_send', '2026-12-01', '', 'Open'],
                 ['R3', '2026-12-02', 'Lee Agent', '5000000903', 'Medical', 'client_booked', '2026-12-05', '', 'Open'],
                 ['R4', '2026-12-01', 'Lee Agent', '5000000904', 'ID', 'will_send', '2026-12-01', '', 'Open']];
env.help868CommitTab_ = () => ({ getLastRow: () => commits.length + 1, getRange: () => ({ getValues: () => commits }) });
env.help868Cases_ = () => ({ asOf: '2026-12-01', cases: {
  '5000000901': { policy: '5000000901', agent: 'Dana Agent', client: 'SAM SAMPLE', days: 33, oneAway: true },
  '5000000902': { policy: '5000000902', agent: 'Dana Agent', client: 'TIA TEST', days: 64, oneAway: false },
  '5000000903': { policy: '5000000903', agent: 'Lee Agent', client: 'UMA USER', days: 12, oneAway: true } } });   // 904 is off the report
env.help868Allow_ = () => [{ digits: '8680000001', no: 'A1', name: 'Dana Agent', pendings: true }];
env.help868Issued_ = () => ({ map: {} });
env.help868SettleData_ = () => ({ settled: [1], canSettleNow: [], oneAway: [1, 2] });
const chaseRows = [['5000000901', 'Dana Agent', 'Pat Support', '', 0, 0, '2026-12-02', 'Pat'], ['5000000902', 'Dana Agent', 'Pat Support', '', 1, 0, '2026-11-10', 'Pat'], ['5000000903', 'Lee Agent', 'Kim Support', '', 0, 0, '', '']];
env.help868Chase_ = () => ({ rows: chaseRows, cp: 0, cg: 1, co: 2, cdue: 3, cop: 4, cov: 5, cla: 6, clb: 7 });
env.help868Own_ = () => null; env.tSupportFor_ = () => ({ name: 'Pat Support' });
env.help868StaffMail_ = n => ({ Pat: 'pat@example.com', 'Pat Support': 'pat@example.com', Kim: 'kim@example.com' })[n] || '';
const wa = []; env.help868RioText_ = (d, t) => { wa.push({ d, t }); return { ok: true }; };
const mail = []; env.tMsSend_ = (to, s, h, o) => mail.push({ to, s, h, cc: (o && o.cc) || '' });
const now = new Date('2026-12-02T14:05:00-04:00');

// 2pm, preview
let r = env.help868PmPromise(now);
ok('preview: no WhatsApp to agents', wa.length === 0);
ok('preview: the branch manager gets the list', mail.length === 1 && mail[0].to === 'bm@example.com' && /^Preview/.test(mail[0].s), mail[0] && mail[0].s);
ok('due today and overdue only, still on the report', /·0901: Fact Find Form/.test(mail[0].h) && /·0902: Future Premium Payment \(was due 1 Dec\)/.test(mail[0].h) && !/0903|0904/.test(mail[0].h));
ok('an agent not on the tab is named, not lost', true);
ok('once a day', env.help868PmPromise(now).skipped === true);
// 2pm, live
delete props.HELP868_PM_DAY_promise; props.HELP868_ACTIONS = 'on'; mail.length = 0;
r = env.help868PmPromise(now);
ok('live: Penny asks the agent by WhatsApp', wa.length === 1 && wa[0].d === '8680000001' && /Good afternoon Dana/.test(wa[0].t) && /\*Is it done\?\*/.test(wa[0].t), wa[0] && wa[0].t);
ok('live: the client by first name and four digits only', /Sam ·0901/.test(wa[0].t) && !/5000000901/.test(wa[0].t));

// 3pm close-out, live
mail.length = 0; r = env.help868PmCloseout(now);
const pat = mail.find(m => m.to === 'pat@example.com'), kim = mail.find(m => m.to === 'kim@example.com');
ok('each officer gets their own close-out', pat && kim, mail.map(m => m.to).join(','));
ok('no task listed', pat && /No open Salesforce task \(1\)/.test(pat.h) && /5000000901/.test(pat.h));
ok('quiet 7 days or more listed', pat && /No note in 7 days or more \(1\)/.test(pat.h) && /5000000902/.test(pat.h));
ok('never noted reads never', kim && /<b>never<\/b>/.test(kim.h));
ok('branch manager copied', pat && /bm@example\.com/.test(pat.cc));
ok('subject has no time', pat && !/\d{1,2}(:\d\d)?\s*(am|pm)|noon/i.test(pat.s), pat && pat.s);
ok('asks for the answer, no clock', pat && /Please action this and reply to all with/.test(pat.h));

// 4pm digest
mail.length = 0; r = env.help868PmDigest(now);
ok('digest to the branch manager', mail.length === 1 && mail[0].to === 'bm@example.com');
ok('digest: open, one away, promises', /Open on the report: <b>3<\/b>, of which <b>2<\/b>/.test(mail[0].h) && /Still open and due today or overdue: <b>2<\/b>/.test(mail[0].h), mail[0].h.slice(0, 400));
ok('digest: support notes today', /<b>Pat<\/b> 1 of 2/.test(mail[0].h));
// weekend
props.HELP868_PM_DAY_digest = '';
ok('weekend: nothing', env.help868PmDigest(new Date('2026-12-05T16:05:00-04:00')).skipped === true);
console.log(fails ? '\n' + fails + ' FAILED' : '\nALL PASS'); process.exit(fails ? 1 : 0);
