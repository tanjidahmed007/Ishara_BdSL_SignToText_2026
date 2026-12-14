// Built-in hand signs: real photos (palm, V sign) and shapes made by bending the
// fingers of the real 3D palm at their joints. Half-bent fingers must give "not sure".
require('../web/js/signtext.js');
const L = JSON.parse(require('fs').readFileSync(process.argv[2] || __dirname + '/hands_3d_landmarks.json'));
let fails = 0, n = 0;
const check = (name, res, asp, want) => { n++; const got = SignText.handSign(res, asp).id; const ok = got === want; if (!ok) fails++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(34)} -> ${String(got).padEnd(6)} (want ${want})`); };
// real photos
for (const [k, o] of Object.entries(L)) check('photo: ' + k, { rightHandLandmarks: o.hands[0].lm }, o.asp, k.startsWith('palm') ? 'H5' : 'H2');
// 3D bending helpers on the real palm
const base = { lm: L.palm.hands[0].lm, asp: L.palm.asp }, asp = base.asp;
const V = p => [p.x * asp, p.y, p.z * asp], toLm = v => ({ x: v[0] / asp, y: v[1], z: v[2] / asp });
const sub = (a, b) => a.map((x, i) => x - b[i]), add = (a, b) => a.map((x, i) => x + b[i]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a); return a.map(x => x / l); };
const rotAbout = (p, o, k, t) => { const v = sub(p, o), c = Math.cos(t), s = Math.sin(t), d = k[0] * v[0] + k[1] * v[1] + k[2] * v[2], x = cross(k, v);
  return add(o, v.map((vi, i) => vi * c + x[i] * s + k[i] * d * (1 - c))); };
function shape(bends, thumb, rotDeg) {
  const P = base.lm.map(V), normal = norm(cross(sub(P[5], P[0]), sub(P[17], P[0])));
  const F = { I: [5, 6, 7, 8], M: [9, 10, 11, 12], R: [13, 14, 15, 16], P: [17, 18, 19, 20] };
  for (const [f, deg] of Object.entries(bends)) {
    const ch = F[f], t = deg * Math.PI / 180;
    for (let j = 0; j < 3; j++) {
      const o = P[ch[j]], dir = norm(sub(P[ch[j + 1]], o));
      let k = norm(cross(dir, normal));
      const test = rotAbout(P[ch[3]], o, k, t), keep = rotAbout(P[ch[3]], o, k, -t);
      if (Math.hypot(...sub(test, P[0])) > Math.hypot(...sub(keep, P[0]))) k = k.map(x => -x);   // bend toward the palm
      for (let q = j + 1; q < 4; q++) P[ch[q]] = rotAbout(P[ch[q]], o, k, t);
    }
  }
  if (thumb === 'fold') { const tgt = add(P[9], sub(P[13], P[9]).map(x => x * 0.3)); [[2, .4], [3, .75], [4, 1]].forEach(([i, w]) => { P[i] = add(P[i], sub(tgt, P[i]).map(x => x * w)); }); }
  if (thumb === 'ok') { P[8] = add(P[4], [0.01, 0.005, 0]); P[7] = add(P[6], sub(P[8], P[6]).map(x => x * 0.55)); }
  let lm = P.map(toLm);
  if (rotDeg) { const c = Math.cos(rotDeg * Math.PI / 180), s = Math.sin(rotDeg * Math.PI / 180), w = lm[0];
    lm = lm.map(p => { const dx = (p.x - w.x) * asp, dy = p.y - w.y; return { x: w.x + (dx * c - dy * s) / asp, y: w.y + dx * s + dy * c, z: p.z }; }); }
  return lm;
}
const full = 80;
const cases = [
  ['fist', { I: full, M: full, R: full, P: full }, 'fold', 0, 'HFIST'],
  ['one (index up)', { M: full, R: full, P: full }, 'fold', 0, 'H1'],
  ['two (V)', { R: full, P: full }, 'fold', 0, 'H2'],
  ['three', { P: full }, 'fold', 0, 'H3'],
  ['four', {}, 'fold', 0, 'H4'],
  ['five (open)', {}, null, 0, 'H5'],
  ['I love you', { M: full, R: full }, null, 0, 'HILY'],
  ['call me', { I: full, M: full, R: full }, null, 0, 'HCALL'],
  ['OK', {}, 'ok', 0, 'HOK'],
  ['thumbs up (hand turned)', { I: full, M: full, R: full, P: full }, null, 60, 'HUP'],
  ['thumbs down (hand turned)', { I: full, M: full, R: full, P: full }, null, -120, 'HDOWN'],
  ['two, tilted 20 deg', { R: full, P: full }, 'fold', 20, 'H2'],
  ['fist, tilted -25 deg', { I: full, M: full, R: full, P: full }, 'fold', -25, 'HFIST'],
  ['half-bent all fingers', { I: 30, M: 30, R: 30, P: 30 }, null, 0, null],
  ['index half-bent', { I: 30, M: full, R: full, P: full }, 'fold', 0, null],
  ['middle + ring only (no sign)', { I: full, P: full }, 'fold', 0, null],
];
for (const [name, b, t, r, want] of cases) check('bent: ' + name, { rightHandLandmarks: shape(b, t, r) }, asp, want);
// two hands
check('two hands: five + two = 7', { rightHandLandmarks: base.lm, leftHandLandmarks: shape({ R: full, P: full }, 'fold', 0) }, asp, 'H7');
check('two hands: five + five = 10', { rightHandLandmarks: base.lm, leftHandLandmarks: base.lm }, asp, 'H10');
check('two hands: five + fist (no sign)', { rightHandLandmarks: base.lm, leftHandLandmarks: shape({ I: full, M: full, R: full, P: full }, 'fold', 0) }, asp, null);
console.log(fails ? `${fails} of ${n} FAILED` : `all ${n} passed`); process.exit(fails ? 1 : 0);
