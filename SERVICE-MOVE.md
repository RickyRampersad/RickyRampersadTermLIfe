# Moving the Service Questionnaire to the Workspace

**What moves:** the Service Questionnaire sheet and its script (the reviews, donthaveanagent.com, the orphan campaign, the
quote forms, careers and hiring, the strategic meeting, HELP 868), from the personal account to
**support002@rickyrampersadbranch.com**, the account that already owns the group project.

**Why:** about 1,500 mail recipients and six hours of timed jobs a day instead of about 100 and 90 minutes; and the
client records in an account the branch can recover.

**What is left behind on purpose:** the group code (it moved on 26 November) and the group's timed jobs. Everything else
moves, including the features that are switched off today (the 5pm findings, Branch Watch, the TT$200 claims run, the
careers CV upload). They arrive switched off.

**Time:** about an hour, one evening, when nobody is filling in a review. During the middle twenty minutes the old
address is frozen: pages can read, but a review or a tap is told "moving, try again in half an hour".

The tools: `apps-script/ServiceMove.gs` (all four steps), `tools/move/repoint-service.py` (the pages), and
`tests/test-service-move.js` (52 checks of the whole move in a sandbox).

---

## Before the evening

1. **Check support002@ can open the Service Questionnaire sheet.** Sign in as support002@ and open it. It should open,
   because the group project already reads it. If it says "request access", share it with support002@ as an editor.
2. **Have these to hand:** the old project (open the sheet as the personal account → Extensions → Apps Script), and a
   second browser profile signed in as support002@ **alone**. A copy made while two accounts are signed in can end up
   owned by the wrong one.

---

## The evening

### In the OLD project, as the personal account

**1. Bring the code up to date, all but `Service.gs`.** From the repository, in this order:

1. **Delete** `GroupClients.gs`, `GroupBilling.gs`, `GIRenewals.gs` and `GroupMoveOut.gs`. The group project runs these.
2. **Replace** `Transition.gs`, `ServiceSalesforce.gs`, `Quotes.gs`, `StrategicMeeting.gs`, `Letters.gs` and
   `AgentDrafts.gs` with the repository's copies.
3. **Add** `GroupKeep.gs`, `Help868.gs` and `ServiceMove.gs` if they are not there.

Leave `Service.gs` alone for now: the branch code is typed into it, and step 2 has to read it first.

**2. Run `serviceMoveExport`.** It says *Ready.* and lists:
- the settings and timed jobs written down;
- the typed-in settings (TEAM_CODE and the rest) now kept as Script properties;
- every sheet and folder it shared with support002@.

If any line says *Could NOT share*, share that one by hand in Drive.

**3. Now replace `Service.gs`** with the repository's copy. This is safe now: it reads the branch code from the Script
property step 2 wrote.

**4. Run `serviceMoveStopOld`.** Every timed job here is deleted and the freeze is set.

**5. Publish:** Deploy → Manage deployments → pencil → **New version** → Deploy. This puts the new code and the freeze on
the live address.
Check: `<old /exec>?action=resp` answers `"moving": true`, and `?action=ping` still answers.

### As support002@ (alone)

**6. Make the copy:** open the Service Questionnaire sheet → **File → Make a copy**. Name it `Service Questionnaires`.
Keep it in support002@'s My Drive. The copy carries the code.

**7. In the copy's Apps Script** (Extensions → Apps Script), run **`serviceMoveImport`**. Allow it when asked. It:
- refuses if it is not running as support002@, or if the time zone differs, and says how to fix it;
- carries every setting and secret across;
- rebuilds only the timed jobs that ran in the old project, and **always** the 8am follow-up;
- checks every sheet and folder opens, and empties the settings sheet.

If it names a sheet it **cannot open**, share that sheet with support002@ and run `serviceMoveCheck`.

**8. Deploy → New deployment → Web app.** Execute as: **Me**. Who has access: **Anyone**. Copy the `/exec` address.
Check: `<new /exec>?action=ping` shows `runsOn: "rickyrampersadbranch.com"`, `automation: true` and today's `movedIn`.

**9. Send the new `/exec` and the copy's sheet ID to Claude.** The sheet ID is the long part of its address, between
`/d/` and `/edit`.

### Back in the OLD project

**10. Turn on forwarding:** Project Settings → Script properties → add `MOVE_TO_URL` = the new `/exec`. Run
**`serviceMoveForward`**. It checks the new address answers, lifts the freeze, and from now on hands every call to the
new project. It also bins the settings sheet.
Check: `<old /exec>?action=svc.moveStatus` shows `"forwarding": true`.

### Claude, the same evening

**11. Point the pages at the new address:** `python3 tools/move/repoint-service.py <new /exec>` changes 35 files in one
commit. Once merged, GitHub Pages serves them within minutes. donthaveanagent.com's five pages go out with its Netlify
deploy. Until then the forwarder covers them.

**12. Point the other systems at the new sheet.** Each reads the Service Questionnaire sheet by its ID, so each gets the
copy's ID in its Script properties:

| Project | Script property |
|---|---|
| Group project (support002@) | `SQ_SHEET_ID` |
| KPI tracker | `BOOK_SKILL` (overrides the ID written in KPI.gs) |
| Meeting Builder | `SERVICE_SHEET_IDS` |
| Angels draw | `TEAM_SHEET_ID` |
| Delivery / Log Book project | `LB_AGENTS_SHEET_ID`, if it names this sheet |

Until this is done, they read the old sheet. Nothing is written to the old sheet any more, so the Agent Skill Bank they
see is frozen at tonight.

---

## Afterwards

- **HELP 868 goes into the new project.** Its Script properties and the respond.io calls use the **new** `/exec` from
  the start.
- **Watch the old address for a few weeks.** `?action=svc.moveStatus` counts the calls it still forwards each day.
  E-mails sent before tonight carry links to it, so keep it forwarding for at least three months.
- **The old sheet** stays as it is, frozen in time, as the record of the move. Decide after 30 days whether to keep it
  or bin it.
- **Folders stay where they are.** The letters folder, the agent drafts folder and the CV folder remain in the personal
  account's Drive, now shared with support002@. New files made by the project belong to support002@.

## If it goes wrong

- **Before step 6 (the copy):** run `serviceMoveUnfreeze` and `serviceMoveCleanUp` in the old project, publish a New
  version, run `setupService` (and `transitionSetup` / `lettersSetup` if they were on). Everything is as it was.
- **After step 6, before step 10:** the old address is still frozen and the new one is not live. Nothing is lost. Fix what
  the import named, or bin the copy and start again from step 6.
- **After step 10:** to go back, delete `SVC_MOVED_TO` in the old project's Script properties and run
  `serviceMoveUnfreeze`. Revert the pages' commit. Anything written in the new sheet meanwhile has to be copied back by
  hand.

## What changes that you might notice

- **Every e-mail now goes from support@rickyrampersadbranch.com** (Ricky, 28 Nov 2026). The review confirmations,
  Customer Service routing, the quote forms, the digests and the staff alerts used to go through Google from whichever
  account owned the project; `svcMailSend_` sends them through Microsoft 365 as support@, the way the client letters
  already went. Only if Microsoft 365 is not set up or refuses one does that e-mail go through Google instead.
- **The morning digest and the Monday report** still go to the same person: the export writes the old owner's address
  into `DIGEST_TO`.
- **The ping** now says `runsOn` (the domain only, never the address) and `movedIn`.
