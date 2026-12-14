// Checks the photo matcher on real landmarks from the test photo:
// variants of the same palm must match, other handshapes must be rejected.
require('../web/js/signtext.js');
const L = JSON.parse(require('fs').readFileSync(process.argv[2]));
const vec = (o, mirror) => SignText.handShape(o.lm, o.asp, mirror);
const isLeft = o => o.label === 'Right';          // Hands labels assume a mirrored selfie
const base = L.palm, v0 = vec(base, isLeft(base));
const M = new SignText.Matcher([{ label: 'W20', n: 1, v: v0 }], SignText.photoDist, 1, 1, 1);
let fails = 0;
const check = (name, v, expectOk) => { const m = M.match(v, 1); const good = m.ok === expectOk; if (!good) fails++;
  console.log(`${good ? 'PASS' : 'FAIL'}  ${name.padEnd(26)} dist ${m.ranked[0].d.toFixed(3)} (tau ${M.tau})  ${m.ok ? 'matched মা' : 'rejected: ' + m.reason}`); };
for (const k of Object.keys(L)) if (k !== 'palm') check('same palm: ' + k, vec(L[k], isLeft(L[k])), true);
// other handshapes made from the real palm by bending fingers toward the palm
const bend = (fingers, amount) => {
  const lm = base.lm.map(p => ({ ...p })), w = lm[0];
  const F = { thumb: [1, 2, 3, 4], index: [5, 6, 7, 8], middle: [9, 10, 11, 12], ring: [13, 14, 15, 16], pinky: [17, 18, 19, 20] };
  fingers.forEach(f => { const [m, a, b2, t] = F[f]; [[a, .35], [b2, .7], [t, 1]].forEach(([i, k]) => {
    const tx = lm[m].x + (w.x - lm[m].x) * 0.35, ty = lm[m].y + (w.y - lm[m].y) * 0.35;      // fold toward the palm centre
    lm[i] = { x: lm[i].x + (tx - lm[i].x) * k * amount, y: lm[i].y + (ty - lm[i].y) * k * amount }; }); });
  return { ...base, lm };
};
const shapes = { 'fist': ['thumb', 'index', 'middle', 'ring', 'pinky'], 'point (index up)': ['thumb', 'middle', 'ring', 'pinky'],
  'V sign': ['thumb', 'ring', 'pinky'], 'thumb only': ['index', 'middle', 'ring', 'pinky'], 'three fingers': ['ring', 'pinky'], 'pinky down': ['pinky'], 'thumb folded': ['thumb'] };
for (const [n, f] of Object.entries(shapes)) check('other shape: ' + n, vec(bend(f, 1), isLeft(base)), false);
check('half-curled hand', vec(bend(['index', 'middle', 'ring', 'pinky'], 0.5), isLeft(base)), false);
// two taught words: palm = মা (W20), V sign = চা (W45)
const vV = vec(bend(['thumb', 'ring', 'pinky'], 1), isLeft(base));
const M2 = new SignText.Matcher([{ label: 'W20', n: 1, v: v0 }, { label: 'W45', n: 1, v: vV }], SignText.photoDist, 1, 1, 1);
const two = (name, v, want) => { const m = M2.match(v, 1); const got = m.ok ? m.ranked[0].label : 'rejected'; const good = got === want; if (!good) fails++; console.log(`${good ? 'PASS' : 'FAIL'}  two words: ${name.padEnd(15)} -> ${got}`); };
two('palm_rot12', vec(L.palm_rot12, isLeft(L.palm_rot12)), 'W20');
two('V sign', vV, 'W45');
two('fist', vec(bend(shapes.fist, 1), isLeft(base)), 'rejected');
// body check: the body Holistic invented around the close-up palm vs a normal upper-body pose
const P = (pts) => { const a = Array.from({ length: 33 }, () => ({ x: .5, y: .5, visibility: 1 })); Object.entries(pts).forEach(([i, [x, y]]) => a[i] = { x, y, visibility: 1 }); return a; };
const fake = { poseLandmarks: P({ 0: [.36, .64], 11: [.39, .64], 12: [.30, .62], 15: [.38, .50], 16: [.34, .45] }), leftHandLandmarks: base.lm };
const real = { poseLandmarks: P({ 0: [.5, .30], 11: [.62, .55], 12: [.38, .55], 15: [.66, .40], 16: [.34, .42] }),
  rightHandLandmarks: base.lm.map(p => ({ x: .34 + (p.x - base.lm[0].x) * .25, y: .42 + (p.y - base.lm[0].y) * .25 })) };
[['invented body around a close-up hand', fake, false], ['normal head-and-shoulders pose', real, true]].forEach(([n, r, want]) => {
  const got = SignText.bodyOK(r, 4 / 3), good = got === want; if (!good) fails++; console.log(`${good ? 'PASS' : 'FAIL'}  bodyOK: ${n} -> ${got}`); });
console.log(fails ? `${fails} FAILED` : 'all passed');
process.exit(fails ? 1 : 0);
