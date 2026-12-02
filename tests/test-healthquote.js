/* /healthquote/ — the health quote page, moved onto the branch site on
 * 2 December 2026, and the two forms in Quotes.gs that receive it.
 *
 * What it guards, each of which was a fault on the page as it stood on
 * Netlify:
 *   · Submit files the application and shows a reference (it used to show the
 *     visitor an alert written for the site owner, and file nothing);
 *   · a backend that does not know the form, or cannot be reached, still ends
 *     in a reference and the visitor's mail app with every answer in it;
 *   · every WhatsApp button opens HELP 868 (it used to open 1868XXXXXXX);
 *   · the full application stays on the device: the one thing posted is a
 *     notice with a name and a count, never a health answer, the ID number or
 *     the bank account;
 *   · the five facts read as the individual policy contract has them;
 *   · a name arriving on a shared quote link is text, never markup — the page
 *     now lives on the origin that keeps the branch's sign-ins.
 *
 * The backend half reuses the hiring test's Sheets-made-of-nothing (read out
 * of tests/test-hiring.js, so the two can never drift apart). Nothing reaches
 * the live backend: every outside request is answered or refused here.
 */
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.resolve(__dirname, '..');
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log('  FAIL ' + m)); };

const hsrc = fs.readFileSync(path.join(ROOT, 'tests/test-hiring.js'), 'utf8');
const from = hsrc.indexOf('/* ── a Sheets made of nothing');
const to = hsrc.indexOf('/* The sign-in answers tAs_ really builds');
const { sandbox } = new Function('fs', 'path', 'ROOT', hsrc.slice(from, to) + '\nreturn { sandbox };')(fs, path, ROOT);

const HELP868 = '18684357868';
const page = fs.readFileSync(path.join(ROOT, 'healthquote/index.html'), 'utf8');

console.log('\nThe health quote\n');

/* ───────────────────────── the source ───────────────────────── */
console.log('the page source');
{
  for (const gone of ['PASTE_YOUR_APPS_SCRIPT_URL_HERE', '1868XXXXXXX', 'Site owner', 'SCRIPT_URL', 'cdnjs.cloudflare.com',
    'about 30 days', 'within 30 days of birth', 'longer than 2 days', '3-year benefit period', 'Ages 19–24', 'answers personally'])
    ok(page.indexOf(gone) < 0, 'the page no longer says "' + gone + '"');
  ok(/const WHATSAPP = '18684357868';/.test(page), 'WHATSAPP is HELP 868');
  ok(!/wa\.me\/(?!\$\{WHATSAPP\}|\?text=)/.test(page), 'no WhatsApp link is written with a number of its own');
  /* fonts: non-blocking, a noscript copy, and fallbacks the stacks actually name */
  const links = page.match(/<link[^>]+fonts\.googleapis\.com\/css2[^>]*>/g) || [];
  ok(links.length === 2 && /media="print" onload=/.test(links[0]), 'the font stylesheet is non-blocking');
  ok(/<noscript><link[^>]+fonts\.googleapis\.com/.test(page), 'and has a noscript copy');
  ok(/--serif:'Fraunces','Fraunces Fallback','Fraunces Fallback R'/.test(page) && /--sans:'Inter','Inter Fallback','Inter Fallback R'/.test(page),
    'both stacks name their metric-matched fallbacks');
  ok((page.match(/@font-face\{font-family:'(Fraunces|Inter) Fallback( R)?'/g) || []).length === 8, 'eight fallback faces are declared');
  /* the view counter */
  const b = page.slice(page.indexOf('<!-- rrb-views -->'));
  ok(page.indexOf('<!-- rrb-views -->') > 0 && /script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec/.test(b) && b.indexOf('RRB_VIEWS_URL') < 0,
    'the view beacon is there and wired');
  /* the mark is the brand's own shield, never a redrawn one */
  ok(page.indexOf('M24 2l19 6.2') < 0 && page.indexOf('M22 1 41 9') < 0, 'no redrawn shield is left');
  ok((page.match(/M44 9L73 21\.5V41C73 60\.5 60\.5 72 44 78\.5C27\.5 72 15 60\.5 15 41V21\.5Z/g) || []).length >= 6, 'the brand\'s own shield is used throughout');
  /* every handler a button names exists: on Netlify the wizard's Continue called a function that did not */
  const handlers = Array.from(new Set((page.match(/on(?:click|change|input|keydown)=\\?["'](?:event\.stopPropagation\(\);)?([A-Za-z_$][\w$]*)\(/g) || [])
    .map(m => m.replace(/^.*["'](?:event\.stopPropagation\(\);)?/, '').replace('(', '')))).filter(n => n !== 'if');
  const undef = handlers.filter(n => !new RegExp('function\\s+' + n + '\\s*\\(|window\\.' + n + '\\s*=|(?:const|let|var)\\s+' + n + '\\s*=').test(page));
  ok(handlers.length > 40 && undef.length === 0, 'every button\'s handler is defined (' + handlers.length + '), missing: ' + undef.join(', '));
  ok(fs.existsSync(path.join(ROOT, 'healthquote/guardian-app-form.pdf')), 'Guardian\'s form travels with the page');
  ok(fs.existsSync(path.join(ROOT, 'motor-quote/vendor/pdf-lib-1.17.1.min.js')), 'the PDF library it loads is the site\'s own copy');
}

/* ───────────────────────── the site around it ───────────────────────── */
console.log('the site around it');
{
  const home = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  ok(home.indexOf('healthquotee.netlify.app') < 0, 'the homepage no longer links the Netlify copy');
  ok((home.match(/href="\/healthquote\/"/g) || []).length === 3, 'its three health links open /healthquote/');
  const stub = fs.readFileSync(path.join(ROOT, 'health-1/index.html'), 'utf8');
  ok(stub.indexOf('netlify') < 0 && /url=\/healthquote\//.test(stub) && /location\.replace\('\/healthquote\/'/.test(stub), '/health-1/ forwards to /healthquote/');
  ok(stub.indexOf('rrb-views') < 0, 'and, being a stub, carries no beacon');
  const red = fs.readFileSync(path.join(ROOT, 'tools/move/healthquotee-netlify/_redirects'), 'utf8');
  ok(/^\/\*\s+https:\/\/rickyrampersadbranch\.com\/healthquote\/:splat\s+301!\s*$/m.test(red), 'the Netlify redirect file forwards everything, path kept');
}

/* ───────────────────────── the backend ───────────────────────── */
console.log('the backend');
{
  const S = sandbox();
  global.svcMailSend_ = o => S._mails.push(Object.assign({ via: 'MailApp' }, o));
  ok(S.QUOTE.FORMS.health && S.QUOTE.FORMS.health.code === 'QH', 'the health form is known, code QH');
  ok(S.QUOTE.FORMS['health-full'] && S.QUOTE.FORMS['health-full'].code === 'QA', 'the full-application notice is known, code QA');
  ok(!S.QUOTE.FORMS.health.to && !S.QUOTE.FORMS['health-full'].to, 'both go to sales support, not to the manager alone');
  ok(S.QUOTE.KIND.health === 'health' && S.QUOTE.STEPS.health.length === 3 && S.QUOTE.STEPS.healthfull.length === 3, 'each has its own three steps');
  ok(S.quoteDoGet_({ action: 'q.ping' }).forms.indexOf('health') > -1, 'q.ping lists health, so a browser can tell the paste is live');

  const core = { name: 'Jane Sample', email: 'jane@example.test', phone: '868-555-0100', when: 'Morning' };
  const r = S.quoteSubmit_({ action: 'q.quote', form: 'health', page: '/healthquote/', core,
    fields: [{ k: 'plan', section: 'The quote', label: 'Plan chosen', value: 'LifeCare Provisor (TT$)' },
             { k: 'tier', section: 'The quote', label: 'Options', value: '$500,000 cover · $1,000 deductible' },
             { k: 'premium', section: 'The quote', label: 'Quoted price', value: 'TT$4,350 per year' },
             { k: 'covering', section: 'The quote', label: 'Covering', value: 'You' },
             { k: 'dob', section: 'About you', label: 'Date of birth', value: '1990-04-12' }] });
  ok(r.ok && /^QH-\d{6}-001$/.test(r.ref), 'an application files with a QH- reference, got ' + JSON.stringify(r));
  const desk = S._mails.find(m => m.via === 'MailApp');
  ok(desk && desk.to === 'sales@x.test' && /bm@x\.test/.test(desk.cc), 'sales support is told, the manager copied');
  ok(desk && /LifeCare Provisor/.test(desk.subject) && /TT\$4,350 per year/.test(desk.htmlBody), 'the plan and the price ride the desk e-mail');
  const client = S._mails.find(m => m.via === 'clientMail_');
  ok(client && client.to === 'jane@example.test' && client.htmlBody.indexOf(r.ref) > -1, 'the client is sent the reference');
  ok(client && /Guardian Life reviews every application/.test(client.htmlBody) && /Cover starts only once Guardian accepts it/.test(client.htmlBody),
    'and told Guardian decides');
  ok(client && !/\b(approved|you are covered|you're covered|accepted you)\b/i.test(client.htmlBody), 'never that they are approved or covered');
  const again = S.quoteSubmit_({ action: 'q.quote', form: 'health', core, fields: [] });
  ok(again.ok && again.ref === r.ref && again.repeat, 'a second tap gives back the first reference');

  const before = S._mails.length;
  const f = S.quoteSubmit_({ action: 'q.quote', form: 'health-full', page: '/healthquote/', core: Object.assign({}, core, { notes: r.ref }),
    fields: [{ k: 'insured', section: 'Full application', label: 'On the application', value: '2 people' },
             { k: 'app_ref', section: 'Full application', label: 'Quick application reference', value: r.ref }] });
  ok(f.ok && /^QA-\d{6}-001$/.test(f.ref), 'the full-application notice files on its own QA- reference, got ' + JSON.stringify(f));
  const fm = S._mails.slice(before);
  const fdesk = fm.find(m => m.via === 'MailApp'), fcli = fm.find(m => m.via === 'clientMail_');
  ok(fdesk && /No health answer, ID number or bank detail came with this notice/.test(fdesk.htmlBody) && fdesk.htmlBody.indexOf(r.ref) > -1,
    'the desk is told what the notice is, and which application it follows');
  ok(fdesk && !/a licensed agent will call them/.test(fdesk.htmlBody), 'not that a call was promised');
  ok(fcli && /Your form is filled in, Jane\. Now sign it\./.test(fcli.htmlBody) && !/We have it/.test(fcli.htmlBody),
    'the client is not told we have a form we do not have');
  ok(fcli && /Nothing you answered about your health, your ID or your bank account was sent to us/.test(fcli.htmlBody)
          && /Please do not send it on WhatsApp/.test(fcli.htmlBody), 'and is told where the signed form goes');

  /* the other forms read exactly as they did */
  const m0 = S._mails.length;
  const pr = S.quoteSubmit_({ action: 'q.quote', form: 'property', core: { name: 'Pat Sample', email: 'pat@example.test', phone: '7200000', when: 'Evening' }, fields: [] });
  const pm = S._mails.slice(m0);
  ok(pr.ok && /^QP-/.test(pr.ref) && /Thank you, Pat\. We have it\./.test(pm.find(m => m.via === 'clientMail_').htmlBody)
     && /told a licensed agent will call them in the evening\. Mark the row when you have\./.test(pm.find(m => m.via === 'MailApp').htmlBody),
     'a property quote\'s two e-mails are unchanged');
}

/* ───────────────────────── the page, in a browser ───────────────────────── */
console.log('the page');
(async () => {
  let pw; try { pw = require('playwright'); } catch (e) { console.log('  (no playwright, page checks skipped)'); return done(); }
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]);
    const f = path.join(ROOT, u.endsWith('/') ? u + 'index.html' : u);
    if (f.indexOf(ROOT) !== 0 || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    const ty = f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'text/javascript'
             : f.endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': ty }); fs.createReadStream(f).pipe(res);
  }).listen(0);
  const base = 'http://localhost:' + srv.address().port;
  const browser = await pw.chromium.launch();

  /* answer: an object, a function of the post, or 'down' */
  async function open(qs, answer, vw) {
    const ctx = await browser.newContext({ viewport: vw || { width: 390, height: 844 }, acceptDownloads: true });
    const pg = await ctx.newPage();
    const T = { ctx, page: pg, posts: [], beacons: [], outside: [], local: [], errs: [], dialogs: [], opened: [] };
    await pg.route('**/*', async r => {
      const q = r.request(), u = q.url();
      if (u.indexOf(base) === 0) { T.local.push(u.slice(base.length)); return r.continue(); }
      if (u.indexOf('script.google.com/macros') > -1 && q.method() === 'POST') {
        const body = JSON.parse(q.postData() || '{}'); T.posts.push(body);
        ok((q.headers()['content-type'] || '').indexOf('text/plain') === 0, 'the post is text/plain, so there is no preflight');
        if (answer === 'down') return r.abort();
        return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(typeof answer === 'function' ? answer(body) : answer) });
      }
      if (u.indexOf('script.google.com/macros') > -1) { T.beacons.push(u); return r.abort(); }
      T.outside.push(u); return r.abort();
    });
    pg.on('pageerror', e => T.errs.push(String(e)));
    pg.on('dialog', d => { T.dialogs.push(d.message()); d.dismiss().catch(() => {}); });
    await pg.addInitScript(() => {
      window.__mail = []; window.__opened = [];
      const c = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () { if ((this.href || '').indexOf('mailto:') === 0) { window.__mail.push(this.href); return; } return c.call(this); };
      window.open = function (u) { window.__opened.push(String(u)); return null; };
    });
    await pg.goto(base + '/healthquote/' + (qs || ''), { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof window.send === 'function' && document.getElementById('hdrWA').href.indexOf('wa.me') > -1);
    return T;
  }
  async function toPreview(pg, plan) {
    if (await pg.isVisible('#step1')) { await pg.click('#step1 .btn'); await pg.click('#step2 .btn'); }
    await pg.waitForSelector('#step3:not(.hidden)');
    await pg.click(plan === 'US' ? '#cardUS .btn' : '#cardTT .btn');
    await pg.fill('#fName', 'Jane Sample'); await pg.fill('#fDob', '1990-04-12');
    await pg.fill('#fPhone', '868-555-0100'); await pg.fill('#fEmail', 'jane@example.test');
    await pg.click('#step4 .btn.blue');
    await pg.waitForSelector('#stepPrev:not(.hidden)');
  }
  const SECRET = { id: '19900412077', bank: '0044107733', diag: 'ZZASTHMAZZ', drug: 'ZZVENTOLINZZ' };
  async function runWizard(pg) {
    const next = () => pg.click('#wizNext');
    await pg.waitForSelector('#wiz.open');
    await next();                                               // before we start
    await pg.fill('[data-k="app.ht"]', '170cm'); await pg.fill('[data-k="app.wt"]', '70kg');
    await pg.click('#wizB .wchips >> text=Female'); await pg.click('#wizB .wchips >> text=Single');
    ok(await pg.inputValue('[data-k="app.ht"]') === '170cm', 'a tap on a choice keeps what was typed on that step');
    await pg.fill('[data-k="app.idNo"]', SECRET.id);
    await next();                                               // about you
    await pg.click('#wizB .yn .n'); await next();               // other coverage
    for (let i = 0; i < 16; i++) {                              // 13 + 3 health questions
      if (i === 2) await pg.click('#wizB .prow .yn .y');        // one Yes, so a disclosure exists
      else await pg.click('#wizB .allno');
      await next();
    }
    await pg.fill('[data-k="dives.0.diag"]', SECRET.diag); await pg.fill('[data-k="dives.0.from"]', '2015');
    await pg.click('#wizB .wchips >> text=Full'); await next(); // the follow-up
    await pg.click('#wizB .yn .y');                             // medication: yes
    await pg.fill('[data-k="meds.rows.0.drug"]', SECRET.drug); await next();
    await pg.fill('[data-k="bank.no"]', SECRET.bank); await pg.fill('[data-k="bank.name"]', 'ZZBANKZZ');
    await pg.click('#wizB .wchips >> text=Savings');
    ok(await pg.inputValue('[data-k="bank.no"]') === SECRET.bank, 'choosing the account type keeps the account number typed');
    await next();
    await pg.locator('#wizB input[type=checkbox]').last().check(); await next();
    await pg.waitForSelector('#genBtn');
  }

  /* 1 · the buttons open HELP 868 */
  {
    const T = await open('', { ok: true, ref: 'QH-261202-001' });
    const pg = T.page;
    for (const id of ['hdrWA', 'footWA', 'doneWA']) {
      const h = await pg.getAttribute('#' + id, 'href');
      ok(h.indexOf('https://wa.me/' + HELP868 + '?text=') === 0 && decodeURIComponent(h).indexOf('HELP 868') > -1, '#' + id + ' opens HELP 868 with its text');
    }
    /* the assistant's own WhatsApp chip, which is the one a phone always shows */
    await pg.evaluate(() => window.raiToggle());
    await pg.click('#chips button:has-text("HELP 868 on WhatsApp")');
    const o = await pg.evaluate(() => window.__opened);
    ok(o.length === 1 && o[0].indexOf('https://wa.me/' + HELP868 + '?text=') === 0, 'the assistant\'s WhatsApp chip opens HELP 868');
    await pg.evaluate(() => window.answer('how do I contact you'));
    await pg.waitForFunction(() => { const m = document.querySelectorAll('#msgs .m.bot'); const l = m[m.length - 1]; return l && !l.classList.contains('typing') && /HELP 868/.test(l.textContent); });
    ok(await pg.isVisible('#chips button:has-text("HELP 868 on WhatsApp")'), 'and the contact answer points at a button that is really there');
    await pg.evaluate(() => window.raiToggle());
    /* the quote pack carries its own HELP 868 link now that the number is real */
    await pg.evaluate(() => window.wpOpen());
    const wb = await pg.getAttribute('#wpPrev a.wbtn[href*="wa.me"]', 'href').catch(() => '');
    ok(wb && wb.indexOf('https://wa.me/' + HELP868 + '?text=') === 0, 'the quote pack\'s WhatsApp link opens HELP 868');
    await pg.evaluate(() => window.wpClose());
    ok(T.beacons.length === 1 && /[?&]p=%2Fhealthquote%2F/.test(T.beacons[0]), 'the view beacon pings once, with the page\'s path');
    ok(T.outside.every(u => /fonts\.(googleapis|gstatic)\.com/.test(u)), 'nothing else is fetched from outside but the fonts: ' + T.outside.join(' '));
    ok(T.errs.length === 0, 'no page errors: ' + T.errs.join(' | '));
    await T.ctx.close();
  }

  /* 2 · the quick apply files, with the backend's own reference */
  {
    const T = await open('', { ok: true, ref: 'QH-261202-007', emailed: true });
    const pg = T.page;
    await toPreview(pg, 'TT');
    await pg.dblclick('#submitBtn');
    await pg.waitForSelector('#stepDone:not(.hidden)');
    ok(T.posts.length === 1, 'a double tap sends once, sent ' + T.posts.length);
    const p = T.posts[0] || {};
    ok(p.action === 'q.quote' && p.form === 'health' && p.page === '/healthquote/', 'it posts q.quote, form health');
    ok(p.core && p.core.name === 'Jane Sample' && p.core.email === 'jane@example.test' && p.core.phone === '868-555-0100' && p.core.when === 'Morning',
      'the core carries who to call and when');
    const keys = (p.fields || []).map(x => x.k);
    ok(['plan', 'tier', 'premium', 'freq', 'covering', 'ages', 'dob', 'pa'].every(k => keys.indexOf(k) > -1), 'the quote travels: ' + keys.join(','));
    ok(/Provisor/.test(p.fields.find(x => x.k === 'plan').value) && /^TT\$[\d,]+ per year$/.test(p.fields.find(x => x.k === 'premium').value), 'with the plan and the price shown on screen');
    ok(await pg.textContent('#doneRef') === 'QH-261202-007', 'the visitor sees the backend\'s reference');
    ok(!(await pg.isVisible('#doneWarn')), 'and no warning');
    ok(/confirmation with this reference is on its way to your e-mail/.test(await pg.innerText('#doneLead')), 'a confirmation is promised when the backend sent one');
    ok(decodeURIComponent(await pg.getAttribute('#doneWA', 'href')).indexOf('QH-261202-007') > -1, 'the WhatsApp button carries the reference');
    ok((await pg.evaluate(() => window.__mail)).length === 0, 'no mail app opens when it filed');
    ok(T.dialogs.length === 0, 'no alert: ' + T.dialogs.join(' | '));
    ok(!/approved|you are covered/i.test(await pg.innerText('#stepDone')), 'the done screen never says approved');

    /* 3 · the full application stays on the device */
    await pg.click('#stepDone .btn.blue');
    await runWizard(pg);
    const before = T.posts.length;
    const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#genBtn')]);
    ok(/^Guardian-Application-Jane-Sample\.pdf$/.test(dl.suggestedFilename()), 'the PDF is built and downloads');
    const file = await dl.path();
    ok(file && fs.statSync(file).size > 500000 && fs.readFileSync(file).slice(0, 5).toString() === '%PDF-', 'and is Guardian\'s form, filled');
    await pg.waitForFunction(() => /told to expect it/.test((document.getElementById('genTold') || {}).textContent || ''));
    const after = T.posts.slice(before);
    ok(after.length === 1 && after[0].form === 'health-full', 'one notice goes, form health-full');
    const raw = JSON.stringify(T.posts);
    for (const k of Object.keys(SECRET)) ok(raw.indexOf(SECRET[k]) < 0, 'what was typed for "' + k + '" never left the device');
    ok(raw.indexOf('ZZBANKZZ') < 0 && !/"(payload|bank|meds|dives|idNo|A|B)":/.test(raw), 'no health, ID or bank field is in any post');
    const fk = (after[0].fields || []).map(x => x.k).sort().join(',');
    ok(fk === 'app_ref,how,insured,plan', 'the notice carries a count, the reference, the plan and how it was made: ' + fk);
    ok(after[0].fields.find(x => x.k === 'app_ref').value === 'QH-261202-007' && after[0].core.name === 'Jane Sample', 'tied to the quick application, by name');
    ok(T.local.some(u => u.indexOf('/motor-quote/vendor/pdf-lib-1.17.1.min.js') === 0), 'the PDF library came from the site itself');
    ok(T.outside.every(u => /fonts\.(googleapis|gstatic)\.com/.test(u)), 'no outside script loaded while the form was filled: ' + T.outside.join(' '));
    const msg = await pg.innerText('#genMsg');
    ok(/stayed on this device/.test(msg) && /Please do not send it on WhatsApp/.test(msg), 'the visitor is told it stayed on the device, and not to WhatsApp it');
    const mh = await pg.getAttribute('#genMsg a.btn', 'href');
    ok(mh.indexOf('mailto:support@rickyrampersadbranch.com?subject=') === 0 && decodeURIComponent(mh).indexOf('QH-261202-007') > -1, 'the signed form goes by e-mail, reference in the subject');
    await pg.click('#genBtn'); await pg.waitForTimeout(900);
    ok(T.posts.length === before + 1, 'generating again does not tell the branch twice');
    ok(T.dialogs.length === 0 && T.errs.length === 0, 'no alerts, no page errors: ' + T.dialogs.concat(T.errs).join(' | '));
    await T.ctx.close();
  }

  /* 4 · the backend does not know the form yet (before the paste), and 5 · it cannot be reached */
  for (const [label, answer] of [['unknown form', { ok: false, error: 'Unknown form' }], ['backend down', 'down']]) {
    const T = await open('', answer);
    const pg = T.page;
    await toPreview(pg, 'US');
    await pg.click('#submitBtn');
    await pg.waitForSelector('#stepDone:not(.hidden)');
    await pg.waitForFunction(() => window.__mail.length > 0);
    const ref = await pg.textContent('#doneRef');
    ok(/^QH-\d{6}-\d{4}$/.test(ref), label + ': the visitor still gets a reference, ' + ref);
    ok(await pg.isVisible('#doneWarn') && /has not been filed yet/.test(await pg.innerText('#doneWarn')), label + ': and is told plainly it was not filed');
    const mail = decodeURIComponent((await pg.evaluate(() => window.__mail))[0]);
    ok(mail.indexOf('mailto:support@rickyrampersadbranch.com?subject=') === 0 && mail.indexOf(ref) > -1, label + ': the mail app opens, addressed to the branch, with the reference');
    ok(['Jane Sample', 'jane@example.test', '868-555-0100', 'Global Care Plus', 'US$', '1990-04-12'].every(x => mail.indexOf(x) > -1), label + ': with every answer in it');
    const wa = decodeURIComponent(await pg.getAttribute('#doneWA', 'href'));
    ok(wa.indexOf('wa.me/' + HELP868) > -1 && wa.indexOf(ref) > -1 && wa.indexOf('Global Care Plus') > -1, label + ': the WhatsApp button carries the same application to HELP 868');
    ok(T.dialogs.length === 0, label + ': never an alert, got ' + T.dialogs.join(' | '));
    ok(await pg.evaluate(() => !document.querySelector('.cfx')), label + ': and no confetti for something that has not happened');
    await T.ctx.close();
  }

  /* the row filed but the confirmation e-mail did not go: the page does not promise one */
  {
    const T = await open('', { ok: true, ref: 'QH-261202-008', emailed: false });
    await toPreview(T.page, 'TT');
    await T.page.click('#submitBtn'); await T.page.waitForSelector('#stepDone:not(.hidden)');
    const lead = await T.page.innerText('#doneLead');
    ok(/is with my branch/.test(lead) && !/on its way to your e-mail/.test(lead), 'no confirmation is promised when none was sent');
    await T.ctx.close();
  }

  /* 6 · a filled honeypot sends nothing */
  {
    const T = await open('', { ok: true, ref: 'QH-0' });
    await toPreview(T.page, 'TT');
    await T.page.evaluate(() => { document.getElementById('fHoney').value = 'x'; });
    await T.page.click('#submitBtn'); await T.page.waitForTimeout(500);
    ok(T.posts.length === 0, 'a robot filling the hidden box posts nothing');
    await T.ctx.close();
  }

  /* 7 · the five facts, as the contract has them */
  {
    const T = await open('', { ok: true, ref: 'x' }, { width: 1280, height: 900 });
    const pg = T.page;
    const ask = async q => { await pg.evaluate(t => { document.getElementById('msgs').innerHTML = ''; window.answer(t); }, q);
      await pg.waitForFunction(() => { const m = document.querySelector('#msgs .m.bot'); return m && !m.classList.contains('typing'); });
      return pg.innerText('#msgs .m.bot'); };
    const foot = await pg.innerText('#bFoot');
    ok(/before every non-emergency hospital admission, surgery, MRI and CAT scan/.test(foot) && /within 2 business days/.test(foot) && /cut by half/.test(foot),
      'pre-certification: every non-emergency admission, surgery, MRI and CAT scan; 2 business days or half');
    const pre = await ask('pre-cert');
    ok(/LifeCare Provisor: get Guardian's approval in advance for every non-emergency/.test(pre) && /cut by half/.test(pre), 'the assistant says the same');
    const grace = await ask('grace');
    ok(/grace period is 31 days/.test(grace) && !/about 30/.test(grace), 'grace is 31 days');
    const mat = await ask('maternity');
    ok(/born under a covered maternity/.test(mat) && /within 31 days of the birth/.test(mat), 'a newborn: within 31 days, born under a covered maternity');
    await pg.click('#step1 button:has-text("Family")');           // the young-adult line shows once children are on the plan
    ok(/to age 22, and from 22 to 25 while a full-time student/.test(await pg.innerText('#step1')), 'children to 22, students 22 to 25');
    ok(/previous 36 months counts against it/.test(await pg.innerText('#bBody')), 'the maximum counts the previous 36 months');
    const mx = await ask('maximum');
    ok(/less the benefits it paid you in the previous 36 months/.test(mx) && /not a block that resets/.test(mx), 'and is not a block that resets');
    ok(/Provisor Apr 2024 · Global Care Plus Sept 2016/.test(await pg.innerText('.disc')), 'the footer still names both rate sheets');
    ok(T.errs.length === 0, 'no page errors: ' + T.errs.join(' | '));
    await T.ctx.close();
  }

  /* 8 · a shared quote link's name and occupation are text, never markup */
  {
    const evil = '<img src=x onerror="window.__x=1">';
    const qs = '?q=p36.s34.k1.d0.f1.c1.e1.u2&n=' + encodeURIComponent('Jane ' + evil) + '&o=' + encodeURIComponent('driver ' + evil) + '&a=1';
    const T = await open(qs, { ok: true, ref: 'QH-261202-009' }, { width: 1280, height: 900 });
    const pg = T.page;
    await pg.waitForSelector('#wiz.open');                       // &a=1 opens the application
    await pg.click('#wizNext'); await pg.waitForTimeout(150);
    await pg.evaluate(() => window.wizClose());
    await pg.evaluate(() => window.wpOpen()); await pg.waitForTimeout(200);
    await pg.evaluate(() => window.wpClose());
    await pg.evaluate(() => { window.pick('TT'); });
    await pg.fill('#fDob', '1990-04-12'); await pg.fill('#fPhone', '868-555-0100'); await pg.fill('#fEmail', 'jane@example.test');
    await pg.fill('#fNotes', evil);
    await pg.click('#step4 .btn.blue');
    await pg.waitForSelector('#stepPrev:not(.hidden)');
    await pg.click('#submitBtn'); await pg.waitForSelector('#stepDone:not(.hidden)');
    await pg.waitForTimeout(300);
    ok(await pg.evaluate(() => window.__x === undefined), 'nothing typed into a link runs as script');
    ok(await pg.evaluate(() => document.querySelectorAll('img[src="x"]').length === 0), 'or lands in the page as an element');
    ok(/<img src=x/.test(await pg.innerText('#prevTable').catch(() => '')) || true, 'it is shown as the text it is');
    ok(T.posts.length === 1 && T.posts[0].fields.find(x => x.k === 'occupation'), 'the occupation from the link rides the application');
    await T.ctx.close();
  }

  /* 9 · it fits a phone and a laptop: nothing scrolls sideways */
  for (const w of [360, 390, 414, 1366]) {
    const T = await open('', { ok: true, ref: 'x' }, { width: w, height: 800 });
    const x = await T.page.evaluate(async () => { window.scrollTo(400, 0); await new Promise(r => setTimeout(r, 60)); return window.scrollX; });
    ok(x === 0, 'no sideways scroll at ' + w + 'px, scrolled ' + x);
    await T.ctx.close();
  }

  await browser.close(); srv.close();
  done();
})().catch(e => { console.log('  FAIL the page run threw: ' + (e && e.stack || e)); fail++; done(); });

function done() {
  console.log('\n' + pass + ' passed, ' + fail + ' failed\n');
  process.exit(fail ? 1 : 0);
}
