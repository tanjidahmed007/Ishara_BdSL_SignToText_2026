// JS hand-sign features + model vs Python (tests/handsign_parity.py output)
require('../web/js/signtext.js');
const fs = require('fs');
const cases = JSON.parse(fs.readFileSync(process.argv[2])), M = new SignText.HandModel(JSON.parse(fs.readFileSync(process.argv[3])));
let wf = 0, wp = 0, agree = 0;
for (const c of cases) {
  const f = SignText.handFeatures(c.lm, c.asp); f.forEach((v, i) => { wf = Math.max(wf, Math.abs(v - c.f[i])); });
  const p = M.predict(c.lm, c.asp); p.forEach((v, i) => { wp = Math.max(wp, Math.abs(v - c.p[i])); });
  if (p.indexOf(Math.max(...p)) === c.p.indexOf(Math.max(...c.p))) agree++;
}
console.log(`hand-sign features max|diff| ${wf.toExponential(2)}  probs max|diff| ${wp.toExponential(2)}  top-1 agree ${agree}/${cases.length}`);
process.exit(wf < 1e-4 && wp < 1e-4 && agree === cases.length ? 0 : 1);
