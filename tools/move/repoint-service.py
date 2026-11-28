#!/usr/bin/env python3
"""Point every page at the Service Questionnaire's new /exec after the move to the Workspace (28 November 2026).

    python3 tools/move/repoint-service.py <new /exec URL>           change the pages
    python3 tools/move/repoint-service.py <new /exec URL> --check   only report

The Service Questionnaire project moves from the personal account to support002@rickyrampersadbranch.com
(apps-script/ServiceMove.gs, SERVICE-MOVE.md). A copied project answers at a new address, and about 36 pages and two
builders hold the old one: the reviews, donthaveanagent.com, the orphan board and walls, the quote forms, careers and
hiring, the strategic meeting. This swaps the old address for the new one in every file that holds it, except:

  - tests/ and apps-script/, which hold it on purpose (a guard, a check);
  - tools/move/repoint-group.py, which holds it to know which pages are NOT the group's;
  - this file.

A page that still sends gcm.* to the old address is reported and not changed: the group side has its own address since
26 November, and such a page should have been moved then. The old address keeps forwarding every call to the new one
(serviceMoveForward), so a page missed here still works; this is so that none needs to.
"""
import re, subprocess, sys

OLD_ID = 'AKfycbxdW5mVcK6DZbq4qnCj1l1cJvjsTYWZ9UMH91H6yC_NrElNYpGd1vRyJH1W_1mcu61woQ'
OLD = 'https://script.google.com/macros/s/' + OLD_ID + '/exec'
# The deployment ID is what is swapped, not the whole address: tools/forms/build-forms.py writes it split across two lines.
EXEC = re.compile(r'^https://script\.google\.com/macros/s/[A-Za-z0-9_-]{20,}/exec$')
KEEP = ('tools/move/repoint-group.py', 'tools/move/repoint-service.py')
GROUP = 'AKfycbyITAN6ag-eh8ahB1TZOMTcRHT6JeMMxoBja6Btm7VgXTemWjyLDsNFmo80GVnTq9Vc'


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    check = '--check' in sys.argv
    if len(args) != 1 or not EXEC.match(args[0]) or args[0] == OLD or GROUP in args[0]:
        sys.exit(__doc__)
    new = args[0]
    new_id = new.split('/s/')[1].split('/')[0]
    files = subprocess.run(['git', 'grep', '-l', '-F', OLD_ID], capture_output=True, text=True).stdout.split('\n')
    changed = bad = total = 0
    for f in sorted(x for x in files if x):
        if f in KEEP or f.startswith(('tests/', 'apps-script/')):
            continue
        text = open(f, encoding='utf-8').read()
        n = text.count(OLD_ID)
        if re.search(r"""['"=]gcm\.[a-zA-Z]""", text) and not re.search(r'templates/|tools/', f):
            print('REFUSED  %s sends gcm.* as well: the group side has its own address, change it by hand' % f)
            bad += 1
            continue
        print('%4d  %s' % (n, f))
        total += n
        changed += 1
        if not check:
            open(f, 'w', encoding='utf-8').write(text.replace(OLD_ID, new_id))
    print('%s - %d file(s), %d address(es)%s' % ('checked only' if check else 'done', changed, total,
                                                 ', problems: %d' % bad if bad else ', no problems'))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
