# Group Client Management — setup

The employers' weekly service report: staff check each group's open Salesforce
items and send the group a letter; the group signs in, reads each item and our
note on it, says whether it is right, and rates us; the branch manager sees
how every group is being serviced; the wall shows it to the branch.

| Page | Who | Signs in with |
|---|---|---|
| `/groupclientmanagement/` | staff (their groups) and the branch manager (every group, the dashboard) | agent number and password from the Agent Skill Bank, or the branch code |
| `/groupclientmanagement/client.html` | a group (the "Group Client Portal" tile on the home page) | its list bill and its access code |
| `/groupclientmanagement/wall.html` | the wall screen | the branch code |
| `/groupclientmanagement/training.html` | staff before they start, and the branch manager (every result) | agent number and password, or the branch code |

The pages hold no client data. Everything comes from `apps-script/GroupClients.gs`
in the Service Questionnaire project, to someone who has signed in.

**Two spreadsheets, one script.** The group tabs (the register, the Salesforce
snapshot, the letters sent, the groups' answers, what is shared) live in their
own Google Sheet, **Group Client Management**. The script lives in the Service
Questionnaire project, because that is where the staff sign-in (the Agent Skill
Bank), the Salesforce login, the support@ mailbox and the web address already
are; it opens the group sheet by its ID, held in the `GCM_SHEET_ID` Script
property and never in the code, since the `.gs` files are public.

## Once

1. **Paste the scripts.** In the Service Questionnaire Apps Script project (the
   one with `Service.gs`, `Transition.gs` and `ServiceSalesforce.gs`):
   - add a new file `GroupClients.gs` and paste this repository's copy;
   - paste `Service.gs` from this repository. It differs only by two lines, one
     in `doGet` and one in `doPost`, that hand every `gcm.*` request to
     `GroupClients.gs`. **Put the branch code back into `TEAM_CODE`**: the
     repository copy ships it empty.
   Since 24 October 2026 the project has a fifth file, **`GroupBilling.gs`** (Billings Management): paste it
   beside `GroupClients.gs`. Without it the billing routes answer "GroupBilling.gs is not in the project yet" and
   everything else works as before.

2. **Check the Script properties** (Project Settings → Script properties):
   - `SF_KEY`, `SF_SECRET`, `SF_LOGIN_URL`: the Salesforce sign-in, copied
     from the RRB KPI Tracker's own Script properties. The org has retired the
     username-password flow, so there is no `SF_USER` or `SF_PASS`: the app
     signs in with client credentials, as the KPI Tracker does, and
     `SF_LOGIN_URL` must be its My Domain address. Without them nothing can be
     read, and ServiceSalesforce.gs must be the repository copy (7 October
     2026 or later) to sign in this way.
   - `ANTHROPIC_API_KEY`: a Claude API key (console.anthropic.com → API keys),
     for the "Draft with AI" button. Without it the button does not appear
     and staff write each reason themselves.
   - `MS_TENANT`, `MS_CLIENT`, `MS_SECRET`: Microsoft 365, so letters go from
     support@. Without them, Send opens the letter in the staff member's own
     Outlook as plain text instead, and still logs it.
   - `GCM_TRAIN_SHEET_ID`: the ID of the private **Group Client Training** sheet that holds the test's
     questions, answers and marking guides (see "Training and the test" below). Without it the training
     page says the test is not linked.
   - `GCM_DEPUTIES`: who may approve and change any group, besides its owner and
     the branch manager: the assistant branch manager, by name ("Kamla Dookran")
     or agent number, comma-separated. Someone whose Role on the Agent Skill Bank
     is Assistant Branch Manager is a deputy without it. Without either, staff
     read every group but change only their own.
   - `GCM_SHEET_ID`: the ID of the **Group Client Management** sheet (the long
     part of its address between `/d/` and `/edit`; pasting the whole address
     works too). That sheet starts with one tab, `Group Register`, built
     outside the repository: each group's Salesforce account, list bills,
     match words, contact and code. The script owner must be able to edit it.
3. **Run `gcmSetup`** from the editor, with `GroupClients.gs` open (authorise
   when asked). It adds the `Group Tasks`, `Group Sends`, `Group Responses`,
   `Group Shares` and `Group Queue` tabs to the group sheet, says which sheet
   it used, and installs the hourly run and the Monday 10:30 send. Then **run `gcmRefresh`** once to fill
   `Group Tasks`.
4. **Deploy → Manage deployments → pencil → New version.** Never New
   deployment: that changes the address every page uses.
5. **Staff on the Agent Skill Bank** need a Password of at least eight
   characters and a Role. Staff ("Sales Support", "Staff", "Assistant") see the
   groups whose Salesforce account they own, matched by e-mail first (the
   refresh writes the owner's Salesforce e-mail onto the register as Owner
   e-mail) and else by name, allowing for capitals and a double-barrelled
   surname ("SASHA LALLA" on the Skill Bank is "Sasha Lalla-Jagassar" in
   Salesforce). "Branch Manager" and "Assistant Branch Manager" see every
   group and the dashboard. Agents and unit managers are refused.

## The register

| Column | What it does |
|---|---|
| Group | the name the letters and pages use |
| Account Ids | the group's Salesforce account(s): exact, so preferred |
| List bills | how the group signs in, and how its employees' policies are found (any spelling: "TGM 1099" and "TGM1099" are one) |
| Match words | words in task subjects that name the group. One word must stand alone ("ACME" never matches "Acmeline"); several words may run on ("ACME & CO" matches "ACME & COMPANY") |
| Owner in Salesforce, Owner active | written by the refresh, never by hand: the staff member a group is assigned to is its account's owner in Salesforce. To move a group, change the account owner in Salesforce; the next refresh (hourly, or "Refresh from Salesforce") moves it on the board. A group on two accounts takes the first owner still active. An owner who is no longer an active user puts the group at the top of the manager's "To act on" |
| Contact in Salesforce, Contact e-mail, Contact greeting | written by the refresh, never by hand: the letter goes to the account's **Contact Person** in Salesforce, or, when it has none, to the account's own e-mail. To change who receives the letter, change the Contact Person in Salesforce and refresh. The greeting is "Ms. Smith" from the salutation and surname, or the name in full |
| To, Cc, Greeting | To is read only for a group whose account has no contact with an e-mail in Salesforce. Cc is always copied. A Greeting typed here is used instead of Salesforce's |
| Code | the group's access code. Under ten characters opens nothing |
| Enabled | N stops a group without deleting it |
| Kind | blank for a group with employee benefits. **General** for a corporate client insured with Guardian General through us and nothing else: its page has no Your people, Join & leave or employee bills |
| Policies | a corporate client's general insurance policy numbers, comma-separated. Any of them signs it in, as a list bill signs in a group ("TT FHO 1234567" and "TTFHO1234567" are one). A group with both may use either |

A group cannot sign in without a list bill and a code, and cannot be sent a
letter without a contact: a Contact Person with an e-mail on its Salesforce
account, the account's own e-mail, or, failing both, a To on the register. The
group page and the preview say who the letter goes to and where that came from,
and point out a personal mailbox (gmail, hotmail and the like): the letter
carries the group's access code, and a personal address on an account may
belong to someone who has since left the company.

## Corporate clients with general insurance (28 November 2026)

A company insured with Guardian General through the branch (a motor fleet, its
building, its liability) gets the same service page, Monday report, renewals tab
and stars as a group, and signs in with one of its policy numbers.

- **Adding one.** On the staff page, **Every account → Add a corporate client…**
  (the branch manager and the Branch Manager's Assistant only). It lists every
  company Salesforce shows with live general insurance on a business or
  commercial account, with its lines, risks and policy numbers. **Add** writes a
  register row: Kind General, its account, its live policy numbers, match words
  from its name, a new ten-character code, Enabled. The next refresh fills in its
  owner and contact. Nothing goes to it until a staff member approves its letter,
  as for every group. A company whose risks carry no policy number cannot be
  added: put the number on its risks in Salesforce first.
- **What it sees.** Home, its items (under Motor, Property, Liability and other
  cover), its renewals and help. Never a claim: an item is private by its subject,
  by the claims task type, or by sitting on a claim record.
- **What changes for it.** The letters, the welcome, the star reminder and the
  bill e-mail print "Policy number" where a group's say "List bill". Its owner is
  asked about a missed letter at 10:30 like any group's.

## What a group sees, and what it never sees

- **Never** an item naming a member's health or a claim (`GCM_PRIVATE`): it
  stays with staff whatever is ticked.
- Items on the group's own account, its billing records, or naming it: shown,
  unless staff untick them.
- Items reached only through an employee (their own policy or contact record):
  hidden, unless staff tick them.
- Chatter comments: only those staff tick to share, and notes staff write for
  the group from the page (posted to the task's Chatter and shared at once).
  Chatter is where staff write to each other.
- Salesforce's logged copies of e-mails and the birthday flow's e-mails are not
  work and are never counted (`GCM_LOGGED`).

## Why an item is still open

Every open item carries its own story, rebuilt at each refresh from
Salesforce (the `History` and `Mails` columns of `Group Tasks`):

- **Where it stands**, one line: waiting on the group since the last e-mail
  we sent them, with the person handling it since a date, not started and
  past its target, and so on. A reply from the group says so.
- **How it got here**: when it opened, the e-mails filed against it by
  subject line and date, who it was handed to, when it was last worked on,
  and the target first set against the target now. The group sees only the
  e-mails that went to or came from its own contacts (the register's To and
  Cc, or their company's domain); drafts, forwards and notices between
  colleagues are staff-only. Staff also see how many times the target moved,
  and a flag when a payment confirmation was e-mailed but the item is still
  open.
- **A reason, written by staff**: an item the group sees that has been open
  more than 30 days needs a note for the group shared in the last 30 days.
  Until each one has it, Preview says so and Send stays locked. **Draft with
  AI** writes a first draft from the item's history, e-mail subject lines and
  internal Chatter (Claude, `claude-opus-5-5`; server-side fallbacks on).
  Nothing is shared until a person reads it, edits it and presses Post, which
  puts it on the task's Chatter and on the group's page. The AI is told never
  to mention an employee's health or a claim, never to quote internal notes,
  and never to blame anyone.

## The week

- **Salesforce is read at 6:00, 10:00, 12:00 and 15:00**, Monday to Saturday
  (`GCM.REFRESH_AT`, or the `GCM_REFRESH_AT` Script property, "6,10,12,15").
  The read takes about five minutes; a time the timer misses is read by the
  next hourly run. The hourly run itself, 6:00 to 18:00, only sends what is due
  (the bills, the Monday team letter, a welcome, the renewal desk's follow-ups)
  and takes seconds when nothing is. Staff can refresh by hand from the page.
  None of it uses Claude: the AI runs only when a person presses for it.
- **The letters go out by themselves at 10:30 on Monday** (`GCM.SEND_DAY`,
  `GCM.SEND_HOUR`, `GCM.SEND_MIN`; 10:00 until 27 November 2026), just after the
  10:00 read. The timer is a one-off set for that exact minute and made again
  each week (a weekly timer only aims within 15 minutes). During the week each staff member opens their groups marked
  "Approve for Monday". For each one they check every item against Salesforce
  and the latest billing, tick what the group sees, and preview the letter
  (written from the group's own numbers, with an optional opening line of
  their own). Then they tick that they checked and press **Approve for
  Monday**; the group reads "Approved" on the board and the wall.
  - **The 10:30 run.** It uses the 10:00 read (or rereads Salesforce if that is over an hour old), rebuilds each approved letter
    and sends it from support@. A letter waits, and its approver is told why,
    if something arrived after the check that nobody looked at. The hourly
    refresh catches up a missed run.
  - **The log.** Every letter is logged on `Group Sends` with who approved it,
    when, to whom, the items and the letter itself. A blind copy goes to sales
    support.
  - **Approvals.** Each approval is a row on `Group Queue`. `gcmSetup` makes
    that tab and the Monday trigger.
  - **Sending at once.** Only the branch manager can send a letter at once.
  - **Rehearsing.** The branch manager's page has **Rehearse now**: every approved letter is written as Monday's run
    would write it and goes only to its approver and the branch, marked TEST. Nothing reaches a group, and nothing is
    marked as sent. From the editor, `gcmRehearse` runs it now and `gcmRehearseAt10` sets it for 10:00 today.
- **The group answers by Friday** (`GCM.RESPOND_DAY`): correct, needs a change,
  or not ours, with a note, which goes onto that task's Chatter; and a rating.
  The staff member and the branch get an internal e-mail at once.
- **The manager's dashboard and the wall** show letters sent against due,
  open and past-target items, completed this year, the share done by its due
  date, average days, answers, ratings and accuracy (the share of items groups
  marked correct) by staff, task type and week, and what to act on.

## Training and the test

`/groupclientmanagement/training.html` is the staff manual and the test, asked for on 8 October 2026 so that
nobody sends a group a letter before they have read how and passed.

- **The manual** has nine sections: the job, the week, the six checks before Send, escalations, what the
  group sees, writing to the group, follow-up, taking initiative, and how you are appraised. Each section is
  ticked as read; the test opens when all nine are, and the result records how many were read and for how long.
- **The test** has 18 questions worth 100 marks: 15 multiple choice and 3 written scenarios, each counted under
  one appraisal competency. Process accuracy is 30, initiative and problem solving 20, follow-up and ownership 20,
  client communication 15, confidentiality and compliance 15. A pass is 80% overall, every critical question
  right (the three on confidentiality), and no competency under 60%. Each competency is rated Exceeds (90%+),
  Meets (75–89%), Developing (60–74%) or Not yet.
- **The questions and answers are never in the repository** (it is public): they live in the private Group
  Client Training sheet, one row a question (Id, Competency, Points, Critical, Type, Question, A–D, Answer,
  Why, Rubric, Manual). Edit a question there and the next test uses it; a question's Points are its weight.
  The page is sent the questions without their answers, and every answer is marked by the backend.
- **Written answers** are marked by the Claude API against the question's Rubric and stay provisional until the
  branch manager confirms or changes the mark on the page (Team results). Without the API key they simply wait
  for the manager.
- **Every attempt is logged** on the training sheet's Results tab (made the first time): who, when, the score,
  the result, each competency, the critical questions missed, strengths, what to work on, the manual read, the
  minutes, every answer as marked, and the manager's marks and note. The result is e-mailed to the person and
  the branch manager, never to a shared inbox. Staff may retake it; every attempt is kept.

## Billings Management (24 October 2026)

The monthly bills, checked against Salesforce before they reach a group: `GroupBilling.gs` in the project,
`billread.js` and `billing-ui.js` beside the staff page. Nothing to import: the four tabs (`Group Bills`,
`Group Bill Lines`, `Group Changes`, `Group Claims`) are made in the Group Client Management sheet the first time
something is written.

- **Where it is.** On the staff page, every account row has a **Billing** button and a chip (lines uploaded, to fix,
  reconciled, sent); a group's page has **Billing review** at the top. The Team dashboard's "Billing to do" filter
  shows the groups with nothing uploaded this month, a fix open, or a line not yet sent.
- **The review, line by line** (health, then life, then the pension and life list bill): *Upload → Verify → Fix →
  Reconcile → Send*. The PDF is read on the staff member's own device (pdf.js from cdnjs) and only the figures and
  member lines go to the backend. The list bill is a spreadsheet, or is built from the policies carrying the group's
  list bill in Salesforce.
- **What is checked**: the month's billing record and its amount (one press sets Salesforce to the bill); the
  arrears the bill shows against the payments keyed; every member on the bill against the group's member policies
  (on the bill and not in Salesforce; live in Salesforce and not on the bill; a premium that differs); what changed
  since last month's bill; the back-charges and life statement adjustments against the tasks on file; the life rates
  and the 31-day rule; the list bill against the policies tagged with it; payments keyed long after they were made.
  Each finding says whose it is: Salesforce, Head Office, the group, or us.
- **Reconciled** is a person's tick: the Salesforce record is marked Reconciled and the billing task gets the note.
  A finding marked *fix* must be fixed or resolved with a note first (the branch manager may override).
- **Send** goes from support@ with the PDFs attached and a cover note (amounts, due date, what changed, their page).
  **Test mode until `gblGoLive`** is run from the editor: a send goes to the staff member and the branch, marked
  TEST. `gblStop` goes back to test mode. Logged on Group Sends as `bill sent` / `bill test`, never as the weekly
  letter.
- **The claims experience**: upload the claims summary spreadsheet on the health line. It is aggregated by month and
  division in the browser (no patient's name reaches the sheet) and read against the premiums in Salesforce by plan
  year, a plan year starting where the monthly premium steps up. Staff see loss ratios; the group's page shows what
  the plan paid for its people by year, never a ratio.
- **The group's page** gains a Billing section with one tab a line: the latest bill we sent (figures and counts, no
  member's name), twelve months of billed and received from Salesforce, and a form to tell us about a payment, a
  joiner, a leaver, a dependent or a question. Each goes on Group Changes, onto the billing task's Chatter and to the
  account owner by e-mail; a joiner or leaver opens a Salesforce task for the owner.
- **The billing day: the 26th at 10:00**, or the next working day when the 26th is a Saturday, a Sunday or a public
  holiday (Monday 26 October, Thursday 26 November, Monday 28 December 2026; the `GCM_BILL_DAY` Script property moves the
  26th). Trinidad and Tobago's holidays are in `GBL_DAY.HOLIDAYS` for 2026 and 2027: **add the next year's moveable ones
  each January**, and put any other day the branch is closed in the `GCM_BILL_HOLIDAYS` Script property (yyyy-MM-dd,
  comma separated). On the 25th a staff member uploads each line, verifies it, reconciles it and presses **Approve** with
  the PDF attached; the PDF waits in the Drive folder (`GCM_FORMS_FOLDER`, subfolder "Bills to send"), so **set that
  property before the first approval**: without it the button is disabled. At 13:00 on the 25th
  (the last working day before it when the 25th is not one) the branch manager gets the report of who has worked each
  billed group, line by line, and what is left, the staff copied (`gblBillReportTest` sends him a TEST copy now). At 10:00
  on the billing day every approved bill goes from support@ with its PDF, copied to sales support, and the PDF moves to
  "Sent bills". A bill approved after that goes at 10:00 the next working day. **Send now** works only on an approved
  bill; after the 10:00 cut-off, Approve and Send now each ask why it was not done by then. The reason goes on the bill
  and its Chatter, closes that day's GROUP BILL NOT SENT task once the bill reaches the group, and comes to the branch
  manager by e-mail. At 10:30 on the billing day the group day
  asks each staff member whose billed group (a group with a Salesforce billing record for the month) had no bill why,
  opens a `GROUP BILL NOT SENT` task (Lic/Staffing/SA/HR) in their name, and the branch manager's summary carries "Group
  bills: <day>". In test mode (before `gblGoLive`) the run sends each approved bill to its approver and the branch marked
  TEST and marks the row `tested`, and nobody is asked why; approve again once live. Editor: `gblDayRehearse` (every
  approved bill as a TEST to its approver, nothing marked), `gblDayNow` (send what is due now), `gblDayTest` (the whole
  billing day rehearsed to the branch manager).
  After a paste, open `<exec address>?action=gcm.ping`: `bills.next` should read the 26th (or the working day after it)
  and `bills.report` the 25th at 13:00. No `report` means the GroupBilling.gs pasted is an older one.
- **Guardian's own forms, filled exactly.** Three forms, on the group's page ("Enrol, terminate or change a member")
  and on the staff billing review (Record a change, or Form on a register row): **EB0010** (2024/3, the Group and
  Individual Policy Change Form: terminations, dependents, beneficiaries, address, plan, claim account), **GIO001**
  (the Group Health and Life Application Form, an enrolment) and **EASI Collect** (the account health claims are paid
  to). The member is searched by name and Section A fills from Salesforce (what is not on record is listed, never
  guessed); an enrolment is typed section by section. The form shown and sent is Guardian's PDF itself with the values
  in its boxes. It goes from support@ to EBCustomercare@myguardiangroup.com, copied to sales support and support@, and
  is logged on Group Changes; a task is opened for the account owner. **Test mode is the bills' own**: until
  `gblGoLive`, a form goes to the staff member (or the account owner) and the branch, marked TEST.
- **The blank forms.** EB0010 and GIO001 are on the site under `groupclientmanagement/forms/`. For a new edition from
  Guardian, or for the EASI form (no blank yet: `EASI-Collect.pdf`), make a Drive folder, put the PDF in it under the
  same file name, and set its ID in the **`GCM_FORMS_FOLDER`** Script property: a file there wins over the site's copy,
  and every sent form is kept in a "Sent forms" subfolder with its link on the register. The first run after the
  property is set asks the script owner to authorise Drive (re-run the function from the editor once).
- **The owner's task is chased on Chatter every three working days** inside the 10:30 group day, until EB Customer
  Care replies at support@ naming the member or the task is closed; the fifth follow-up goes to the branch manager.
  `gblFormChasePreview` (editor) shows what would be posted; `gblFormChaseNow` runs it.
- **The Billings door (25 October 2026).** The billing is its own page, `groupclientmanagement/billing.html`: the
  staff page's **Billing** buttons open it, with the same sign-in, and the weekly letters stay where they were. One
  group and one month at a time, in eight steps with a count on each: upload the bills (and the claims experience);
  what the checks found, with the AI's read of the month first; **answer the questions** (each open finding as a
  question with taps, plus the AI's own; an answer goes onto the billing task's Chatter in the staff member's name and
  settles the finding or opens what comes next: a task, a payment, the termination form); **last month's tasks** (every
  open billing task read against this month's bills, with an update written for you to post, the owner told, and the
  task closed when it is settled); terminations and changes (Record a change, the forms); **the people** (everyone on
  the bills matched to Salesforce: turning 65 to convert, dependants reaching the dependant age (`GCM_DEP_AGE`),
  retirements, tiers and records to put right, with a letter to the member or a task); **the statement of account**
  (this month, the earlier invoices Salesforce still shows unpaid, the total to bring the account up to date; it goes
  inline in the bill e-mail and as a PDF beside the bills); approve and send. The group's page is in three tabs, *Your
  service items*, *Your billing* and *Your people*, the statement first under the billing; a link with `?tab=billing`
  or `?tab=people` opens on that tab.
- **Your people** (25 October 2026): the group picks *Pending applications*, *Active members*, *Came off this year* or
  *Everyone*, from Salesforce and the latest bills uploaded. Each person shows what is open on them with us, who has
  it and where it stands, and a box: a message goes onto that item's task in Salesforce with its owner mentioned and
  e-mailed (sales support copied); with nothing open, it opens a task for the account owner. Staff answer on the
  task's Chatter and share a note for the group, which then shows on the group's page. Nothing new to set.
  Nothing new to set: the member letters follow the bills' test mode (`gblGoLive`), and the AI steps use
  `ANTHROPIC_API_KEY`.
- **Paste both files**: `GroupBilling.gs` and `GroupClients.gs` (the two Your people routes, `gcm.clientPeople` and `gcm.clientPost`, the door's four routes, `gcm.billAsk`, `gcm.billTaskUpdates`, `gcm.billPeople` and `gcm.billStatement`, the two form routes, `gcm.clientForm` and
  `gcm.clientFormSend`, and the chase in the group day are in GroupClients.gs), then a New version.
- **The upload writes Salesforce** (27 October 2026): a health or life bill brings the month's billing record into line
  (or makes it from last month's) and opens a task per termination, per tier change and one to query the adjustments,
  for the account owner. Nothing to set. To stop it, set the Script property **`GCM_BILL_SF`** to `off`; the page's
  "Bring Salesforce in line with the bill" still works by hand.
- **Script properties**: none new. `GCM_BILL_LIVE` is set by `gblGoLive`. The AI read uses `ANTHROPIC_API_KEY` as
  the rest of the page does. While the bills are in test mode (before `gblGoLive`) the 10:30 asks nobody and opens no task; the branch manager's summary says what it would have asked.

## Tests

`tests/test-group-corporate.js` (52 checks) and `tests/e2e-group-corporate.js`
(28, a phone and a laptop) cover the corporate clients.

The scripts are tested in Node on made-up groups (61 checks: the refresh, who
sees what, sharing, the letter, sending, answers, the wall, the routing), and
the four pages in Chromium against the same backend (26 checks). The queries
the refresh builds from the real register were run read-only against
Salesforce on 7 October 2026: every one valid.
