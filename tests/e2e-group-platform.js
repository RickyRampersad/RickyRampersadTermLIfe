// Taking a group off the platform, putting it back and adding a group, on the staff page (9 December 2026: "yes take off
// the platform as well add to platform if possible"). The backend is mocked with invented groups.
// Run: node tests/e2e-group-platform.js   (SHOTS=<dir> saves screenshots)
const { chromium } = require('playwright'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), PORT = 8877, U = 'http://localhost:' + PORT + '/groupclientmanagement/';
let fails = 0, passes = 0;
const ok = (l, c, x = '') => { console.log((c ? '  PASS  ' : '  FAIL  ') + l + (x && !c ? '  ' + x : '')); if (!c) fails++; else passes++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const up = () => new Promise(res => http.get(U, r => { r.resume(); res(true); }).on('error', () => res(false)));
const st = o => Object.assign({ open: 2, late: 0, waiting: 0, oldest: 12, done: 4, onTimePct: 90, rating: null, needReason: 0, ready: true, hold: '', why: '', week: 'due',
  nextSendLabel: 'Monday 14 Dec, 10:30', sentThisWeek: '', shown: 2, lastResponse: '' }, o);
const acct = { to: ['hr@example.invalid'], contact: 'Pat Admin', personal: false, welcome: null, welcomeWhy: '', last: null, rate: null, answer: null, mailWhy: '' };
const g = (key, name, bills) => ({ key, name, assigned: 'Kerry Sample', ownerActive: true, bills, policies: [], kind: '', own: false, canAct: true, stats: st({}), account: acct, doneToday: [] });
const board = role => ({ ok: true, role, title: role === 'branch' ? 'Branch Manager' : 'Support team', me: role === 'branch' ? 'Branch Boss' : 'Kerry Sample', dow: 3, today: '2026-12-09',
  refreshed: '9 Dec 2026, 6:05 AM', salesforce: true, nextSend: 'Monday 14 Dec, 10:30', canHold: role === 'branch', canAddCompany: role === 'branch', canPlatform: role === 'branch',
  hold: { all: null, groups: [] }, offPlatform: [{ key: 'LANTERNBAYMARINE', name: 'LANTERN BAY MARINE', on: '8 Dec 2026', by: 'Deputy Person', why: 'Moved to another branch or agent' }],
  groups: [g('HARBOURPOINTLOGISTICSLTD', 'HARBOUR POINT LOGISTICS LTD', ['01_HARPO00']), g('CEDARGROVEBAKERY', 'CEDAR GROVE BAKERY', ['C901'])] });
const FIND = { ok: true, groups: [
  { acct: '001AAAAAAAAAAAAAAA', name: 'HARBOUR POINT LOGISTICS LTD', owner: 'Kerry Sample', lines: { 'Group Health': 40 }, records: 40, bills: [{ bill: '01_HARPO00', records: 40, onGroup: 'HARBOUR POINT LOGISTICS LTD' }], onRegister: 'HARBOUR POINT LOGISTICS LTD', offRegister: '' },
  { acct: '001DDDDDDDDDDDDDDD', name: 'MANGO TREE TRADING LIMITED', owner: 'Bea Sample', lines: { 'Group Health': 12, 'Group Life': 3 }, records: 15,
    bills: [{ bill: '01_MANGO00', records: 12, onGroup: '' }, { bill: 'TGM9002', records: 3, onGroup: '' }, { bill: 'C901', records: 1, onGroup: 'CEDAR GROVE BAKERY' }], onRegister: '', offRegister: '' },
  { acct: '001CCCCCCCCCCCCCCC', name: 'LANTERN BAY MARINE', owner: 'Bea Sample', lines: { 'Group Health': 4 }, records: 4, bills: [], onRegister: '', offRegister: 'LANTERN BAY MARINE' }] };
const GROUP = { ok: true, canAct: true, reasonDays: 30, ai: false,
  group: { key: 'HARBOURPOINTLOGISTICSLTD', name: 'HARBOUR POINT LOGISTICS LTD', assigned: 'Kerry Sample', ownerActive: true, bills: ['01_HARPO00'], to: ['hr@example.invalid'], toFrom: 'salesforce', contact: 'Pat Admin', personal: [] },
  stats: st({}), account: null, items: [], doneWeek: [], sends: [], responses: [], views: [], record: [], pending: null, coming: null, year: null };
const sideways = page => page.evaluate(() => { window.scrollTo(500, window.scrollY); const x = window.scrollX; window.scrollTo(0, window.scrollY); return x === 0; });

(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', ROOT], { stdio: 'ignore' });
  for (let i = 0; i < 50 && !(await up()); i++) await sleep(100);
  const browser = await chromium.launch();
  try {
    for (const [label, vp, role] of [['branch manager, laptop', { width: 1366, height: 900 }, 'branch'], ['branch manager, phone', { width: 390, height: 844 }, 'branch'], ['staff, laptop', { width: 1366, height: 900 }, 'staff']]) {
      console.log('\n' + label + ':\n');
      const ctx = await browser.newContext({ viewport: vp }), page = await ctx.newPage(), errs = [], posts = [];
      page.on('pageerror', e => errs.push(e.message));
      page.on('dialog', d => d.accept());
      await ctx.addInitScript(() => { if (sessionStorage.getItem('t')) return; ['rrb-gcm-filter', 'rrb-gcm-acc'].forEach(k => localStorage.removeItem(k)); localStorage.setItem('rrb-gcm-code', 'TEST'); localStorage.setItem('rrb-gcm-who', 'A00001'); localStorage.setItem('rrb-gcm-page', 'accounts'); sessionStorage.setItem('t', '1'); });
      await page.route(/fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com/, r => r.abort());
      const json = (route, o) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
      await page.route(/script\.google(usercontent)?\.com/, async route => {
        const req = route.request(), a = new URL(req.url()).searchParams.get('action');
        if (req.method() === 'POST') {
          const b = JSON.parse(req.postData() || '{}'); posts.push(b);
          if (b.action === 'gcm.platform') return json(route, { ok: true, said: b.on ? 'Back on the platform.' : 'Off the platform.' });
          if (b.action === 'gcm.addGroup') return json(route, { ok: true, said: 'MANGO TREE TRADING LIMITED is on the platform.' });
          return json(route, { ok: true });
        }
        if (!a) return route.fulfill({ status: 200, contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64') });
        if (a === 'gcm.board') return json(route, board(role));
        if (a === 'gcm.group') return json(route, GROUP);
        if (a === 'gcm.groupsFind') return json(route, FIND);
        return json(route, { ok: true, invites: [], live: false });
      });
      await page.goto(U, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.plat', { timeout: 15000 });
      const panel = await page.innerText('.plat');
      ok('Every account says how many groups are on the platform and how many were taken off', /2 on, 1 taken off/.test(panel), panel);
      const offList = await page.innerText('.platoff');
      ok('Off the platform lists the group with when, who and why', /LANTERN BAY MARINE/.test(offList) && /off since 8 Dec 2026, by Deputy Person/.test(offList) && /Moved to another branch or agent/.test(offList), offList);
      if (role !== 'branch') {
        ok('staff see the list but no Put back, Add a group or Take off button', !(await page.$('[data-plat]')) && !(await page.$('#grAdd')) && /branch manager’s assistant/.test(panel));
        ok('no page errors', !errs.length, errs.join(' | '));
        await ctx.close(); continue;
      }
      ok('each row carries Take off the platform', (await page.$$('.acc [data-plat][data-on="0"]')).length === 2);
      ok('every button on a row sits inside the table, none cut off at its edge', await page.$eval('.acctable', t => { const r = t.getBoundingClientRect();
        return [...t.querySelectorAll('.acts .btn')].every(b => { const x = b.getBoundingClientRect(); return x.right <= r.right + 0.5 && x.left >= r.left - 0.5; }); }));
      if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'platform-' + (vp.width < 500 ? 'phone' : 'laptop') + '.png'), fullPage: true });

      /* take one off */
      await page.click('.acc [data-plat="CEDARGROVEBAKERY"]');
      await page.waitForSelector('#plGo', { timeout: 5000 });
      ok('the dialog says what comes off and that nothing is deleted', /no weekly letter/.test(await page.innerText('#dlgB')) && /Nothing is deleted/.test(await page.innerText('#dlgB')));
      ok('Take off waits for a reason', await page.$eval('#plGo', b => b.disabled));
      await page.click('[data-pw="No longer a client of the branch"]');
      ok('a reason chip fills the reason and lets it go', !(await page.$eval('#plGo', b => b.disabled)) && await page.$eval('#plWhy', t => t.value) === 'No longer a client of the branch');
      if (process.env.SHOTS && vp.width < 500) await page.screenshot({ path: path.join(process.env.SHOTS, 'platform-off-phone.png') });
      await page.click('#plGo'); await sleep(600);
      const off = posts.find(p => p.action === 'gcm.platform' && p.on === false);
      ok('it posts the group, off, with the reason', !!off && off.group === 'CEDARGROVEBAKERY' && off.why === 'No longer a client of the branch', JSON.stringify(off));
      ok('the dialog closes and the page says so', !(await page.$eval('#dlg', d => d.open)) && /Off the platform/.test(await page.innerText('body')));

      /* put one back */
      await page.click('.platoff [data-plat="LANTERNBAYMARINE"]');
      await page.waitForSelector('#plGo', { timeout: 5000 });
      ok('Put back needs no reason and says it keeps its history and code', !(await page.$eval('#plGo', b => b.disabled)) && /keeps its history and its access code/.test(await page.innerText('#dlgB')));
      await page.click('#plGo'); await sleep(600);
      ok('it posts the group, back on', posts.some(p => p.action === 'gcm.platform' && p.on === true && p.group === 'LANTERNBAYMARINE'));

      /* add a group */
      await page.click('#grAdd');
      await page.waitForSelector('#grList .gico', { timeout: 10000 });
      const li = await page.$$eval('#grList .gico', r => r.map(x => x.innerText));
      ok('the list names each employer with its lines and owner', li.length === 3 && /12 group health, 3 group life/.test(li[1]) && /Bea Sample/.test(li[1]), li[1]);
      ok('one on the platform says so; one taken off offers Put back; the rest offer Add', /On the platform/.test(li[0]) && /Put back/.test(li[2]) && (await page.$$('[data-addgr]')).length === 1);
      const ticks = await page.$$eval('[data-b="1"]', r => r.map(x => x.value + ':' + x.checked));
      ok('its list bills are ticked, except one another group already uses', ticks.join('|') === '01_MANGO00:true|TGM9002:true|C901:false', ticks.join('|'));
      await page.uncheck('[data-b="1"][value="TGM9002"]');
      await page.fill('[data-bx="1"]', 'TGM 9010');
      if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'platform-add-' + (vp.width < 500 ? 'phone' : 'laptop') + '.png') });
      await page.click('[data-addgr="1"]'); await sleep(600);
      const add = posts.find(p => p.action === 'gcm.addGroup');
      ok('Add posts the account with the list bills ticked and typed', !!add && add.account === '001DDDDDDDDDDDDDDD' && add.bills.join('|') === '01_MANGO00|TGM 9010', JSON.stringify(add));
      await page.evaluate(() => dlg.close());

      /* a group's own page */
      await page.click('.acc [data-g="HARBOURPOINTLOGISTICSLTD"]');
      await page.waitForSelector('#bkOff', { timeout: 10000 });
      ok('a group’s own page has Take off the platform beside Billing review', !!(await page.$('#bkBill')));
      ok('no sideways scroll', await sideways(page));
      ok('no page errors', !errs.length, errs.join(' | '));
      await ctx.close();
    }
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? `\n${passes} passed, ${fails} failed` : `\n${passes} passed, 0 failed`);
  process.exit(fails ? 1 : 0);
})();
