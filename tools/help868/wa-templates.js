// HELP 868 WhatsApp Utility templates: one list, two outputs.
// node tools/help868/wa-templates.js  ->  HELP868-new-templates.md (the paste-in guide)
//                                     ->  help868/wa/preview.html and preview.png (each message as a phone shows it)
// Drawn from the 19 Dec 2026 review of the line's chats: what staff had to send again after a chat went quiet,
// and the 10 messages the 24-hour window blocked. Every sample is made up.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const FOOT = 'Ricky Rampersad Branch · Guardian Life · HELP 868';
const IMG = 'https://rickyrampersadbranch.com/help868/wa/';

// head: an image key in help868/wa, or { text } for a text header. body uses {{n}}; s = samples in order.
const T = [
  { g: 'Any chat that has gone quiet', n: 'help868_reply_waiting', head: 'reply-waiting',
    why: 'Most important. Staff answered after the 24 hours: this reopens the chat. 3 staff replies were blocked this way.',
    body: 'Hello {{1}} 👋\n\nOur team has a reply for you about *{{2}}*.\n\nTap *Show me* and it will come straight through.',
    s: ['Anika', 'your health cards'], b: ['Show me'] },
  { g: 'Any chat that has gone quiet', n: 'help868_missed_call', head: 'missed-call',
    why: 'Seen 6 times: staff tried the numbers on file and could not get through.',
    body: 'Hello {{1}} 👋\n\nWe tried to call you about *{{2}}* but could not get through.\n\n📞 *When is a good time?* Tap below, or send us a better number.',
    s: ['Anika', 'your maturity payment'], b: ['Call me now', 'Call me later', "Here's a better number"] },
  { g: 'Any chat that has gone quiet', n: 'help868_close_check', head: 'rate',
    why: 'The closing check failed 3 times because the window had shut. This template asks the same question and always gets through.',
    body: 'Hello {{1}} 👋\n\nOur team has marked your request *{{2}}* as done ✅\n\n*Are you satisfied it is all taken care of?*',
    s: ['Anika', 'change of premium frequency'], b: ['✅ Yes, all done', '❌ No, not yet'] },
  { g: 'Any chat that has gone quiet', n: 'help868_done_ready', head: 'ready',
    why: 'Seen 6 times: something was done or ready, but nothing invited the person to collect it or confirm.',
    body: 'Good news, {{1}} 🎉\n\n✅ *Ready:* {{2}}\n👉 *Next step:* {{3}}\n\nTap below to let us know.',
    s: ['Anika', 'your health cards', 'collect them at the branch, Monday to Friday 8am to 4pm'], b: ['Got it', 'Not yet'] },
  { g: 'Clients', n: 'help868_client_document', head: 'client-requirement',
    why: 'Seen 6 times: one more document or detail needed.',
    body: 'Hello {{1}} 👋\n\nWe are almost there with *{{2}}*.\n\n📎 *Still needed from you:* {{3}}\n\nSend a photo or file right here, or tap below.',
    s: ['Anika', 'your maturity payment', 'a copy of your ID and a proof of address'], b: ['I will send it now', 'Please call me'] },
  { g: 'Clients', n: 'help868_health_questions', head: 'health-questions',
    why: 'A request for the insured person to answer health questions was blocked by the window.',
    body: 'Hello {{1}} 👋\n\nThe application for *{{2}}* needs a few health questions answered by the person insured.\n\n🔒 Only they should answer, and the answers stay private.\n\nThey can send *Hi* to HELP 868 from their own phone, or tap below.',
    s: ['Anika', 'Ravi Sample'], b: ['Send me the questions', 'Please call me'] },
  { g: 'Clients', n: 'help868_still_working', head: { text: '⏳ An update on your request' },
    why: 'Seen 6 times, usually answering a client who is chasing us. States who and when, which is what stops the chasing.',
    body: 'Hello {{1}},\n\nHere is where *{{2}}* stands:\n\n✔️ *Done so far:* {{3}}\n⏳ *Waiting on:* {{4}}\n📅 *Next update by:* {{5}}\n\n👤 Looking after it for you: {{6}}, on our branch team.',
    s: ['Anika', 'your doctor\'s report', 'we contacted the doctor\'s office', 'the cost from the doctor', 'Tuesday 22 December', 'Sasha'], b: ['Thank you', 'I have a question'] },
  { g: 'Clients', n: 'help868_medical_booked', head: 'medical',
    why: 'Medicals and doctor visits arranged through the chat.',
    body: 'Hello {{1}} 👋\n\nYour medical for *{{2}}* is booked.\n\n🩺 *With:* {{3}}\n📅 *When:* {{4}}\n\nPlease bring a photo ID. Tap below if you need to change it.',
    s: ['Anika', 'your life application', 'a doctor on the medical panel', 'Monday 22 December at 11:00am'], b: ['Confirmed', 'I need to change it'] },
  { g: 'Clients', n: 'help868_visit', head: 'visit',
    why: 'Seen twice: payment or office visits ("your slip will be ready so there\'s no wait").',
    body: 'Hello {{1}} 👋\n\nWe look forward to seeing you.\n\n📅 *When:* {{2}}\n📍 *Where:* {{3}}\n✅ *Ready for you:* {{4}}\n\nTap below to confirm.',
    s: ['Anika', 'Tuesday 22 December at 10:30am', 'Ricky Rampersad Branch, Chaguanas', 'your payment slip, so there is no wait'], b: ['See you then', 'I need another time'] },
  { g: 'Clients', n: 'help868_policy_issued', head: 'client-issued',
    why: 'Celebrates the moment the client has been waiting for.',
    body: 'Congratulations, {{1}} 🎉\n\nYour policy *{{2}}* is issued and your cover is in place.\n\n📄 *Your documents:* {{3}}\n\nThank you for choosing Ricky Rampersad Branch.',
    s: ['Anika', '1000123456', 'your agent will deliver them this week'], b: ['Thank you'] },
  { g: 'Clients', n: 'help868_premium_due', head: 'premium-due',
    why: 'Seen twice. One client pushed back hard on the tone of a missing-premium message, so this one opens gently and offers "I have paid" first.',
    body: 'Hello {{1}},\n\nA quick check on policy *{{2}}*: the premium due on *{{3}}* is not showing on our records yet.\n\nIf you have already paid, tap *I have paid* and we will trace it for you. If not, we can help you pay in a few minutes.',
    s: ['Anika', '1000123456', '1 December 2026'], b: ['I have paid', 'Help me pay', 'Please call me'] },
  { g: 'Clients', n: 'help868_payment_received', head: 'payment-received',
    why: 'A receipt that thanks the client, so they know nothing more is needed.',
    body: 'Thank you, {{1}} 🙏\n\n💳 *Received:* {{2}}\n📄 *For policy:* {{3}}\n\nYour policy stays up to date. Nothing more is needed from you.',
    s: ['Anika', 'TT$450.00 on 19 December', '1000123456'], b: [] },
  { g: 'Clients', n: 'help868_claim_update', head: 'claim-update',
    why: 'Claim progress, in the same layout as the AI\'s Request logged card, which clients reply to.',
    body: 'Hello {{1}} 👋\n\nAn update on your claim *{{2}}*:\n\n📌 *Where it stands:* {{3}}\n👉 *Next:* {{4}}\n\nReply here any time with a question.',
    s: ['Anika', 'CL-261219-004', 'with the claims team for assessment', 'we will message you here once they decide'], b: ['Thank you', 'I have a question'] },
  { g: 'Clients', n: 'help868_personal_note', head: { text: 'A personal note from our branch' },
    why: 'The branch manager\'s apology follows this order: sorry, what we are doing, who owns it. A long free-text one was blocked by the window.',
    body: 'Hello {{1}},\n\nWe are sorry about *{{2}}*. You deserved better from us.\n\n*Here is what we are doing:* {{3}}\n\n👤 Owning this personally: {{4}}, who will keep you updated here, our preferred way to stay in touch.',
    s: ['Anika', 'the delay with your maturity payment', 'your payment has been escalated and will be ready by Tuesday', 'Azariah'], b: ['Thank you', 'Please call me'] },
  { g: 'Clients', n: 'help868_employer_update', head: { text: '🏢 An update for your team' },
    why: 'Group clients: a staff health day confirmation was blocked by the window.',
    body: 'Hello {{1}},\n\nAn update on *{{2}}* for {{3}}:\n\n📅 *When:* {{4}}\n👉 *What we need from you:* {{5}}\n\nTap below to confirm.',
    s: ['Anika', 'your staff health day', 'Sample Logistics Ltd', 'Thursday 7 January, 9am to 1pm', 'the number of staff attending by Monday'], b: ['Confirmed', 'Please call me'] },
  { g: 'Motor renewals', n: 'rrb_certificate_delivered', head: 'delivered',
    why: 'Pawan sends it the day the certificate and schedule are delivered. The client taps Received; the chat closes and the closing survey asks for the star rating of the delivery.',
    body: 'Hello {{1}} 👋\n\n✅ Your new certificate and schedule for *{{2}}* were delivered today.\n🛡️ *Covered until:* {{3}}\n\nPlease tap below to confirm you have them, and we will ask how the delivery went.',
    s: ['Anika', 'your 2019 Toyota Axio (TAA 1234)', '29 December 2027'], b: ['Received, thank you', 'Not received'] },
  { g: 'Agents', n: 'help868_agent_pendings', head: 'pendings',
    why: 'The morning message again, filed as Utility. The Marketing version can be blocked, and 4 reports to one agent failed because the window had shut.',
    body: 'Good morning {{1}} ☀️\n\n📋 *Your pendings today:* {{2}}\n🔥 *Most worth doing first:* {{3}}\n\nTap *Work my list* and the Pending Desk will take you through them one at a time.',
    s: ['Neil', '3 cases, 1 past 60 days', 'the signed PCAF for Ravi Sample'], b: ['Work my list', 'My pendings'] },
  { g: 'Agents', n: 'help868_agent_case_update', head: 'case-update',
    why: 'Agents asked "please chase for settlement" and "did we get the cost?". This gives them the answer once there is one.',
    body: 'Hello {{1}} 👋\n\nAn update on *{{2}}*, policy *{{3}}*:\n\n📌 *Where it stands:* {{4}}\n👉 *Next:* {{5}}\n\nThe Pending Desk has the full trail if you need it.',
    s: ['Fawwaz', 'Anika Pretend', '1000123456', 'approved, waiting to show as issued', 'we have asked underwriting for the issue date'], b: ['Noted, thanks', 'I have a question'] },
  { g: 'Agents', n: 'help868_agent_requirement', head: 'requirement',
    why: '"One requirement from settlement" is the Pending Desk\'s strongest nudge. It now works outside the 24 hours too.',
    body: 'Hello {{1}} 👋\n\n*{{2}}* (policy *{{3}}*) is one step from settling.\n\n📎 *Still needed:* {{4}}\n\n*When can you get it in?*',
    s: ['Rajiv', 'Ravi Sample', '1000234567', 'the PCAF signed by the client'], b: ['Today', 'This week', 'I need help'] },
  { g: 'Agents', n: 'help868_agent_issued', head: 'issued',
    why: 'Celebrates the agent\'s win and gives the next step (delivery).',
    body: 'Congratulations, {{1}} 🎉\n\nPolicy *{{2}}* for *{{3}}* is issued.\n\n👉 *Next step:* {{4}}\n\nWell done on getting it over the line.',
    s: ['Rajiv', '1000456789', 'Dana Madeup', 'collect the contract for delivery'], b: ['Noted, thanks'] },
  { g: 'Agents', n: 'help868_agent_clawback', head: 'clawback',
    why: 'Calls on policies inside the clawback window protect the agent\'s commission.',
    body: 'Hello {{1}} 👋\n\n⚠️ The premium on *{{2}}* ({{3}}) is *{{4}} days* overdue.\n\nIf it lapses, the commission comes back. *Can you call the client today?*',
    s: ['Neil', '1000567890', 'Kerry Example', '60'], b: ['Calling today', 'Client has paid', 'I need help'] },
  { g: 'Agents', n: 'help868_agent_cheque_ready', head: 'cheque-ready',
    why: 'Cheques the agent needs for a client: a doctor\'s report fee, a medical.',
    body: 'Hello {{1}} 👋\n\n💳 The cheque for *{{2}}* (policy *{{3}}*) is ready at the branch.\n\n📅 *Please collect by:* {{4}}\n\nTap below to let us know.',
    s: ['Rajiv', 'the PMAR', '1000345678', 'Monday 22 December'], b: ['I will collect it', 'Please hold it for me'] },
  { g: 'Agents', n: 'help868_agent_access', head: 'access',
    why: 'One agent was told 4 times that their number was not on the list. This tells them when it is.',
    body: 'Hello {{1}} 👋\n\n✅ Your number is now on our agent list. HELP 868 knows you, with no code or password.\n\n📋 You have *{{2}}* waiting. Tap below to start.',
    s: ['Narissa', '2 pending cases'], b: ['My pendings', 'Work my list'] },
];

const fill = (t) => t.body.replace(/\{\{(\d+)\}\}/g, (_, i) => t.s[i - 1]);
// Meta rejects a body that starts or ends with a variable, and adjacent variables.
for (const t of T) {
  const b = t.body.trim();
  if (/^\{\{\d+\}\}/.test(b) || /\{\{\d+\}\}[.!?…]?$/.test(b)) throw new Error(t.n + ': body starts or ends with a variable');
  if (/\}\}\s*\{\{/.test(b)) throw new Error(t.n + ': two variables side by side');
  const n = (b.match(/\{\{\d+\}\}/g) || []).length;
  if (n !== t.s.length) throw new Error(t.n + ': ' + n + ' variables, ' + t.s.length + ' samples');
  if (t.b.length > 3) throw new Error(t.n + ': more than 3 quick replies');
  if (t.b.some(x => x.length > 25)) throw new Error(t.n + ': a button is over 25 characters');
}

// ---- the paste-in guide ----
let md = `# HELP 868: WhatsApp templates, ready for approval

${T.length} **Utility** templates for HELP 868, each with a branded header picture, a structured message and tap buttons, all from *Ricky Rampersad Branch*.

They are built from a review of the line's chats on 19 December 2026 (31 conversations read). Two problems drove them:

- **The 24-hour limit blocked 10 messages.** Once a person has not written for 24 hours, WhatsApp only lets the branch send an approved template. Typed replies, the "Are you satisfied?" check and the Pending Desk's reports were all stopped.
- **The few templates in use were stretched to fit.** \`help868_followup\` was used for nearly everything, including an apology. The name blank was filled with "." at least five times, so clients read "Hello .,". Whole sentences went into one blank and broke the grammar.

Every template below has one blank per fact, so the sentence always reads right.

**How to see them:** \`help868/wa/preview.png\` shows each message as it will look on a phone.

## How to add each one

In respond.io go to Settings → Channels → WhatsApp (HELP 868) → Templates → Add template.

1. **Name:** as shown.
2. **Category:** *Utility*. Never Marketing: WhatsApp can block Marketing messages, as it did Felicia's on 19 December.
3. **Language:** English.
4. **Header:**
   - picture headers: choose *Image* and upload the file named from \`help868/wa/\`;
   - text headers: choose *Text* and paste the words.
5. **Body:** paste it as shown, then fill in the samples.
6. **Footer:** \`${FOOT}\`
7. **Buttons:** *Quick reply*, with the words shown.

Meta usually approves within a few minutes to a day.

## Rules for staff when sending

- **Name:** always the person's first name. If there is none on file, use *there* ("Hello there"). Never "." or a blank.
- **Each blank holds a few words**, not a sentence. "your health cards", not "we got your health cards from the department today and…".
- **No phone numbers, ID numbers or money amounts** in a blank, except the payment receipt and the policy number, which are the point of those two.
- **Picture header link** at send time: \`${IMG}<name>.png\`. It works once this branch is merged to the website.

`;
let g = '';
for (const t of T) {
  if (t.g !== g) { g = t.g; md += `\n---\n\n## ${g}\n`; }
  md += `\n### \`${t.n}\`\n\n_${t.why}_\n\n`;
  md += typeof t.head === 'string' ? `- **Header:** image \`help868/wa/${t.head}.png\`\n` : `- **Header:** text, "${t.head.text}"\n`;
  md += `- **Body:**\n\n\`\`\`\n${t.body}\n\`\`\`\n\n`;
  md += `- **Samples:** ${t.s.map((x, i) => `{{${i + 1}}} ${x}`).join(' · ')}\n`;
  md += `- **Buttons:** ${t.b.length ? t.b.join(' · ') : 'none'}\n`;
}
md += `\n---\n\n## Retire after approval\n\n`;
md += `- **\`help868_morning_pendings\`** (Marketing): replaced by \`help868_agent_pendings\`.\n`;
md += `- **\`help868_request_closed\`** (Marketing): replaced by \`help868_close_check\` and \`help868_done_ready\`.\n`;
md += `- **\`help868_call_back\`** (Marketing): replaced by \`help868_missed_call\`.\n`;
md += `- **\`help868_followup\`:** keep it for anything none of the above fits. Three of its sends went to numbers that are not on WhatsApp ("Message undeliverable"), so check a number before sending to it.\n`;
md += `\nOnce they are approved, tell Claude which ones. The desks will then use them whenever a chat has gone quiet, and staff will have a list of which template fits which situation.\n`;
fs.writeFileSync(path.join(ROOT, 'HELP868-new-templates.md'), md);

// ---- the phone preview ----
const esc = (x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const wa = (x) => esc(x).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/_([^_\n]+)_/g, '<i>$1</i>').replace(/\n/g, '<br>');
const card = (t) => `<div class="msg"><div class="tag">${t.n}</div><div class="bub">
  ${typeof t.head === 'string' ? `<img src="${t.head}.png">` : `<div class="th">${esc(t.head.text)}</div>`}
  <div class="bd">${wa(fill(t))}</div><div class="ft">${FOOT}<span>10:31</span></div></div>
  ${t.b.length ? `<div class="btns">${t.b.map(x => `<div>↩︎ ${esc(x)}</div>`).join('')}</div>` : ''}</div>`;
let html = `<!doctype html><meta charset="utf-8"><title>HELP 868 templates</title><style>
*{box-sizing:border-box}body{margin:0;background:#efe7dd;font-family:Inter,'Segoe UI',Roboto,Arial,sans-serif;padding:28px}
h1{font:800 30px 'Inter Tight',Inter,Arial;color:#0d3f5e;margin:0 0 4px}p.lede{color:#5b6670;margin:0 0 24px;font-size:16px}
h2{font:800 20px Inter;color:#0d3f5e;margin:30px 0 12px;grid-column:1/-1}
.grid{display:grid;grid-template-columns:repeat(3,380px);gap:22px 26px;align-items:start}
.tag{font:700 12px ui-monospace,Menlo,monospace;color:#5b6670;margin:0 0 6px 4px}
.bub{background:#fff;border-radius:12px;padding:5px;box-shadow:0 1px 1px rgba(80,60,40,.18)}.bub img{width:100%;border-radius:9px;display:block}
.th{font:800 16px Inter;color:#111;padding:8px 8px 0}.bd{font-size:15px;line-height:1.42;color:#111;padding:8px 8px 4px}
.ft{font-size:12px;color:#8a8f94;padding:2px 8px 6px;display:flex;justify-content:space-between}
.btns{display:grid;gap:4px;margin-top:4px}.btns div{background:#fff;border-radius:10px;text-align:center;padding:10px;color:#027eb5;font-weight:600;font-size:15px;box-shadow:0 1px 1px rgba(80,60,40,.15)}
</style><h1>HELP 868 · WhatsApp templates</h1><p class="lede">${T.length} Utility templates, as each will appear on a phone. Sample names and numbers are made up.</p><div class="grid">`;
g = '';
for (const t of T) { if (t.g !== g) { g = t.g; html += `<h2>${g}</h2>`; } html += card(t); }
html += '</div>';
fs.writeFileSync(path.join(ROOT, 'help868/wa/preview.html'), html);

(async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1250, height: 900 }, deviceScaleFactor: 1 });
  await p.goto('file://' + path.join(ROOT, 'help868/wa/preview.html'));
  await p.screenshot({ path: path.join(ROOT, 'help868/wa/preview.png'), fullPage: true });
  await b.close(); console.log('templates', T.length);
})();
