"""Smoke-test data in the BdSL47 CSV layout, made from a real 3D hand (tests/hands_3d_landmarks.json)
bent at its joints into 13 shapes, for 6 simulated signers. Checks that train_handsign.py and the
website run end to end. It is NOT real BdSL data: the shape-to-label pairs are arbitrary.

python tests/make_handsign_synthetic.py --out work/handsign_synth
"""
import argparse, csv, json, os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
F = {"I": [5, 6, 7, 8], "M": [9, 10, 11, 12], "R": [13, 14, 15, 16], "P": [17, 18, 19, 20]}
FULL = 80
# label -> (finger bends in degrees, thumb)
SHAPES = {37: ({"I": FULL, "M": FULL, "R": FULL, "P": FULL}, "fold"), 38: ({"M": FULL, "R": FULL, "P": FULL}, "fold"),
          39: ({"R": FULL, "P": FULL}, "fold"), 40: ({"P": FULL}, "fold"), 41: ({}, "fold"), 42: ({}, None),
          43: ({"M": FULL, "R": FULL}, None), 44: ({"I": FULL, "M": FULL, "R": FULL}, None), 45: ({"I": FULL, "P": FULL}, "fold"),
          46: ({"I": 45, "M": 45, "R": 45, "P": 45}, None), 0: ({"I": FULL, "M": FULL, "R": FULL, "P": FULL}, None),
          14: ({"M": FULL, "R": FULL, "P": FULL}, None), 26: ({}, "ok")}


def rot_about(p, o, k, t):
    v = p - o; c, s = np.cos(t), np.sin(t)
    return o + v * c + np.cross(k, v) * s + k * np.dot(k, v) * (1 - c)


def shape(base, bends, thumb, rng, style):
    P = base.copy()
    for f, ch in F.items():                                   # signer's own finger lengths
        for q in range(1, 4):
            P[ch[q]] = P[ch[q - 1]] + (P[ch[q]] - P[ch[q - 1]]) * style["len"][f]
    normal = np.cross(P[5] - P[0], P[17] - P[0]); normal /= np.linalg.norm(normal)
    for f, deg in bends.items():
        ch, t = F[f], np.deg2rad(deg + rng.normal(0, 6) + style["curl"])
        for j in range(3):
            o = P[ch[j]]; d = P[ch[j + 1]] - o; d /= np.linalg.norm(d)
            k = np.cross(d, normal); k /= np.linalg.norm(k)
            if np.linalg.norm(rot_about(P[ch[3]], o, k, t) - P[0]) > np.linalg.norm(rot_about(P[ch[3]], o, -k, t) - P[0]): k = -k
            for q in range(j + 1, 4): P[ch[q]] = rot_about(P[ch[q]], o, k, t)
    if thumb == "fold":
        tgt = P[9] + (P[13] - P[9]) * 0.3
        for i, w in ((2, .4), (3, .75), (4, 1)): P[i] = P[i] + (tgt - P[i]) * w
    if thumb == "ok":
        P[8] = P[4] + [0.01, 0.005, 0]; P[7] = P[6] + (P[8] - P[6]) * 0.55
    a = np.deg2rad(style["tilt"] + rng.normal(0, 5)); c, s = np.cos(a), np.sin(a)
    P = (P - P[0]) @ np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]).T
    P = P * style["size"] + style["pos"]
    return P + rng.normal(0, 0.003, P.shape)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--out", default="work/handsign_synth"); a = ap.parse_args()
    L = json.load(open(os.path.join(HERE, "hands_3d_landmarks.json")))["palm"]
    asp = L["asp"]; base = np.array([[p["x"] * asp, p["y"], p["z"] * asp] for p in L["hands"][0]["lm"]])
    rng = np.random.default_rng(0)
    header = ["Single Image Frame"] + [f"{c}{i:02d}" for i in range(21) for c in "xyz"] + ["Label"]
    for s in range(1, 7):
        style = dict(len={f: rng.uniform(0.9, 1.1) for f in F}, curl=rng.normal(0, 5), tilt=rng.uniform(-12, 12),
                     size=rng.uniform(0.7, 1.2), pos=np.array([rng.uniform(.3, .6) * 640 / 480, rng.uniform(.4, .6), 0]))
        for lab, (bends, thumb) in SHAPES.items():
            part = "Sign Digit Dataset CSV Files" if lab >= 37 else "Sign Alphabet Dataset CSV Files"
            d = os.path.join(a.out, part, f"Subject {s:02d} - synthetic"); os.makedirs(d, exist_ok=True)
            name = f"Output Images - Sign {lab - 37} ({lab}).csv" if lab >= 37 else f"Output Images - Sign_{lab:02d}.csv"
            with open(os.path.join(d, name), "w", newline="") as fh:
                w = csv.writer(fh); w.writerow(header)
                for i in range(100):
                    P = shape(base, bends, thumb, rng, style)
                    P[:, 0] /= 640 / 480; P[:, 2] /= 640 / 480          # back to MediaPipe's normalised x and z
                    w.writerow([f"{i + 1}.jpg"] + [round(float(v), 6) for v in P.ravel()] + [lab])
    print("written to", a.out)


if __name__ == "__main__":
    main()
