// One e-mail a day for the admin staff (3 December 2026, 2026-12-03a).
// Ricky: "from 3 emails a day on reminders to 1 email to the admin staff, which must be actioned"; attendance from the
// Salesforce log-in; "the opens are done in the afternoon unless the pendings are cleared". Pinned here:
//   the 11:30 e-mail: log-in time, the managers' unanswered notes first, pendings as the morning block, the rest as the
//   afternoon, the scrub and log-out; Kamla copied; nothing to the desk twice;
//   the noon and 3pm nudges, and the morning, midday, lunch and close-out e-mails do not go;
//   a Salesforce log-in signs a desk in at the log-in time; no log-in AND nothing done by start + 60 is absent, and a
//   desk with no log-in but work done in Salesforce is not.
const { makeEnv } = require('./harness');
let fails = 0;
const ok = (l, c, x = '') => { console.log((c ? '  PASS  ' : '  FAIL  ') + l + (x && !c ? '  ' + x : '')); if (!c) fails++; };
const env = makeEnv({ props: { ONE_MAIL: 'on' } });
const DAY = '2026-12-03';
env.todayISO_ = () => DAY;
const mails = [];
env.mailSend_ = o => { mails.push(o); return 'relay'; };
env.emailFor_ = s => s + '@example.com';
env.nameFor_ = s => ({ sasha: 'Sasha Lalla', azariah: 'Azariah Griffith', kamla: 'Kamla Dookran' })[s] || s;
env.roster_ = () => [];
env.sfkConfigured_ = () => true;
env.sfkToken_ = () => ({ instance_url: 'https://sf.example.com' });
env.sfkUsers_ = () => ({ sasha: { id: 'U1' }, azariah: { id: 'U2' }, kamla: { id: 'U3' }, elizabeth: { id: 'U4' }, pawan: { id: 'U5' } });
env.sfkOpenBook_ = () => ({ sasha: {
  Pendings: [{ id: '00TP1', subject: 'PMAR - Client One', due: '2026-12-01', late: true }, { id: '00TP2', subject: 'UW - Client Two', due: DAY, late: false }],
  Servicing: [{ id: '00TS1', subject: 'SQ - Client Three', due: DAY, late: false }, { id: '00TS2', subject: 'Not due yet', due: '2026-12-09', late: false }] } });
env.wdNews_ = () => ({ items: [
  { k: 'note', id: '00TP1', s: 'PMAR - Client One', by: 'Mr Rampersad', role: 'bm', said: 'Where is the medical?', answered: false },
  { k: 'note', id: '00TS1', s: 'SQ - Client Three', by: 'Sasha', role: 'desk', said: 'x', answered: false },
  { k: 'note', id: '00TS9', s: 'Old ask', by: 'Mrs Dookran', role: 'bma', said: 'Done?', answered: true }] });

console.log('\nThe 11:30 e-mail:\n');
env.sendOneMail_({ staffId: 'sasha', name: 'Sasha Lalla' }, DAY, '07:09');
let m = mails[0] || {}, h = m.htmlBody || '';
ok('one e-mail to the desk', mails.length === 1 && m.to === 'sasha@example.com');
ok('Kamla is copied, nobody else', m.cc === 'kamla@example.com', m.cc);
ok('it gives the Salesforce log-in time', /logged in at <b>7:09am<\/b>/.test(h), h.slice(0, 400));
ok('Mr Rampersad\'s unanswered note is first; a desk\'s own and an answered note are not listed', /Answer these first \(1\)/.test(h) && /Where is the medical/.test(h) && !/Done\?/.test(h));
ok('the two pendings due are the morning\'s block, with the rule', /Pendings: this morning.{0,30}\(2\)/.test(h) && /Pendings come first/.test(h));
ok('the rest due is the afternoon; a task not yet due is not listed', /the afternoon \(1\)/.test(h) && /SQ - Client Three/.test(h) && !/Not due yet/.test(h));
ok('it asks for the scrub before lunch and 30 minutes before leaving, then log out', /Before lunch, and again 30 minutes before you leave/.test(h) && /log out of Salesforce/.test(h));
ok('the subject counts what is to action', /4 to action/.test(m.subject), m.subject);
mails.length = 0;
env.sendOneMail_({ staffId: 'azariah', name: 'Azariah Griffith' }, DAY, '');
ok('no log-in: said in red and in the subject', /no log-in from you today/.test(mails[0].htmlBody) && /no Salesforce log-in/.test(mails[0].subject));
mails.length = 0;
env.sendOneMail_({ staffId: 'kamla', name: 'Kamla Dookran' }, DAY, '06:24');
ok('Kamla\'s own e-mail copies nobody', !mails[0].cc, mails[0].cc);

console.log('\nThe other e-mails are off:\n');
ok('no noon nudge', /not sent/.test(env.remindMidday()));
ok('no 3pm chase', /not sent/.test(env.remindCheckpoint()));
ok('ONE_MAIL off brings them back', (env.PropertiesService.getScriptProperties().setProperty('ONE_MAIL', 'off'), !env.oneMailOn_()));
env.PropertiesService.getScriptProperties().setProperty('ONE_MAIL', 'on');

console.log('\nAttendance from Salesforce:\n');
env.sfkUtcAt_ = () => '2026-12-03T04:00:00Z';
env.sfkQuery_ = q => /FROM LoginHistory/.test(q) ? [{ UserId: 'U1', LoginTime: '2026-12-03T11:09:18.000+0000' }, { UserId: 'U1', LoginTime: '2026-12-03T15:00:00.000+0000' }] : [];
const logins = env.sfLoginsToday_(DAY);
ok('Sasha\'s first log-in, 11:09 UTC, is 7:09am here', logins.sasha === 7 * 60 + 9, JSON.stringify(logins));
const rec = []; env.recordAttendance_ = p => { rec.push(p); return {}; };
const present = {}, absent = { sasha: 1 };
const synced = env.sfLoginSync_(DAY, 7 * 60 + 30, present, absent);
ok('she is signed in on the register at the log-in time, through Salesforce', synced.join() === 'sasha' && rec[0].at === '07:09' && rec[0].via === 'Salesforce log-in', JSON.stringify(rec));
ok('and is no longer counted absent', present.sasha === '07:09' && !absent.sasha);
ok('the sync runs once per ten minutes', env.sfLoginSync_(DAY, 7 * 60 + 31, {}, {}).length === 0);
ok('a desk may be marked absent at start + 60, not start + 5', env.absentDueAt_('azariah', DAY, 8 * 60) === 9 * 60);

let marked = [];
env.autoAbsentOn_ = () => true;
env.scheduleFor_ = () => ({ hours: '8am – 4pm' });
env.writeAutoAbsent_ = sid => { marked.push(sid); return true; };
env.sfkDayFor_ = sid => sid === 'elizabeth' ? { lastAt: 8 * 60 + 40 } : { lastAt: null };
env.autoAbsentTick_(DAY, 9 * 60 + 5, { sasha: '07:09' }, {});
ok('no log-in and nothing done by 9:00: absent', marked.indexOf('azariah') > -1, marked.join());
ok('no log-in but work done in Salesforce: not absent (a session left open)', marked.indexOf('elizabeth') < 0, marked.join());
ok('signed in from Salesforce: not absent', marked.indexOf('sasha') < 0);

console.log(fails ? '\n' + fails + ' FAILED' : '\nall green');
process.exit(fails ? 1 : 0);
