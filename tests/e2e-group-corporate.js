// A corporate client with general insurance (28 November 2026): its service page signs in with a policy number and has no
// employee tabs; the staff page marks it and lets the branch manager add one. The backend is mocked; every company,
// policy number and code is invented. Phone and laptop; no sideways scroll, no page errors.
// Run: node tests/e2e-group-corporate.js
const { chromium } = require('playwright'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), PORT = 8876, BASE = 'http://localhost:' + PORT + '/groupclientmanagement/';
let fails = 0, passes = 0;
const ok = (l, c, x = '') => { console.log((c ? '  PASS  ' : '  FAIL  ') + l + (x && !c ? '  ' + x : '')); if (!c) fails++; else passes++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const up = () => new Promise(res => http.get(BASE, r => { r.resume(); res(true); }).on('error', () => res(false)));
const json = (route, o) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
const gif = route => route.fulfill({ status: 200, contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64') });
const sideways = page => page.evaluate(() => { window.scrollTo(600, window.scrollY); const x = window.scrollX; window.scrollTo(0, window.scrollY); return x === 0; });

const item = (id, cat, title) => ({ id, cat, title, type: 'Servicing', who: '', owner: 'Kerry Sample', opened: '2026-11-10', age: 18, due: '2026-12-04', late: false,
  ref: '', status: 'In progress with us', done: 'With our team.', story: null, comments: [], answer: null });
const CLIENT = { ok: true, group: 'Blue Marlin Trading Co. Ltd', kind: 'general', signWord: 'policy number', staff: 'Kerry Sample', asAt: '28 Nov 2026, 6:05 AM',
  today: '2026-11-28', respondBy: '2026-12-04', items: [item('t1', 'Motor', 'Fleet schedule: two vehicles to add'), item('t2', 'Property', 'Building sum insured: valuation booked')],
  record: [], doneWeek: 1, nextLetter: 'Monday 30 Nov, 10:30', year: null, pending: [], coming: null, billing: null };
const REN = { ok: true, renewals: [{ key: 'TTMOT9911111|2026-12', policy: 'TTMOT9911111', line: 'Motor', ren: '2027-01-01', stage: 'letter', client: 'Blue Marlin Trading Co. Ltd', items: [], answer: null }] };

(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', ROOT], { stdio: 'ignore' });
  for (let i = 0; i < 60 && !(await up()); i++) await sleep(100);
  const browser = await chromium.launch();
  try {
    /* ── the company's own page ── */
    for (const vp of [{ name: 'phone', width: 390, height: 844, mobile: true }, { name: 'laptop', width: 1440, height: 900, mobile: false }]) {
      console.log('\nA corporate client’s page on a ' + vp.name + ':\n');
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile });
      const page = await ctx.newPage(), errs = [], asked = [];
      page.on('pageerror', e => errs.push(e.message));
      await page.route(/fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com/, r => r.abort());
      await page.route(/script\.google(usercontent)?\.com/, async route => {
        const req = route.request(), q = Object.fromEntries(new URL(req.url()).searchParams.entries());
        let b = q, a = q.action;
        if (req.method() === 'POST') { try { b = JSON.parse(req.postData() || '{}'); a = b.action; } catch (e) { b = {}; } }
        if (!a) return gif(route);
        asked.push(a);
        if (b.lb !== 'TT MOT 9911111' || b.code !== 'BMTCPQRS23') return json(route, { ok: false, error: 'That sign-in and access code do not match.' });
        if (a === 'gcm.client') return json(route, JSON.parse(JSON.stringify(CLIENT)));
        if (a === 'gcm.renGroup') return json(route, REN);
        return json(route, { ok: false, error: 'not for a corporate client (mock): ' + a });
      });
      await page.goto(BASE + 'client.html?tab=billing', { waitUntil: 'domcontentloaded' });
      ok('the sign-in asks for a list bill or policy number', /List bill or policy number/.test(await page.textContent('label[for="lb"]')));
      await page.fill('#lb', 'TT MOT 9911111'); await page.fill('#code', 'BMTCPQRS23'); await page.click('#go');
      await page.waitForSelector('#side .nv', { timeout: 10000 }).catch(() => {});
      await sleep(400);
      ok('a link to the billing opens Home instead: a company has no employee bills', (await page.$eval('#app', el => el.className)) === 'ct-home');
      const nav = await page.$$eval('#side .nv', els => els.map(e => e.dataset.ct || 'more'));
      ok('the menu: Home, items, renewals and help, nothing about employees', JSON.stringify(nav) === '["home","items","renewals","help"]', nav.join(','));
      ok('the header names who looks after it, and says client services, not group', /Kerry Sample/.test(await page.textContent('#hsub')) && (await page.textContent('.brand .bsub')) === 'Client services');
      const opts = await page.$$eval('#todo option', els => els.map(e => e.textContent));
      ok('the drop-down offers nothing about employees', !opts.some(t => /employee|has left/i.test(t)) && opts.some(t => /renewals/.test(t)), opts.join(' | '));
      ok('nothing asked for the people or the forms', !asked.some(a => /clientPeople|clientForm/.test(a)), asked.join(','));
      await page.click('#side [data-ct="items"]'); await sleep(250);
      const app = await page.textContent('#app');
      ok('its items show under its own lines', /Fleet schedule/.test(app) && /Building sum insured/.test(app));
      await page.click('#side [data-ct="help"]'); await sleep(250);
      ok('help speaks of policies and renewals', /a policy, a renewal/.test(await page.textContent('#app')) && /your items and your renewals/.test(await page.textContent('#app')));
      ok('no sideways scroll', await sideways(page));
      if (process.env.SHOTS) { await page.click('#side [data-ct="home"]'); await sleep(300); await page.screenshot({ path: path.join(process.env.SHOTS, 'company-' + vp.name + '.png'), fullPage: false }); }
      if (vp.name === 'phone') ok('on a phone every menu item sits in the tab bar, with no More', (await page.$$('#side [data-more]')).length === 0 &&
        await page.$eval('#side', e => getComputedStyle(e).position === 'fixed'));
      ok('no page errors', !errs.length, errs.join(' | '));
      await ctx.close();
    }

    /* ── the staff page ── */
    console.log('\nThe staff page, as the branch manager:\n');
    const st = o => Object.assign({ open: 2, late: 0, waiting: 0, oldest: 12, done: 4, onTimePct: 90, rating: null, needReason: 0, ready: true, hold: '', why: '', week: 'due',
      nextSendLabel: 'Monday 30 Nov, 10:30', sentThisWeek: '', shown: 2, lastResponse: '' }, o);
    const acct = { to: ['finance@bluemarlin.example'], contact: 'Pat Admin', personal: false, welcome: null, welcomeWhy: '', last: null, rate: null, answer: null, mailWhy: '' };
    const g = (key, name, extra) => Object.assign({ key, name, assigned: 'Kerry Sample', ownerActive: true, bills: [], policies: [], kind: '', own: false, canAct: true, stats: st({}), account: acct, doneToday: [] }, extra);
    const BOARD = { ok: true, role: 'branch', title: 'Branch Manager', me: 'Branch', dow: 6, today: '2026-11-28', refreshed: '28 Nov 2026, 6:05 AM', salesforce: true, nextSend: 'Monday 30 Nov, 10:30',
      canHold: true, canAddCompany: true, hold: { all: null, groups: [] },
      groups: [g('alpha', 'Alpha Bay Co Ltd', { bills: ['ABC 1000'] }), g('blue', 'Blue Marlin Trading Co. Ltd', { kind: 'general', policies: ['TTMOT9911111', 'TTCPL9911112'] })] };
    const COMPANIES = { ok: true, companies: [
      { acct: '0011200001NEWCOAAD', name: 'BLUE MARLIN TRADING CO. LTD', owner: 'Kerry Sample', lines: { Motor: 2, Liability: 1 }, risks: 3, policies: ['TTMOT9911111', 'TTCPL9911112'], onRegister: 'Blue Marlin Trading Co. Ltd' },
      { acct: '0011200001SEACOAAD', name: 'SEA GRAPE ENGINEERING LTD', owner: 'Dana Sample', lines: { Property: 1, Machinery: 1 }, risks: 2, policies: ['TTFAR9922221'], onRegister: '' },
      { acct: '0011200001NOPOLAAD', name: 'NO NUMBER LTD', owner: '', lines: { Motor: 1 }, risks: 1, policies: [], onRegister: '' }] };
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } }), page = await ctx.newPage(), errs = [], posts = [];
    page.on('pageerror', e => errs.push(e.message));
    page.on('dialog', d => d.accept());
    await ctx.addInitScript(() => { if (sessionStorage.getItem('t')) return; localStorage.setItem('rrb-gcm-code', 'TEST'); localStorage.setItem('rrb-gcm-who', 'A00001'); localStorage.setItem('rrb-gcm-page', 'accounts'); sessionStorage.setItem('t', '1'); });
    await page.route(/fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com/, r => r.abort());
    await page.route(/script\.google(usercontent)?\.com/, async route => {
      const req = route.request(), a = new URL(req.url()).searchParams.get('action');
      if (req.method() === 'POST') { const b = JSON.parse(req.postData() || '{}'); posts.push(b); if (b.action === 'gcm.addCompany') return json(route, { ok: true, name: 'SEA GRAPE ENGINEERING LTD', said: 'SEA GRAPE ENGINEERING LTD is on the register.' }); return json(route, { ok: true }); }
      if (!a) return gif(route);
      if (a === 'gcm.board') return json(route, BOARD);
      if (a === 'gcm.companies') return json(route, COMPANIES);
      return json(route, { ok: true });
    });
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#side .nv', { timeout: 15000 });
    await page.click('#side [data-page="accounts"]'); await sleep(300);
    const rows = await page.$$eval('.acc:not(.head)', r => r.map(x => x.innerText));
    const blue = rows.filter(t => /Blue Marlin/.test(t))[0] || '', alpha = rows.filter(t => /Alpha Bay/.test(t))[0] || '';
    ok('a corporate client’s row is marked, with its policy numbers', /Corporate · general insurance/.test(blue) && /Policy TTMOT9911111, TTCPL9911112/.test(blue), blue.slice(0, 200));
    ok('a group’s row is unchanged', /List bill ABC 1000/.test(alpha) && !/Corporate/.test(alpha));
    ok('the search finds a company by its policy number', await (async () => { await page.fill('#accQ', 'TTCPL9911112'); await sleep(200); const n = (await page.$$('.acc:not(.head)')).length; await page.fill('#accQ', ''); await sleep(200); return n === 1; })());
    await page.click('#giAdd');
    await page.waitForSelector('#giList .gico', { timeout: 10000 });
    const li = await page.$$eval('#giList .gico', r => r.map(x => x.innerText));
    ok('the list names each company with its lines and policies', li.length === 3 && /2 motor, 1 liability/.test(li[0]) && /Policy TTFAR9922221/.test(li[1]));
    ok('one already on the register says so; one with no policy number cannot be added', /On the register/.test(li[0]) && /No policy number/.test(li[2]) && (await page.$$('[data-addco]')).length === 1);
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'staff-add.png') });
    await page.click('[data-addco]'); await sleep(500);
    ok('Add sends the account to the backend', posts.some(p => p.action === 'gcm.addCompany' && p.account === '0011200001SEACOAAD'));
    ok('no page errors', !errs.length, errs.join(' | '));
    await ctx.close();
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? `\n${passes} passed, ${fails} failed` : `\n${passes} passed, 0 failed`);
  process.exit(fails ? 1 : 0);
})();
