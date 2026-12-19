# HELP 868: new WhatsApp templates for staff

These are drafted for the times a chat has closed and you need to reach the person again. WhatsApp only allows a free-typed message within 24 hours of the person's last message. After that you must open with an approved template.

**The template that matters most is number 1, `help868_reply_waiting`.** Whenever someone writes to you after their 24 hours are up, send it. When they tap *Show me*, the 24 hours start again and you can type normally.

## How to add them

In respond.io go to Settings → Channels → WhatsApp (HELP 868) → Templates → Add template. For each one below:

- enter the name;
- set the **category to Utility**;
- set the language to English;
- paste the body;
- add the quick-reply buttons;
- fill in the sample values.

Meta usually approves within a few minutes to a day.

**Always choose Utility.** These are updates on a person's own request, policy or account. On 19 Dec WhatsApp blocked Felicia's morning message because it was filed as Marketing.

Each body starts and ends with words, never a `{{n}}`. Meta rejects a body that starts or ends with a variable.

---

## For any chat that has closed

### 1. `help868_reply_waiting`
> Hello {{1}}, our team has a reply for you about {{2}}. Please tap below to see it.

- **Buttons:** Show me
- **Samples:** Anika · your pending application

### 2. `help868_missed_call`
> Hello {{1}}, we tried to call you today about {{2}} but could not get through. When is a good time to reach you?

- **Buttons:** Morning · Afternoon · Reply here instead
- **Samples:** Anika · your policy 1000123456

---

## For agents (from their support person or the branch)

### 3. `help868_agent_case_update`
> Hello {{1}}, an update on {{2}}, policy {{3}}: {{4}}. Reply here if you have any questions.

- **Buttons:** Noted, thanks · I have a question
- **Samples:** Fawwaz · Anika Pretend · 1000123456 · approved and waiting to show as issued

### 4. `help868_agent_requirement`
> Hello {{1}}, {{2}} (policy {{3}}) still needs {{4}} before it can settle. When can you get it in?

- **Buttons:** Today · This week · I need help
- **Samples:** Rajiv · Ravi Sample · 1000234567 · the PCAF signed by the client

### 5. `help868_agent_cheque_ready`
> Hello {{1}}, the cheque for {{2}} on policy {{3}} is ready for you at the branch. Please collect it by {{4}}.

- **Buttons:** I will collect it · Please hold it for me
- **Samples:** Rajiv · the PMAR · 1000345678 · Monday 22 Dec

### 6. `help868_agent_issued`
> Hello {{1}}, policy {{2}} for {{3}} has been issued. Next step: {{4}}. Reply here if you need anything.

- **Buttons:** Noted, thanks
- **Samples:** Rajiv · 1000456789 · Dana Madeup · collect the contract for delivery

### 7. `help868_agent_clawback`
> Hello {{1}}, the premium on policy {{2}} ({{3}}) is {{4}} days overdue. If it lapses, the commission is reversed. Can you call the client today?

- **Buttons:** Calling today · Client has paid · I need help
- **Samples:** Neil · 1000567890 · Kerry Example · 60

### 8. `help868_agent_pendings`
This is the morning message again as Utility. Once it is approved, retire `help868_morning_pendings`, which is Marketing.

> Good morning {{1}}. Your pendings today: {{2}}. Tap below to work your list.

- **Buttons:** Work my list · My pendings
- **Samples:** Neil · 3 cases need you, 1 is past 60 days

---

## For clients

### 9. `help868_client_requirement`
> Hello {{1}}, to complete your application {{2}} we still need {{3}} from you. Please reply here or tap below.

- **Buttons:** I have sent it · Please call me
- **Samples:** Anika · 1000123456 · a copy of your ID

### 10. `help868_client_medical`
> Hello {{1}}, your medical for application {{2}} is booked with {{3}} on {{4}}. Please let us know if you need to change it.

- **Buttons:** Confirmed · I need to change it
- **Samples:** Anika · 1000123456 · a doctor on the medical panel · Monday 22 Dec at 11am

### 11. `help868_client_issued`
> Hello {{1}}, your policy {{2}} has been issued. Your documents will be {{3}}. Thank you for choosing Ricky Rampersad Branch.

- **Buttons:** Thank you
- **Samples:** Anika · 1000123456 · delivered by your agent this week

### 12. `help868_client_premium_due`
> Hello {{1}}, the premium on policy {{2}} was due on {{3}} and is not showing as paid yet. If you have already paid, please tap below so we can check.

- **Buttons:** I have paid · How do I pay · Please call me
- **Samples:** Anika · 1000123456 · 1 December 2026

### 13. `help868_client_payment_received`
> Hello {{1}}, we have received your payment of {{2}} for policy {{3}}. Thank you.

- **Buttons:** none
- **Samples:** Anika · TT$450.00 · 1000123456

### 14. `help868_client_claim_update`
> Hello {{1}}, an update on your claim {{2}}: {{3}}. Reply here if you have any questions.

- **Buttons:** Noted, thanks · I have a question
- **Samples:** Anika · CL-261219-004 · the documents are with the claims team for review

---

## Two existing templates to re-file as Utility

`help868_request_closed` and `help868_call_back` are filed as Marketing. That means WhatsApp can block them the way it blocked Felicia's.

To fix this, add each again under a new name ending `_u`, with the same words and the category set to Utility. Stop using the old ones once the new ones are approved.

## Once they are approved

Tell Claude which ones are approved. Claude will then:

- add them to the Pending Desk and the desks, so the bots use them when a chat has closed;
- show staff which one to pick for which situation.
