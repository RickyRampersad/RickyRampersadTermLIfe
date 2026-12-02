// HELP 868: premiums overdue 45, 60 and 90 days, lapses and clawbacks this month (2 December 2026), from the Branch Portfolio.
// Every client, agent and policy number here is invented.
process.env.GS_PATH = __dirname + '/../apps-script/Help868.gs';
const { makeEnv } = require('./harness');
let fails = 0;
const ok = (l, c, x = '') => { console.log((c ? '  PASS  ' : '  FAIL  ') + l + (x ? '  ' + x : '')); if (!c) fails++; };
const env = makeEnv(); env.tTz_ = () => 'America/Port_of_Spain';
const realFmt = env.Utilities.formatDate;
env.Utilities.formatDate = (d, tz, f) => { if (f === 'u') return String(d.getUTCDay() || 7); if (f === 'yyyy-MM-dd') return d.toISOString().slice(0, 10); return realFmt(d, tz, f); };
const sheet = (name, grid) => ({ getName: () => name, getLastRow: () => grid.length, getLastColumn: () => grid[0].length,
  getRange: (r, c, nr = 1, nc = 1) => ({ getValues: () => grid.slice(r - 1, r - 1 + nr).map(row => row.slice(c - 1, c - 1 + nc)) }) });
const H = ['POLICY_ID', 'PORTFOLIO_STATUS', 'STATUS_CODE', 'STATUS_CHANGE_DATE', 'PAID_TO_DATE', 'WRITING_AGENT_ID', 'WRITING_AGENT_NAME', 'CLIENT_FULL_NAME', 'MODAL_PREMIUM_AMOUNT', 'CLAWBACK_RISK', 'CLAWBACK_STATUS', 'CLAWBACK_FIRST_DATE', 'CLAWBACK_AMOUNT'];
const P = [H,
  ['9000000001', 'In force', '1', '', '2026-10-18', 'A1', 'Dana Agent', 'SAM SAMPLE', '250', 'At risk: overdue inside chargeback window', 'No clawback', '', ''],   // 45 today (2 Dec)
  ['9000000002', 'In force', '1', '', '2026-10-03', 'A1', 'Dana Agent', 'TIA TEST', '120', 'Outside chargeback window', 'No clawback', '', ''],                  // 60 today
  ['9000000003', 'In force', '1', '', '2026-09-03', 'A1', 'Dana Agent', 'UMA USER', '80', '', 'No clawback', '', ''],                                              // 90 today
  ['9000000004', 'In force', '1', '', '2026-10-10', 'A1', 'Dana Agent', 'VAL VERIFY', '300', '', 'No clawback', '', ''],                                          // 53: in the band, not today
  ['9000000005', 'In force', '1', '', '2025-01-01', 'A1', 'Dana Agent', 'OLD STOPPED', '50', '', 'No clawback', '', ''],                                          // far past 119: not a call
  ['9000000006', 'Not in force', 'B', '2026-12-01', '2026-09-01', 'A1', 'Dana Agent', 'LIA LAPSE', '90', '', 'No clawback', '', ''],                             // lapsed this month
  ['9000000007', 'Not in force', 'ELV', '2026-11-20', '2026-08-01', 'A1', 'Dana Agent', 'NED NOVEMBER', '90', '', 'No clawback', '', ''],                        // lapsed last month (count only)
  ['9000000008', 'Not in force', 'E', '2026-12-01', '2026-08-01', 'A1', 'Dana Agent', 'SUE SURRENDER', '90', '', 'No clawback', '', ''],                         // surrender: not a lapse
  ['9000000009', 'Not in force', '4', '2026-12-01', '2026-11-01', '10001', 'Dana Agent', 'CAL CLAW', '90', 'Clawed back', 'Clawed back - not reversed', '2026-12-01', '1500'],
  ['9000000010', 'Not in force', '4', '2026-11-01', '2026-10-01', 'A1', 'Dana Agent', 'REV REVERSED', '90', 'Clawed back', 'Clawback reversed', '2026-12-01', '700'],
  ['9000000011', 'In force', '1', '', '2026-10-18', 'A2', 'Lee Agent', 'OTHER CLIENT', '99', '', 'No clawback', '', '']];
const L = [['Agent Id', 'UN', 'BR', 'Policy Id', 'Given Name', 'Surname', 'Agent Name', 'Dispatch Date', 'Delivery Category', 'First Year Commission'],
  ['A00001', '1', 'X', '9000000020', 'ANN', 'UNDELIVERED', 'Dana Agent', '2026-11-06', 'Undelivered', '900'],
  ['A00002', '1', 'X', '9000000021', 'BOB', 'ELSEWHERE', 'Lee Agent', '2026-11-06', 'Undelivered', '400']];
let withListing = true;
env.help868Book_ = () => ({});
env.help868FindTab_ = (ss, prefix) => prefix === 'Branch Portfolio' ? sheet('Branch Portfolio 2026-11-29', P) : withListing && prefix === 'Clawback Listing' ? sheet('Clawback Listing 2026-11-30', L) : null;
const now = new Date('2026-12-02T16:00:00Z');   // a Wednesday
const D = env.help868Dues_(true, now);
ok('kept rows are few: the far-overdue, surrender and reversed are left out', !D.rows.some(r => ['9000000005', '9000000008', '9000000010'].includes(r.p) && r.k !== 'h'), D.rows.map(r => r.p + r.k).join(','));
const f = env.help868DuesFor_(D, env.help868DuesMine_('Dana Agent', 'A1'), now);
ok('45 today', f.marks[0].list.map(x => x.p).join() === '9000000001', f.marks[0].list.map(x => x.p + ':' + x.days).join());
ok('60 today', f.marks[1].list.map(x => x.p).join() === '9000000002');
ok('90 today', f.marks[2].list.map(x => x.p).join() === '9000000003');
ok('the 45 to 59 band holds today\'s 45 and the 53', f.bands[0].list.length === 2);
ok('another agent\'s client never shows', ![].concat(...f.bands.map(b => b.list)).some(x => x.p === '9000000011'));
ok('inside the clawback window counted', f.atRisk === 1);
ok('lapsed this month: B only, the surrender is not a lapse', f.lapses.map(x => x.p).join() === '9000000006');
ok('last month\'s lapse counted beside it', f.lapsesLast === 1);
const g = env.help868DuesFor_(D, env.help868DuesMine_('Dana Agent', 'A10001'), now);
ok('agent number A10001 and 10001 are one agent', g.claws.length === 1 && g.clawAmt === 1500);
ok('the reversed clawback is not shown', !f.claws.some(x => x.p === '9000000010'));
ok('head office listing: the agent\'s undelivered contract', f.listing.length === 1 && f.listing[0].p === '9000000020' && f.listing[0].c === 'Ann Undelivered', JSON.stringify(f.listing));
const t = env.help868DuesText_(f, 'Dana', D.asOf, '', !!D.listing);
ok('message names the client and full policy', /\*Sam Sample, 9000000001\*/.test(t), t);
ok('message says today on a Wednesday', /Hit 45 days today\* \(1\)/.test(t));
ok('message says how old the portfolio is', /Branch Portfolio of 29 Nov/.test(t));
ok('the clawback window is flagged', /⚠️ clawback window/.test(t));
ok('lapses this month with last month beside', /Lapsed in December\* \(1\) · November: 1/.test(t));
const t60 = env.help868DuesText_(f, 'Dana', D.asOf, '60', true);
ok('premiums 60 gives the whole band', /Overdue 60 to 89 days\* \(1\)/.test(t60) && !/Lapsed/.test(t60));
const mon = new Date('2026-11-30T16:00:00Z');   // a Monday: Saturday's and Sunday's 45s count
const m = env.help868DuesFor_(D, env.help868DuesMine_('Dana Agent', 'A1'), mon);
ok('Monday catches the weekend', m.gap === 3 && /since Friday/.test(env.help868DuesText_(m, 'Dana', D.asOf, '', true)));
const n = env.help868DuesNudge_(f);
ok('morning line: counts and a prompt, one line', /^Premiums: 1 reached 45 days, 1 reached 60, 1 reached 90 today; 1 lapsed and 0 clawed back in December; 1 on the clawback listing to save\. Reply PREMIUMS/.test(n) && !/\n/.test(n), n);
ok('morning line empty when nothing', env.help868DuesNudge_(env.help868DuesFor_(D, () => false, now)) === '');
withListing = false; env.help868CacheGetBig_ = () => null;
const D2 = env.help868Dues_(true, now);
ok('no listing tab: said plainly', D2.listing === null && /not in the Branch Portfolio yet/.test(env.help868DuesText_(env.help868DuesFor_(D2, env.help868DuesMine_('Dana Agent', 'A1'), now), 'Dana', D2.asOf, '', false)));
// the action, signed in by number
env.help868Session_ = () => ({ name: 'Dana Agent', no: 'A1', role: 'agent' });
const wa = []; env.help868RioText_ = (d, x) => { wa.push(x); return { ok: true }; };
env.help868Dues_ = () => D;
const r = env.help868Premiums_({}, '8680000001');
ok('help868.premiums sends the list to the chat', r.sentToChat === true && wa.length === 1 && r.counts.hit45 === 1, JSON.stringify(r.counts));
env.help868Session_ = () => ({ name: 'Bo Manager', no: 'A9', role: 'bm' });
const rb = env.help868Premiums_({ scope: 'all' }, '8680000009');
ok('branch manager: one line per agent', rb.scope === 'branch' && rb.byAgent.length === 2 && /Dana Agent\*: 1·1·1 today/.test(wa[1]), wa[1]);
// premiums ride on My pendings with a topic (Penny has no eleventh web call)
env.help868On_ = () => true; env.help868KeyOk_ = () => true; env.help868Rate_ = () => true;
env.help868Session_ = () => ({ name: 'Dana Agent', no: 'A1', role: 'agent' }); wa.length = 0;
const rt = env.help868Route_({ action: 'help868.pendings', phone: '8680000001', topic: 'premiums 60' });
ok('My pendings with topic premiums 60 gives the 60 band', rt.sentToChat === true && /Overdue 60 to 89 days/.test(wa[0]), wa[0]);
wa.length = 0; env.help868Route_({ action: 'help868.pendings', phone: '8680000001', topic: 'clawbacks' });
ok('topic clawbacks gives the clawbacks', /Clawed back in December/.test(wa[0]) && !/Hit 45/.test(wa[0]));
let pend = 0; env.help868Pendings_ = () => { pend++; return { ok: true }; };
env.help868Route_({ action: 'help868.pendings', phone: '8680000001', topic: '' });
ok('no topic: still My pendings', pend === 1);
console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
