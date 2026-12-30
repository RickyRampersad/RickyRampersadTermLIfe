# Motor Desk renewals: everything as taps (19 December 2026)

Built from the branch manager's own asks while testing the Motor Desk on 19 December 2026: the client's own
vehicles as taps; then all five of a renewal card, a value check, any changes, payment and reminders; typed
messages understood without the chat getting confused; all ten changes in the Motor Desk renewal research; and
one cross-sell offer once the renewal is paid.

Nothing here is live. Each step below waits for the branch manager's yes.

## Central Bank market conduct and the law (19 December 2026)

From the renewals channel's reading of the CBTT Market Conduct Guideline (Feb 2026) and the Motor Vehicles
Insurance (Third-Party Risks) Act, in the Motor Desk renewal research Doc. The Guideline sets no minimum notice
period, so the 12-day first notice is the branch's own service standard (write it down as such, 5.4.2(b)).

| Rule | What the desk does |
|---|---|
| Name the underwriter and say who is writing | Every new template and the renewal card end with "Underwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent." |
| Premiums and cover changes in writing | The card shows both premiums; a move to third party is confirmed in a message the client can keep; the yes ends with the written summary (as today) |
| Consent before the first reminder | The first notice asks it (Yes, update me here · Not on WhatsApp); the card asks it if never asked. No reminder, lapsed, receipt or certificate template goes without a yes. A no tells the holder to phone or e-mail |
| A way to stop and to complain | Every reminder's footer: Reply STOP to end reminders, COMPLAINT to raise a complaint. A complaint goes to the branch manager (first approver) by e-mail and as a chat comment; the client is told who will answer in writing and that the Office of the Financial Services Ombudsman is there if they are not satisfied |
| Duty to disclose | The changes question adds: "Please tell us of any changes: incorrect details can affect a claim." |
| Not misleading, no pressure | The law is stated once, calmly, next to Renew now, and only at 7 days, on the renewal day and after expiry, never in the first notice. No fine amounts, no prison, no "you will be fined", no countdowns, no TT$10,000 (unverified) |

**For Ricky to check before anything goes live:** the three legal lines, word for word, and the Guideline section
numbers (read through a summarising tool and still to be confirmed against the PDF):
- 7 days: "Cover ends that day if it is not renewed, as the law gives no grace period."
- Renewal day: "Driving without valid motor insurance is an offence under the Motor Vehicles Insurance (Third-Party Risks) Act. We can renew it for you now."
- Certificate: "The law requires a printed certificate in the vehicle, which police may ask to see. Please print it today."

The existing approved templates (rrb_renewal_comp, _tp, _ready, _reminder, _premium, _today, _rating) do not yet
carry the insurer line or the STOP footer; new versions of them would need Meta's approval again.

## The renewal cycle (25 December 2026: "So 12, 7, and 5", in place of the 30-day notice and the 14, 7, 3 and 1-day reminders of 19 December)

| Day | What goes | Needs |
|---|---|---|
| about -14 | Guardian General's notice read on the desk (as today) | the renewal team |
| -12 | **First notice**: the date, the consent question, then (on yes) whether anything has changed; no premium and no figures. A renewal that reaches the desk late still gets it up to day 8; after that the letter and day 5 carry it | nothing: it goes by itself once `rrb_renewal_first` is approved |
| by -10, earlier if ready | **The letter** with this year's premium, once approved (as today) | the approver |
| -7 | The one WhatsApp reminder while the letter is unanswered (consent given), with the law stated once | `rrb_renewal_week` approved |
| -5 | The desk's own reminder and call task (as today) | |
| 0 | Unanswered: cover ends today, the law stated once (else the desk's own message, as today) | `rrb_renewal_endstoday` approved |
| +1 working day | Lapsed, when never answered | `rrb_renewal_lapsed` approved |
| premium confirmed | This year's premium **with the MyGG Online link and short steps in the same message**, online first as the fastest way, then **I have paid · It didn't work · Another way to pay** | `rrb_renewal_premium_online` approved (until then the approved premium message carries the link) |
| after payment | **After the sale**, once the team records the payment (a client's "I have paid" is not enough): payment received; certificate ready (WhatsApp copy chosen); one offer from the household's gaps (only with `GIR_WA_XSELL` on); star rating the day after the renewal (as today) | `rrb_payment_received`, `rrb_certificate_ready` approved |

The first notice carries no premium because Guardian General's renewal notice usually arrives about two weeks
before the renewal, so the letter still waits for it and for approval by day 10. What changes for the team: the
client's answer to the first notice arrives on the renewal's log (and, for a change, by e-mail to the holder)
before the letter is written, so allow for it in the letter. The approvers get one e-mail a day listing who had
the first notice and who could not (no mobile). A client never asked for consent (letter out before day 12, or
picked up after day 8) gets no day 7 WhatsApp until they say yes in the chat; the day 5 reminder still goes.

## What the client sees: the chat in six steps (25 December 2026)

The words are Ricky's Doc "Motor renewal chat: comprehensive and third party"
(https://claude.ai/artifact/WQP8aHzRSu4xYUtYH7KXFb), passed on to build in test mode ("Pass the chat on", 12:35 PM).
They live in `GIR_WA_COVER` in the code, or the Script property of that name, which changes them without a paste.

1. **Hello, 12 days before**: the first notice and consent (**Yes, update me here · Not on WhatsApp · Speak to my
   agent**), then **Nothing has changed · Something changed · Speak to my agent**. As built before.
2. **Your cover, straight after.** Comprehensive, each vehicle: "Thanks, … Your … is on comprehensive cover …",
   "We have it valued at TT$… Is that still right?" **Yes, keep it · Update the value · Not sure**. Third party:
   what it covers and what it doesn't, **I understand · See my limits · Ask about more cover**; See my limits shows
   Guardian General's standard limits, said to be standard, or the client's own from the sheet's `TP limits` cell
   when the team types it. Then **windscreen**, each vehicle, in the Doc's words for each cover: the camera question
   (**Yes · No · Not sure**) when it can change the amount, the body question (**Car or sedan · SUV, pickup or
   van**) only for a model not in the lists, then the offer: they have it (**Yes, price it · Keep what I have · Tell
   me more**), none (**Yes, get my price · Tell me more · Not this year**), Tell me more (comprehensive: all glass,
   no excess, no claim discount kept; third party: **Pick another amount**, TT$1,500 to TT$10,000 as a list). Then
   **Motor Assist** (**Yes, check for me · Not this year**; "free if you qualify" on comprehensive only). Each extra
   is offered once a renewal; a yes goes in the renewal's changes for the team to price.
3. **Your price, by 10 days before**: vehicles, cover, last year, this year, each extra with its price (or "being
   priced"), **Total to pay, tax included**, the renewal date, "Nothing renews without your yes", the underwriter.
   **Yes, renew it · Change something · Speak to my agent**. An extra not yet priced never holds the price up: the
   card says it is still being priced and leaves it out of the total. A total not known to include tax (no premium
   entered on the desk, and a notice with no tax line) is not shown: the client is told the team is confirming the
   total, and the holder is e-mailed (live only).
4. **Pay, straight after the yes**: online first ("The fastest way to pay is online, straight to Guardian General",
   policy number, amount, "Choose Trinidad and Tobago, then Make a Custom Payment, then motor. Have your email open").
   **Pay online now** sends the link (a quick reply cannot open a page itself) · **Other ways to pay** (a list: Bank
   transfer · At the branch · Agent collects · Card by phone · I'll pay later) · **Speak to my agent**. Bank transfer
   keeps its proof step.
5. **Did it go through?** **Yes, it went through · No, I need help · I'll pay later**. Yes: no receipt; we confirm
   with Guardian General; one task for the holder in place of the payment chase; `Paid` stays empty, so the receipt
   and certificate messages wait for the team. No: the Doc's help list (No code came · Can't find my policy · Card
   didn't work · Page wouldn't open · Pay another way · Please call me); help needed twice goes to a person. Pay
   later: **Tomorrow · In 2 days · Speak to my agent**, and on that day the price and link once more.
6. **Certificate**: "Last one. How would you like your certificate?" **Send it here · Deliver it to me · Collect at
   branch**, kept on their answer. Then the permit check, at the very end.

Unchanged: the third party only warning (sheet `TP only`), changes and their taps, typed answers confirmed or
handed over, handover to the client's agent, COMPLAINT, STOP, consent, the one offer after payment, the law wording.

**Extras' prices**: the team types them in the sheet's new `Extras` cell once Guardian General prices them, e.g.
`PDK 1234 windscreen=689; assist=free`. The card adds them to the one total.

**Windscreen amounts** (the motor-renewals channel's estimate, by body and age): car or sedan over 10 years
TT$3,500, 5 to 10 TT$5,000, under 5 TT$7,500; SUV, pickup or van TT$5,000, TT$7,500, TT$10,000; a camera or sensor
in the glass, or a European or luxury make, TT$10,000. "Not sure" about a camera counts as yes under 5 years. Never
less than last year's amount; a vehicle already at or above the suggestion is not asked.

**Left out of client messages on purpose**: Motor Assist's list of services (a 2011 page), its phone number (not yet
test-called), and every third party glass answer the Doc marks "Not confirmed" (excess, no claim discount, cameras,
repairer).

**Taps**: every label is 20 characters or fewer; none had to be shortened. More than three options go as a list:
other ways to pay (5), the help list (6) and the windscreen amounts (6).

**Comprehensive and third party** each see only their own steps: third party gets no value check, no "Raise my
excess", "Update value" or "Third party only" in the change list, and its own windscreen and Motor Assist wording.

## Step 1: code (GIRenewals.gs, Group Client Management project)

Paste `apps-script/GIRenewals.gs` from branch `claude/motor-vehicle-taps`, then Deploy ▸ Manage deployments ▸
edit ▸ **New version**. Never a New deployment (the URL in respond.io would change). Before pasting, compare the
live file with `main`: anything changed by hand in the editor and never committed would be overwritten. (Checked
read only on 25 December 2026: the live GIRenewals.gs in "Group Client Management", owned by
support002@rickyrampersadbranch.com, matched `main` exactly.)

The GI Renewals sheet gains `TP only`, `Extras` and `TP limits` columns by itself on the first run.

Script properties (Project Settings ▸ Script properties). None is needed for the taps to work in test:
- `GIR_BANK_DETAILS`: the branch's bank name and account for transfers, as the client should see it. Until it is
  set, the desk says the team will send the details.
- `GIR_WA_NEW`: the new templates allowed to go, comma-separated, added one by one as Meta approves each:
  `rrb_renewal_first,rrb_renewal_week,rrb_renewal_endstoday,rrb_renewal_lapsed,rrb_renewal_premium_online,rrb_payment_received,rrb_certificate_ready`.
- `GIR_WA_COVER` (optional): the chat's words and the windscreen table, as JSON in the shape of `GIR_WA_COVER` in
  the code. Changes the wording without a paste.
- `GIR_WA_XSELL` = `on` to allow the one offer.
- `GIR_XSELL_VALUES` (optional): the Opportunity Amount per line, e.g. `{"Home":2500,"Life":3600,"Health":6000}`.
- `GIR_XSELL_STAGE` (optional): the Opportunity stage, if `Prospecting` is not one of the org's stages.

Salesforce: nothing is written in test mode. Live, Get a quote creates one Opportunity on the client's account,
owned by their agent.

## Step 2: WhatsApp templates (respond.io ▸ Templates, category Utility, English)

The wording below is the code's own, copied from `GIR_WA_TPL`. **The legal lines (rrb_renewal_week,
rrb_renewal_endstoday, rrb_certificate_ready) should be checked by Ricky before they go to Meta.**

**rrb_renewal_first** (day -12, the first notice and the consent question) · footer `Reply STOP to end reminders, COMPLAINT to raise a complaint` · buttons `Yes, update me here` · `Not on WhatsApp` · `Speak to my agent`
```
Hello {{1}} 👋, your motor policy {{2}} for {{3}} renews on *{{4}}*. Guardian General will confirm this year's premium nearer the date. Nothing renews without your yes.

May we send you updates and reminders about this renewal here on WhatsApp? Our messages pass through respond.io and Meta.

_Underwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent._
```
Samples: Alex · AP APG 1234 · 2018 Toyota Axio (PDK 1234) · 18 Jan 2027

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

**rrb_renewal_premium_online** (when Guardian General confirms the premium, for online payers or anyone who has not chosen) · footer `Reply STOP to end reminders, COMPLAINT to raise a complaint` · buttons `Yes, it went through` · `No, I need help` · `I'll pay later`
```
💵 Hello {{1}}, Guardian General has confirmed this year's premium for your motor renewal: *{{2}}*, tax included. Last year it was {{3}}.

The fastest way to pay is online, straight to Guardian General: {{4}}
Policy number: {{5}}
Choose Trinidad and Tobago, then *Make a Custom Payment*, then motor. Have your email open, because a code goes there.

Please pay before {{6}}. Did your payment go through? No receipt needed.

_Underwritten by Guardian General Insurance Limited. Ricky Rampersad Branch acts as its agent._
```
Samples: Alex · TT$4,560.50 · TT$4,200.00 · https://www.myggonline.app/ · AP APG 1234 · 4 Jan 2027

**rrb_payment_received** (once the team records the payment) · footer `Ricky Rampersad Branch · Guardian General Insurance` · buttons `👍 Thank you` · `Speak to my agent`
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
- `ask` (required): card, tponly, consent, firstchange, early, cover, valcheck, tpcover, limits, wsbody, wscam, wsoffer, wsmore, wsamount, windscreen, assistq, assist, anychange, what, lower, sold, value, loan, tp, when, driver, driveryears, use, pay, payother, paywhen, paidonline, payhelp, paylater, cert, slot, proof, proofin, handover, complaint, xsell, xsellyes, xsellno or stop.
- `n` (optional): the vehicle's number, for valcheck and the windscreen questions. Empty otherwise.
- `said` (optional): the client's own words when they typed instead of tapping. Empty otherwise.
- `ack` (optional): what they tapped, where a then says "with ack = …" (card after the third party warning, consent, wsbody, wscam, windscreen, assist, paidonline, paylater, cert). Empty otherwise.
- `why` (optional): for handover, what the client wants; for early, their answer to the first notice; for complaint, what went wrong; for cert, the delivery address or the office. Empty otherwise.

Instruction:
```
Renewal Key only: never with CARD BY HAND. Call silently, no message first. ask = card, tponly, cover, valcheck (n), the windscreen and Motor Assist questions (n, ack as their then says), pay, payother, paidonline, payhelp, paylater, cert (ack, why), anychange, what, lower, sold, value, loan, tp, when, driver, driveryears, use, pay, paywhen, slot, proof, proofin, consent (ack = yes or no), firstchange, early (why = their answer to the first notice), handover (why = what they want), complaint (why = what went wrong), xsell, xsellyes, xsellno or stop. It puts the question in the chat as taps. sentToChat true: send nothing yourself and wait for the tap. sentToChat false: do what its note says (ask with numbered options, or send the words it gives). Their tap is the option with that tap: follow its then. They typed instead: call again for the same ask with said = their words, and follow the note (pending: it asked them to confirm; handover: hand over). After a handover note, send its message and nothing more.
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
about 510 characters shorter than today's, so the instruction stays well under the 15,000-character cap. The old
"other cover" question (e0) is gone: the one offer now comes only after the renewal is paid.

```
# RENEWAL CONVERSATION (check this first, before anything else)
When the contact's Renewal Key is filled (not "-"), or the chat holds a renewal card we sent by hand (CARD BY HAND), and the client taps or types a renewal button (See my renewal, Renew as is, Change cover, Speak to someone, Speak to my agent, Yes, update me here, Not on WhatsApp, Renew now, Vehicle was sold, Thank you, I will print it, Print it for me, Collect at branch, Yes, renew it, Something changed, Please call me) or STOP, you hold the renewal conversation yourself:
1. Without a message first, call Renewal details (tap = what they tapped). If ok is false: send *Thank you, <first name>. A member of our renewals team will message you here shortly.* add the comment RENEWAL NOT READ: <what they tapped>, mentioning Pawan {{@user.76280575}}, and stop. CARD BY HAND (no Renewal Key): never call Renewal details or Renewal ask; take everything from the card in the chat, ask with numbered options, and lookedAfterBy is Pawan.
2. TAPS: "ask x" means call Renewal ask with ask = x, silently. It puts the question in the chat as taps. sentToChat true: send nothing, wait. Their tap is the option with that tap: follow its then, and the reply's note. Typed instead of a tap: ask the same x with said = their words and follow its note (it confirms, asks once more, or hands over). Never start over; never ask again what they answered.
3. Never work out a premium or a value: only Guardian General's, as Renewal ask shows. Never mention fines or penalties, and the law only in the words a template or Renewal ask gives. Never pressure.
## THE BUTTONS
See my renewal, Yes, renew it on a template, Renew as is, or a reminder answered in words: ask card (it runs step 2, their cover and the extras, first). Change cover, Change something or Something changed: ask lower. Speak to someone, Speak to my agent, Please call me, Renew now or Vehicle was sold after a lapse: ask handover (why = what they tapped). Thank you after a payment receipt: ask xsell. Yes, it went through: ask paidonline with ack = yes. No, I need help: ask paidonline with ack = no. I'll pay later: ask paidonline with ack = later. A roadside, tow, breakdown or Motor Assist request that is not this renewal: say *I'll pass you to our Service Desk, who will help you with that.* and hand the chat to the Service Desk. STOP: ask stop. I will print it, Print it for me, Collect at branch: thank them, and comment CERTIFICATE <their choice> <policy>, mentioning Pawan {{@user.76280575}}. A photo or PDF of a payment: ask proofin.
Yes, update me here: ask consent with ack = yes. Not on WhatsApp: ask consent with ack = no. COMPLAINT, or a complaint in words: if they have not said what went wrong, ask *Please tell me what went wrong.*; then ask complaint with why = their words.
FIRST NOTICE (Renewal details gives stage due, notice, drafted or approval: no letter yet): after consent, ask firstchange and follow its then; never call Renewal answer at that stage.
## YES
a) *Thank you, <first>! 🎉 We'd be glad to renew your <vehicle, or "<n> vehicles"> with you.* Nothing renews without their yes, and they have just given it.
b) The card's Yes, renew it: ask pay and follow its then. Every "Add to changes" from step 2 goes in changes.
c) Before Renewal answer, ask anychange if it was not asked at the first notice.
d) After the payment (or the way to pay is chosen): ask cert and follow its note.
d2) PERMIT, last (a free check): *When does your driver's permit expire?* (month and year, or Skip) Within a month or past: say kindly to renew it before driving, and that we noted it. Add 'permit expires <date>' to Renewal answer's comment (Pawan updates Salesforce).
e) Nothing sits between the yes and the payment: no summary question; the card was their yes.
f) When the pay then says so, without a message first, call Renewal answer: decision approve (changes if anything changed); values "n=amount" for each comprehensive vehicle, separated by ; (e.g. 1=134865); sold, soldWhen, tp; changes; pay (transfer, branch, collect, online or card); payWhen; slot, day (a collection: the payWhen day), address; delivery (deliver, collect or copy) and where.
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
client with two made-up vehicles, with nothing live, through the whole cycle: the first notice at 12 days (and late pickups), consent, the
day 7 and day 5 reminders and no others, renewal day, lapse, the card, third party only, the value check, changes (sold
vehicle, new address), payment by bank transfer with proof, the receipt, the certificate, the offer after payment,
handover, COMPLAINT, STOP, a no to WhatsApp, and typed answers (clear, unclear, unclear twice), the six steps in the Doc's words for both covers (windscreen amounts, extras priced or late, the tax hold, did it go through, help twice, pay later, certificate, no TT$0 windscreen, "nothing is added" said once). 124 checks; it exits 1
if any fails.

## Try both chats on your own phone (25 December 2026, nothing live)

Two unpublished respond.io workflows show the six steps exactly as the code words them, for a made-up client, John Doe,
policy AP APG 1000, vehicle PDK 1000. They message only the branch manager's own number (any other contact goes
nowhere), write nothing to Salesforce or the renewal sheet, call no web app and pay nothing. At the end, and after
2 hours without an answer, the chat goes back to the Receptionist.

- *Motor renewal — comprehensive walk-through (TEST, Ricky's number only)*: a 2018 Toyota Axio, value check,
  camera question, windscreen at TT$5,000 (TT$10,000 with a camera), Motor Assist, price card, pay, help, certificate, permit.
- *Motor renewal — third party walk-through (TEST, Ricky's number only)*: a 2012 Nissan Tiida, covered and not
  covered, See my limits, Ask about more cover, front and back glass at TT$3,500 (TT$10,000 with a camera), Pick another amount, the rest as above.

To start one: respond.io ▸ Workflows ▸ open it ▸ **Test** ▸ send the TEST code it shows from your own WhatsApp to HELP 868.
Answer by tapping: a typed answer where taps are offered ends the test. Lines in _italics_ say what the live chat
does at that point. The price card shows both extras at made-up prices whatever you chose, because a workflow
cannot add up a total. Never publish either one.

If the instruction goes in before the code, the desk calls an `ask` the live script does not know, and falls back
to asking with numbered options.

Not built: attaching the certificate PDF to the template (staff send it in the chat), and instalment plans
(Spread payments is noted for the team to check what Guardian General offers).

## 30 December 2026: the motor-renewals list, built switched off

Built on the branch manager's "All right. So go ahead and build it in" (30 Dec, 1:34 PM, in motor-renewals) and his
answers on the same call (1:43 to 2:01 PM). It is not a yes to go live: nothing is pasted, published or switched on.
Every piece sits behind a Script property, and with none set the desk behaves as before, except the new timing
defaults and the consent hold below. `node tests/e2e-motor-renewal.js`: 243 of 243 (made-up clients, stubs only).

### The settings (Script properties; the defaults are in GIR_SET in GIRenewals.gs)

| Property | Default | What it does |
|---|---|---|
| GIR_WA_LOOK | v1 | v2: the new chat: progress bar with the vehicle, warmer words, the optional policy review, the value step, one payment list, print / deliver / collect, the permit only if not on file |
| GIR_WA_AVERAGE | off | on: the partial repair (average) example in "Why value matters", once Guardian General confirms it |
| GIR_WA_LOST | off | on: a client the desk cannot follow gets a friendly line, then the Receptionist; a second time, a person |
| GIR_ONLY_POLICIES | empty | once live, only these policy numbers are contacted (WhatsApp, e-mail, the desk's own mails to Guardian General and CRMS); empty = nobody; all = everyone |
| GIR_HOLD_NO_CONSENT | on | a reminder (day 5, day 7, renewal day, lapsed, late premium, in the car, review) waits for the client's yes to WhatsApp |
| GIR_WA_FIRST_AT | 14 | the first notice, days before the renewal (was 12); late pickups still reach day 8 |
| GIR_LETTER_BY | 10 | Guardian General's premium to the client by this day |
| GIR_WA_LATE7 | on | day 7 with no premium yet: one short message (rrb_renewal_late, to submit) |
| GIR_PAY_FOLLOW_WD | 2 | no payment this many working days after the choice: the follow-up task (was 3) |
| GIR_FINE_LINE | off | rrb_renewal_week goes only when on: its submitted text names the TT$10,000 no-insurance fine |
| GIR_RATE_VIA | auto | the star rating the day after: WhatsApp, e-mail only for a client not on it |
| GIR_VALUE_DROP | 10 | the suggested value, % under last year's (open: keep 10%?) |
| GIR_CERT_FIELDS | empty | the three certificate fields, once they exist; none is created |
| GIR_CRMS_AUTO | off | the quote request to CRMS once the client has picked the value: test (test inbox), crms-test (CRMS, TESTING in the subject, support@ and sales support copied), on (live only) |
| GIR_CRMS_READ | off | test / on: CRMS's reply read, matched by policy number, the premium kept (Salesforce written only when live and on) |
| GIR_PAY_CONFIRM | off | test / crms-test / on: the desk asks Guardian General to confirm an online payment and reads the answer |
| GIR_PAY_FIRST | off | on: the delivery goes only after Paid is recorded, on a later visit |
| GIR_PAWAN | off | on: a cash or cheque collection is posted for Pawan on the client's chat (a comment that mentions him) |
| GIR_PAWAN_PHONE | empty | Pawan's own WhatsApp, for the Delivered tap there (no number guessed) |
| GIR_PAWAN_COUNTS | off | on: Pawan's Collected tap records Paid; off, a person records it |
| GIR_INCAR_MAX / GIR_INCAR_EVERY_WD | 3 / 3 | the "is it in your car" check: at most 3 times, the working day after, then every 3 working days |
| GIR_TEAM_COPY | off | on: each renewal message is copied as a comment in the client's chat, tagging GIR_TEAM_IDS |
| GIR_TEAM_IDS | 76280575, 76264126, 76264124 | Pawan Probhu, Sasha Lalla-Jagassar, Azariah Griffith (checked in respond.io's user list, 30 Dec) |
| GIR_TEAM_REPLY | first | Pawan tagged on the client's first reply to each message (all = every tap, off = never) |
| GIR_CHAT_LINK | empty | a link to the chat with {contactId}, once one is confirmed |
| GIR_PREM_CHECK / GIR_PREM_CHANGE_PCT | off / 15 | the premium checked against Salesforce and last year before the client sees it; a change over 15% goes to the team |

### What each switch does, in the client's chat
- **The new look (v2):** the motor-renewals drafts' words (respond.io drafts 1798579901993860 and 1798580832326501, read, not edited). Step 1 "Any changes" says it is the branch's motor renewal assistant; asked "is this a bot", it says so. The review (key benefits, why value matters, skip) is optional. Why value matters shows the total loss case only.
- **Value:** last year's cover, value and premium; the suggestion 10% lower; Use / Keep / Another value (a list, then typed). More than 20% away: Guardian General needs a valuation.
- **Third party:** what it covers, "It does not fix or replace your own vehicle", the limits with the standard line; windscreen front and back glass, TT$1,500 to TT$10,000 including TT$2,500.
- **Motor Assist:** included on every vehicle up to 3 tons and asked for in the quote; over 3 tons (by weight on record, or a truck or bus by name) goes to the team. Never called free.
- **Payment:** one list, MyGG Online first, then cash, cheque, bank transfer, card by phone, pay later, speak to my agent. Never a receipt or proof asked. Cash and cheque: Pawan collects, day and morning or afternoon, the address confirmed (from the account; typed if none on file).
- **Certificate:** asked after payment, "released once your payment is confirmed": print, deliver or collect. A printed one gets no delivery appointment. The certificate goes on WhatsApp only once Paid is recorded (any stage, a client's "It went through" included).
- **In the car (every client):** printed at home: printed in colour and in the car, one tap for both, a partial answer asks the car only; delivered or collected: the car only, after the delivery is logged. The fine is named once, with no amount. Kept on the renewal's log with the time, and on the follow-up task's Chatter when live.
- **Permit:** asked only if none on file or out of date; typed date, saved to Salesforce (Contact) when live.

### Behind the chat
- **CRMS quote (GIR_CRMS_AUTO):** goes once step 2 is done, with each vehicle's cover and value (this year and last), windscreen and Motor Assist, last year's premium and the years on record, copying support@ and sales support. A follow-up at 10 AM the next working day with no reply, with the trail below it. An automatic "received" is not a reply. A reply without the quote is noted once and the follow-ups go on, counted from the reply.
- **CRMS reply (GIR_CRMS_READ):** read from the e-mail body, matched by policy number; kept when the policy, each vehicle, the tax and the total are clear; otherwise held for the team. A quote only in a PDF is held (the server does not read PDFs). The yes then goes as the instruction, not a second quote request.
- **The hourly re-log, fixed:** Guardian General's reply to the instruction was saved, fed to the task and logged again every hour, and the follow-ups stopped. Now each reply is noted once, and while the documents are not ready the follow-ups go on, counted from the reply. Automatic receipts are not replies.
- **Online payment (GIR_PAY_CONFIRM):** the desk e-mails Guardian General (reference RRB-PAY-<policy> in the subject). Paid is recorded only for a reply from Guardian General's known address, on that thread, naming the policy, clearly saying received, and with a matching amount where given. Anything else is held for the team; the certificate waits. Transfer, cash and cheque keep a person recording Paid.
- **Pawan:** the collection on his Salesforce calendar with the amount (cash as well as cheque), a comment in the client's chat that mentions him (a comment never takes the chat from the desk). His tap (act pawan) is logged; it records Paid only with GIR_PAWAN_COUNTS on.
- **The team copy:** in respond.io a tagged teammate is notified and, with "Add collaborators via @mention" on, becomes a collaborator; the chat is not assigned (respond.io help: Collaborating with your team in Inbox; Adding and removing collaborators). Not confirmed: whether the notification opens the chat, and a link format to the chat.
- **The lost client (motor side only):** the friendly line is sent before the chat moves, so the chat's last message is ours; then the comment and the Receptionist (live only). For service-desk: the Receptionist should not answer a client message older than the hand-back (it answered the old last message by itself after a hand-back).

### Templates (respond.io, channel 573325, read 30 Dec)
- Approved: rrb_renewal_comp, rrb_renewal_tp, rrb_renewal_ready, rrb_renewal_fleet, rrb_renewal_reminder, rrb_renewal_premium, rrb_renewal_today, rrb_renewal_rating.
- Submitted, waiting for Meta (the code now holds their text exactly): rrb_renewal_first (4 variables), rrb_renewal_week (3 variables; Yes, renew it / Something changed / Speak to my agent; names the TT$10,000 fine), rrb_motor_renewal_review (Review my renewal / Speak to my agent).
- To submit (Utility): rrb_renewal_late, rrb_certificate_incar (Colour, in my car / Not in my car yet / Not printed yet), rrb_certificate_incar_car (It's in my car / Not yet).
- rrb_motor_invite became Marketing and is not used.

### Not built or not confirmed
- The respond.io routing for Pawan's own Delivered tap on his WhatsApp (needs a workflow; the backend act is built).
- Reading a quote that is only in a PDF (held for the team).
- Vehicle weight: only a weight on record or the vehicle's name tells it; most records have neither, so heavy vehicles are found by name.
- Which Salesforce record holds the renewal premium before the instruction (the check compares the new cover terms once made).
- The Motor Desk agent's instruction is not changed (its 15,000-character cap is full); the new asks need it.

### The warmer tone (30 Dec 2026, 2:12 PM: "switching, apologies and a very nice tone. So it almost feels human like")
- Renewal ask keeps the place (the last question put to the client). New asks: `away` (why = the other subject), `resume` (welcome back with where they were and a Carry on tap; `ack = carry on` asks the very question they had reached), `wrong` (our mistake, sorry once), `cantanswer` (why = their question; a person is told every time). `sorry = 1` on the confirm's No. With GIR_WA_LOST on, the second unclear answer goes to the Receptionist with the approved line.
- Five lines approved by the branch manager on 30 Dec 2026, 3:53 PM ("Use the friendlier lines"), used exactly; the rest are marked not yet approved in the review list.
- Words for review, before and after: /mnt/project-files/motor-desk/tone-review-30-dec.md (project files, not the repo).
- A trimmed Motor Desk instruction in this tone, about 13,400 characters, file only: /mnt/project-files/motor-desk/motor-desk-instruction-draft-30-dec.txt. It needs the Renewal ask endpoint with the inputs `mistake`, `sorry` and `how` added. The live desk is unchanged.
