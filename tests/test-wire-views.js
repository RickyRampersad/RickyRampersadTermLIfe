// tools/wire-views.py reads every beacon, in either quote, and changes nothing else (2 Dec 2026).
// meetingflow/ wrote its beacon as var u="RRB_VIEWS_URL"; the tool read only a single-quoted value,
// so it neither counted the page nor reported it un-wired. Run: node tests/test-wire-views.js
const fs = require('fs'), os = require('os'), path = require('path');
const { spawnSync } = require('child_process');

let fails = 0;
const ok = (l, c) => { console.log((c ? '  PASS  ' : '  FAIL  ') + l); if (!c) fails++; };

const REPO = path.join(__dirname, '..');
const TOOL = path.join(REPO, 'tools', 'wire-views.py');
const LIVE = 'https://script.google.com/macros/s/AKfycbTESTtestTESTtestTESTtestTESTtest_0123456789/exec';
const FORM = 'https://script.google.com/macros/s/AKfycbFORMformFORMformFORMformFORMform_0123456789/exec';

// A made-up site with the tool copied into it, since the tool works on its own parent folder.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wire-views-'));
const put = (rel, text) => { const f = path.join(dir, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
const get = rel => fs.readFileSync(path.join(dir, rel), 'utf8');
const run = arg => { const r = spawnSync('python3', [path.join(dir, 'tools', 'wire-views.py'), arg], { encoding: 'utf8' }); return { code: r.status, out: r.stdout + r.stderr }; };

put('tools/wire-views.py', fs.readFileSync(TOOL, 'utf8'));

const PAGES = {
  // the house beacon, on a page with a form backend of its own
  'single/index.html':
    `<html><body><script>var API_URL='${FORM}';var u='${FORM}';</script>\n` +
    `<!-- rrb-views -->\n<script>\n(function(){var u='RRB_VIEWS_URL';if(u.indexOf('http')!==0)return;try{\n` +
    `(new Image()).src=u+'?p='+encodeURIComponent(location.pathname);\n}catch(e){}})();\n</script>\n</body></html>\n`,
  // meetingflow's shape: double quotes
  'double/index.html':
    `<html><body>\n<!-- rrb-views -->\n<script>\n(function(){try{var u="RRB_VIEWS_URL";if(u.indexOf("http")!==0)return;\n` +
    `var i=new Image();i.src=u+"?p="+encodeURIComponent(location.pathname);}catch(e){}})();\n</script>\n</body></html>\n`,
  // a marker whose script has no var u, with another script's var u below it
  'unread/index.html':
    `<html><body>\n<!-- rrb-views -->\n<script>\n(function(){let u=window.VIEWS;})();\n</script>\n` +
    `<script>var u='${FORM}';</script>\n</body></html>\n`,
  // an Apps Script template with a bare marker, and a redirect stub with none
  'apps-script/Tpl.html': `<html><body>\n<!-- rrb-views -->\n</body></html>\n`,
  'stub/index.html': `<html><head><meta http-equiv="refresh" content="0; url=/x/"></head></html>\n`
};
Object.keys(PAGES).forEach(rel => put(rel, PAGES[rel]));
const untouched = () => Object.keys(PAGES).every(rel => get(rel) === PAGES[rel]);
const linesChanged = rel => { const a = PAGES[rel].split('\n'), b = get(rel).split('\n'); return a.length === b.length ? a.filter((l, i) => l !== b[i]).length : -1; };

let r = run('--check');
ok('check: both beacons are counted, the double-quoted one too', /pages carrying a beacon: 2\b/.test(r.out));
ok('check: both read as the placeholder', /\b2\s+placeholder \(inert\)/.test(r.out));
ok('check: a marker with no readable beacon is named', /marker with no beacon this script can read: 1\b/.test(r.out) && r.out.includes('unread/index.html'));
ok('check: an Apps Script template with a bare marker is not', !r.out.includes('Tpl.html'));
ok('check: changes nothing', untouched());

r = run('https://example.com/collect');
ok('an address that is not an Apps Script /exec is refused', r.code === 1 && /refused/.test(r.out) && untouched());

r = run(LIVE);
ok('wire: two pages rewritten', /rewritten: 2\b/.test(r.out));
ok('wire: the single-quoted beacon holds the address', get('single/index.html').includes(`(function(){var u='${LIVE}';`));
ok('wire: the double-quoted beacon holds it, in its own quotes', get('double/index.html').includes(`var u="${LIVE}";`));
ok('wire: one line changed on each page', linesChanged('single/index.html') === 1 && linesChanged('double/index.html') === 1);
ok("wire: the page's own backend address is left alone", get('single/index.html').includes(`var API_URL='${FORM}';var u='${FORM}';`));
ok('wire: a var u below an unreadable beacon is never taken for it', get('unread/index.html') === PAGES['unread/index.html']);
ok('wire: the template and the stub are untouched', get('apps-script/Tpl.html') === PAGES['apps-script/Tpl.html'] && get('stub/index.html') === PAGES['stub/index.html']);

r = run('--check');
ok('check after wiring: no placeholder left', !/placeholder/.test(r.out) && new RegExp('\\b2\\s+' + LIVE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(r.out));

r = run('--unwire');
ok('unwire: every page is back as it was, byte for byte', untouched());

fs.rmSync(dir, { recursive: true, force: true });

// The site itself: every beacon readable, every one wired, all to one address.
const site = spawnSync('python3', [TOOL, '--check'], { encoding: 'utf8' });
const out = site.stdout + site.stderr;
const addresses = (out.match(/^\s*\d+\s+https:\S+$/gm) || []).length;
ok('the site: no page carries a marker the tool cannot read', !/marker with no beacon/.test(out));
ok('the site: no page is on the placeholder (run tools/wire-views.py with the live /exec)', !/placeholder/.test(out));
ok('the site: every beacon points at one address', addresses === 1);

console.log(fails ? fails + ' FAILED' : 'all green'); process.exit(fails ? 1 : 0);
