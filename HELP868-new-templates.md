# HELP 868: WhatsApp templates, ready for approval

23 **Utility** templates for HELP 868, each with a branded header picture, a structured message and tap buttons, all from *Ricky Rampersad Branch*.

They are built from a review of the line's chats on 19 December 2026 (31 conversations read). Two problems drove them:

- **The 24-hour limit blocked 10 messages.** Once a person has not written for 24 hours, WhatsApp only lets the branch send an approved template. Typed replies, the "Are you satisfied?" check and the Pending Desk's reports were all stopped.
- **The few templates in use were stretched to fit.** `help868_followup` was used for nearly everything, including an apology. The name blank was filled with "." at least five times, so clients read "Hello .,". Whole sentences went into one blank and broke the grammar.

Every template below has one blank per fact, so the sentence always reads right.

**How to see them:** `help868/wa/preview.png` shows each message as it will look on a phone.

## How to add each one

In respond.io go to Settings → Channels → WhatsApp (HELP 868) → Templates → Add template.

1. **Name:** as shown.
2. **Category:** *Utility*. Never Marketing: WhatsApp can block Marketing messages, as it did Felicia's on 19 December.
3. **Language:** English.
4. **Header:**
   - picture headers: choose *Image* and upload the file named from `help868/wa/`;
   - text headers: choose *Text* and paste the words.
5. **Body:** paste it as shown, then fill in the samples.
6. **Footer:** `Ricky Rampersad Branch · Guardian Life · HELP 868`
7. **Buttons:** *Quick reply*, with the words shown.

Meta usually approves within a few minutes to a day.

## Rules for staff when sending

- **Name:** always the person's first name. If there is none on file, use *there* ("Hello there"). Never "." or a blank.
- **Each blank holds a few words**, not a sentence. "your health cards", not "we got your health cards from the department today and…".
- **No phone numbers, ID numbers or money amounts** in a blank, except the payment receipt and the policy number, which are the point of those two.
- **Picture header link** at send time: `https://rickyrampersadbranch.com/help868/wa/<name>.png`. It works once this branch is merged to the website.


---

## Any chat that has gone quiet

### `help868_reply_waiting`

_Most important. Staff answered after the 24 hours: this reopens the chat. 3 staff replies were blocked this way._

- **Header:** image `help868/wa/reply-waiting.png`
- **Body:**

```
Hello {{1}} 👋

Our team has a reply for you about *{{2}}*.

Tap *Show me* and it will come straight through.
```

- **Samples:** {{1}} Anika · {{2}} your health cards
- **Buttons:** Show me

### `help868_missed_call`

_Seen 6 times: staff tried the numbers on file and could not get through._

- **Header:** image `help868/wa/missed-call.png`
- **Body:**

```
Hello {{1}} 👋

We tried to call you about *{{2}}* but could not get through.

📞 *When is a good time?* Tap below, or send us a better number.
```

- **Samples:** {{1}} Anika · {{2}} your maturity payment
- **Buttons:** Call me now · Call me later · Here's a better number

### `help868_close_check`

_The closing check failed 3 times because the window had shut. This template asks the same question and always gets through._

- **Header:** image `help868/wa/rate.png`
- **Body:**

```
Hello {{1}} 👋

Our team has marked your request *{{2}}* as done ✅

*Are you satisfied it is all taken care of?*
```

- **Samples:** {{1}} Anika · {{2}} change of premium frequency
- **Buttons:** ✅ Yes, all done · ❌ No, not yet

### `help868_done_ready`

_Seen 6 times: something was done or ready, but nothing invited the person to collect it or confirm._

- **Header:** image `help868/wa/ready.png`
- **Body:**

```
Good news, {{1}} 🎉

✅ *Ready:* {{2}}
👉 *Next step:* {{3}}

Tap below to let us know.
```

- **Samples:** {{1}} Anika · {{2}} your health cards · {{3}} collect them at the branch, Monday to Friday 8am to 4pm
- **Buttons:** Got it · Not yet

---

## Clients

### `help868_client_document`

_Seen 6 times: one more document or detail needed._

- **Header:** image `help868/wa/client-requirement.png`
- **Body:**

```
Hello {{1}} 👋

We are almost there with *{{2}}*.

📎 *Still needed from you:* {{3}}

Send a photo or file right here, or tap below.
```

- **Samples:** {{1}} Anika · {{2}} your maturity payment · {{3}} a copy of your ID and a proof of address
- **Buttons:** I will send it now · Please call me

### `help868_health_questions`

_A request for the insured person to answer health questions was blocked by the window._

- **Header:** image `help868/wa/health-questions.png`
- **Body:**

```
Hello {{1}} 👋

The application for *{{2}}* needs a few health questions answered by the person insured.

🔒 Only they should answer, and the answers stay private.

They can send *Hi* to HELP 868 from their own phone, or tap below.
```

- **Samples:** {{1}} Anika · {{2}} Ravi Sample
- **Buttons:** Send me the questions · Please call me

### `help868_still_working`

_Seen 6 times, usually answering a client who is chasing us. States who and when, which is what stops the chasing._

- **Header:** text, "⏳ An update on your request"
- **Body:**

```
Hello {{1}},

Here is where *{{2}}* stands:

✔️ *Done so far:* {{3}}
⏳ *Waiting on:* {{4}}
📅 *Next update by:* {{5}}

👤 Looking after it for you: {{6}}, on our branch team.
```

- **Samples:** {{1}} Anika · {{2}} your doctor's report · {{3}} we contacted the doctor's office · {{4}} the cost from the doctor · {{5}} Tuesday 22 December · {{6}} Sasha
- **Buttons:** Thank you · I have a question

### `help868_medical_booked`

_Medicals and doctor visits arranged through the chat._

- **Header:** image `help868/wa/medical.png`
- **Body:**

```
Hello {{1}} 👋

Your medical for *{{2}}* is booked.

🩺 *With:* {{3}}
📅 *When:* {{4}}

Please bring a photo ID. Tap below if you need to change it.
```

- **Samples:** {{1}} Anika · {{2}} your life application · {{3}} a doctor on the medical panel · {{4}} Monday 22 December at 11:00am
- **Buttons:** Confirmed · I need to change it

### `help868_visit`

_Seen twice: payment or office visits ("your slip will be ready so there's no wait")._

- **Header:** image `help868/wa/visit.png`
- **Body:**

```
Hello {{1}} 👋

We look forward to seeing you.

📅 *When:* {{2}}
📍 *Where:* {{3}}
✅ *Ready for you:* {{4}}

Tap below to confirm.
```

- **Samples:** {{1}} Anika · {{2}} Tuesday 22 December at 10:30am · {{3}} Ricky Rampersad Branch, Chaguanas · {{4}} your payment slip, so there is no wait
- **Buttons:** See you then · I need another time

### `help868_policy_issued`

_Celebrates the moment the client has been waiting for._

- **Header:** image `help868/wa/client-issued.png`
- **Body:**

```
Congratulations, {{1}} 🎉

Your policy *{{2}}* is issued and your cover is in place.

📄 *Your documents:* {{3}}

Thank you for choosing Ricky Rampersad Branch.
```

- **Samples:** {{1}} Anika · {{2}} 1000123456 · {{3}} your agent will deliver them this week
- **Buttons:** Thank you

### `help868_premium_due`

_Seen twice. One client pushed back hard on the tone of a missing-premium message, so this one opens gently and offers "I have paid" first._

- **Header:** image `help868/wa/premium-due.png`
- **Body:**

```
Hello {{1}},

A quick check on policy *{{2}}*: the premium due on *{{3}}* is not showing on our records yet.

If you have already paid, tap *I have paid* and we will trace it for you. If not, we can help you pay in a few minutes.
```

- **Samples:** {{1}} Anika · {{2}} 1000123456 · {{3}} 1 December 2026
- **Buttons:** I have paid · Help me pay · Please call me

### `help868_payment_received`

_A receipt that thanks the client, so they know nothing more is needed._

- **Header:** image `help868/wa/payment-received.png`
- **Body:**

```
Thank you, {{1}} 🙏

💳 *Received:* {{2}}
📄 *For policy:* {{3}}

Your policy stays up to date. Nothing more is needed from you.
```

- **Samples:** {{1}} Anika · {{2}} TT$450.00 on 19 December · {{3}} 1000123456
- **Buttons:** none

### `help868_claim_update`

_Claim progress, in the same layout as the AI's Request logged card, which clients reply to._

- **Header:** image `help868/wa/claim-update.png`
- **Body:**

```
Hello {{1}} 👋

An update on your claim *{{2}}*:

📌 *Where it stands:* {{3}}
👉 *Next:* {{4}}

Reply here any time with a question.
```

- **Samples:** {{1}} Anika · {{2}} CL-261219-004 · {{3}} with the claims team for assessment · {{4}} we will message you here once they decide
- **Buttons:** Thank you · I have a question

### `help868_personal_note`

_The branch manager's apology follows this order: sorry, what we are doing, who owns it. A long free-text one was blocked by the window._

- **Header:** text, "A personal note from our branch"
- **Body:**

```
Hello {{1}},

We are sorry about *{{2}}*. You deserved better from us.

*Here is what we are doing:* {{3}}

👤 Owning this personally: {{4}}, who will keep you updated here, our preferred way to stay in touch.
```

- **Samples:** {{1}} Anika · {{2}} the delay with your maturity payment · {{3}} your payment has been escalated and will be ready by Tuesday · {{4}} Azariah
- **Buttons:** Thank you · Please call me

### `help868_employer_update`

_Group clients: a staff health day confirmation was blocked by the window._

- **Header:** text, "🏢 An update for your team"
- **Body:**

```
Hello {{1}},

An update on *{{2}}* for {{3}}:

📅 *When:* {{4}}
👉 *What we need from you:* {{5}}

Tap below to confirm.
```

- **Samples:** {{1}} Anika · {{2}} your staff health day · {{3}} Sample Logistics Ltd · {{4}} Thursday 7 January, 9am to 1pm · {{5}} the number of staff attending by Monday
- **Buttons:** Confirmed · Please call me

---

## Motor renewals

### `rrb_certificate_delivered`

_Pawan sends it the day the certificate and schedule are delivered. The client taps Received; the chat closes and the closing survey asks for the star rating of the delivery._

- **Header:** image `help868/wa/delivered.png`
- **Body:**

```
Hello {{1}} 👋

✅ Your new certificate and schedule for *{{2}}* were delivered today.
🛡️ *Covered until:* {{3}}

Please tap below to confirm you have them, and we will ask how the delivery went.
```

- **Samples:** {{1}} Anika · {{2}} your 2019 Toyota Axio (TAA 1234) · {{3}} 29 December 2027
- **Buttons:** Received, thank you · Not received

---

## Agents

### `help868_agent_pendings`

_The morning message again, filed as Utility. The Marketing version can be blocked, and 4 reports to one agent failed because the window had shut._

- **Header:** image `help868/wa/pendings.png`
- **Body:**

```
Good morning {{1}} ☀️

📋 *Your pendings today:* {{2}}
🔥 *Most worth doing first:* {{3}}

Tap *Work my list* and the Pending Desk will take you through them one at a time.
```

- **Samples:** {{1}} Neil · {{2}} 3 cases, 1 past 60 days · {{3}} the signed PCAF for Ravi Sample
- **Buttons:** Work my list · My pendings

### `help868_agent_case_update`

_Agents asked "please chase for settlement" and "did we get the cost?". This gives them the answer once there is one._

- **Header:** image `help868/wa/case-update.png`
- **Body:**

```
Hello {{1}} 👋

An update on *{{2}}*, policy *{{3}}*:

📌 *Where it stands:* {{4}}
👉 *Next:* {{5}}

The Pending Desk has the full trail if you need it.
```

- **Samples:** {{1}} Fawwaz · {{2}} Anika Pretend · {{3}} 1000123456 · {{4}} approved, waiting to show as issued · {{5}} we have asked underwriting for the issue date
- **Buttons:** Noted, thanks · I have a question

### `help868_agent_requirement`

_"One requirement from settlement" is the Pending Desk's strongest nudge. It now works outside the 24 hours too._

- **Header:** image `help868/wa/requirement.png`
- **Body:**

```
Hello {{1}} 👋

*{{2}}* (policy *{{3}}*) is one step from settling.

📎 *Still needed:* {{4}}

*When can you get it in?*
```

- **Samples:** {{1}} Rajiv · {{2}} Ravi Sample · {{3}} 1000234567 · {{4}} the PCAF signed by the client
- **Buttons:** Today · This week · I need help

### `help868_agent_issued`

_Celebrates the agent's win and gives the next step (delivery)._

- **Header:** image `help868/wa/issued.png`
- **Body:**

```
Congratulations, {{1}} 🎉

Policy *{{2}}* for *{{3}}* is issued.

👉 *Next step:* {{4}}

Well done on getting it over the line.
```

- **Samples:** {{1}} Rajiv · {{2}} 1000456789 · {{3}} Dana Madeup · {{4}} collect the contract for delivery
- **Buttons:** Noted, thanks

### `help868_agent_clawback`

_Calls on policies inside the clawback window protect the agent's commission._

- **Header:** image `help868/wa/clawback.png`
- **Body:**

```
Hello {{1}} 👋

⚠️ The premium on *{{2}}* ({{3}}) is *{{4}} days* overdue.

If it lapses, the commission comes back. *Can you call the client today?*
```

- **Samples:** {{1}} Neil · {{2}} 1000567890 · {{3}} Kerry Example · {{4}} 60
- **Buttons:** Calling today · Client has paid · I need help

### `help868_agent_cheque_ready`

_Cheques the agent needs for a client: a doctor's report fee, a medical._

- **Header:** image `help868/wa/cheque-ready.png`
- **Body:**

```
Hello {{1}} 👋

💳 The cheque for *{{2}}* (policy *{{3}}*) is ready at the branch.

📅 *Please collect by:* {{4}}

Tap below to let us know.
```

- **Samples:** {{1}} Rajiv · {{2}} the PMAR · {{3}} 1000345678 · {{4}} Monday 22 December
- **Buttons:** I will collect it · Please hold it for me

### `help868_agent_access`

_One agent was told 4 times that their number was not on the list. This tells them when it is._

- **Header:** image `help868/wa/access.png`
- **Body:**

```
Hello {{1}} 👋

✅ Your number is now on our agent list. HELP 868 knows you, with no code or password.

📋 You have *{{2}}* waiting. Tap below to start.
```

- **Samples:** {{1}} Narissa · {{2}} 2 pending cases
- **Buttons:** My pendings · Work my list

---

## Retire after approval

- **`help868_morning_pendings`** (Marketing): replaced by `help868_agent_pendings`.
- **`help868_request_closed`** (Marketing): replaced by `help868_close_check` and `help868_done_ready`.
- **`help868_call_back`** (Marketing): replaced by `help868_missed_call`.
- **`help868_followup`:** keep it for anything none of the above fits. Three of its sends went to numbers that are not on WhatsApp ("Message undeliverable"), so check a number before sending to it.

Once they are approved, tell Claude which ones. The desks will then use them whenever a chat has gone quiet, and staff will have a list of which template fits which situation.
