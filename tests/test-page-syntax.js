// Every inline script on the pages people open every day must parse. A single bad line (27 Nov 2026: a comment
// swallowed ".then(function (m) {") leaves My workday on "Opening your day…" for everyone, with no error shown.
const fs = require('fs'), vm = require('vm');
const pages = ['myworkday/index.html', 'rroperations/index.html', 'orphan-transition/assign.html', 'premium-due/index.html'];
let bad = 0;
for (const p of pages) {
  if (!fs.existsSync(p)) continue;
  const s = fs.readFileSync(p, 'utf8'), re = /<script(?![^>]*\bsrc=)(?![^>]*type="(?:application\/ld\+json|module)")[^>]*>([\s\S]*?)<\/script>/g;
  let m, i = 0;
  while ((m = re.exec(s))) { i++; try { new vm.Script(m[1], { filename: p + '#' + i }); } catch (e) { bad++; console.log('  FAIL  ' + p + ' script ' + i + ': ' + e.message); } }
  console.log('  PASS  ' + p + ' (' + i + ' inline scripts)');
}
console.log(bad ? '\n' + bad + ' failing' : '\nall green'); process.exit(bad ? 1 : 0);
