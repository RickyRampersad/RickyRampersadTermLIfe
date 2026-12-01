// HELP 868: handed in, but not showing on head office's report (1 December 2026). The Log Book says who received it; after three
// working days that person is asked in writing, copying the agent and the branch manager, and asked again every three working days
// until it clears. Preview mode sends to the branch manager only. Subjects carry no time. Every person and policy is invented.
process.env.GS_PATH = __dirname + '/../apps-script/Help868.gs';
const { makeEnv } = require('./harness');
let fails = 0;
const ok = (l, c, x = '') => { console.log((c ? '  PASS  ' : '  FAIL  ') + l + (x ? '  ' + x : '')); if (!c) fails++; };
const env = makeEnv(); env.tTz_ = () => 'America/Port_of_Spain';
const realFmt = env.Utilities.formatDate;
env.Utilities.formatDate = (d, tz, f) => { const M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  if (f === 'd MMM') return d.getDate() + ' ' + M[d.getMonth()]; if (f === 'u') return String(d.getDay() || 7); if (f === 'yyyy-MM-dd') return d.toISOString().slice(0, 10); return realFmt(d, tz, f); };
// a tiny tab
const grid = [];
const tab = { getLastRow: () => grid.length + 1,
  getRange: (r, c, nr, nc) => ({ getValues: () => grid.slice(r - 2, r - 2 + nr).map(x => x.slice(0, nc)),
    setValues: v => { grid[r - 2] = v[0].slice(); }, setValue: v => { grid[r - 2][c - 1] = v; } }) };
env.help868Own_ = () => ({}); env.help868Tab_ = () => tab;
env.tTeam_ = () => ({ people: [{ name: 'Pat Support', email: 'pat@example.com' }, { name: 'Lee Other', email: 'lee@example.com' }] });
env.help868StaffMail_ = n => ({ 'Dana Agent': 'dana@example.com', 'Kim Owner': 'kim@example.com' })[n] || '';
env.help868TaskOwner_ = () => 'Kim Owner';
const props = { HELP868_FRESH_TO: 'bm@example.com' }; env.help868Prop_ = k => props[k] || '';
const sent = []; env.tMsSend_ = (to, subject, html, o) => sent.push({ to, subject, html, cc: (o && o.cc) || '' });
const hit = { kind: 'logbook', day: '2026-11-20', sentDay: '2026-11-23', staff: 'Pat', transmittal: 'T-0042', doc: 'Fact Find Form' };

// too soon: handed in on Friday, asked nothing on Monday
ok('too soon: nothing asked inside three working days',
  env.help868NotShowing_('5000000901', 'SAM SAMPLE', 'Dana Agent', 'Fact Find Form', Object.assign({}, hit, { sentDay: '2026-11-27' }), new Date('2026-11-30T09:00:00')) === null && !sent.length);

// preview (the default): the branch manager only
let a = env.help868NotShowing_('5000000901', 'SAM SAMPLE', 'Dana Agent', 'Fact Find Form', hit, new Date('2026-12-01T09:00:00'));
ok('preview goes to the branch manager only', sent.length === 1 && sent[0].to === 'bm@example.com' && /Preview · would go to pat@example\.com/.test(sent[0].subject), JSON.stringify(sent[0] && sent[0].to));
ok('the line for the agent names who was asked', a && /Not showing on head office's report 8 days after it was handed in: I have asked Pat in writing why, and copied you\./.test(a.line), a && a.line);
ok('recorded on the tab', grid.length === 1 && grid[0][0] === '5000000901' && grid[0][4] === 'Pat Support' && grid[0][9] === 1, JSON.stringify(grid[0]));

// asked again inside three working days: no second e-mail, the line says when
sent.length = 0;
a = env.help868NotShowing_('5000000901', 'SAM SAMPLE', 'Dana Agent', 'Fact Find Form', hit, new Date('2026-12-02T09:00:00'));
ok('no second e-mail inside three working days', !sent.length);
ok('says when it was asked', a && /I asked Pat in writing on 1 Dec why/.test(a.line), a && a.line);

// live: to the person who received it, the agent and branch manager copied
props.HELP868_ACTIONS = 'on';
a = env.help868NotShowing_('5000000901', 'SAM SAMPLE', 'Dana Agent', 'Fact Find Form', hit, new Date('2026-12-07T09:00:00'));
const m = sent[0] || {};
ok('live: to the staff member who received it', m.to === 'pat@example.com', m.to);
ok('live: the agent and branch manager copied', /dana@example\.com/.test(m.cc) && /bm@example\.com/.test(m.cc), m.cc);
ok('subject: who, which policy, what; no time', m.subject === 'Not showing on the pending report: Sam Sample, 5000000901 (Fact Find Form)' && !/\d{1,2}(:\d\d)?\s*(am|pm)|noon|today|by /i.test(m.subject), m.subject);
ok('the evidence: logged, received by, transmittal, sent', /logged on 20 Nov, received by Pat, transmittal T-0042, sent on 23 Nov/.test(m.html));
ok('asks for the answer, with no clock', /Please action this and reply to all with:/.test(m.html) && !/by noon|by \d|within \d+ hours/i.test(m.html));
ok('the second request says so', /This is request 2\./.test(m.html));
ok('the tab counts it', grid.length === 1 && grid[0][9] === 2, JSON.stringify(grid[0]));

// no Log Book receiver: the Salesforce task owner is asked
sent.length = 0;
a = env.help868NotShowing_('5000000902', 'SAM SAMPLE', 'Dana Agent', 'Medical', { kind: 'mail', day: '2026-11-20' }, new Date('2026-12-01T09:00:00'));
ok('no receiver in the Log Book: the task owner is asked', sent[0] && sent[0].to === 'kim@example.com' && /A support@ e-mail of 20 Nov shows it was sent/.test(sent[0].html), sent[0] && sent[0].to);

// off: nothing
props.HELP868_ACTIONS = 'off'; sent.length = 0;
ok('off: nothing sent', env.help868NotShowing_('5000000903', 'SAM SAMPLE', 'Dana Agent', 'Medical', hit, new Date('2026-12-07T09:00:00')) === null && !sent.length);
// nobody to ask
props.HELP868_ACTIONS = 'on'; env.help868TaskOwner_ = () => '';
ok('nobody to ask: no e-mail', env.help868NotShowing_('5000000904', 'SAM SAMPLE', 'Dana Agent', 'Medical', { kind: 'mail', day: '2026-11-20' }, new Date('2026-12-07T09:00:00')) === null);
console.log(fails ? '\n' + fails + ' FAILED' : '\nALL PASS'); process.exit(fails ? 1 : 0);
