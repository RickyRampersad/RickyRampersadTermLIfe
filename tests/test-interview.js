/* /interview/ — the questions a shortlisted candidate answers before the
 * interview, and the 'interview' form in Quotes.gs that files them.
 *
 * The backend half reuses the hiring test's Sheets-made-of-nothing (read
 * out of tests/test-hiring.js, so the two can never drift apart). The page
 * half drives /interview/ in a browser against a mocked backend: the link's
 * reference and seat filling in, the other seat's questions staying out of
 * the payload, the conflict follow-up, the gate, a real send, and the
 * mail-app road when the live backend does not know the form yet.
 */
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = '/home/user/RickyRampersadTermLIfe';
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log('  FAIL ' + m)); };

/* the hiring test's sandbox, lifted whole */
const hsrc = fs.readFileSync(path.join(ROOT, 'tests/test-hiring.js'), 'utf8');
const from = hsrc.indexOf('/* ── a Sheets made of nothing');
const to = hsrc.indexOf('/* The sign-in answers tAs_ really builds');
const { sandbox } = new Function('fs', 'path', 'ROOT', hsrc.slice(from, to) + '\nreturn { sandbox };')(fs, path, ROOT);

console.log('\nBefore the interview\n');
console.log('the backend');
{
  const S = sandbox();
  /* Service.gs's sender, which the hiring sandbox does not carry */
  global.svcMailSend_ = o => S._mails.push(Object.assign({ via: 'MailApp' }, o));
  ok(S.QUOTE.FORMS.interview && S.QUOTE.FORMS.interview.code === 'QI', 'the interview form is known, code QI');
  ok(S.QUOTE.FORMS.interview.to === 'manager', 'it goes to the Branch Manager alone');
  ok(S.QUOTE.KIND.interview === 'prep' && S.QUOTE.STEPS.prep.length === 3, 'it has its own three steps');
  const r = S.quoteSubmit_({ action: 'q.quote', form: 'interview', page: '/interview/',
    core: { name: 'Test Candidate', email: 'cand@x.test', phone: '7205555', reach: 'email', notes: 'QB-261116-001' },
    fields: [{ k: 'app_ref', section: 'You', label: 'Your reference', value: 'QB-261116-001' },
             { k: 'role', section: 'You', label: 'Seat', value: 'Personal assistant' },
             { k: 'notice', section: 'The practical side', label: 'Notice', value: 'Two weeks' },
             { k: 's_conf', section: 'How you work', label: 'Confidentiality', value: 'I would not share it.' }] });
  ok(r.ok && /^QI-\d{6}-\d{3}$/.test(r.ref), 'it files with a QI- reference, got ' + JSON.stringify(r));
  const desk = S._mails.find(m => m.via === 'MailApp');
  ok(desk && desk.to === 'bm@x.test' && !desk.cc, 'the desk e-mail goes to him alone, got ' + (desk && desk.to + '/' + desk.cc));
  ok(desk && /QB-261116-001/.test(desk.subject + desk.htmlBody), 'the application reference rides the e-mail');
  const client = S._mails.find(m => m.via === 'clientMail_');
  ok(client && /before you meet/i.test(client.htmlBody || client.body || ''), 'the candidate gets the prep steps');
  const tab = Object.values(S._sheets)[0];
  ok(tab && tab._rows.some(row => row.indexOf('interview') > -1), 'the row is on the tab under the interview form');
}

console.log('the page');
(async () => {
  let pw; try { pw = require('playwright'); } catch (e) { console.log('  (no playwright, page checks skipped)'); return done(); }
  const srv = http.createServer((req, res) => {
    const u = req.url.split('?')[0];
    let f = path.join(ROOT, u.endsWith('/') ? u + 'index.html' : u);
    if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    const ty = f.endsWith('.svg') ? 'image/svg+xml' : f.endsWith('.html') ? 'text/html' : 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': ty }); fs.createReadStream(f).pipe(res);
  }).listen(0);
  const base = 'http://localhost:' + srv.address().port;
  const browser = await pw.chromium.launch();

  async function open(qs, answer, vw) {
    const ctx = await browser.newContext({ viewport: vw || { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    const posts = [];
    await page.route('**/fonts.googleapis.com/**', r => r.abort());
    await page.route('**/script.google.com/**', async r => {
      if (r.request().method() !== 'POST') return r.fulfill({ status: 204, body: '' });  /* the view counter's ping */
      posts.push(JSON.parse(r.request().postData() || '{}'));
      await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer) });
    });
    const errs = []; page.on('pageerror', e => errs.push(String(e)));
    await page.goto(base + '/interview/' + qs, { waitUntil: 'domcontentloaded' });
    return { ctx, page, posts, errs };
  }
  async function fillAll(page, seat) {
    const long = 'A specific answer with the steps in order, the tools used and the result that changed, written out properly.';
    await page.fill('#name', 'Test Candidate'); await page.fill('#phone', '868 720 5555'); await page.fill('#email', 'cand@x.test');
    for (const [id, v] of [['j1_co','Acme Ltd'],['j1_title','Executive Assistant'],['j1_from','June 2023'],['j1_to','still there'],
      ['j1_mgr','A Manager, AGM'],['j1_why','Looking for a bigger role.'],['j1_did',long],['quals','CXC, 2010'],
      ['r1_name','Ref One'],['r1_role','My manager'],['r1_phone','7201111'],['r2_name','Ref Two'],['r2_role','Colleague'],['r2_phone','7202222'],
      ['s_conf','That is not mine to share.'],['s_mistake',long],['s_better','Delegating sooner.'],
      ['notice','Two weeks'],['start_by','4 January'],['commit','None']]) await page.fill('#' + id, v);
    await page.selectOption('#j1_contact', 'Yes');
    if (seat === 'pa') for (const id of ['s_pa1','s_pa2','s_pa3']) await page.fill('#' + id, long);
    else for (const id of ['s_cm1','s_cm2','s_cm3']) await page.fill('#' + id, long);
    await page.check('input[name=ref_ok]'); await page.check('input[name=true_ok]');
    await page.check('input[name=conflict][value=No]'); await page.check('input[name=police][value="Yes, I would apply"]');
  }

  /* 1 · the link fills in the reference, the greeting and the seat */
  {
    const { ctx, page, errs } = await open('?ref=qb-261116-001&n=Toya&r=pa', { ok: true, ref: 'QI-261202-001' });
    ok(await page.inputValue('#app_ref') === 'QB-261116-001', 'the reference comes from the link');
    ok(/^Toya, a few questions/.test(await page.textContent('#hi')), 'the greeting uses the first name');
    ok(await page.isChecked('input[name=role][value="Personal assistant"]'), 'the seat comes from the link');
    ok(await page.isVisible('#s_pa1') && !(await page.isVisible('#s_cm1')), 'only the PA scenarios show');
    ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
    await ctx.close();
  }
  /* 2 · a QU- reference picks the Client Manager seat by itself */
  {
    const { ctx, page } = await open('?ref=QU-261201-001', { ok: true, ref: 'x' });
    ok(await page.isChecked('input[name=role][value="Client Manager, general insurance"]'), 'QU- opens the Client Manager seat');
    ok(await page.isVisible('#s_cm1') && !(await page.isVisible('#s_pa1')), 'only the Client Manager scenarios show');
    await ctx.close();
  }
  /* 3 · the gate, the conflict follow-up, and a real send */
  {
    const { ctx, page, posts, errs } = await open('?ref=QB-261116-001&r=pa', { ok: true, ref: 'QI-261202-001' });
    await page.click('#send');
    ok(await page.isVisible('#err') && posts.length === 0, 'an empty form does not send');
    await fillAll(page, 'pa');
    await page.fill('#s_pa1', 'Too short.');
    await page.click('#send');
    ok(/few more lines/.test(await page.textContent('#err')) && posts.length === 0, 'a one-line scenario answer is refused');
    await page.fill('#s_pa1', 'A specific answer with the steps in order, the tools used and the result that changed, written out properly.');
    await page.check('input[name=conflict][value=Yes]');
    ok(await page.isVisible('#conflict_who'), 'a Yes on the conflict asks who');
    await page.click('#send');
    ok(posts.length === 0, 'who it is must be answered');
    await page.fill('#conflict_who', 'PA to an agent');
    await page.click('#send');
    await page.waitForSelector('#done.on');
    ok(posts.length === 1 && posts[0].form === 'interview' && posts[0].code === 'QI', 'it posts the interview form');
    const keys = posts[0].fields.map(x => x.k);
    ok(keys.includes('s_pa1') && !keys.includes('s_cm1'), 'the other seat\'s questions never travel');
    ok(keys.includes('app_ref') && keys.includes('conflict_who') && !keys.includes('website'), 'the reference and the conflict travel, the honeypot does not');
    ok(posts[0].core.notes === 'QB-261116-001', 'the application reference is in core.notes');
    ok(/QI-261202-001/.test(await page.textContent('#done')), 'the done screen shows the reference');
    ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
    await ctx.close();
  }
  /* 4 · the live backend does not know the form yet: never "sent", never lost */
  {
    const { ctx, page, posts, errs } = await open('?ref=QB-261116-001&r=pa', { ok: false, error: 'Unknown form.' });
    await fillAll(page, 'pa');
    await page.waitForTimeout(800);
    await page.click('#send');
    await page.waitForSelector('#done.on');
    const txt = await page.textContent('#done');
    ok(posts.length === 1, 'it still tries the backend first');
    ok(/Not sent yet/.test(txt) && !/has your answers/.test(txt), 'it says plainly the answers were not sent');
    ok(/Ricky\.Rampersad@myguardiangroup\.com/.test(txt), 'it names where to send them by hand');
    ok(await page.evaluate(() => !!localStorage.getItem('rrb-interview-draft')), 'the answers stay on the device');
    ok(/s_pa1|first hour/i.test(await page.textContent('#ans')), 'the answers are on screen');
    const dl = page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
    await page.click('#dl');
    const file = await dl;
    ok(file && /Before-the-interview-QB-261116-001\.txt/.test(file.suggestedFilename()), 'Download a copy gives a file');
    const mail = await page.getAttribute('#done a[href^=mailto]', 'href');
    ok(mail && mail.length < 600, 'the e-mail link is short enough to open');
    await page.click('#again');
    await page.waitForSelector('#done.on');
    ok(posts.length === 2, 'Try sending again sends again');
    ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
    await ctx.close();
  }
  /* 4b · after a refusal, a later success clears the draft */
  {
    const { ctx, page } = await open('?ref=QB-261116-001&r=pa', { ok: true, ref: 'QI-261203-001' });
    await fillAll(page, 'pa');
    await page.click('#send'); await page.waitForSelector('#done.on');
    ok(await page.evaluate(() => !localStorage.getItem('rrb-interview-draft')), 'a real send clears the draft');
    await ctx.close();
  }
  /* 5 · a phone: no sideways scroll, and no iOS zoom on any field */
  {
    const { ctx, page } = await open('?ref=QB-261116-001&r=pa', { ok: true, ref: 'x' }, { width: 360, height: 780 });
    await page.evaluate(() => window.scrollTo(500, 0));
    ok(await page.evaluate(() => window.scrollX) === 0, 'no sideways scroll at 360');
    const small = await page.evaluate(() => [...document.querySelectorAll('input:not([type=radio]):not([type=checkbox]),select,textarea')]
      .filter(e => e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 16).length);
    ok(small === 0, 'every field is 16px or more, got ' + small + ' smaller');
    await ctx.close();
  }
  await browser.close(); srv.close(); done();
})().catch(e => { console.log('  FAIL ' + e.stack); fail++; done(); });

function done() { console.log('\n' + pass + ' passed, ' + fail + ' failed\n'); process.exit(fail ? 1 : 0); }
