require('../web/js/signtext.js');
const fs = require('fs');
const cases = JSON.parse(fs.readFileSync(process.argv[2]));
const model = new SignText.Model(JSON.parse(fs.readFileSync(process.argv[3])));
let worstX = 0, worstP = 0, agree = 0;
for (const c of cases) {
  const frames = c.pts.map((p, i) => ({ p: Float32Array.from(p), s: c.pres[i].slice() }));
  const { X } = SignText.prepare(frames);
  for (let i = 0; i < X.length; i++) worstX = Math.max(worstX, Math.abs(X[i] - c.X[i]));
  const p = model.predict(c.X);
  for (let i = 0; i < p.length; i++) worstP = Math.max(worstP, Math.abs(p[i] - c.p[i]));
  const am = a => a.indexOf(Math.max(...a));
  if (am([...model.predict(X)]) === am(c.p)) agree++;
}
console.log(`features max|diff| ${worstX.toExponential(2)}  probs max|diff| ${worstP.toExponential(2)}  top-1 agree ${agree}/${cases.length}`);
