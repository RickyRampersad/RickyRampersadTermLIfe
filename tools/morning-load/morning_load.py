#!/usr/bin/env python3
"""The branch's morning load: Snowflake's four reports, straight into the Branch Portfolio Google Sheet.

Ricky, 11 Dec 2026: "on mornings I have to log in Snowflake and update the SQL and download all 4 — the pendings, branch
portfolio, opportunity and clawbacks — from my desktop and upload onto the Google Sheet."

This runs on the branch manager's Mac at 6:30 each weekday (launchd, see install.sh):

  1. Signs in to Snowflake as Ricky, the way he signs in now. With the Guardian/Microsoft sign-in ("externalbrowser") a
     browser tab opens and, when the Mac is already signed in to Microsoft, closes on its own.
  2. Runs each saved query in queries/ (the SQL is kept on the Mac, never in this public repository).
  3. Sends each result to the Morning Loader (apps-script/MorningLoader.gs), which writes it as a new dated tab,
     "Branch Pendings 11.12.2026", the way every reader of the workbook expects.
  4. Checks the data itself: if the newest date inside a report is older than the config allows, Ricky is e-mailed that
     Snowflake has not refreshed, instead of the branch reading "no movement" off a stale report.

Nothing here holds a password. config.json (on the Mac only) holds the Snowflake account and user, the loader address and
its key. A Snowflake password, if one is used at all, is read from the macOS Keychain.

  python3 morning_load.py                 the morning run
  python3 morning_load.py --dry-run       run the queries and save CSVs in out/, upload nothing
  python3 morning_load.py --only pendings one report
  python3 morning_load.py --test-loader   send a 3-row invented table to a "Loader Test" tab, no Snowflake at all
"""
import argparse
import csv
import datetime as dt
import decimal
import json
import os
import pathlib
import subprocess
import sys
import time

HERE = pathlib.Path(__file__).resolve().parent
CHUNK = 3000            # rows per call to the loader; a 36,000-row portfolio is 12 calls
TRIES = 4
TZ_OFFSET = dt.timedelta(hours=-4)   # Trinidad, no daylight saving


def today_tt():
    return (dt.datetime.now(dt.timezone.utc) + TZ_OFFSET).date()


def log(msg):
    stamp = (dt.datetime.now(dt.timezone.utc) + TZ_OFFSET).strftime('%Y-%m-%d %H:%M:%S')
    print(f'{stamp}  {msg}', flush=True)


def load_config(path):
    with open(path) as f:
        cfg = json.load(f)
    for k in ('snowflake', 'loader', 'reports'):
        if k not in cfg:
            sys.exit(f'config.json has no "{k}" section. Copy config.example.json and fill it in.')
    return cfg


# ───────── Snowflake ─────────
def keychain_password(service, account):
    try:
        return subprocess.check_output(['security', 'find-generic-password', '-s', service, '-a', account, '-w'],
                                       text=True).strip()
    except Exception:
        sys.exit(f'No Snowflake password in the Keychain under "{service}". See README: Step 3.')


def connect(sf):
    import snowflake.connector
    kw = dict(account=sf['account'], user=sf['user'], login_timeout=int(sf.get('login_timeout', 600)),
              client_session_keep_alive=False)
    for k in ('warehouse', 'role', 'database', 'schema'):
        if sf.get(k):
            kw[k] = sf[k]
    auth = sf.get('authenticator', 'externalbrowser')
    if auth == 'externalbrowser':
        kw['authenticator'] = 'externalbrowser'
        kw['client_store_temporary_credential'] = True   # reuse the sign-in for hours where Guardian's account allows it
    elif auth == 'snowflake':
        kw['password'] = keychain_password(sf.get('keychain_service', 'rrb-snowflake'), sf['user'])
    else:
        kw['authenticator'] = auth
    return snowflake.connector.connect(**kw)


def cell(v):
    """One value as the loader should receive it: what a CSV download would have held."""
    if v is None:
        return ''
    if isinstance(v, dt.datetime):
        return v.strftime('%Y-%m-%d %H:%M:%S') if (v.hour or v.minute or v.second) else v.strftime('%Y-%m-%d')
    if isinstance(v, dt.date):
        return v.strftime('%Y-%m-%d')
    if isinstance(v, decimal.Decimal):
        return int(v) if v == v.to_integral_value() and abs(v) < 10 ** 15 else float(v)
    if isinstance(v, (int, float, bool)):
        return v
    s = str(v)
    return "'" + s if s[:1] in '=+-@' and not _numberish(s) else s   # never let text become a formula


def _numberish(s):
    try:
        float(s)
        return True
    except ValueError:
        return False


def run_query(con, sql_path):
    sql = pathlib.Path(sql_path).read_text()
    cursors = con.execute_string(sql, remove_comments=True)
    cur = [c for c in cursors if c.description][-1]   # the last statement that returns rows
    head = [d[0] for d in cur.description]
    rows = [[cell(v) for v in r] for r in cur.fetchall()]
    return head, rows


def newest_date(head, rows, column):
    if not column or column not in head:
        return None
    i, best = head.index(column), None
    for r in rows:
        v = r[i]
        if isinstance(v, str) and len(v) >= 10:
            try:
                d = dt.date.fromisoformat(v[:10])
            except ValueError:
                continue
            if d <= today_tt() and (best is None or d > best):
                best = d
    return best


# ───────── the loader ─────────
def post(url, body):
    import requests
    last = None
    for attempt in range(TRIES):
        try:
            # Apps Script answers a POST with a redirect; following it as a GET is what browsers do and what it expects.
            r = requests.post(url, data=json.dumps(body, ensure_ascii=False).encode('utf-8'),
                              headers={'Content-Type': 'text/plain;charset=utf-8'}, timeout=300)
            out = r.json()
            if out.get('ok'):
                return out
            last = out.get('error') or str(out)
            if 'Not allowed' in last or 'limit' in last:
                break
        except Exception as e:   # network, a 5xx, a page that is not JSON
            last = str(e)
        time.sleep(5 * (attempt + 1))
    raise RuntimeError(last)


def send(loader, prefix, day, head, rows):
    url, key = loader['url'], loader['key']
    b = post(url, dict(key=key, action='begin', prefix=prefix, day=day, header=head, rows=len(rows)))
    stage = b['stage']
    for at in range(0, len(rows), CHUNK):
        post(url, dict(key=key, action='rows', stage=stage, at=at, rows=rows[at:at + CHUNK]))
    return post(url, dict(key=key, action='end', prefix=prefix, day=day, rows=len(rows)))


# ───────── the run ─────────
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--config', default=str(HERE / 'config.json'))
    ap.add_argument('--dry-run', action='store_true', help='run the queries, save CSVs in out/, upload nothing')
    ap.add_argument('--only', help='the name of one report in config.json')
    ap.add_argument('--test-loader', action='store_true', help='send an invented 3-row table, no Snowflake')
    a = ap.parse_args()
    cfg = load_config(a.config)
    day = today_tt()
    label = f'{day.day}.{day.month}.{day.year}'   # 11.12.2026, as the branch names its tabs

    if a.test_loader:
        out = send(cfg['loader'], 'Loader Test', label, ['POLICY', 'CLIENT', 'DAYS'],
                   [['9999990001', 'Test Client One', 12], ['9999990002', 'Test Client Two', 45], ['9999990003', 'Test Client Three', 90]])
        log(f'Loader test: {out}. Delete the "Loader Test {label}" tab when you have seen it.')
        return

    if day.weekday() >= 5 and not cfg.get('weekends'):
        log('Weekend: nothing to load.')
        return

    reports = [r for r in cfg['reports'] if not a.only or r['name'] == a.only]
    if not reports:
        sys.exit(f'No report called {a.only} in config.json.')
    for r in reports:
        p = HERE / r['sql']
        if not p.exists():
            sys.exit(f'The query file {p} is missing. Paste the SQL from Snowsight into it (README: Step 2).')

    results, sign_in_error = [], None
    try:
        log('Signing in to Snowflake...')
        con = connect(cfg['snowflake'])
    except Exception as e:
        sign_in_error = f'Snowflake sign-in did not complete: {e}'
        log(sign_in_error)
        con = None

    if con:
        try:
            for r in reports:
                res = dict(name=r['name'], ok=False)
                try:
                    log(f'{r["name"]}: running {r["sql"]}')
                    head, rows = run_query(con, HERE / r['sql'])
                    res.update(rows=len(rows), columns=len(head))
                    asof = newest_date(head, rows, r.get('date_column'))
                    if asof:
                        res['asOf'] = asof.isoformat()
                        res['daysOld'] = (day - asof).days
                        res['stale'] = res['daysOld'] > int(r.get('max_days_old', 3))
                    if len(rows) < int(r.get('min_rows', 1)):
                        raise RuntimeError(f'only {len(rows)} rows came back; expected at least {r.get("min_rows", 1)}')
                    if a.dry_run:
                        out = HERE / 'out'
                        out.mkdir(exist_ok=True)
                        with open(out / f'{r["name"]}-{day.isoformat()}.csv', 'w', newline='') as f:
                            w = csv.writer(f)
                            w.writerow(head)
                            w.writerows(rows)
                        res.update(ok=True, tab='(dry run, not uploaded)')
                    else:
                        out = send(cfg['loader'], r['prefix'], label, head, rows)
                        res.update(ok=True, tab=out['tab'], note=('replaced an earlier load today; ' if out.get('replaced') else '') +
                                   (('removed ' + ', '.join(out['removed'])) if out.get('removed') else ''))
                    log(f'{r["name"]}: {res.get("tab")} · {len(rows)} rows' + (f' · data as of {res["asOf"]}' if res.get('asOf') else '') +
                        (' · OLD' if res.get('stale') else ''))
                except Exception as e:
                    res['note'] = str(e)[:300]
                    log(f'{r["name"]}: FAILED · {res["note"]}')
                results.append(res)
        finally:
            con.close()

    if not a.dry_run:
        try:
            post(cfg['loader']['url'], dict(key=cfg['loader']['key'], action='finish', reports=results, error=sign_in_error))
        except Exception as e:
            log(f'Could not write the log tab: {e}')
    failed = sign_in_error or any(not r['ok'] for r in results)
    log('Done.' if not failed else 'Done, with problems (see above).')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
