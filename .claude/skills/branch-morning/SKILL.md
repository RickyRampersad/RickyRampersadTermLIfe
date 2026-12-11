---
name: branch-morning
description: The branch manager's morning reports, after the 6:30 Snowflake load. Checks the four tabs landed and are current, then writes the branch WhatsApp posts (pendings, premium due 45/60/90, opportunities, clawbacks). Use when Ricky types /branch-morning or asks for "the morning reports" or "this morning's posts".
---

# Branch morning

The Mac loads Snowflake's four reports into the Branch Portfolio at 6:30 each weekday (`tools/morning-load/`,
`apps-script/MorningLoader.gs`). This skill turns them into the morning's messages. Work in this order and stop at the
first step that fails: a post built on yesterday's data is worse than no post.

## 1. Did the load land, and is the data current?

- Call HELP 868 (`help868.ping`, then `help868.pendings` with scope `all`). The /exec address and the key are in the
  Service Questionnaire's script properties (`HELP868_KEY`); if this session does not hold them, ask Ricky for them,
  never guess. POST `text/plain`, then GET the redirect.
- `dataWarning.problems` names each tab and the date of the data in it. Today's tabs are named with today's date
  (`Branch Pendings 11.12.2026`); the date of the data is what matters.
- **Pendings data more than 2 working days old:** say so first, in one line, and do not post "no movement". The source
  has not refreshed (the 10 Dec 2026 Ingenium memo: the Sales Support Dashboard is no longer maintained). Ask whether
  head office's feed has moved to the REQT screen.
- No tab for today: the morning load failed. Ricky has an e-mail saying why; the Mac's log is
  `~/Library/Logs/rrb-morning-load.log` and the sheet's is the "Morning Load Log" tab.

## 2. The posts

Follow CLAUDE.md's WhatsApp rules (compact, bold headline, one finding, a specific ask) and the standing decisions:

- **Pendings (branch group):** what moved since yesterday, what did not, what is outstanding, grouped by agent, each
  case on one line as `Agent INITIALS ·last4 (Nd): Agent: … · Client: … · Guardian: …`. List the requirements; agents
  who have left are named so their cases are reassigned.
- **Premium due (branch group):** policies under 2 years, active agents only, bands 45 / 60 / 90 days. Branch Manager
  first, then the unit manager (Akaash), then agents. Aleema and Javid are left out of every report.
- **Branch Manager's own book (private admin group):** no 2-year limit, full client names and policy numbers, from 45
  days; company, payroll and household groups grouped together at the top under "should these be on this list?".
- **Opportunities and clawbacks:** from today's `Opportunities` and `Clawback` tabs.

Salesforce is used for one thing only: whether a task is open on a case, Yes or No. Never its status fields.

## 3. Hand back

Give Ricky the posts ready to paste, each in its own block, and one line on anything that needs him (a stale source, a
failed tab). Nothing is sent to WhatsApp or e-mail without his say-so.
