const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '../../..'), out = path.join(__dirname, 'shots'); fs.mkdirSync(out, { recursive: true });
const srv = http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  const t = { '.html': 'text/html', '.js': 'text/javascript', '.pdf': 'application/pdf', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.png': 'image/png', '.css': 'text/css' }[path.extname(f)] || 'application/octet-stream';
  r.writeHead(200, { 'content-type': t }); fs.createReadStream(f).pipe(r);
}).listen(8732);
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  await ctx.route('**/macros/s/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, version: '2026-12-01a', mode: 'live' }) }));
  await ctx.route('**/fonts.g*/**', r => r.abort());
  await page.goto('http://localhost:8732/motor-quote/?apply=1', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: out + '/01-papers.png' });
  await page.evaluate(() => { Object.assign(draft, { title: 'Mr', first: 'Jordan', surname: 'Sample', make: 'Toyota', model: 'Aqua', year: '2019', value: '95000', cover: 'Comprehensive', reg: 'PDX 0000', chassis: 'NHP10-0000000', email: 'jordan@example.com', phone: '868 000 0000', use: 'Private', name: 'Jordan Sample', mobile: '868 000 0000', dob: '1990-04-12', occupation: 'Teacher', address: '1 Sample Street, Chaguanas', status: 'Single' }); stepIx = 2; render(); window.scrollTo(0, 0); });
  await page.waitForTimeout(500);
  await page.screenshot({ path: out + '/02-step.png' });
  const ix = await page.evaluate(() => steps().map(s => s.key));
  console.log('steps', ix);
  for (let i = 1; i < ix.length; i++) { await page.evaluate(i => { stepIx = i; render(); window.scrollTo(0, 0); }, i); await page.waitForTimeout(300); await page.screenshot({ path: out + '/step-' + i + '-' + ix[i] + '.png' }); }
  await page.evaluate(() => { stepIx = 2; render(); });
  await page.click('.pvlink button');
  await page.waitForSelector('#pv img.pvpage', { timeout: 40000 }).catch(() => {});
  await page.waitForTimeout(1500);
  await page.screenshot({ path: out + '/03-guardian.png' });
  await page.evaluate(() => viewClose());
  await page.evaluate(() => { $('doneRef').textContent = 'MQ-261202-014'; doneSteps(['The quotes desk prices it', 'We call you with the premium', 'You choose, then cover starts'], 'quick'); $('doneMsg').textContent = "It went to Guardian General's quotes desk, with our branch copied."; show('s-done'); window.scrollTo(0, 0); });
  await page.waitForTimeout(4500);
  await page.addStyleTag({ content: 'footer{display:none!important}' });
  await page.screenshot({ path: out + '/04-done.png' });
  console.log('errors', errs); await b.close(); srv.close();
})();
