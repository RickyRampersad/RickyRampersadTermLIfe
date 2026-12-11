# The morning load

Snowflake's four reports go straight into the Branch Portfolio Google Sheet at **6:30am every weekday**, with nothing to
download or upload by hand:

| Report | Tab it makes (newest date wins, as today) |
|---|---|
| Pendings | `Branch Pendings 11.12.2026` |
| Branch portfolio | `Branch Portfolio - Updated 11.12.2026` |
| Opportunities | `Opportunities 11.12.2026` |
| Clawbacks | `Clawback 11.12.2026` |

Two pieces:

- **`apps-script/MorningLoader.gs`**: its own small Apps Script project that writes the tabs. It is separate from the
  tracker and the Service Questionnaire, so it can't break a wall or HELP 868.
- **`tools/morning-load/`** (this folder): runs on the Mac, signs in to Snowflake as you, runs your four saved queries, and
  hands the results to the loader.

**What never goes in the repository:** `config.json` (your Snowflake user and the loader key) and `queries/*.sql` (Guardian's
table names). Both stay on the Mac; `.gitignore` keeps them out.

---

## Setting it up (about 15 minutes, once)

### Step 1: the loader (Google side)

1. Go to **script.google.com**, then **New project**. Name it **RRB Morning Loader**.
2. Delete what is in `Code.gs` and paste in all of `apps-script/MorningLoader.gs`. Save.
3. **Project Settings** (the gear), then **Script properties**. Add:

   | Property | Value |
   |---|---|
   | `LOADER_KEY` | any long random string, 24 characters or more (make one up and keep it for Step 4) |
   | `BOOK_ID` | the Branch Portfolio's id: the part of its address between `/d/` and `/edit` |
   | `NOTIFY_TO` | the e-mail that should hear about a problem (blank means your own) |
   | `KEEP` | `2` (keeps today's and yesterday's tab of each report) |

4. In the editor, choose **mlCheck** and press **Run**. Allow access when Google asks. The log should name the Branch
   Portfolio.
5. **Deploy**, then **New deployment**, then **Web app**. Set *Execute as*: **Me** and *Who has access*: **Anyone**. Copy
   the address that ends in `/exec`.

### Step 2: the queries

In Snowsight, open each of your four worksheets, copy the SQL, and paste it into the matching file in
`tools/morning-load/queries/`. The installer in Step 3 makes these files:

`pendings.sql` · `portfolio.sql` · `opportunities.sql` · `clawbacks.sql`

Paste the SQL only, never the results.

### Step 3: install on the Mac

Open **Terminal**, go to this folder, and run the installer:

```bash
cd ~/path/to/RickyRampersadTermLIfe/tools/morning-load
bash install.sh
```

### Step 4: fill in `config.json`

The installer made `config.json` in this folder. Open it in TextEdit and fill in:

- **Snowflake `account`:** from your Snowsight address, the part before `.snowflakecomputing.com`.
- **Snowflake `user`:** your Snowflake user name.
- **`warehouse` and `role`:** only if you choose one in Snowsight before running the queries; otherwise leave them blank.
- **`authenticator`:**
  - `externalbrowser` if you sign in through the Guardian/Microsoft page;
  - `snowflake` if you type a Snowflake password. Then save the password in the Keychain once:
    `security add-generic-password -s rrb-snowflake -a YOUR_USER -w`
- **`loader.url` and `loader.key`:** the `/exec` address and the `LOADER_KEY` from Step 1.
- **Each report's `prefix`:** make it exactly what that tab is called today, without the date.

### Step 5: try it

```bash
.venv/bin/python morning_load.py --test-loader   # a 3-row invented table: a "Loader Test" tab appears in the Sheet
.venv/bin/python morning_load.py --dry-run       # runs the 4 queries, saves CSVs in out/, uploads nothing
.venv/bin/python morning_load.py                 # the real thing
```

Delete the **Loader Test** tab afterwards. From then on it runs by itself.

---

## Every morning

- **When it runs:** 6:30, Monday to Friday. If the Mac was asleep, it runs as soon as it wakes. Leave the Mac on and signed
  in.
- **Signing in to Snowflake:** a browser tab may open for the Guardian sign-in. If the Mac is already signed in to
  Microsoft, it closes on its own. If it needs a click, the run waits up to 10 minutes.
- **If something goes wrong:** you get an e-mail. That covers a failed sign-in, a report that did not load, or data
  inside a report that is older than it should be (for example, pendings still showing 1 December). That last one means
  Snowflake itself has not refreshed, not that the branch has not moved.
- **Where to look:** the **Morning Load Log** tab in the Branch Portfolio keeps one line per report per morning. The Mac
  keeps its own log in `~/Library/Logs/rrb-morning-load.log`.
- **If the load breaks half-way:** yesterday's tab stays in place. A load that breaks half-way is thrown away, never left
  as a half tab.
- **What gets removed:** only tabs the loader made itself (2 per report kept). A tab you upload by hand is never touched.

## Changing it

- **A query changed:** edit the `.sql` file. Nothing else.
- **A fifth report:** add a line to `reports` in `config.json` and a `.sql` file.
- **A different time:** change `Hour`/`Minute` in `install.sh` and run it again.
- **To stop it:** `launchctl bootout gui/$(id -u)/com.rrb.morningload`
