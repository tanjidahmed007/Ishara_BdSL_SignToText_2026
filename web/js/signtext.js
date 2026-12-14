/* signtext.js — browser port of pipeline/common.py (preprocessing) and the
   CNN + Bi-GRU/LSTM + attention model exported by pipeline/train.py.
   Works in browsers and in Node (for the parity test). */
(function (root) {
  const NP = 49, NPOSE = 7, NH = 21, T = 32, MAX_GAP = 8;
  const LH0 = NPOSE, RH0 = NPOSE + NH;
  const POSE_MIRROR = [0, 2, 1, 4, 3, 6, 5];
  const POSE_IDX = [0, 11, 12, 13, 14, 15, 16];

  /* A frame = {p: Float32Array(98) [x0,y0,x1,y1,...], s: [pose, lh, rh] booleans} */
  function frameFromHolistic(res, w, h) {
    const asp = w / h, p = new Float32Array(NP * 2), s = [false, false, false];
    const put = (o, lms) => { for (let i = 0; i < lms.length; i++) { p[(o + i) * 2] = lms[i].x * asp; p[(o + i) * 2 + 1] = lms[i].y; } };
    // a body Holistic invented around a close-up hand is not used (see bodyOK)
    if (res.poseLandmarks && bodyOK(res, asp)) { put(0, POSE_IDX.map(i => res.poseLandmarks[i])); s[0] = true; }
    if (res.leftHandLandmarks) { put(LH0, res.leftHandLandmarks); s[1] = true; }
    if (res.rightHandLandmarks) { put(RH0, res.rightHandLandmarks); s[2] = true; }
    return { p, s };
  }

  const clone = fr => fr.map(f => ({ p: Float32Array.from(f.p), s: f.s.slice() }));

  function fillGaps(fr, k, o, cnt, maxGap) {
    const n = fr.length, idx = [];
    for (let t = 0; t < n; t++) if (fr[t].s[k]) idx.push(t);
    if (!idx.length) return;
    const src = fr.map(f => f.p.slice(o * 2, (o + cnt) * 2));
    const set = (t, vals) => { fr[t].p.set(vals, o * 2); fr[t].s[k] = true; };
    for (let i = 0; i + 1 < idx.length; i++) {
      const a = idx[i], b = idx[i + 1];
      if (b - a > 1 && b - a <= maxGap + 1)
        for (let t = a + 1; t < b; t++) {
          const w = (t - a) / (b - a), v = new Float32Array(cnt * 2);
          for (let j = 0; j < v.length; j++) v[j] = (1 - w) * src[a][j] + w * src[b][j];
          set(t, v);
        }
    }
    const first = idx[0], last = idx[idx.length - 1];
    for (let t = Math.max(0, first - maxGap); t < first; t++) set(t, src[first]);
    for (let t = last + 1; t < Math.min(n, last + 1 + maxGap); t++) set(t, src[last]);
  }

  function clean(frames) {
    const fr = clone(frames);
    fillGaps(fr, 0, 0, NPOSE, 1e9); fillGaps(fr, 1, LH0, NH, MAX_GAP); fillGaps(fr, 2, RH0, NH, MAX_GAP);
    return fr;
  }

  function median(a) { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }

  function mirror(fr) {
    return fr.map(f => {
      const p = new Float32Array(NP * 2);
      for (let i = 0; i < NPOSE; i++) { p[i * 2] = -f.p[POSE_MIRROR[i] * 2]; p[i * 2 + 1] = f.p[POSE_MIRROR[i] * 2 + 1]; }
      for (let i = 0; i < NH; i++) {
        p[(LH0 + i) * 2] = -f.p[(RH0 + i) * 2]; p[(LH0 + i) * 2 + 1] = f.p[(RH0 + i) * 2 + 1];
        p[(RH0 + i) * 2] = -f.p[(LH0 + i) * 2]; p[(RH0 + i) * 2 + 1] = f.p[(LH0 + i) * 2 + 1];
      }
      return { p, s: [f.s[0], f.s[2], f.s[1]] };
    });
  }

  function normalize(frames) {
    let fr = clone(frames); const n = fr.length;
    let cx = new Float32Array(n), cy = new Float32Array(n), scale = 0;
    const posed = fr.filter(f => f.s[0]);
    if (posed.length) {
      const ws = [];
      let mx = 0, my = 0;
      fr.forEach((f, t) => {
        cx[t] = (f.p[2] + f.p[4]) / 2; cy[t] = (f.p[3] + f.p[5]) / 2;
        if (f.s[0]) { ws.push(Math.hypot(f.p[2] - f.p[4], f.p[3] - f.p[5])); mx += cx[t]; my += cy[t]; }
      });
      mx /= posed.length; my /= posed.length;
      fr.forEach((f, t) => { if (!f.s[0]) { cx[t] = mx; cy[t] = my; } });
      scale = median(ws);
    } else {
      let sx = 0, sy = 0, c = 0;
      fr.forEach(f => [[1, LH0], [2, RH0]].forEach(([k, o]) => { if (f.s[k]) for (let i = 0; i < NH; i++) { sx += f.p[(o + i) * 2]; sy += f.p[(o + i) * 2 + 1]; c++; } }));
      cx.fill(c ? sx / c : 0); cy.fill(c ? sy / c : 0);
    }
    if (!scale || scale < 1e-3) scale = 0.25;
    fr.forEach((f, t) => {
      for (let i = 0; i < NP; i++) { f.p[i * 2] = (f.p[i * 2] - cx[t]) / scale; f.p[i * 2 + 1] = (f.p[i * 2 + 1] - cy[t]) / scale; }
      if (!f.s[1]) f.p.fill(0, LH0 * 2, (LH0 + NH) * 2);
      if (!f.s[2]) f.p.fill(0, RH0 * 2, (RH0 + NH) * 2);
    });
    const energy = (k, o) => {
      const pres = fr.filter(f => f.s[k]);
      if (pres.length < 2) return pres.length;
      let e = 0, px = 0, py = 0;
      pres.forEach((f, j) => {
        let x = 0, y = 0;
        for (let i = 0; i < NH; i++) { x += f.p[(o + i) * 2]; y += f.p[(o + i) * 2 + 1]; }
        x /= NH; y /= NH;
        if (j) e += Math.abs(x - px) + Math.abs(y - py);
        px = x; py = y;
      });
      return pres.length + 20 * e;
    };
    const mirrored = energy(1, LH0) > 1.15 * energy(2, RH0);
    if (mirrored) fr = mirror(fr);
    return { fr, mirrored };
  }

  const rintEven = x => { const r = Math.round(x); return (Math.abs(x % 1) === 0.5 && r % 2) ? r - 1 : r; };

  function resample(fr, tOut = T) {
    const n = fr.length, out = [];
    for (let k = 0; k < tOut; k++) {
      const pos = n === 1 ? 0 : (tOut === 1 ? 0 : k * (n - 1) / (tOut - 1));
      const i0 = Math.floor(pos), i1 = Math.min(i0 + 1, n - 1), w = pos - i0;
      const p = new Float32Array(NP * 2);
      for (let j = 0; j < p.length; j++) p[j] = (1 - w) * fr[i0].p[j] + w * fr[i1].p[j];
      const s = fr[Math.min(n - 1, rintEven(pos))].s.slice();
      if (!s[1]) p.fill(0, LH0 * 2, (LH0 + NH) * 2);
      if (!s[2]) p.fill(0, RH0 * 2, (RH0 + NH) * 2);
      out.push({ p, s });
    }
    return out;
  }

  const FD = NP * 2 + NH * 4 + 2; // 184
  function features(fr) {
    const t = fr.length, X = new Float32Array(t * FD * 2);
    fr.forEach((f, i) => {
      const row = i * FD * 2;
      X.set(f.p, row);
      [[1, LH0], [2, RH0]].forEach(([k, o], hi) => {
        const off = row + NP * 2 + hi * NH * 2;
        if (!f.s[k]) return;
        const wx = f.p[o * 2], wy = f.p[o * 2 + 1];
        let size = 0;
        for (let j = 0; j < NH; j++) size = Math.max(size, Math.hypot(f.p[(o + j) * 2] - wx, f.p[(o + j) * 2 + 1] - wy));
        size += 1e-6;
        for (let j = 0; j < NH; j++) { X[off + j * 2] = (f.p[(o + j) * 2] - wx) / size; X[off + j * 2 + 1] = (f.p[(o + j) * 2 + 1] - wy) / size; }
      });
      X[row + FD - 2] = f.s[1] ? 1 : 0; X[row + FD - 1] = f.s[2] ? 1 : 0;
    });
    for (let i = 0; i < t; i++) {
      const row = i * FD * 2, prev = Math.max(0, i - 1) * FD * 2;
      for (let j = 0; j < FD; j++) X[row + FD + j] = X[row + j] - X[prev + j];
    }
    return X; // (T, 368) row-major
  }

  function prepare(frames) {
    const { fr, mirrored } = normalize(clean(frames));
    return { X: features(resample(fr)), mirrored };
  }

  /* ---------------------------------------------------------- model */
  function b64(s) {
    if (typeof atob === 'function') { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Float32Array(u.buffer); }
    const b = Buffer.from(s, 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  }
  const W = l => l.map(w => b64(w.data));

  function Model(json) {
    this.cfg = json; this.labels = json.labels; this.T = json.T; this.F = json.feat_dim; this.cell = json.cell;
    this.mean = b64(json.mean); this.std = b64(json.std);
    const L = json.layers; this.L = {};
    for (const k of ['c1', 'b1', 'c2', 'b2', 'att', 'd1', 'out']) this.L[k] = { w: W(L[k]), shape: L[k].map(x => x.shape) };
    for (const k of ['r1', 'r2']) this.L[k] = { fw: W(L[k].fw), bw: W(L[k].bw), units: L[k].fw[1].shape[0] };
    this.eps = json.bn_eps || 1e-3;
  }
  Model.prototype.conv = function (x, n, cin, name) {
    const [k, wi, cout] = this.L[name].shape[0], [K, B] = this.L[name].w, pad = (k - 1) >> 1, y = new Float32Array(n * cout);
    for (let t = 0; t < n; t++) {
      const yo = t * cout; y.set(B, yo);
      for (let j = 0; j < k; j++) {
        const ts = t + j - pad; if (ts < 0 || ts >= n) continue;
        for (let c = 0; c < cin; c++) {
          const v = x[ts * cin + c]; if (!v) continue;
          const ko = (j * cin + c) * cout;
          for (let o = 0; o < cout; o++) y[yo + o] += v * K[ko + o];
        }
      }
    }
    return y;
  };
  Model.prototype.bnRelu = function (x, c, name) {
    const [g, b, m, v] = this.L[name].w;
    for (let i = 0; i < x.length; i++) { const j = i % c; const r = g[j] * (x[i] - m[j]) / Math.sqrt(v[j] + this.eps) + b[j]; x[i] = r > 0 ? r : 0; }
    return x;
  };
  const sig = z => 1 / (1 + Math.exp(-z));
  Model.prototype.rnnDir = function (x, n, cin, w, u, reverse) {
    const out = new Float32Array(n * u), h = new Float32Array(u), c = new Float32Array(u);
    const [K, R, B] = w, gru = this.cell === 'gru', G = gru ? 3 : 4;
    const xi = new Float32Array(G * u), hr = new Float32Array(G * u);
    for (let s = 0; s < n; s++) {
      const t = reverse ? n - 1 - s : s;
      if (gru) { xi.set(B.subarray(0, 3 * u)); hr.set(B.subarray(3 * u, 6 * u)); } else { xi.set(B); hr.fill(0); }
      for (let i = 0; i < cin; i++) { const v = x[t * cin + i]; if (!v) continue; const ko = i * G * u; for (let o = 0; o < G * u; o++) xi[o] += v * K[ko + o]; }
      for (let i = 0; i < u; i++) { const v = h[i]; if (!v) continue; const ko = i * G * u; for (let o = 0; o < G * u; o++) hr[o] += v * R[ko + o]; }
      if (gru) {
        for (let j = 0; j < u; j++) {
          const z = sig(xi[j] + hr[j]), r = sig(xi[u + j] + hr[u + j]);
          const hh = Math.tanh(xi[2 * u + j] + r * hr[2 * u + j]);
          h[j] = z * h[j] + (1 - z) * hh;
        }
      } else {
        for (let j = 0; j < u; j++) {
          const ig = sig(xi[j] + hr[j]), fg = sig(xi[u + j] + hr[u + j]);
          const cg = Math.tanh(xi[2 * u + j] + hr[2 * u + j]), og = sig(xi[3 * u + j] + hr[3 * u + j]);
          c[j] = fg * c[j] + ig * cg; h[j] = og * Math.tanh(c[j]);
        }
      }
      out.set(h, t * u);
    }
    return out;
  };
  Model.prototype.bi = function (x, n, cin, name) {
    const l = this.L[name], u = l.units, f = this.rnnDir(x, n, cin, l.fw, u, false), b = this.rnnDir(x, n, cin, l.bw, u, true);
    const y = new Float32Array(n * 2 * u);
    for (let t = 0; t < n; t++) { y.set(f.subarray(t * u, t * u + u), t * 2 * u); y.set(b.subarray(t * u, t * u + u), t * 2 * u + u); }
    return [y, 2 * u];
  };
  Model.prototype.dense = function (x, name, relu) {
    const [K, B] = this.L[name].w, [cin, cout] = this.L[name].shape[0], y = Float32Array.from(B);
    for (let i = 0; i < cin; i++) { const v = x[i]; if (!v) continue; for (let o = 0; o < cout; o++) y[o] += v * K[i * cout + o]; }
    if (relu) for (let o = 0; o < cout; o++) if (y[o] < 0) y[o] = 0;
    return y;
  };
  Model.prototype.predict = function (Xraw) {
    const n = this.T, F = this.F, x = new Float32Array(n * F);
    for (let i = 0; i < x.length; i++) x[i] = (Xraw[i] - this.mean[i % F]) / this.std[i % F];
    const c1 = this.L.c1.shape[0][2];
    let h = this.bnRelu(this.conv(x, n, F, 'c1'), c1, 'b1');
    h = this.bnRelu(this.conv(h, n, c1, 'c2'), this.L.c2.shape[0][2], 'b2');
    let [r1, d1] = this.bi(h, n, this.L.c2.shape[0][2], 'r1');
    let [r2, d2] = this.bi(r1, n, d1, 'r2');
    const [v, bb] = this.L.att.w, sc = new Float32Array(n);
    let mx = -1e9;
    for (let t = 0; t < n; t++) { let s = bb[0]; for (let j = 0; j < d2; j++) s += r2[t * d2 + j] * v[j]; sc[t] = s; mx = Math.max(mx, s); }
    let den = 0; for (let t = 0; t < n; t++) { sc[t] = Math.exp(sc[t] - mx); den += sc[t]; }
    const pooled = new Float32Array(2 * d2);
    for (let t = 0; t < n; t++) for (let j = 0; j < d2; j++) { pooled[j] += r2[t * d2 + j] * sc[t] / den; pooled[d2 + j] += r2[t * d2 + j] / n; }
    const logits = this.dense(this.dense(pooled, 'd1', true), 'out', false);
    let m = -1e9; logits.forEach(z => m = Math.max(m, z));
    let s = 0; const p = logits.map(z => { const e = Math.exp(z - m); s += e; return e; });
    return p.map(e => e / s);
  };

  /* few-shot "teach" classifier: nearest neighbours on the same features */
  function knn(examples, X, k = 3) {
    if (!examples.length) return [];
    const norm = a => { let s = 0; for (const v of a) s += v * v; return Math.sqrt(s) + 1e-9; };
    const nx = norm(X);
    const d = examples.map(e => { let s = 0; for (let i = 0; i < X.length; i++) s += X[i] * e.X[i]; return { label: e.label, sim: s / (nx * (e.n || norm(e.X))) }; })
      .sort((a, b) => b.sim - a.sim).slice(0, k);
    const score = {};
    d.forEach(r => score[r.label] = Math.max(score[r.label] || 0, r.sim));
    return Object.entries(score).map(([label, sim]) => ({ label, p: Math.max(0, sim) })).sort((a, b) => b.p - a.p);
  }

  /* ---------------------------------------------------------- input checks
     Holistic finds hands through the body. Given a close-up of a hand it may
     invent a body (seen in testing: a "nose" on the palm, visibility 1.0), and
     the model's body-relative features would then be garbage. A body counts
     only if the shoulders are a sensible size, the nose is above them and no
     hand is far bigger than the shoulder span. */
  function bodyOK(res, asp) {
    const p = res && res.poseLandmarks;
    if (!p) return false;
    const L = p[11], R = p[12], N = p[0];
    if ((L.visibility ?? 1) < 0.5 || (R.visibility ?? 1) < 0.5) return false;
    const sw = Math.hypot((L.x - R.x) * asp, L.y - R.y), sy = (L.y + R.y) / 2;
    if (sw < 0.08) return false;
    if (!(N.y < sy - 0.25 * sw)) return false;
    if (Math.min(L.x, R.x) < -0.05 || Math.max(L.x, R.x) > 1.05 || sy > 1.05) return false;
    for (const h of [res.leftHandLandmarks, res.rightHandLandmarks]) {
      if (!h) continue;
      const hs = Math.hypot((h[9].x - h[0].x) * asp, h[9].y - h[0].y);
      if (hs / sw > 0.7) return false;
    }
    return true;
  }

  /* hand descriptor for photos, 48 numbers per hand:
     [0]    hand angle (wrist -> middle-finger knuckle, 0 = pointing up)
     [1..5] how far each finger reaches out: tip-to-wrist / knuckle-to-wrist
            (thumb: tip-to-pinky-knuckle / palm width) - changes a lot when one finger bends
     [6..]  the 21 points, rotated upright and scaled by hand size
     A left hand is mirrored so a single hand always compares as the dominant hand. */
  function handShape(lms, asp, mirrorX) {
    const P = lms.map(p => [p.x * asp * (mirrorX ? -1 : 1), p.y]);
    const d = (a, b) => Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]) || 1e-6;
    const v = new Float32Array(48);
    const ang = Math.atan2(P[9][0] - P[0][0], -(P[9][1] - P[0][1]));
    v[0] = ang;
    v[1] = d(4, 17) / d(5, 17);
    [[8, 5], [12, 9], [16, 13], [20, 17]].forEach(([t, m], i) => { v[2 + i] = d(t, 0) / d(m, 0); });
    const c = Math.cos(-ang), sn = Math.sin(-ang);
    let size = 0;
    const R = P.map(([x, y]) => { const dx = x - P[0][0], dy = y - P[0][1]; return [dx * c - dy * sn, dx * sn + dy * c]; });
    R.forEach(([x, y]) => { size = Math.max(size, Math.hypot(x, y)); });
    R.forEach(([x, y], i) => { v[6 + i * 2] = x / (size || 1); v[7 + i * 2] = y / (size || 1); });
    return v;
  }
  function photoVector(res, asp) {
    const L = res.leftHandLandmarks, R = res.rightHandLandmarks;
    if (L && R) { const v = new Float32Array(96); v.set(handShape(R, asp, false)); v.set(handShape(L, asp, true), 48); return { n: 2, v }; }
    if (R) return { n: 1, v: handShape(R, asp, false) };
    if (L) return { n: 1, v: handShape(L, asp, true) };
    return null;
  }
  /* photo distance in "tolerance units": 1.0 = at the edge of a match.
     Every finger must agree (worst finger counts), plus overall shape and hand angle. */
  function photoDist(a, b) {
    let worst = 0;
    for (let h = 0; h < a.length; h += 48) {
      let da = Math.abs(a[h] - b[h]); if (da > Math.PI) da = 2 * Math.PI - da;
      let fe = 0;
      for (let i = 1; i <= 5; i++) fe = Math.max(fe, Math.abs(a[h + i] - b[h + i]) / Math.max(a[h + i], b[h + i], 0.5));
      let sd = 0;
      for (let i = 6; i < 48; i += 2) sd += Math.hypot(a[h + i] - b[h + i], a[h + i + 1] - b[h + i + 1]);
      sd /= 21;
      worst = Math.max(worst, fe / 0.18, sd / 0.12, da / 0.6);
    }
    return worst;
  }
  /* mean distance per landmark (kept for reference) */
  const pointDist = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 2) s += Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1]); return s / (a.length / 2); };
  const rmsDist = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d; } return Math.sqrt(s / a.length); };

  /* nearest-neighbour matcher that can say "unknown": a match must be close
     (distance <= tau) and clearly closer than the next word (ratio <= 0.85).
     tau adapts to how consistent the user's own samples are. */
  function Matcher(samples, dist, defTau, lo, hi) {
    this.s = samples; this.dist = dist;
    const intra = [];
    samples.forEach((a, i) => {
      let best = Infinity;
      samples.forEach((b, j) => { if (i !== j && a.label === b.label && (a.n || 0) === (b.n || 0)) best = Math.min(best, dist(a.v, b.v)); });
      if (best < Infinity) intra.push(best);
    });
    intra.sort((x, y) => x - y);
    const med = intra.length ? intra[intra.length >> 1] : 0;
    this.tau = intra.length ? Math.min(hi, Math.max(lo, 1.8 * med)) : defTau;
  }
  Matcher.prototype.match = function (q, n) {
    const per = {};
    this.s.forEach(e => { if ((e.n || 0) !== (n || 0) || e.v.length !== q.length) return; const d = this.dist(q, e.v); if (!(e.label in per) || d < per[e.label]) per[e.label] = d; });
    const r = Object.entries(per).map(([label, d]) => ({ label, d })).sort((a, b) => a.d - b.d);
    if (!r.length) return { ok: false, reason: 'no-samples', ranked: [] };
    const best = r[0], second = r[1];
    const ranked = r.slice(0, 5).map(x => ({ label: x.label, d: x.d, p: Math.exp(-x.d / this.tau * 0.7) }));
    if (best.d > this.tau) return { ok: false, reason: 'too-far', ranked, tau: this.tau };
    if (second && best.d > 0.85 * second.d) return { ok: false, reason: 'ambiguous', ranked, tau: this.tau };
    return { ok: true, ranked, tau: this.tau };
  };

  /* the trained model's answer is kept only if it is confident and clearly ahead */
  function acceptModel(top, thr, margin) {
    if (!top.length) return false;
    return top[0].p >= thr && top[0].p - (top[1] ? top[1].p : 0) >= margin;
  }

  /* ---------------------------------------------------------- built-in hand signs
     Static handshapes read straight from the 3D landmarks, no training needed:
     numbers 1-10 counted on the fingers (6-10 = an open hand plus the other hand),
     thumbs up / down, OK, "I love you", "call me" and a closed fist.
     Each finger is straight (1), bent (0) or in between (0.5). Any in-between finger
     that matters, or a pattern not in the list, gives null ("not sure"). */
  const HAND_SIGNS = [
    { id: 'H1', bn: 'এক', en: 'One (1)' }, { id: 'H2', bn: 'দুই', en: 'Two (2)' }, { id: 'H3', bn: 'তিন', en: 'Three (3)' },
    { id: 'H4', bn: 'চার', en: 'Four (4)' }, { id: 'H5', bn: 'পাঁচ', en: 'Five (5)' }, { id: 'H6', bn: 'ছয়', en: 'Six (6)' },
    { id: 'H7', bn: 'সাত', en: 'Seven (7)' }, { id: 'H8', bn: 'আট', en: 'Eight (8)' }, { id: 'H9', bn: 'নয়', en: 'Nine (9)' },
    { id: 'H10', bn: 'দশ', en: 'Ten (10)' }, { id: 'HUP', bn: 'ভালো', en: 'Good (thumbs up)' }, { id: 'HDOWN', bn: 'খারাপ', en: 'Bad (thumbs down)' },
    { id: 'HOK', bn: 'ঠিক আছে', en: 'OK' }, { id: 'HILY', bn: 'ভালোবাসি', en: 'I love you' }, { id: 'HCALL', bn: 'ফোন করো', en: 'Call me' },
    { id: 'HFIST', bn: 'মুষ্টি', en: 'Fist (closed hand)' },
  ];
  const P3 = (p, asp) => [p.x * asp, p.y, (p.z || 0) * asp];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const len = v => Math.hypot(v[0], v[1], v[2]) || 1e-9;
  const angAt = (a, b, c) => { const u = sub(a, b), w = sub(c, b); return Math.acos(Math.max(-1, Math.min(1, (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / (len(u) * len(w))))) * 180 / Math.PI; };
  function fingerStates(lms, asp) {
    const P = lms.map(p => P3(p, asp)), D = (i, j) => len(sub(P[i], P[j])), palm = D(0, 9);
    const info = { palm, fingers: [] };
    [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]].forEach(([m, p, d, t]) => {
      const a1 = angAt(P[m], P[p], P[d]), a2 = angAt(P[p], P[d], P[t]), reach = D(0, t) / D(0, p);
      const st = a1 > 150 && a2 > 140 && reach > 1.15 ? 1 : (a1 < 115 || reach < 1.0) ? 0 : 0.5;
      info.fingers.push({ a1: Math.round(a1), a2: Math.round(a2), reach: +reach.toFixed(2), st });
    });
    const out = D(4, 5) / palm, tip9 = D(4, 9) / palm, ta = angAt(P[2], P[3], P[4]);
    const tst = out > 0.65 && ta > 135 ? 1 : (out < 0.5 || tip9 < 0.45) ? 0 : 0.5;
    info.thumb = { out: +out.toFixed(2), tip9: +tip9.toFixed(2), a: Math.round(ta), st: tst };
    info.okRing = D(4, 8) / palm;
    const tv = sub(P[4], P[2]); info.thumbDir = -tv[1] / len(tv);   // +1 = up in the image, -1 = down
    info.states = [tst, ...info.fingers.map(f => f.st)];
    return info;
  }
  function oneHandSign(lms, asp) {
    const f = fingerStates(lms, asp), [T, I, M, R, P] = f.states, k = f.states.join('');
    if (f.okRing < 0.3 && M === 1 && R === 1 && P === 1) return { id: 'HOK', f };
    if (f.states.some(x => x === 0.5)) return { id: null, f };
    const map = { '01000': 'H1', '01100': 'H2', '01110': 'H3', '11100': 'H3', '01111': 'H4', '11111': 'H5', '11001': 'HILY', '10001': 'HCALL', '00000': 'HFIST' };
    if (map[k]) return { id: map[k], f };
    if (k === '10000') return { id: f.thumbDir > 0.6 ? 'HUP' : f.thumbDir < -0.6 ? 'HDOWN' : null, f };
    return { id: null, f };
  }
  /* res: {leftHandLandmarks, rightHandLandmarks}; returns {id, detail} or {id:null}.
     Two hands: 6-10 when one hand shows five and the other 1-5; otherwise both must agree. */
  function handSign(res, asp) {
    const hs = [res.rightHandLandmarks, res.leftHandLandmarks].filter(Boolean).map(l => oneHandSign(l, asp));
    if (!hs.length) return { id: null, detail: [] };
    const detail = hs.map(h => ({ id: h.id, states: h.f.states }));
    if (hs.length === 1) return { id: hs[0].id, detail };
    const num = id => id && /^H([1-5])$/.test(id) ? +id.slice(1) : 0, a = num(hs[0].id), b = num(hs[1].id);
    if (a && b && (a === 5 || b === 5)) return { id: 'H' + (a + b), detail };
    if (hs[0].id && hs[0].id === hs[1].id && !num(hs[0].id)) return { id: hs[0].id, detail };
    return { id: null, detail };
  }

  /* ---------------------------------------------------------- trained hand-sign model (BdSL47)
     Port of pipeline/train_handsign.py: features_from_P + a scikit-learn MLP (ReLU, softmax). */
  function handFeatures(lms, asp) {
    const P = lms.map(p => [p.x * asp - lms[0].x * asp, p.y - lms[0].y, ((p.z || 0) - (lms[0].z || 0)) * asp]);
    let scale = 0; P.forEach(q => { scale = Math.max(scale, Math.hypot(q[0], q[1])); }); scale = scale || 1;
    P.forEach(q => { q[0] /= scale; q[1] /= scale; q[2] /= scale; });
    const d = (i, j) => Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1], P[i][2] - P[j][2]) || 1e-6;
    const f = [];
    P.forEach(q => f.push(q[0], q[1], q[2]));
    f.push(d(4, 17) / d(5, 17));
    [[8, 6], [12, 10], [16, 14], [20, 18]].forEach(([t, p]) => f.push(d(t, 0) / d(p, 0)));
    const T = [4, 8, 12, 16, 20], palm = d(0, 9);
    for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) f.push(d(T[a], T[b]) / palm);
    return Float32Array.from(f);
  }
  function HandModel(json) {
    if (json.format !== 'bdsl-handsign-v1') throw new Error('not a hand-sign model');
    this.json = json; this.classes = json.classes; this.labels = json.labels;
    this.mean = Float32Array.from(json.mean); this.std = Float32Array.from(json.std);
    this.layers = json.layers.map(l => ({ W: Float32Array.from(l.W), b: Float32Array.from(l.b), n: l.shape[0], m: l.shape[1] }));
  }
  HandModel.prototype.predictFeatures = function (f) {
    let x = Float32Array.from(f, (v, i) => (v - this.mean[i]) / this.std[i]);
    this.layers.forEach((L, li) => {
      const y = Float32Array.from(L.b);
      for (let i = 0; i < L.n; i++) { const v = x[i]; if (!v) continue; for (let j = 0; j < L.m; j++) y[j] += v * L.W[i * L.m + j]; }
      if (li < this.layers.length - 1) for (let j = 0; j < L.m; j++) if (y[j] < 0) y[j] = 0;
      x = y;
    });
    let mx = -Infinity; x.forEach(v => { mx = Math.max(mx, v); });
    let s = 0; const p = Array.from(x, v => { const e = Math.exp(v - mx); s += e; return e; });
    return p.map(e => e / s);
  };
  HandModel.prototype.predict = function (lms, asp) { return this.predictFeatures(handFeatures(lms, asp)); };

  root.SignText = { frameFromHolistic, clean, normalize, resample, features, prepare, Model, knn, bodyOK, handShape, photoVector, photoDist, pointDist, rmsDist, Matcher, acceptModel, fingerStates, handSign, HAND_SIGNS, handFeatures, HandModel, T, NP, FEAT: FD * 2 };
})(typeof globalThis !== 'undefined' ? globalThis : this);
