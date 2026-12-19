# Motor Desk renewals: everything as taps (19 December 2026)

Built from the branch manager's own asks while testing the Motor Desk on 19 December 2026: the client's own
vehicles as taps; then all five of a renewal card, a value check, any changes, payment and reminders; typed
messages understood without the chat getting confused; all ten changes in the Motor Desk renewal research; and
one cross-sell offer once the renewal is paid.

Nothing here is live. Each step below waits for the branch manager's yes.

## Central Bank market conduct and the law (19 December 2026)

From the renewals channel's reading of the CBTT Market Conduct Guideline (Feb 2026) and the Motor Vehicles
Insurance (Third-Party Risks) Act, in the Motor Desk renewal research Doc. The Guideline sets no minimum notice
period, so the 30-day first notice is the branch's own service standard (write it down as such, 5.4.2(b)).

| Rule | What the desk does |
|---|---|
| Name the underwriter and say who is writing | Every new template and the renewal card end with "Underwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent." |
| Premiums and cover changes in writing | The card shows both premiums; a move to third party is confirmed in a message the client can keep; the yes ends with the written summary (as today) |
| Consent before the first reminder | The first notice asks it (Yes, update me here · Not on WhatsApp); the card asks it if never asked. No reminder, lapsed, receipt or certificate template goes without a yes. A no tells the holder to phone or e-mail |
| A way to stop and to complain | Every reminder's footer: Reply STOP to end reminders, COMPLAINT to raise a complaint. A complaint goes to the branch manager (first approver) by e-mail and as a chat comment; the client is told who will answer in writing and that the Office of the Financial Services Ombudsman is there if they are not satisfied |
| Duty to disclose | The changes question adds: "Please tell us of any changes: incorrect details can affect a claim." |
| Not misleading, no pressure | The law is stated once, calmly, next to Renew now, and only at 7 days, on the renewal day and after expiry, never in the 30-day notice. No fine amounts, no prison, no "you will be fined", no countdowns, no TT$10,000 (unverified) |

**For Ricky to check before anything goes live:** the three legal lines, word for word, and the Guideline section
numbers (read through a summarising tool and still to be confirmed against the PDF):
- 7 days: "Cover ends that day if it is not renewed, as the law gives no grace period."
- Renewal day: "Driving without valid motor insurance is an offence under the Motor Vehicles Insurance (Third-Party Risks) Act. We can renew it for you now."
- Certificate: "The law requires a printed certificate in the vehicle, which police may ask to see. Please print it today."

The existing approved templates (rrb_renewal_comp, _tp, _ready, _reminder, _premium, _today, _rating) do not yet
carry the insurer line or the STOP footer; new versions of them would need Meta's approval again.

## The renewal cycle (19 December 2026: "we will adopt cue 30 day renewal")

| Day | What goes | Needs |
|---|---|---|
| -30 | **First notice**: the date, the consent question, then (on yes) whether anything has changed; no premium and no figures | nothing: it goes by itself once `rrb_renewal_first` is approved |
| about -14 | Guardian General's notice read on the desk (as today) | the renewal team |
| by -10, earlier if ready | **The letter** with this year's premium, once approved (as today) | the approver |
| -14, -3, -1 | Reminders while the letter is unanswered (consent given) | `rrb_renewal_due` approved |
| -7 | The same, with the law stated once | `rrb_renewal_week` approved |
| -5 | The desk's own reminder and call task (as today) | |
| 0 | Unanswered: cover ends today, the law stated once (else the desk's own message, as today) | `rrb_renewal_endstoday` approved |
| +1 working day | Lapsed, when never answered | `rrb_renewal_lapsed` approved |

The first notice carries no premium because Guardian General's renewal notice usually arrives about two weeks
before the renewal; the letter still waits for it and for approval. What changes for the team: the client's
answer to the first notice arrives on the renewal's log (and, for a change, by e-mail to the holder) before the
letter is written, so allow for it in the letter. Every motor renewal needs a holder by day 30, as the desk's
own standard already says. The approvers get one e-mail a day listing who had the first notice and who could
not (no mobile).

## What the client sees

0. **30-day first notice**: the date, then **Yes, update me here · Not on WhatsApp · Speak to my agent** (consent),
   then **Nothing has changed · Something changed · Speak to my agent**. A change is taken with the same taps as
   below and kept for the letter; nothing is decided or sent to Guardian General.
1. **Third party only warning**, before the card, for a vehicle the renewal team marks in the sheet's new
   `TP only` column (registration, and the premium if known, e.g. `PCS 1126=3200`). Taps: **Accept third party ·
   Ask about options · Speak to my agent**. The choice is logged in writing on the renewal.
2. **Renewal card**: policy, cover type, renewal date, each vehicle and its value, last year's premium, this
   year's premium with the change in % (once Guardian General's notice is read), the client's agent by name, and
   "Underwritten by Guardian General Insurance Limited". Taps: **Renew as is · Change cover · Speak to someone**.
3. **Value check**, one comprehensive vehicle at a time: last year's value and this year's proposed value.
   Taps: **Keep TT$… · Update value**.
4. **Any changes**: **No changes · Something changed · Not sure**, then a list: Vehicle sold, Vehicle replaced,
   Add a driver, Remove a driver, Change of use, New address, Modifications, Value of vehicle, Loan or financing,
   Something else. Vehicle sold shows their own vehicles by registration (one vehicle: "Is it your …?") and the
   month as taps, then asks them to return its certificate to us.
5. **Change cover** (ways to lower the premium): Raise my excess, Remove an add-on, Update value, Check my
   no-claims, Third party only, Spread payments, Something changed, Don't renew, Speak to my agent. The team
   prices any change and checks with the client first; the desk never quotes a figure.
6. **Payment**: **Bank transfer · At the branch · Agent collects · Online (MyGG) · Card by phone**, then by when
   (**Tomorrow · By Friday · By the working day before renewal**), morning or afternoon for a card call or a
   collection. Bank transfer shows the branch's account details with the policy number as the reference, then
   **Send proof now · I'll send it later**. The proof is logged and the renewal holder is e-mailed.
7. **Receipt** on WhatsApp once the payment is recorded on the renewal desk: **Thank you · Speak to my agent**.
8. **One offer** after the receipt's Thank you, only once renewed and paid, never before, and once per renewal:
   a new address → home cover; a young or new driver → personal accident or life cover; otherwise the
   household's first gap in Salesforce: no home cover, a lapsed Guardian Life policy, no life cover, no health
   cover. Taps: **Get a quote · Not now**. Get a quote hands the chat to the client's agent and logs an
   Opportunity with a value.
9. **Certificate** once Guardian General issues the documents, for clients who chose a copy on WhatsApp:
   **I will print it · Print it for me · Collect at branch**. Staff attach the PDF in the chat.
10. **Reminders** while the letter is unanswered, and only with the client's consent, at 14, 7, 3 and 1 days before renewal (**See my renewal · Renew as is ·
    Speak to my agent**, footer "Reply STOP to end reminders"), beside the desk's own day -5 reminder and
    renewal-day message; **lapsed** the working day after an unanswered renewal (**Renew now · Vehicle was sold ·
    Speak to my agent**), which goes to a person.
11. **Typed instead of tapped**: words that point to one option are confirmed back ("Just to confirm, you have
    sold your 2009 Honda Fit (TCX 99)?" **Yes, that's right · No, something else**). Words that do not are asked
    once more in fewer words; a second miss hands the chat to a person. The chat never starts over.
12. **Handover**: the client's own agent (the account owner in Salesforce, else the person holding the renewal)
    gets the chat, with a comment holding the client, policy, vehicles, both premiums and what they asked, and an
    e-mail. The client reads "<agent> will reply here shortly". In test mode nothing is assigned or e-mailed: the
    comment says who it would go to.

## Step 1: code (GIRenewals.gs, Service Questionnaire project)

Paste `apps-script/GIRenewals.gs` from branch `claude/motor-vehicle-taps`, then Deploy ▸ Manage deployments ▸
edit ▸ **New version**. Never a New deployment (the URL in respond.io would change). Before pasting, compare the
live file with `main`: anything changed by hand in the editor and never committed would be overwritten.

The GI Renewals sheet gains a `TP only` column by itself on the first run.

Script properties (Project Settings ▸ Script properties). None is needed for the taps to work in test:
- `GIR_BANK_DETAILS`: the branch's bank name and account for transfers, as the client should see it. Until it is
  set, the desk says the team will send the details.
- `GIR_WA_NEW`: the new templates allowed to go, comma-separated, added one by one as Meta approves each:
  `rrb_renewal_first,rrb_renewal_due,rrb_renewal_week,rrb_renewal_endstoday,rrb_renewal_lapsed,rrb_payment_received,rrb_certificate_ready`.
- `GIR_WA_XSELL` = `on` to allow the one offer.
- `GIR_XSELL_VALUES` (optional): the Opportunity Amount per line, e.g. `{"Home":2500,"Life":3600,"Health":6000}`.
- `GIR_XSELL_STAGE` (optional): the Opportunity stage, if `Prospecting` is not one of the org's stages.

Salesforce: nothing is written in test mode. Live, Get a quote creates one Opportunity on the client's account,
owned by their agent.

## Step 2: WhatsApp templates (respond.io ▸ Templates, category Utility, English)

The wording below is the code's own, copied from `GIR_WA_TPL`. **The legal lines (rrb_renewal_week,
rrb_renewal_endstoday, rrb_certificate_ready) should be checked by Ricky before they go to Meta.**

**rrb_renewal_first** (day -30, the first notice and the consent question) · footer `Reply STOP to end reminders, COMPLAINT to raise a complaint` · buttons `Yes, update me here` · `Not on WhatsApp` · `Speak to my agent`
```
Hello {{1}} 👋, your motor policy {{2}} for {{3}} renews on *{{4}}*, in 30 days. Guardian General will confirm this year's premium nearer the date. Nothing renews without your yes.

May we send you updates and reminders about this renewal here on WhatsApp? Our messages pass through respond.io and Meta.

_Underwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent._
```
Samples: Alex · AP APG 1234 · 2018 Toyota Axio (PDK 1234) · 18 Jan 2027

**rrb_renewal_due** (days -14, -3 and -1) · footer `Reply STOP to end reminders, COMPLAINT to raise a complaint` · buttons `See my renewal` · `Renew as is` · `Speak to my agent`
```
⏰ Hello {{1}}, your motor policy {{2}} for {{3}} renews on *{{4}}*, in {{5}} days.

Nothing renews without your yes. Tap *See my renewal* for last year's and this year's details, or *Renew as is* if nothing has changed.

_Underwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent._
```
Samples: Alex · AP APG 1234 · 2018 Toyota Axio (PDK 1234) · 2 Jan 2027 · 14

**rrb_renewal_week** (day -7, states the law once) · footer `Reply STOP to end reminders, COMPLAINT to raise a complaint` · buttons `See my renewal` · `Renew as is` · `Speak to my agent`
```
⏰ Hello {{1}}, your motor policy {{2}} for {{3}} renews on *{{4}}*, in 7 days. Cover ends that day if it is not renewed, as the law gives no grace period.

Tap *See my renewal* for your details, or *Renew as is* if nothing has changed.

_Underwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent._
```
Samples: Alex · AP APG 1234 · 2018 Toyota Axio (PDK 1234) · 2 Jan 2027

**rrb_renewal_endstoday** (the renewal day, unanswered, states the law once (in place of the desk's own message)) · footer `Reply STOP to end reminders, COMPLAINT to raise a complaint` · buttons `Renew now` · `Speak to my agent`
```
Hello {{1}}, the motor cover on {{2}} (policy {{3}}) ends today, {{4}}, as we have not had your answer. Driving without valid motor insurance is an offence under the Motor Vehicles Insurance (Third-Party Risks) Act. We can renew it for you now.

_Underwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent._
```
Samples: Alex · 2018 Toyota Axio (PDK 1234) · AP APG 1234 · 2 Jan 2027

**rrb_renewal_lapsed** (the working day after an unanswered renewal) · footer `Reply STOP to end reminders, COMPLAINT to raise a complaint` · buttons `Renew now` · `Vehicle was sold` · `Speak to my agent`
```
Hello {{1}}, the motor cover on {{2}} (policy {{3}}) ended on *{{4}}*. The vehicle should not be driven until it is renewed. We can arrange this today.

_Underwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent._
```
Samples: Alex · 2018 Toyota Axio (PDK 1234) · AP APG 1234 · 2 Jan 2027

**rrb_payment_received** (once the payment is recorded) · footer `Ricky Rampersad Branch · Guardian General Insurance` · buttons `👍 Thank you` · `Speak to my agent`
```
✅ Hello {{1}}, we have received your payment for motor policy {{2}}, recorded on {{3}}. Thank you for renewing with us.

_Underwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent._
```
Samples: Alex · AP APG 1234 · 19 Dec 2026

**rrb_certificate_ready** (once Guardian General issues the documents (copy on WhatsApp chosen)) · footer `Ricky Rampersad Branch · Guardian General Insurance` · buttons `I will print it` · `Print it for me` · `Collect at branch`
```
📄 Hello {{1}}, Guardian General has issued your renewed certificate for {{2}}. The law requires a printed certificate in the vehicle, which police may ask to see. Please print it today. How would you like it?

_Underwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent._
```
Samples: Alex · 2018 Toyota Axio (PDK 1234)

## Step 3: Motor Desk (AI agent 76288801) ▸ makeHttpRequest ▸ new endpoint "Renewal ask"

Same URL as Renewal details. Method POST, header `Content-Type: text/plain`.

Body:
```json
{"act":"ask","action":"gcm.renWa","key":"$contact.rrb_renewal_key","sig":"$contact.rrb_renewal_sig","ask":"$agent.ask","n":"$agent.n","said":"$agent.said","ack":"$agent.ack","why":"$agent.why","phone":"$contact.phone"}
```
Data inputs:
- `ask` (required): card, tponly, consent, firstchange, valcheck, anychange, what, lower, sold, value, loan, tp, when, driver, driveryears, use, pay, paywhen, slot, proof, proofin, early, handover, complaint, xsell, xsellyes, xsellno or stop.
- `n` (optional): for valcheck, the vehicle's number. Empty otherwise.
- `said` (optional): the client's own words when they typed instead of tapping. Empty otherwise.
- `ack` (optional): for card after the third-party-only warning, what they tapped; for consent, yes or no. Empty otherwise.
- `why` (optional): for handover, what the client wants; for early, their answer to the 30-day notice; for complaint, what went wrong. Empty otherwise.

Instruction:
```
Renewal Key only: never with CARD BY HAND. Call silently, no message first. ask = card, tponly, valcheck (n = vehicle number), anychange, what, lower, sold, value, loan, tp, when, driver, driveryears, use, pay, paywhen, slot, proof, proofin, consent (ack = yes or no), firstchange, early (why = their answer to the 30-day notice), handover (why = what they want), complaint (why = what went wrong), xsell, xsellyes, xsellno or stop. It puts the question in the chat as taps. sentToChat true: send nothing yourself and wait for the tap. sentToChat false: do what its note says (ask with numbered options, or send the words it gives). Their tap is the option with that tap: follow its then. They typed instead: call again for the same ask with said = their words, and follow the note (pending: it asked them to confirm; handover: hand over). After a handover note, send its message and nothing more.
```

## Step 4: Motor Desk ▸ "Renewal answer" endpoint

Add to the body: `"payWhen":"$agent.payWhen","soldWhen":"$agent.soldWhen"`. New data inputs:
- `payWhen` (optional): the day they will pay by, YYYY-MM-DD, from the paywhen tap. Empty if not asked.
- `soldWhen` (optional): when the sold vehicle went, e.g. December 2026. Empty if none.

Change the `pay` data input's description to: `transfer, branch, collect, online or card. Empty if not asked.`

## Step 5: Motor Desk ▸ addComment action instruction

Replace it with:
```
Internal comments only as the instructions say: MOTOR QUOTE SENT <ref>, PHOTOS FOR <ref>, MOTOR QUOTE NOT SENT with every answer, RENEWAL REQUEST <registration or policy> mentioning Pawan {{@user.76280575}} so he is notified, RENEWAL NOT READ and RENEWAL ANSWER NOT TAKEN (each mentioning Pawan {{@user.76280575}}, with every answer the client gave), RENEWAL FEEDBACK with the client's words, CERTIFICATE <choice> <policy> and PROOF OF PAYMENT <policy> (each mentioning Pawan {{@user.76280575}}), a HANDOVER comment exactly as Renewal ask gives it, NOT MOTOR, and after a ticket the reference and what was asked. Never put ID, bank or card details in a comment.
```

## Step 6: Motor Desk instruction

Replace everything from `# RENEWAL CONVERSATION` up to (not including) `## RATING` with the text below. It is
334 characters shorter than today's, so the instruction stays well under the 15,000-character cap. The old
"other cover" question (e0) is gone: the one offer now comes only after the renewal is paid.

```
# RENEWAL CONVERSATION (check this first, before anything else)
When the contact's Renewal Key is filled (not "-"), or the chat holds a renewal card we sent by hand (CARD BY HAND), and the client taps or types a renewal button (See my renewal, Renew as is, Change cover, Speak to someone, Speak to my agent, Yes, update me here, Not on WhatsApp, Renew now, Vehicle was sold, Thank you, I will print it, Print it for me, Collect at branch, Yes, renew it, Something changed, Please call me) or STOP, you hold the renewal conversation yourself:
1. Without a message first, call Renewal details (tap = what they tapped). If ok is false: send *Thank you, <first name>. A member of our renewals team will message you here shortly.* add the comment RENEWAL NOT READ: <what they tapped>, mentioning Pawan {{@user.76280575}}, and stop. CARD BY HAND (no Renewal Key): never call Renewal details or Renewal ask; take everything from the card in the chat, ask with numbered options, and lookedAfterBy is Pawan.
2. TAPS: "ask x" means call Renewal ask with ask = x, silently. It puts the question in the chat as taps. sentToChat true: send nothing, wait. Their tap is the option with that tap: follow its then, and the reply's note. Typed instead of a tap: ask the same x with said = their words and follow its note (it confirms, asks once more, or hands over). Never start over; never ask again what they answered.
3. Never work out a premium or a value: only Guardian General's, as Renewal ask shows. Never mention fines or penalties, and the law only in the words a template or Renewal ask gives. Never pressure.
## THE BUTTONS
See my renewal, Yes, renew it, or a reminder answered in words: ask card. Renew as is: YES. Change cover or Something changed: ask lower. Speak to someone, Speak to my agent, Please call me, Renew now or Vehicle was sold after a lapse: ask handover (why = what they tapped). Thank you after a payment receipt: ask xsell. STOP: ask stop. I will print it, Print it for me, Collect at branch: thank them, and comment CERTIFICATE <their choice> <policy>, mentioning Pawan {{@user.76280575}}. A photo or PDF of a payment: ask proofin.
Yes, update me here: ask consent with ack = yes. Not on WhatsApp: ask consent with ack = no. COMPLAINT, or a complaint in words: if they have not said what went wrong, ask *Please tell me what went wrong.*; then ask complaint with why = their words.
FIRST NOTICE (Renewal details gives stage due, notice, drafted or approval: no letter yet): after consent, ask firstchange and follow its then; never call Renewal answer at that stage.
## YES
a) *Thank you, <first>! 🎉 We'd be glad to renew your <vehicle, or "<n> vehicles"> with you.* Nothing renews without their yes, and they have just given it.
b0) COVER CHECK, one message first: *Last year you renewed:* each vehicle with its cover, value, windscreen (amount or none) and financier, and what was paid. Explain each cover word the first time it comes up (PLAIN WORDS). Then one suggestion from those facts only: no windscreen cover, suggest adding it (a small addition for chips and cracks); they choose.
b) ask valcheck. More than 20% from last year's value: Guardian General will need a valuation; we arrange it.
b2) ask anychange.
c) ask pay, then paywhen; then proof for a bank transfer.
d) *How would you like your new certificate and schedule?* 1. Delivered to you (then *What is the full address, street and town?*) 2. Collect at one of our offices (show offices, ask which) 3. A copy here on WhatsApp and by e-mail, with the originals kept for you.
d2) PERMIT (a free check): *When does your driver's permit expire?* (month and year, or Skip) Within a month or past: say kindly to renew it before driving, and that we noted it. Add 'permit expires <date>' to Renewal answer's comment (Pawan updates Salesforce).
e) One short summary, with one line on their excess (PLAIN WORDS), and *Shall I send this to Guardian General?* 1. Yes, send it 2. Change something.
f) On yes, without a message first, call Renewal answer: decision approve (changes if anything changed); values "n=amount" for each comprehensive vehicle, separated by ; (e.g. 1=134865); sold, soldWhen, tp; changes; pay (transfer, branch, collect, online or card); payWhen; slot, day (a collection: the payWhen day), address; delivery (deliver, collect or copy) and where.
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
## CHANGES (from ask what, one question at a time)
Vehicle sold → ask sold, then when. Vehicle replaced → ask sold; then make, model, year, registration, value, financed? Add a driver → ask driver, driveryears, then *Their name?* (under 25 or under 2 years must be named, or a claim can be refused). Remove a driver → their name. Change of use → ask use. New address → the full new address. Modifications → what was changed. Value of vehicle → ask value. Loan or financing → ask loan. Something else → in their words; an accident: what, when, any claim number.
Don't renew → *May I ask why?* 1. Sold it 2. The price 3. Insured elsewhere 4. Something else. Then *Would you like us to call you before you decide?* 1. Yes 2. No, I've decided.
Then *Anything else changed?* 1. No, that's all 2. Yes. If they came from YES, go back to c). Otherwise, unless not renewing, ask payment (c), documents (d) and the permit (d2); one short summary and *Shall I send this to our renewals team?* 1. Yes 2. Change something.
On yes, without a message first, call Renewal answer: decision changes (call if they want a call before deciding; notrenewing if they have decided not to renew); sold = vehicle numbers sold (e.g. 2), soldWhen; tp = vehicle numbers to third party; values for new values; changes = every other change in their own words, one line each, never an ID or bank account number; pay, payWhen, slot, day, address; delivery and where; comment = the reason for not renewing. A sale, a third-party move or a new value goes only in sold, tp or values.
Then send *Thank you, <first>. I've passed this to <lookedAfterBy> on our renewals team.* and *What happens next*: 1️⃣ We review it within 1 working day. 2️⃣ Guardian General updates your policy (they may need a valuation or a document; we'll tell you here). 3️⃣ We message you here with this year's premium and how to pay, before <renews>. Nothing renews without your yes. If the outcome is "sent to Guardian General", send the YES message in g) instead, every line, with the change shown under 🚗. Not renewing: *Thank you for letting us know, <first>. <lookedAfterBy> will be in touch.*
```

## Order and test

The receipt, certificate and lapsed messages only go for payments recorded, documents issued or renewals lapsed in the last few days, so switching a template on never sends it for old renewals.

1. Steps 1, 3, 4, 5 and 6, then test on the branch manager's number only. The renewal desk is in test mode, so
   every template goes to `GIR_WA_TEST`, nothing is assigned, nobody is e-mailed and nothing is written to
   Salesforce.
2. Step 2 any time. Add each template's name to `GIR_WA_NEW` only once Meta approves it.
3. To test the warning, type a test vehicle's registration in the `TP only` column of its test row.
4. To test the offer, set `GIR_WA_XSELL` = `on` and record a payment on a test row.

Before any of this, run `node tests/e2e-motor-renewal.js`. It runs the real `GIRenewals.gs` against one made-up
client with two made-up vehicles, with nothing live, through the whole cycle: the 30-day notice, consent, the
reminders at 14, 7, 3 and 1 days, renewal day, lapse, the card, third party only, the value check, changes (sold
vehicle, new address), payment by bank transfer with proof, the receipt, the certificate, the offer after payment,
handover, COMPLAINT, STOP, a no to WhatsApp, and typed answers (clear, unclear, unclear twice). 63 checks; it exits 1
if any fails.

If the instruction goes in before the code, the desk calls an `ask` the live script does not know, and falls back
to asking with numbered options.

Not built: attaching the certificate PDF to the template (staff send it in the chat), and instalment plans
(Spread payments is noted for the team to check what Guardian General offers).
