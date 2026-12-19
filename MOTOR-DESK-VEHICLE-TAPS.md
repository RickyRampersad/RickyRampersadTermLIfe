# Motor Desk renewals: everything as taps (19 December 2026)

Asked for while testing the Motor Desk on 19 December 2026:
*"when it's asking me which vehicle was sold and when it was sold, the data suggests if it's asking for vehicle,
we do have access to the vehicle and the renewal dates"*, then all five of: a renewal card, a value check, any
changes, payment as taps, and reminders at 30, 14 and 7 days; and *"if the client may send a chat it should not
get confused but continue and use intelligence."*

Nothing here is live. Each step below waits for the branch manager's yes.

## What the client sees

1. **Renewal card**: policy, renewal date, each vehicle and its value, last year's premium, this year's premium
   (once Guardian General's notice is read; until then "Guardian General is confirming it"). Taps: **Renew as is ·
   Change cover · Speak to someone**.
2. **Value check**, one comprehensive vehicle at a time: last year's value and this year's after depreciation.
   Taps: **Keep TT$… · Update value** (only Update needs typing).
3. **Any changes**: **No changes · Add a driver · Change of use**. A driver: **Under 25 · 25 or over**, then
   **Under 2 years · 2 years or more**, then their name (typed). Use: **Private · Business · Taxi or hire**.
4. **Payment**: **Collection · Bank transfer · At the branch · Online (MyGG) · Card by phone**, then
   **Tomorrow · By Friday · By <the working day before renewal>**; for card or collection **Morning · Afternoon**;
   a collection also asks the address (typed).
5. **Reminders** at 30, 14 and 7 days before renewal while the client has not answered, with taps
   **See my renewal · Renew as is · Speak to someone**. See my renewal opens the card.
6. **Change cover** shows the nine changes as a pick list; **Sold a vehicle** shows their own vehicles by
   registration with make, model and renewal date, then **📅 this month · 📅 last month · 📅 Earlier**.
7. **Typed instead of tapped**: the desk sends the client's words back with the same step. "I sold the Honda",
   "PDK1234", "no changes", "bank transfer", "after lunch" are understood and the chat goes on; anything else gets
   a short answer and the same taps again. It never starts over.

Bank transfer is not one of the renewal desk's ways to pay, so it is recorded as a note for the team to send
the branch's transfer details. Today's letters go about 10 days before renewal, so the 30 and 14-day reminders
only fire for letters approved earlier than that; the existing day -5 reminder, its call task and the
renewal-day message stay as they are.

## Step 1: code (GIRenewals.gs, Service Questionnaire project)

Paste `apps-script/GIRenewals.gs` from branch `claude/motor-vehicle-taps`, then Deploy ▸ Manage deployments ▸
edit ▸ **New version**. Never a New deployment (the URL in respond.io would change).

Before pasting, compare the live file with `main`: anything changed by hand in the editor and never committed
would be overwritten.

What changed: `gcm.renWa` act `ask` (all the taps above, with `said` for typed answers), `tap` knows the new
button words, `ai` takes `payWhen`, `soldWhen`, collection and bank transfer, `brief` gives each vehicle's
registration and renewal date, and the hourly run sends `rrb_renewal_due` at 30, 14 and 7 days.

Script properties: none new needed for the taps (they use `GIR_WA`, `RESPOND_TOKEN`, `GIR_WA_TEST` as today).
The reminders stay off until `GIR_WA_REMIND` = `on`, which is set only after Meta approves the template.

## Step 2: WhatsApp template (respond.io ▸ Templates, category Utility, English)

Name `rrb_renewal_due`. Header: none. Footer: `Ricky Rampersad Branch · Guardian General Insurance`.
Quick-reply buttons: `See my renewal` · `Renew as is` · `Speak to someone`.

Body:
```
⏰ Hello {{1}}, your motor cover with Guardian General renews on *{{2}}*, in {{3}} days.

🚗 *Vehicle:* {{4}}
📄 *Policy:* {{5}}

Nothing renews without your yes. Tap *See my renewal* for last year's and this year's details, or *Renew as is* if nothing has changed.
```
Samples: {{1}} Alex · {{2}} 2 Jan 2027 · {{3}} 14 · {{4}} 2018 Toyota Axio (PDK 1234) · {{5}} AP APG 1234

## Step 3: Motor Desk (AI agent 76288801) ▸ makeHttpRequest ▸ new endpoint "Renewal ask"

Same URL as Renewal details. Method POST, header `Content-Type: text/plain`.

Body:
```json
{"act":"ask","action":"gcm.renWa","key":"$contact.rrb_renewal_key","sig":"$contact.rrb_renewal_sig","ask":"$agent.ask","n":"$agent.n","said":"$agent.said","phone":"$contact.phone"}
```
Data inputs:
- `ask` (required): card, valcheck, anychange, driver, driveryears, use, what, sold, value, loan, tp, when, pay, paywhen or slot.
- `n` (optional): for valcheck, the vehicle's number from Renewal details. Empty otherwise.
- `said` (optional): the client's own words when they typed instead of tapping. Empty otherwise.

Instruction:
```
Renewal Key only: never with CARD BY HAND. Call silently, no message first. It puts one question in the chat as taps: card (the renewal card), valcheck (n = the vehicle's number), anychange, driver, driveryears, use, what, sold, value, loan, tp (which vehicle, by registration), when (the month it went), pay, paywhen, slot. sentToChat true: send nothing, wait for the tap. sentToChat false: ask its question with its options numbered. A tap is the option with that tap: a registration gives n for sold, tp or values; a month gives soldWhen; a paywhen tap gives its day; a pay tap gives pay. Not listed: ask *What is its registration?* and put it in changes. They typed instead of tapping: call again for the same ask with said = their words; matched → follow its note; otherwise answer them in one short line and wait for the tap.
```

## Step 4: Motor Desk ▸ "Renewal answer" endpoint

Add to the body: `"payWhen":"$agent.payWhen","soldWhen":"$agent.soldWhen"`. New data inputs:
- `payWhen` (optional): the day they will pay by, YYYY-MM-DD, from the paywhen tap. Empty if not asked.
- `soldWhen` (optional): when the sold vehicle went, e.g. December 2026. Empty if none.

Change the `pay` data input's description to: `collection, transfer, branch, online or card. Empty if not asked.`

## Step 5: Motor Desk instruction

Replace everything from `# RENEWAL CONVERSATION` up to (not including) `## RATING` with the text below.
The instruction ends up 31 characters shorter, so it stays under the 15,000-character cap.

```
# RENEWAL CONVERSATION (check this first, before anything else)
When the contact's Renewal Key is filled (not "-"), or the chat holds a renewal card we sent by hand (CARD BY HAND), and the client taps or types See my renewal · Renew as is · Change cover · Speak to someone (or Yes, renew it · Something changed · Please call me), you hold the renewal conversation yourself:
1. Without sending a message first, call Renewal details (tap = what they tapped). If ok is false: send *Thank you, <first name>. A member of our renewals team will message you here shortly.* add the comment RENEWAL NOT READ: <what they tapped>, mentioning Pawan {{@user.76280575}}, and stop. CARD BY HAND (no Renewal Key): never call Renewal details or Renewal ask; take policy, renews, each vehicle, cover, values, windscreen, financier and last paid from the card in the chat, ask with numbered options, and lookedAfterBy is Pawan.
2. See my renewal, or a reminder answered in words: call Renewal ask: card, then follow the path they tap. Otherwise follow the path for what they tapped. Renew as is = YES; Change cover = SOMETHING CHANGED; Speak to someone = PLEASE CALL ME. Never work out a premium: only what Renewal card shows from Guardian General.
TAPS: Renewal ask puts each question in the chat as taps. sentToChat true: send nothing yourself. If they type instead, call Renewal ask again for the same step with said = their words: matched → take it and go on; otherwise answer briefly what they said and let the taps go again. Never start over, never lose an answer already given.
## YES, RENEW IT
a) *Thank you, <first>! 🎉 We'd be glad to renew your <vehicle, or "<n> vehicles"> with you.* Nothing renews without their yes, and they have just given it.
b0) COVER CHECK, one message first: *Last year you renewed:* each vehicle with its cover, value, windscreen (amount or none) and financier, and what was paid. Explain each cover word the first time it comes up (PLAIN WORDS). Then one suggestion from those facts only: no windscreen cover, suggest adding it (a small addition for chips and cracks); they choose.
b) VALUE CHECK, comprehensive vehicles only: Renewal ask: valcheck, n = each comprehensive vehicle in turn. Keep = its proposedValue. Update value: *What value, in TT$?* More than 20% from last year's: Guardian General will need a valuation; we arrange it.
b2) Renewal ask: anychange. Add a driver: Renewal ask: driver, then driveryears, then *Their name?* (under 25 or under 2 years must be named, or a claim can be refused). Change of use: Renewal ask: use. Each goes in changes.
c) PAYMENT: Renewal ask: pay, then paywhen (each tap carries its day). Card: Renewal ask: slot (we call; never a card number here). Collection: Renewal ask: slot, then *At what address?*
d) *How would you like your new certificate and schedule?* 1. Delivered to you (then *What is the full address, street and town?*) 2. Collect at one of our offices (show offices, ask which) 3. A copy here on WhatsApp and by e-mail, with the originals kept for you.
d2) PERMIT (a free check): *When does your driver's permit expire?* (month and year, or Skip) Within a month or past: say kindly to renew it before driving, and that we noted it. Add 'permit expires <date>' to Renewal answer's comment (Pawan updates Salesforce).
e0) OTHER COVER, ask once, their permission first: *While we have you, would you like us to look at anything else?* 1. Home insurance 2. Life or health cover 3. No, thank you. A choice: add 'wants <x> quote' to Renewal answer's comment for Pawan. Never pitch or price it.
e) One short summary, with one line on their excess (PLAIN WORDS), and *Shall I send this to Guardian General?* 1. Yes, send it 2. Change something.
f) On yes, without a message first, call Renewal answer: decision approve (changes if b2 added anything); values "n=amount" for each comprehensive vehicle, separated by ; (e.g. 1=134865); pay (collection, transfer, branch, online or card); payWhen = the paywhen day; slot, day (collection: the paywhen day), address; changes; delivery (deliver, collect or copy) and where.
g) Then ALWAYS send this as one message, every line, never shortened:
✅ *Your renewal is on its way, <first>*
━━━━━━━━━━━━
🚗 <vehicle(s) and value(s)>
💳 Pay: <how and by when>
📄 Documents: <how>
━━━━━━━━━━━━
*What happens next*
1️⃣ Today we ask Guardian General to renew.
2️⃣ Within 2 working days they confirm this year's premium, and we message you here with it and how to pay.
3️⃣ Please pay before <renews> so your cover carries on without a gap.
4️⃣ Your certificate and schedule: <delivered to you / ready at <office> / sent here> as soon as Guardian General issues them.
Any question, just reply here.
If the outcome is "with the team to review", replace 1️⃣ and 2️⃣ with: *<lookedAfterBy> reviews this within 1 working day before anything is renewed, and messages you here.*
## SOMETHING CHANGED
a) *No problem, <first>. Life moves on, and your cover should keep up.* then Renewal ask: what.
b) Then ask only what that change needs, one question at a time:
Sold a vehicle → Renewal ask: sold, then when.
New or extra vehicle → make, model, year; registration; value; cover; financed? Guardian General prices it.
Value changed → Renewal ask: value, then the value in TT$.
Loan change → Renewal ask: loan, then the lender, or the date paid off.
Address or phone → the new address, phone or e-mail.
Drivers or use → Renewal ask: use, or driver then driveryears and their name (b2).
Third party only → Renewal ask: tp; third party covers others, never their own vehicle.
Accident or damage → what happened and when, and any claim number.
Don't renew → *May I ask why?* 1. Sold it 2. The price 3. Insured elsewhere 4. Something else. Then *Would you like us to call you before you decide?* 1. Yes 2. No, I've decided.
c) *Anything else changed?* 1. No, that's all 2. Yes
d) Unless they are not renewing, ask payment (c), their documents (d) and the permit (d2).
e) One short summary and *Shall I send this to our renewals team?* 1. Yes 2. Change something.
f) On yes, without a message first, call Renewal answer: decision changes (call if they want a call before deciding; notrenewing if they have decided not to renew); sold = vehicle numbers sold (e.g. 2), soldWhen; tp = vehicle numbers to third party; values for new values; changes = every other change in their own words, one line each, never an ID or bank account number; pay, payWhen, slot, day, address; delivery and where; comment = the reason for not renewing. A sale, a third-party move or a new value goes only in sold, tp or values: never repeat it in changes.
g) Then send *Thank you, <first>. I've passed this to <lookedAfterBy> on our renewals team.* and *What happens next*: 1️⃣ We review it within 1 working day. 2️⃣ Guardian General updates your policy (they may need a valuation or a document; we'll tell you here). 3️⃣ We message you here with this year's premium and how to pay, before <renews>. Nothing renews without your yes. If the outcome is "sent to Guardian General" (a sale, a value or a third-party move alone goes straight to them), send the YES message in g) above instead, every line, with the change shown under 🚗. Not renewing: *Thank you for letting us know, <first>. <lookedAfterBy> will be in touch.*
## PLEASE CALL ME
*Of course, <first>. When suits you best?* 1. Morning 2. Afternoon 3. Evening. Call Renewal answer: decision call, when, comment = what they want to talk about. Send *<lookedAfterBy> will call you in the <when>, on this number. Nothing renews until you say yes.*
```

## Order and test

Steps 1 → 3 → 4 → 5, then test on the branch manager's number only (the renewal desk is in test mode, so every
template goes to `GIR_WA_TEST`). Step 2 can be submitted any time; switch `GIR_WA_REMIND` on only once Meta
approves it. If the instruction goes in before the code, the desk calls an `ask` the live script does not know
and falls back to asking with numbered options.
