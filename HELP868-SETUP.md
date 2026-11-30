# HELP 868: the WhatsApp assistant, wired to the Service Questionnaire

Built 2 November 2026, moved 3 November 2026 into the **Service Questionnaire** project (`apps-script/Help868.gs`, beside
`Service.gs`, `Transition.gs`, `ServiceSalesforce.gs` and `GroupClients.gs`), because that is where the Salesforce and Claude keys,
the Agent Skill Bank and the support@ mailbox already are. The tracker is not touched. The assistant lives in respond.io. It never
reads a sheet, Salesforce or this repository: it makes HTTP calls to the Service Questionnaire's `/exec` address and that project
decides what comes back.

## 1. Service Questionnaire project
1. Add the new file `Help868.gs` (File, then New, Script). For `Service.gs`, **do not paste the whole file**: add three lines by hand,
   which leaves `TEAM_CODE` and everything else as it is. In `doGet`, directly under the `gcm.` line, add:
   `if (/^help868\./.test(String(p.action || '')) && typeof help868Route_ === 'function') { try { return json_(help868Route_(p)); } catch (err) { return json_({ ok: false, error: 'HELP 868 could not answer.' }); } }`
   and in `doPost`, directly under its `gcm.` line, the same with `body` in place of `p`. (The repository copy of `Service.gs` already has them.)
   If you paste the whole file instead, put the branch code back into `TEAM_CODE` before the next step, or every wall and board locks out.
2. Manage deployments, pencil, **New version** (never New deployment, which would change the address every front end holds).
3. Script properties: `HELP868_KEY` (a long random string, 16 characters or more; nothing answers without it), `HELP868_OWNER`
   (who is e-mailed about an enquiry; blank means the first `TRANSITION.CC` address) and, later, `HELP868_SF` = `on`.
   Salesforce (`SF_*`), `ANTHROPIC_API_KEY` and the Microsoft 365 properties are already here.
4. Check: `<exec URL>?action=help868.ping` answers `on`, `agents` (rows on the tab), `salesforceReady`, `claudeReady`, `mailReady`
   (support@ can send the code), `pendingReport` (the newest "Branch Pendings" tab was found in the Branch Portfolio),
   `pendingsChase` and `salesforce` (HELP868_SF is on). Only true or false, never a key. Any false says which piece is missing.
5. Make the tab **HELP868 Agents** in the Service Questionnaire sheet, header `Agent no. | Name | WhatsApp number | Active | Pendings`.
   **The tab is the pilot list.** Only a number on it can get anything about a case. `Pendings` = No keeps an agent on the list but
   off the case routes. For the first test put only the branch manager's row on it.
6. "Pendings Chase" is rebuilt every ten minutes by the tracker from the newest pending report; it must exist in the Branch Portfolio.

## 2. What the calls return
| call | for | returns |
|---|---|---|
| `help868.code` (`key`, `phone`, `agentNo`) | an agent on the pilot tab | sends a 6-digit code from support@ to the e-mail the Agent Skill Bank holds for that agent number. The reply is the same words whether or not a code was sent. One a minute. |
| `help868.verify` (`key`, `phone`, `agentNo`, `code`) | the same agent | signs this WhatsApp number in for 30 minutes. Five wrong tries or ten minutes voids the code. Switching the agent off on the tab ends the session. |
| `help868.pendings` (`key`, `phone`) | signed in only | the agent's own cases: policy last four digits, open tasks, overdue, due, who has it (first name), when last noted. |
| `help868.case` (`key`, `phone`, `policy`) | signed in only | one of the agent's policies, in full or by last digits: days since submission, decision, each open requirement (code, name, status, who acts next), the Pendings task, and `stall`: what is holding it up, chosen from fixed reasons and next steps after reading the task's Chatter notes and support@ e-mails that name the policy. **No money, client name, note or e-mail wording, date of birth or other agent's case.** |
| `help868.increases` (`key`, `phone`) | signed in only | the agent's increases whose Salesforce status says **Pending**, and nothing else. No amounts. |
| `help868.groups` (`key`, `phone`) | signed in only | the agent's Group Life, Group Health and Pension policy records whose status says **Pending**, and nothing else: a count by line, then each by last four digits and days since received. Records, not employers. |
| `help868.enquiry` (`key`, `phone`, `category`, `summary`, `name`) | anyone | files a row on **HELP868 Enquiries**, e-mails the owner, returns a reference `H8-yymmdd-nnn`. Numbers, e-mails and links are stripped from the summary. The same words from the same number inside 12 minutes return the first reference. |

One number is limited to 40 calls an hour. **Salesforce logging** is off until `HELP868_SF` = `on`: then a case look-up is noted on
the policy's open Pendings task and an enquiry opens a Servicing task on the agent's Contact. Summary and reference only; the full
conversation stays in respond.io.

## 2a. Issued, but still on the pending list (29 Nov 2026)
Head office does not always close a policy's requirements when it issues. On the 29 Nov report five policies were in force on
Guardian's own record and still listed "Ordered - awaiting receipt". HELP 868 now checks every policy on the newest pending report
against three records, found in the Branch Portfolio workbook by their headings:

| Source | Says issued when | Says closed when |
|---|---|---|
| the pending report's own `INGENIUM_STATUS_CODE` | it is `1` | it is anything but `1` or a pending P-code (`C`, `RNP`, ...) |
| a **Branch Portfolio** tab (`POLICY_ID`, `PORTFOLIO_STATUS`) | In force | Not in force |
| a **Premium Due** tab (`POLICY_ID`, `PREMIUM_DUE_STATUS`) | the policy is billed | |

Then `help868.pendings` leaves those policies out of the chase list and the count and returns them as `alreadyIssued`;
`help868.case` returns `alreadyIssued`, `requirementsAreStale: true` and a stall of `already_issued` (nothing to send); an item the
agent reported on such a policy clears on the HELP868 Submissions tab. Each working morning (`dailyServiceFollowUp`) the
**HELP868 Issued Still Pending** tab is brought up to date (first seen, last seen, told, cleared) and, once
`HELP868_ISSUED_TO` is set, one e-mail goes from support@ to head office with what is new, and again for anything still not cleared
after three working days. `HELP868_ISSUED_CC` copies others. Blank `HELP868_ISSUED_TO`: nothing is sent, the tab is still kept.
The subject carries no time. `help868IssuedCheck` (run from the editor) shows what it finds without writing or sending. The ping's
`issuedCheck` says, true or false, whether each source was found.

## 2b. Is every tab of the Branch Portfolio current? (29 Nov 2026)
On 29 Nov the new exports had Friday's settlements in force while the older premium-dues tab (`Number`, `Status Description`)
still showed them "Underwriting incomplete". Each working morning (`dailyServiceFollowUp`) `help868FreshPass_` reads every tab it
knows by its headings: the newest pending report (by `FEED_LATEST_POLICY_UPDATE`), the Branch Portfolio export and Premium Due (by
the date in the tab's name, else their newest dates) are **behind** when more than one working day old; the premium-dues tab has no
date of its own and is behind when it shows as pending a policy a newer record shows in force. Anything behind is e-mailed once a
day from support@ to `HELP868_FRESH_TO` (blank: `HELP868_OWNER`); the subject carries no time. While anything is behind, Penny's
lists and cases carry `dataWarning`, and the ping's `booksCurrent` is false. `help868FreshCheck` (from the editor) shows the
verdict without sending.

## 2c. A client asks where their own application stands (29 Nov 2026)
`help868.mine` (`key`, `phone`, optional `policy`): no sign-in, because the WhatsApp number is the proof. Only applications on the
newest pending report whose client phone (cell, second cell, home or business) is that number come back, at most five: first name,
last four digits, days since submission, and each open requirement sorted into `neededFromYou`, `withYourAgent` and
`withGuardian`. An issued policy says so. No money, comments, full policy number or other client. No match: `found: false`, and
the assistant logs the normal Application update ticket.

## 2d. Signed in by the WhatsApp number; own cases first; "needs my attention" (29 Nov 2026)
A number on **HELP868 Agents** whose row has an agent number the Agent Skill Bank holds for the same person is signed in with no
code (Ricky: "I don't need a code as agent using their WhatsApp"); a row with no agent number still uses the e-mailed code.
`help868.pendings` now shows everyone their **own** cases first, each with `youDo`, `clientDo`, `withGuardian` and `days`, plus a
`menu`; a manager sees `canSeeMore` and asks with `scope: all` (or `unit`) for the wider view. `help868.attention` is scoped the same
way (branch for the BM, ABM and staff, the unit and his own for a unit manager, their own for an agent): cases escalated to the
Branch Manager, one requirement from settlement, cash held, the oldest, what the agent must do, issued-but-listed; from the Branch
Portfolio export the save window (61 to 120 days past paid-to, in force, with the part held by agents who left), clawback at risk
and large suspense.

## 2e. The action engine: an owner, an action and a due date for every case (29 Nov 2026)
`help868ActionRun_` runs each working morning from its own trigger (`help868InstallMorning`, run once: 7am `help868Morning`, which
also runs the issued and freshness checks). For every policy on the newest pending report (issued ones left out) it gathers what
the agent already did (HELP868 Submissions, the Log Book, support@ e-mails naming the policy) and chooses one owner and one action:
**head office underwriting** ("review what was sent and settle") when the agent's part is on the trail, only Guardian is left, or
the case is one requirement from settlement or holding client cash; otherwise the **agent** (send it, or get the client to), or the
**support person** (chase the doctor). The accountable support person is the Salesforce Pendings task owner, else the agent's
support person. Everything is kept on **HELP868 Actions** (due, chased, escalated, cleared, days to clear).

`HELP868_ACTIONS`: `preview` (default) sends Ricky alone everything, marked with who it would have gone to; `on` e-mails each agent
and support person their list, keeps the head-office pack on **HELP868 Packs** behind a **Send to underwriting** button in the branch manager's morning e-mail (the review page is `h868s.view`; one click, sent once only) or sends it when
`HELP868_UW_DIRECT` = `yes`, and e-mails the branch manager the summary with who has what past due; `off` stops it. Head office is
`HELP868_UW_TO` (default GLOC_UnderwritingSup@ and GlocClientAcquisitionQueryTeam@myguardiangroup.com); asked twice with no
movement copies `HELP868_UW_ESC` (default Ellen Plaza). Once a working day. No subject carries a time. Managers' "needs my
attention" carries the scorecard (`accountability`): open, past due, cleared this week and average days to clear, by holder.

## 2f. Check the trail before asking; the next question; promises; Salesforce follow-up (30 Nov 2026)
`help868.case` marks each open requirement `onTrail` when the trail shows it done (what the agent told HELP 868, the Log Book, a
support@ e-mail naming the policy: its words are matched, never shown) and returns `trail`, `askNext` (one question with numbered
answers: the agent's own item first, then the client's, else "nothing is needed from you") and `task.lastFollowUp` (the last
Chatter note on the Salesforce Pendings task). `help868.commit` (`policy`, `item`, `kind`: will_send, client_booked, client_done,
cannot_reach, need_help, `by`) files a promise on **HELP868 Commitments**; the action engine uses its date as the due date and says
when it was missed; help and "cannot reach the client" e-mail the support person. The action engine also writes the last
Salesforce note (date, who, working days ago) on each case, counts support with none in 3+ working days, and groups head-office
cases by underwriter in the branch manager's summary.

## 2g. Settled and can settle; the morning WhatsApp; the Friday report (30 Nov 2026)

- **"Settled and can settle"** (action `help868.settle`, on every pendings menu) has four lists. An agent sees their own cases; a manager sees the unit or the branch:
  - **Settled this week and this month**, with the annual premium from the Branch Portfolio.
  - **Can settle now:** the agent's and the client's part is done or already on the trail, so only head office is left.
  - **One requirement away:** the item, and who acts on it.
  - **Close:** two items or fewer, and the next one is the agent's or the client's.

  When a case leaves the list, the Actions tab records an **Outcome**:
  - **Settled:** Ingenium or the portfolio shows it in force.
  - **Closed:** it was not issued.
  - **Left the pending report:** not yet confirmed. It is confirmed when the portfolio catches up.
- **The morning WhatsApp.** At the 7am run, every person on the HELP868 Agents tab with something to move gets one message. Their reply opens the chat with HELP 868. Managers' messages also carry a line for their unit or the branch.
  - It needs two things:
    1. The template `help868_morning_pendings` (Utility, English), approved in respond.io. Its body: `Good morning {{1}}. Your pendings today: {{2}}`, with one **Quick reply** button, `▶️ Work my list` (a tap opens the list one case at a time, no number to type).
    2. The script property `HELP868_RIO_TOKEN`: the respond.io API token, from Settings, Integrations, Developer API.
  - In preview, the branch manager's morning e-mail lists each message instead of sending it.
- **The Friday report** (`help868Weekly`, 2pm, installed by `help868InstallMorning`):
  - The branch goes to the branch manager, and each unit to its unit manager.
  - It covers settled this week, can settle now, one requirement away, by agent, and who holds what.
  - It includes a WhatsApp group message, ready to paste.
  - In preview, everything goes to the branch manager only.

## 2h. Work my list: one case at a time, every working day (30 Nov 2026)

- **What the agent sees.** Agents see their own client's full name and the full policy number everywhere: pendings, one case, attention, settled and can settle, and the morning message. The morning message names the first case to move.
- **Work my list.** "One case" with no policy (or `help868.next`) gives the agent the next case to move. Cases come in this order:
  1. a date the agent gave that is today or past;
  2. one requirement from settlement;
  3. client cash held;
  4. flagged for the branch manager;
  5. the oldest.

  Anything on the trail is said and never asked again. Each case then gets one question with numbered answers:
  - **When will you send it?** Today, tomorrow, another day, already sent, or I need help.
  - **When is the client doing it?** Booked for a date, done, cannot reach, or I need help.
  - **Has it gone?** Asked once the date the agent gave arrives.

  Every answer is a promise with a date (`help868.commit`) or a report that it was sent (`help868.submitted`). Then comes the next case, until every case has a date. A case whose date is still ahead is left alone until that day, and a case answered today is not asked again today.
- **A date moved twice.** The earlier dates are marked Missed, and the unit manager (or the branch manager) gets an e-mail asking them to call the agent, with the agent and the Salesforce task owner copied.
- **"I already sent it".** As before, support is held to it with a due date, the agent and the unit manager are copied, and it escalates while it does not move. The Salesforce Pendings task owner is now copied as well.

## 2i. The branch manager's post for the group, before 6am; support's own list (30 Nov 2026)

- **The group post.** `help868BmPost` runs at about 5:45 on working days and sends you the Branch Pending post by WhatsApp and by e-mail, ready to forward to the branch group. The post:
  - lists cases by agent, showing only the client's first name and the last four digits of the policy;
  - marks the cases one requirement from settlement;
  - shows any date the agent gave;
  - counts what is with the branch and head office, without listing it;
  - tells agents where to take a concern ("message HELP 868 and say *work my list*");
  - ends with an ask.

  It goes by WhatsApp as text when the chat is open, otherwise as the morning template asking you to reply POST. On WhatsApp, "Needs my attention" with `post: yes` returns the post at any time to the branch manager, a unit manager or staff.
- **Support's own list.** For staff, "Needs my attention" now leads with `yours`:
  - the cases where they own the Salesforce task, past due first;
  - what agents have said they sent that is waiting on them.

## 2j. Tap buttons, never numbers (30 Nov 2026)

Each case in "work my list" goes to the chat as a respond.io quick reply: the client's full name, the full policy number, what is already done, what is still needed, who has the Salesforce task, the question, and the answers as tap buttons. Three answers or fewer show as buttons, more as a tap list.

- **Something the agent must send:** 📅 Today, 📅 Tomorrow, 📅 Later this week, 📅 Next week, ✅ Already sent, 🆘 Need help.
- **Something the client must do:** 📅 Booked, ✅ Client did it, 📵 Can't reach them, 🆘 Need help.
- **A date the agent gave has come:** ✅ Yes, it's sent, 📅 Not yet, 🆘 Need help.
- **"Already sent" follow-ups** (`buttons` = how, whom, day) and **a new date** (`buttons` = when) are asked with buttons too.
- **A tapped date** is worked out by `help868RelDay_`. "Later this week" is Friday, or two working days on from a Thursday or Friday. "Next week" is the Wednesday of next week.
- **"My pendings"** sends the agent's own list with Work my list, Settled and My attention as buttons.

The buttons need `HELP868_RIO_TOKEN`. Without it, or if respond.io refuses, nothing is sent and the assistant asks in words, never numbers.

## 3. respond.io (the test copy first)
Needs the AI agent's **HTTP request** action (not confirmed for your plan). The seven calls are all GET on the Service
Questionnaire `/exec` with `key=<HELP868_KEY>` and `phone={{$contact.phone}}`; the data inputs are `agentNo`, `code`, `policy`,
`category`, `summary` and `name`. The agent "HELP 868 — Phase 2 Test" carries the agent-number-and-code instructions and is switched
off. Switch it on only for the branch manager's own contact. Keep the live workflow limited to the `HELP868-PILOT` tag.

## 4. The branch app
The **HELP 868 on WhatsApp** tile (`rroperations/index.html`) opens `wa.me/18684357868`. It is shown to the branch manager only
(`to: 'm'`). Widen it to `'alsm'` the day the workflow answers more than the test number. Confirm 868-435-7868 is the
customer-facing number first.

Tests: `node tests/test-help868.js` (69 checks) `node tests/test-help868-issued.js` (26 checks) `node tests/test-help868-fresh.js` (16 checks) `node tests/test-help868-client.js` (10 checks) `node tests/test-help868-attention.js` (15 checks) and `node tests/test-help868-actions.js` (20 checks) `node tests/test-help868-speed.js` (5 checks) and `node tests/test-help868-trail.js` (12 checks) and `node tests/test-help868-settle.js` (21 checks) and `node tests/test-help868-next.js` (22 checks). The pending report is read through one slim cached copy (`help868ReportGrid_`), refreshed every ten minutes by `help868Warm` (installed with `help868InstallMorning`), because a full read took 7 to 9 seconds and respond.io timed out.

## Why this cannot disturb the existing scripts
- The only change to a live file is those three lines. They act only on actions starting `help868.`, are guarded by `typeof`, and sit in
  a try/catch, so with `Help868.gs` missing or `HELP868_KEY` unset they do nothing.
- `Help868.gs` has 58 top-level names, all starting `help868`/`H868`; none matches a name in any other file (checked), so nothing is
  redefined and nothing changes meaning.
- No trigger is added or changed. No new tab is made except "HELP868 Enquiries" on the first enquiry, and no existing tab is touched.
- The enquiry route takes no script lock, so it neither waits on the letter batches nor holds anything up for them.
