// Renders the HELP 868 WhatsApp template header images (1200x628, the 1.91:1 WhatsApp shows uncropped).
// node tools/help868/wa-headers.js  ->  help868/wa/<key>.png
// Light ground and the homepage's teal shield: the branch has turned down dark and gold looks.
// Every figure on a header is illustrative: the real numbers travel in the message text.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '../..');
const OUT = path.join(ROOT, 'help868/wa');
const mark = fs.readFileSync(path.join(ROOT, 'site-mark.svg'), 'utf8');

const C = { ground: '#faf9f2', ink: '#0d3f5e', body: '#2b3b47', muted: '#5b6670', act: '#00728d',
  act2: '#0e93b0', line: '#e4e0d4', ok: '#1f8a5b', warn: '#c27a12', bad: '#b4432f', soft: '#e3f1f4' };

// A stage tracker: done stages filled, the current one ringed.
function track(stages, at) {
  return `<div class="trk">${stages.map((s, i) => `
    <div class="st ${i < at ? 'done' : i === at ? 'now' : ''}"><i>${i < at ? '✓' : i + 1}</i><b>${s}</b><em>${i < at ? 'Done' : i === at ? 'Now' : 'Next'}</em></div>`).join('')}</div>`;
}
// Bars with a value on each.
function bars(rows, colour) {
  const max = Math.max(...rows.map(r => r[1]));
  return `<div class="bars">${rows.map(([l, v, c]) => `
    <div class="br"><span>${l}</span><div class="bt"><div class="bf" style="width:${(v / max) * 100}%;background:${c || colour}"></div></div><em>${v}</em></div>`).join('')}</div>`;
}
const ring = (pct, label, col) => `<div class="ring" style="--p:${pct};--c:${col}"><div><b>${pct}%</b><span>${label}</span></div></div>`;

const H = {
  'reply-waiting': { kick: 'HELP 868', title: 'A reply is waiting for you', sub: 'Tap the button in the message to see it',
    art: `<div class="chat"><p class="in">Any update on my request?</p><p class="out">Yes. Here is where it stands…</p><p class="typing"><i></i><i></i><i></i></p></div>` },
  'missed-call': { kick: 'HELP 868', title: 'We tried to reach you', sub: 'Tell us a good time to call',
    art: `<div class="slots"><div>🌅<b>Morning</b><span>8 – 12</span></div><div>☀️<b>Afternoon</b><span>12 – 4</span></div><div>💬<b>Reply here</b><span>any time</span></div></div>` },
  'case-update': { kick: 'For our agents', title: 'An update on your case', sub: 'Where it stands, and what is next',
    art: track(['Submitted', 'Requirements', 'Underwriting', 'Issued'], 2) },
  'requirement': { kick: 'For our agents', title: 'One thing left to settle', sub: 'Get it in and the case can move',
    art: `<ul class="chk"><li class="y">Application received</li><li class="y">Medical done</li><li class="n">Signed form outstanding</li><li class="g">Ready to issue</li></ul>` },
  'cheque-ready': { kick: 'For our agents', title: 'Your cheque is ready', sub: 'Collect it at the branch',
    art: `<div class="chq"><span>PAY</span><b>Ready for collection</b><em>Ricky Rampersad Branch · Chaguanas</em></div>` },
  'issued': { kick: 'Good news', title: 'Policy issued', sub: 'From application to issued',
    art: track(['Submitted', 'Requirements', 'Underwriting', 'Issued'], 4) },
  'clawback': { kick: 'For our agents', title: 'A premium needs a call', sub: 'Days overdue on the policy',
    art: bars([['30 days', 30, C.act2], ['45 days', 45, C.warn], ['60 days', 60, C.bad], ['90 days', 90, '#7a2a1d']], C.act) },
  'pendings': { kick: 'Good morning', title: 'Your pendings today', sub: 'Work your list one case at a time',
    art: `<div class="pd">${ring(62, 'on track', C.act)}${bars([['Need you', 3, C.warn], ['With client', 2, C.act2], ['With Guardian', 5, C.act]], C.act)}</div>` },
  'client-requirement': { kick: 'Your application', title: 'Almost there', sub: 'One item left from you',
    art: track(['Applied', 'Your item', 'Review', 'Issued'], 1) },
  'medical': { kick: 'Your application', title: 'Your medical is booked', sub: 'Date, time and place in the message',
    art: `<div class="cal"><b>DEC</b><strong>22</strong><span>11:00 am</span></div>` },
  'client-issued': { kick: 'Welcome', title: 'Your policy is issued', sub: 'Thank you for choosing us',
    art: track(['Applied', 'Reviewed', 'Approved', 'Issued'], 4) },
  'premium-due': { kick: 'Your policy', title: 'A premium is due', sub: 'Already paid? Tap below and we will check',
    art: `<div class="due">${ring(75, 'paid this year', C.act)}<div class="dl"><p class="y">Jan – Sep paid</p><p class="w">Oct due</p><p class="g">Nov – Dec</p></div></div>` },
  'payment-received': { kick: 'Thank you', title: 'Payment received', sub: 'Your policy stays up to date',
    art: `<div class="rcpt"><i>✓</i><b>Received</b><span>Recorded on your policy</span></div>` },
  'claim-update': { kick: 'Your claim', title: 'An update on your claim', sub: 'Where it stands, and what is next',
    art: track(['Filed', 'Documents', 'Assessment', 'Decision'], 2) },
  'delivered': { kick: 'Your renewal', title: 'Certificate delivered', sub: 'Your cover carries on for another year',
    art: track(['Renewed', 'Paid', 'Delivered', 'Rate the delivery'], 3) },
  'ready': { kick: 'Good news', title: 'It is done', sub: 'What is ready, and what to do next',
    art: track(['Requested', 'Worked on', 'Approved', 'Ready'], 4) },
  'rate': { kick: 'Your request', title: 'Are you all sorted?', sub: 'Two taps tell us how we did',
    art: `<div class="stars"><b>★★★★★</b><p class="y">✅ Yes, all done</p><p class="w">❌ No, not yet</p></div>` },
  'health-questions': { kick: 'Your application', title: 'A few health questions', sub: 'Answered by the person insured, privately',
    art: `<ul class="chk"><li class="y">Application received</li><li class="n">Health questions to answer</li><li class="g">Underwriting review</li><li class="g">Policy issued</li></ul>` },
  'visit': { kick: 'See you soon', title: 'Your visit is set', sub: 'Everything ready when you arrive',
    art: `<div class="cal wide"><b>VISIT</b><strong>10:30</strong><span>Ricky Rampersad Branch</span></div>` },
  'access': { kick: 'For our agents', title: 'You are on HELP 868', sub: 'Your cases, on your phone',
    art: `<div class="chat"><p class="in">My pendings</p><p class="out">You have 3 cases. Shall we start with the oldest?</p><p class="out">✅ Number on our agent list</p></div>` },
};

const css = `
*{box-sizing:border-box;margin:0}body{width:1200px;height:628px;background:${C.ground};font-family:Inter,'Segoe UI',Roboto,Arial,sans-serif;color:${C.body};overflow:hidden;position:relative}
.f1{position:absolute;width:760px;height:760px;right:-220px;top:-300px;background:radial-gradient(closest-side,rgba(14,147,176,.18),transparent)}
.f2{position:absolute;width:640px;height:640px;left:-260px;bottom:-360px;background:radial-gradient(closest-side,rgba(0,114,141,.12),transparent)}
.top{position:absolute;left:64px;top:52px;display:flex;align-items:center;gap:18px}.top svg{width:72px;height:72px}
.top b{display:block;font:800 30px/1.1 'Inter Tight',Inter,Arial;color:${C.ink};letter-spacing:-.01em}.top span{font:600 18px/1.3 Inter,Arial;color:${C.muted};letter-spacing:.08em;text-transform:uppercase}
.txt{position:absolute;left:64px;top:206px;width:520px}.kick{display:inline-block;font:700 18px Inter,Arial;letter-spacing:.1em;text-transform:uppercase;color:${C.act};background:${C.soft};padding:8px 16px;border-radius:99px}
h1{font:800 60px/1.04 'Inter Tight',Inter,Arial;color:${C.ink};letter-spacing:-.02em;margin-top:22px}.sub{font:500 24px/1.35 Inter,Arial;color:${C.muted};margin-top:18px}
.art{position:absolute;right:56px;top:96px;width:500px;height:436px;background:#fff;border:1px solid ${C.line};border-radius:28px;box-shadow:0 18px 40px rgba(110,90,60,.12);display:grid;place-items:center;padding:30px}
.foot{position:absolute;left:0;right:0;bottom:0;height:12px;background:linear-gradient(90deg,${C.act2},${C.act},#0a3350)}
.trk{display:grid;width:100%;position:relative}.trk::before{content:'';position:absolute;left:29px;top:30px;bottom:30px;width:5px;background:${C.line};border-radius:3px}
.st{display:grid;grid-template-columns:64px 1fr auto;align-items:center;gap:18px;padding:11px 0;position:relative}
.st i{width:62px;height:62px;border-radius:50%;display:grid;place-items:center;font:800 26px Inter;font-style:normal;background:#fff;color:${C.muted};border:4px solid ${C.line}}
.st b{font:700 24px Inter;color:${C.muted}}.st em{font:700 16px Inter;font-style:normal;color:${C.muted};background:#f1f1ec;padding:6px 12px;border-radius:99px}
.st.done i{background:${C.act};color:#fff;border-color:${C.act}}.st.done b{color:${C.ink}}.st.done em{background:#e6f4ec;color:${C.ok}}
.st.now i{color:${C.act};border-color:${C.act};box-shadow:0 0 0 9px rgba(0,114,141,.15)}.st.now b{color:${C.act}}.st.now em{background:${C.act};color:#fff}
.bars{display:grid;gap:18px;width:100%}.br{display:grid;grid-template-columns:120px 1fr 52px;align-items:center;gap:14px}
.br span{font:700 18px Inter;color:${C.ink}}.bt{height:26px;background:${C.soft};border-radius:13px;overflow:hidden}.bf{height:100%;border-radius:13px}.br em{font:800 22px Inter;font-style:normal;color:${C.ink};text-align:right}
.ring{width:190px;height:190px;border-radius:50%;background:conic-gradient(var(--c) calc(var(--p)*1%),${C.soft} 0);display:grid;place-items:center;flex:none}
.ring>div{width:146px;height:146px;border-radius:50%;background:#fff;display:grid;place-content:center;text-align:center}.ring b{font:800 40px Inter;color:${C.ink}}.ring span{font:600 15px Inter;color:${C.muted}}
.pd{display:grid;gap:26px;justify-items:center;width:100%}.pd .bars{gap:12px}
.due{display:flex;gap:30px;align-items:center}.dl p{font:700 19px Inter;padding:10px 16px;border-radius:12px;margin:8px 0}.dl .y,.chk .y{color:${C.ok}}.dl .y{background:#e6f4ec}.dl .w{background:#fbefdc;color:${C.warn}}.dl .g{background:${C.soft};color:${C.muted}}
.chk{list-style:none;padding:0;width:100%;display:grid;gap:16px}.chk li{font:700 22px Inter;padding:14px 18px;border-radius:14px;background:#f6f8f8;display:flex;gap:14px;align-items:center}
.chk li::before{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font:800 18px Inter;flex:none}
.chk .y::before{content:'✓';background:${C.ok};color:#fff}.chk .n{background:#fbefdc;color:${C.warn};box-shadow:inset 0 0 0 2px ${C.warn}}.chk .n::before{content:'!';background:${C.warn};color:#fff}.chk .g{color:${C.muted}}.chk .g::before{content:'';border:3px solid ${C.line}}
.chat{width:100%;display:grid;gap:16px}.chat p{font:600 21px/1.35 Inter;padding:16px 20px;border-radius:20px;max-width:84%}.chat .in{background:#f1f1ec;color:${C.body};justify-self:start;border-bottom-left-radius:6px}
.chat .out{background:#dcf3ee;color:${C.ink};justify-self:end;border-bottom-right-radius:6px}.typing{background:#f1f1ec;justify-self:start;display:flex;gap:8px}.typing i{width:12px;height:12px;border-radius:50%;background:${C.muted};opacity:.6}
.slots{display:grid;gap:16px;width:100%}.slots div{display:grid;grid-template-columns:52px 1fr auto;align-items:center;font-size:32px;padding:16px 20px;border-radius:16px;background:#f6f8f8}.slots b{font:700 22px Inter;color:${C.ink}}.slots span{font:600 18px Inter;color:${C.muted}}
.chq{width:100%;border:2px dashed ${C.act};border-radius:20px;padding:34px;display:grid;gap:12px;background:linear-gradient(135deg,#fff,${C.soft})}.chq span{font:800 18px Inter;letter-spacing:.2em;color:${C.act}}.chq b{font:800 34px/1.1 Inter;color:${C.ink}}.chq em{font:600 17px Inter;font-style:normal;color:${C.muted}}
.cal{width:230px;border-radius:24px;overflow:hidden;text-align:center;border:1px solid ${C.line}}.cal b{display:block;background:${C.act};color:#fff;font:800 26px Inter;letter-spacing:.2em;padding:12px}.cal strong{display:block;font:800 110px/1.1 Inter;color:${C.ink};padding-top:8px}.cal span{display:block;font:700 22px Inter;color:${C.muted};padding:0 0 22px}
.stars{display:grid;gap:16px;width:100%;justify-items:center}.stars b{font-size:70px;color:#e2a31b;letter-spacing:6px}.stars p{width:100%;font:700 24px Inter;padding:16px 20px;border-radius:16px;text-align:center}.stars .y{background:#e6f4ec;color:${C.ok}}.stars .w{background:#f6f8f8;color:${C.muted}}
.cal.wide{width:340px}.cal.wide strong{font-size:96px}
.rcpt{display:grid;justify-items:center;gap:14px}.rcpt i{width:140px;height:140px;border-radius:50%;background:${C.ok};color:#fff;font:800 76px/140px Inter;font-style:normal;text-align:center;box-shadow:0 0 0 18px #e6f4ec}.rcpt b{font:800 38px Inter;color:${C.ink};margin-top:14px}.rcpt span{font:600 20px Inter;color:${C.muted}}
`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 628 }, deviceScaleFactor: 1 });
  for (const [k, h] of Object.entries(H)) {
    await p.setContent(`<!doctype html><meta charset="utf-8"><style>${css}</style>
      <div class="f1"></div><div class="f2"></div>
      <div class="top">${mark}<div><b>Ricky Rampersad Branch</b><span>Guardian Life · HELP 868</span></div></div>
      <div class="txt"><span class="kick">${h.kick}</span><h1>${h.title}</h1><p class="sub">${h.sub}</p></div>
      <div class="art">${h.art}</div><div class="foot"></div>`);
    await p.screenshot({ path: path.join(OUT, k + '.png') });
    console.log('wrote', k);
  }
  await b.close();
})();
