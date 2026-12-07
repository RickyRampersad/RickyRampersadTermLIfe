// Employee details on the group's own page (4 December 2026): the link with ?form=details opens Your people on the
// list; the group types a job title, picks a category and a gross yearly salary, and saves. The backend is mocked; the
// group, the people and every figure are invented. Phone and laptop; no sideways scroll, no page errors.
// Run: node tests/e2e-group-census.js        SHOTS=<folder> saves screenshots.
const { chromium } = require('playwright'), path = require('path'), http = require('http'), fs = require('fs'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), PORT = 8874, BASE = 'http://localhost:' + PORT + '/groupclientmanagement/client.html';
let fails = 0, passes = 0;
const ok = (l, c, x = '') => { console.log((c ? '  PASS  ' : '  FAIL  ') + l + (x && !c ? '  ' + x : '')); if (!c) fails++; else passes++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const up = () => new Promise(res => http.get(BASE, r => { r.resume(); res(true); }).on('error', () => res(false)));
const SHOTS = process.env.SHOTS || '';

const CLIENT = { ok: true, group: 'Harbour Point Logistics Ltd', staff: 'Kerry Sample', asAt: '4 Dec 2026, 9:00 AM', today: '2026-12-04', respondBy: '2026-12-04',
  items: [], record: [], doneWeek: 0, nextLetter: 'Monday 7 Dec, 10:30', pending: [], coming: { count: 0, convertAge: 65, depAge: 21, retireYears: 5, convert: [], deps: [], retire: [], nodob: [] } };
/* the job list, made up: a few grocery starter titles and whatever the people hold */
let JOBS = [];
function resetJobs() { JOBS = [['Cashier', 'Staff'], ['Baker', 'Staff'], ['Shelf Packer', 'Staff'], ['Front End Supervisor', 'Supervisor'], ['Store Manager', 'Manager']].map(([title, cat]) => ({ title, cat, set: false })); }
function jobsNow(P) {
  const L = JOBS.filter(j => !j.off).map(j => ({ title: j.title, cat: j.cat, n: 0, avg: 0, mine: !!j.set }));
  (P || LASTP).forEach(p => { if (!p.job) return; let j = L.find(x => x.title.toLowerCase() === p.job.toLowerCase()); if (!j) { j = { title: p.job, cat: p.cat || 'Staff', n: 0, avg: 0, mine: true }; L.push(j); } j.n++; j.mine = true; });
  const rank = { Staff: 0, Supervisor: 1, Manager: 2 };
  return L.sort((a, b) => (rank[a.cat] - rank[b.cat]) || a.title.localeCompare(b.title));
}
let LASTP = [];
function people(saved) {
  const P = [
    { key: '003AAAAAAAAAAA1', name: 'Pat Sample', first: 'Pat', cert: 'TGX0001-00001-00', lines: ['Group Life', 'Group Health'], job: 'Store Clerk', cat: '', pay: 84000, nameFix: '', from: 'records', saved: '', by: '' },
    { key: '003AAAAAAAAAAA2', name: 'Jordan Example', first: 'Jordan', cert: 'TGX0001-00002-00', lines: ['Group Life'], job: '', cat: '', pay: 0, nameFix: '', from: '', saved: '', by: '' },
    { key: 'a02AAAAAAAAAAA5', name: 'Robin Nocontact', first: 'Robin', cert: 'TGX0001-00004-00', lines: ['Group Life'], job: '', cat: '', pay: 0, nameFix: '', from: '', saved: '', by: '' },
  ];
  for (let i = 0; i < 50; i++) P.push({ key: 'k' + i, name: 'Sample Person ' + String(i).padStart(2, '0'), first: 'Sample', cert: '', lines: ['Group Life'], job: 'Driver', cat: 'Staff', pay: 60000, nameFix: '', from: 'you', saved: '2026-12-01', by: 'Lee Tester' });
  (saved || []).forEach(r => { const p = P.find(x => x.key === r.key); if (p) Object.assign(p, { job: r.job || p.job, cat: r.cat || p.cat, pay: Number(String(r.pay || '').replace(/[^\d.]/g, '')) || p.pay, nameFix: r.nameFix || p.nameFix, from: 'you', saved: '2026-12-04', by: 'Lee Tester' }); });
  LASTP = P;
  const by = {}; P.forEach(p => { const c = p.cat || 'Not set'; by[c] = by[c] || { cat: c, n: 0, paid: 0, sum: 0, min: 0, max: 0 }; by[c].n++; if (p.pay) { by[c].paid++; by[c].sum += p.pay; by[c].min = by[c].min ? Math.min(by[c].min, p.pay) : p.pay; by[c].max = Math.max(by[c].max, p.pay); } });
  const J = jobsNow(P);
  return { ok: true, group: CLIENT.group, line: 'life', label: 'Group Life', cats: ['Staff', 'Supervisor', 'Manager'], live: false, minPay: 1000, maxPay: 10000000, people: P,
    jobs: J, starter: 'grocery', starterLabel: 'a grocery or supermarket',
    summary: { total: P.length, job: P.filter(p => p.job).length, pay: P.filter(p => p.pay).length, cat: P.filter(p => p.cat).length,
      byCat: Object.values(by).map(a => ({ cat: a.cat, n: a.n, paid: a.paid, avg: a.paid ? Math.round(a.sum / a.paid) : 0, min: a.min, max: a.max })) } };
}
async function mock(page, W) {
  const json = (route, o) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
  await page.route(/fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com/, r => r.abort());
  await page.route(/script\.google(usercontent)?\.com/, async route => {
    const req = route.request(), q = Object.fromEntries(new URL(req.url()).searchParams.entries());
    let b = q, a = q.action;
    if (req.method() === 'POST') { try { b = JSON.parse(req.postData() || '{}'); a = b.action; } catch (e) { b = {}; } W.posts.push(b); }
    if (!a) return route.fulfill({ status: 200, contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64') });
    if (b.lb !== 'TGX 0001' || b.code !== 'CODE123456') return json(route, { ok: false, error: 'That list bill and access code do not match.' });
    if (a === 'gcm.client') return json(route, JSON.parse(JSON.stringify(CLIENT)));
    if (a === 'gcm.renGroup') return json(route, { ok: true, renewals: [] });
    if (a === 'gcm.clientCensus') { W.reads++; return json(route, people(W.saved)); }
    if (a === 'gcm.clientJobsSave') {
      W.jobPosts.push(b);
      const j = JOBS.find(x => x.title.toLowerCase() === String(b.title).toLowerCase());
      if (b.op === 'add') { if (j) Object.assign(j, { cat: b.cat, set: true, off: false }); else JOBS.push({ title: b.title, cat: b.cat, set: true }); }
      if (b.op === 'cat' && j) Object.assign(j, { cat: b.cat, set: true });
      if (b.op === 'remove' && j) j.off = true;
      return json(route, { ok: true, said: b.title + (b.op === 'remove' ? ' is off your list.' : ' saved.'), jobs: jobsNow() });
    }
    if (a === 'gcm.clientCensusSave') { W.saved = (W.saved || []).concat(b.rows); return json(route, { ok: true, saved: b.rows.length, test: true, said: 'Saved: ' + b.rows.length + ' people. This is a test run: our team has the details, and our records are not changed yet.' }); }
    return json(route, { ok: false, error: 'Unknown action (mock): ' + a });
  });
}
const noSideways = page => page.evaluate(() => { window.scrollTo(600, window.scrollY); const x = window.scrollX; window.scrollTo(0, window.scrollY); return x === 0; });

(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', ROOT], { stdio: 'ignore' });
  for (let i = 0; i < 60 && !(await up()); i++) await sleep(100);
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  for (const vp of [{ name: 'phone', width: 390, height: 844, mobile: true }, { name: 'laptop', width: 1440, height: 900, mobile: false }]) {
    console.log('\nEmployee details on a ' + vp.name + ':\n');
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile });
    const page = await ctx.newPage(), errs = [], W = { posts: [], jobPosts: [], reads: 0, saved: null }; resetJobs();
    page.on('pageerror', e => errs.push(e.message));
    await mock(page, W);
    await page.goto(BASE + '?form=details', { waitUntil: 'domcontentloaded' });
    await page.fill('#lb', 'TGX 0001'); await page.fill('#code', 'CODE123456'); await page.click('#go');
    await page.waitForSelector('.cen', { timeout: 10000 }).catch(() => {});
    ok('the link opens straight on Employee details', (await page.$eval('#app', el => el.className)) === 'ct-people' && /Employee details/.test(await page.$eval('.sg[aria-selected="true"]', el => el.textContent)));
    ok('it says this is a trial run', /Trial run/.test(await page.textContent('.cen-test')));
    ok('the counts and the category table', /53/.test(await page.textContent('.ytiles')) && /Staff/.test(await page.textContent('.cen-cats')));
    ok('forty people shown, the rest behind a button', (await page.$$('.cen')).length === 40 && await page.$('#cmore') !== null);
    const pat = '.cen[data-ck="003AAAAAAAAAAA1"]', jor = '.cen[data-ck="003AAAAAAAAAAA2"]', rob = '.cen[data-ck="a02AAAAAAAAAAA5"]';
    ok('what our records hold is filled in', (await page.inputValue(pat + ' [data-fj]')) === 'Store Clerk' && (await page.inputValue(pat + ' [data-f="pay"]')) === '84,000');
    const groups = await page.$$eval(jor + ' [data-fj] optgroup', els => els.map(e => e.label));
    ok('each person\'s job is a drop-down, grouped Staff, Supervisor and Manager', JSON.stringify(groups) === '["Staff","Supervisor","Manager"]', groups.join(','));
    const jopts = await page.$$eval(jor + ' [data-fj] option', els => els.map(e => e.textContent));
    ok('with the grocery jobs and "Other"', jopts.indexOf('Cashier') > 0 && jopts.indexOf('Front End Supervisor') > 0 && jopts.indexOf('Store Manager') > 0 && /Other: type a job/.test(jopts[jopts.length - 1]), jopts.join(' | '));
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, vp.name + '-1-list.png'), fullPage: false });
    await page.selectOption(jor + ' [data-fj]', 'Front End Supervisor'); await sleep(100);
    ok('picking a job fills in its level', (await page.inputValue(jor + ' [data-f="cat"]')) === 'Supervisor');
    await page.fill(jor + ' [data-f="pay"]', '132000'); await page.locator(jor + ' [data-f="pay"]').blur();
    ok('a salary is shown with commas once typed', (await page.inputValue(jor + ' [data-f="pay"]')) === '132,000');
    await page.selectOption(pat + ' [data-f="cat"]', 'Staff');
    await page.selectOption(rob + ' [data-fj]', '__other'); await sleep(100);
    ok('"Other" opens a box to type a job', await page.$(rob + ' input[data-f="job"]') !== null);
    await page.fill(rob + ' input[data-f="job"]', 'Pharmacy Assistant');
    await page.selectOption(rob + ' [data-f="cat"]', 'Staff');
    await page.click(rob + ' [data-nfix]'); await sleep(100);
    await page.fill(rob + ' [data-f="nameFix"]', 'Robyn Nocontact');
    await page.fill(rob + ' [data-f="pay"]', '12');
    ok('a job typed for someone shows on the job list as new', /Pharmacy Assistant/.test(await page.textContent('#cjobs')) && /saves with the details/.test(await page.textContent('#cjobs')));
    ok('the count of changes follows the typing', (await page.textContent('#cn')) === '3' && /Save 3 people/.test(await page.textContent('#cgo')));
    ok('a changed card is marked', await page.$eval(jor, el => el.classList.contains('chg')));
    // filter keeps what was typed
    await page.selectOption('#cf', 'changed'); await sleep(100);
    ok('"Changed, not saved" shows the three', (await page.$$('.cen')).length === 3);
    await page.selectOption('#cf', 'all'); await sleep(100);
    ok('what was picked survives a change of filter', (await page.inputValue(jor + ' [data-fj]')) === 'Front End Supervisor');
    // save: refused first
    await page.click('#cgo'); await sleep(150);
    ok('a salary of 12 is caught before sending', /Check the yearly salary for Robin Nocontact/.test(await page.textContent('#cerr')) && W.posts.length === 0);
    await page.fill(rob + ' [data-f="pay"]', '240000');
    await page.fill('#cnm', ''); await page.click('#cgo'); await sleep(100);
    ok('no name, no send', /Add your name/.test(await page.textContent('#cerr')) && W.posts.length === 0);
    await page.fill('#cnm', 'Lee Tester'); await page.fill('#crl', 'HR Manager');
    await page.click('#cgo'); await sleep(100);
    ok('no tick, no send', /Please tick/.test(await page.textContent('#cerr')) && W.posts.length === 0);
    await page.check('#cauth');
    if (SHOTS) { await page.locator('#csave').scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(SHOTS, vp.name + '-2-save.png') }); }
    await page.click('#cgo');
    await page.waitForSelector('.cens .psent', { timeout: 8000 }).catch(() => {});
    const post = W.posts[0] || {};
    ok('one save is sent, with the three changed people only', W.posts.length === 1 && post.action === 'gcm.clientCensusSave' && post.rows.length === 3 && post.authorised === 'Y' && post.name === 'Lee Tester');
    const pj = (post.rows || []).find(r => r.key === '003AAAAAAAAAAA2') || {};
    ok('the row carries the job, its level and the salary', pj.job === 'Front End Supervisor' && pj.cat === 'Supervisor' && /132,?000/.test(pj.pay));
    ok('the typed job travels', ((post.rows || []).find(r => r.key === 'a02AAAAAAAAAAA5') || {}).job === 'Pharmacy Assistant');
    ok('the name correction travels', ((post.rows || []).find(r => r.key === 'a02AAAAAAAAAAA5') || {}).nameFix === 'Robyn Nocontact');
    ok('the page says it was saved, as a test run', /Saved: 3 people\. This is a test run/.test(await page.textContent('.cens .psent')));
    ok('the list is read again and shows what was saved', W.reads >= 2 && (await page.inputValue(jor + ' [data-fj]')) === 'Front End Supervisor' && /Last sent/.test(await page.textContent(jor)));
    ok('the typed job is now a job on the list', (await page.inputValue(rob + ' [data-fj]')) === 'Pharmacy Assistant');
    ok('nothing is left marked as changed', (await page.textContent('#cn')) === '0');
    ok('no salary left in localStorage', await page.evaluate(() => !Object.keys(localStorage).some(k => /census/.test(k))));
    ok('no sideways scroll', await noSideways(page));
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, vp.name + '-3-saved.png') });
    // the job list card
    await page.click('#cjobs > summary'); await sleep(100);
    ok('the job list opens, in three levels', (await page.$$eval('#cjobs h4', els => els.map(e => e.textContent.replace(/ \(.*/, '')))).join(',') === 'Staff,Supervisor,Manager');
    await page.fill('#cjt', 'deli supervisor'); await page.selectOption('#cjc', 'Supervisor'); await page.click('#cjgo'); await sleep(300);
    const jp = W.jobPosts[0] || {};
    ok('Add sends the title and its level', jp.op === 'add' && jp.title === 'deli supervisor' && jp.cat === 'Supervisor' && jp.lb === 'TGX 0001');
    ok('and it is on every person\'s drop-down', (await page.$$eval(jor + ' [data-fj] option', els => els.map(e => e.textContent))).indexOf('deli supervisor') > 0);
    ok('the card stays open after a change', await page.$eval('#cjobs', d => d.open));
    await page.click('#cjobs [data-joff="Baker"]'); await sleep(300);
    ok('a job nobody holds is taken off', (W.jobPosts[1] || {}).op === 'remove' && !(await page.$$eval('#cjobs li .jt', els => els.map(e => e.firstChild.textContent))).includes('Baker') && /Baker is off your list/.test(await page.textContent('#cjmsg')));
    ok('a job someone holds has no "take off" button', await page.$('#cjobs [data-joff="Driver"]') === null);
    await page.selectOption('#cjobs [data-jcat="Store Clerk"]', 'Supervisor'); await sleep(300);
    ok('changing a job\'s level changes it for the people who hold it', (W.jobPosts[2] || {}).op === 'cat' && (await page.inputValue(pat + ' [data-f="cat"]')) === 'Supervisor' && (await page.textContent('#cn')) === '1');
    if (SHOTS) { await page.locator('#cjobs').scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(SHOTS, vp.name + '-4-jobs.png') }); }
    await page.selectOption('#cj', 'driver'); await sleep(150);
    ok('show one job: the fifty drivers', (await page.$$('.cen')).length === 40 && /Driver \(50\)/.test(await page.textContent('#cj')));
    await page.click('#ctall'); await sleep(150);
    ok('"Tick everyone shown" ticks all fifty', /50<\/b> ticked/.test(await page.innerHTML('#cbar')));
    await page.selectOption('#cbj', 'Cashier'); await page.click('#cbgo'); await sleep(200);
    ok('one press gives all fifty the job Cashier, as staff', (await page.textContent('#cn')) === '51' && /given to 50 people/.test(await page.textContent('#cbar')));
    await page.selectOption('#cj', 'cashier'); await sleep(150);
    ok('and they now show under Cashier', (await page.inputValue('.cen [data-fj]')) === 'Cashier' && (await page.inputValue('.cen [data-f="cat"]')) === 'Staff');
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, vp.name + '-5-bulk.png') });
    ok('no sideways scroll with the job list', await noSideways(page));
    await page.selectOption('#cj', ''); await sleep(100);
    // home shortcut
    await page.click('#side [data-ct="home"]'); await sleep(200);
    const opts = await page.$$eval('#todo option', els => els.map(e => e.textContent));
    ok('Home offers "Update employee details"', opts.indexOf('Update employee details') >= 0, opts.join(' | '));
    await page.selectOption('#todo', { label: 'Update employee details' }); await page.click('#todogo'); await sleep(300);
    ok('and it opens Employee details', /Employee details/.test(await page.$eval('.sg[aria-selected="true"]', el => el.textContent)));
    ok('no page errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  await browser.close(); srv.kill();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
