/* The e-mail trail on a renewal (6 Dec 2026): every message in support@ about the policy, Guardian General's replies,
   the client's and ours, through gcm.renNoticeFind mode 'mails' and 'mail' (so GroupClients.gs needs no paste). */
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../apps-script/GIRenewals.gs'), 'utf8');
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const ctx = { console, JSON, Math, Date, String, Number, Object, Array, RegExp, isFinite, encodeURIComponent,
  TRANSITION: { MS_FROM: 'support@rickyrampersadbranch.com' },
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty: () => {} }) },
  gcmText_: v => v == null ? '' : String(v).trim(), gcmWhen_: d => d.toISOString().slice(0, 10), gcmEmailOk_: e => /@/.test(e), tMsCreds_: () => true };
vm.createContext(ctx); vm.runInContext(src, ctx);
const now = Date.now(), iso = d => new Date(now - d * 864e5).toISOString();
const M = (id, from, to, subj, d) => ({ id, subject: subj, from: { emailAddress: { address: from, name: from.split('@')[0] } }, toRecipients: to.map(a => ({ emailAddress: { address: a } })), receivedDateTime: iso(d), bodyPreview: 'p', webLink: 'https://outlook/' + id, hasAttachments: false });
const asked = [];
ctx.girGraph_ = p => {
  asked.push(decodeURIComponent(p));
  if (/participants/.test(decodeURIComponent(p))) return { value: [M('c1', 'dave@client.tt', ['support@rickyrampersadbranch.com'], 'Re: Your renewal', 1)] };
  if (/^\/messages\/m2\?/.test(p)) return { subject: 'x', body: { contentType: 'html', content: '<p>Hello&nbsp;team</p><style>p{}</style><div>Quote attached</div>' }, webLink: 'L', hasAttachments: false };
  return { value: [M('m1', 'support@rickyrampersadbranch.com', ['CRMSRenewals@myguardiangroup.com'], 'Renewal Due - Policy # TTPMT0100001', 3),
    M('m2', 'jane.doe@myguardiangroup.com', ['support@rickyrampersadbranch.com'], 'RE: Renewal Due - Policy # TTPMT0100001', 2),
    M('old', 'x@y.com', [], 'old', 500)] };
};
ctx.girWho_ = () => ({ ok: true, name: 'Ricky' });
ctx.girFind_ = () => ({ key: 'TTPMT0100001|2026-12', policy: 'TT PMT 0100001', contact: { email: 'dave@client.tt' }, items: [{ vehicle: 'PDX 1234' }] });
ctx.girState_ = () => ({}); ctx.girOurAddress_ = () => false;
const r = ctx.girNoticeFind_({ mode: 'mails', key: 'TTPMT0100001|2026-12' });
ok(r.ok && r.mails.length === 3, 'three e-mails found (one older than 13 months left out)');
ok(r.mails[0].id === 'c1' && r.mails[0].who === 'client', 'newest first, and the client\'s reply is marked as the client\'s');
ok(r.mails.find(x => x.id === 'm2').who === 'guardian', 'Guardian General\'s reply is marked as Guardian General\'s');
ok(r.mails.find(x => x.id === 'm1').who === 'us' && r.mails.find(x => x.id === 'm1').toGuardian, 'our instruction is "sent by us, to Guardian General"');
ok(r.counts.guardian === 2 && r.counts.client === 1, 'the counts for the Guardian General and client chips');
ok(asked.some(a => /"TTPMT0100001"/.test(a)) && asked.some(a => /"0100001"/.test(a)) && asked.some(a => /"100001"/.test(a)) && asked.some(a => /"PDX1234"/.test(a)) && asked.some(a => /participants:dave@client.tt/.test(a)), 'searched by the policy number every way it is written, the registration, and the client\'s address');
const one = ctx.girNoticeFind_({ mode: 'mail', msg: 'm2' });
ok(one.ok && /Hello team/.test(one.text) && /Quote attached/.test(one.text) && !/<|p\{\}/.test(one.text), 'one e-mail opens as plain text, tags and styles taken out');
ctx.girWho_ = () => ({ ok: false, error: 'Sign in' });
ok(!ctx.girNoticeFind_({ mode: 'mails', key: 'x' }).ok, 'nobody signed out reads the mailbox');
console.log(fail ? fail + ' FAILED' : 'ALL PASS'); process.exit(fail ? 1 : 0);
