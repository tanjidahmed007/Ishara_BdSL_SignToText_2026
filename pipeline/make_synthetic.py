"""Smoke-test data: synthetic landmark trials in the same format extract_landmarks.py
writes. Only for checking the pipeline runs end to end - NOT real sign data.

python make_synthetic.py --out work/synthetic.pkl --signers 10 --trials 3
"""
import argparse, pickle, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import LABELS, NUM_CLASSES, N_PTS, mirror

FINGER_ANG = np.deg2rad([-50, -20, 0, 18, 36])        # thumb..pinky base directions


def hand(wrist, ang, curl, size):
    pts = [wrist]
    for f in range(5):
        base = ang + FINGER_ANG[f]
        p = wrist + size * 0.45 * np.array([np.sin(base), -np.cos(base)])
        d = base
        for j in range(4 if f else 4):
            if j:
                d += curl[f] * 0.9
            p = p + size * (0.22 if j else 0.0) * np.array([np.sin(d), -np.cos(d)])
            pts.append(p.copy() if j else p.copy())
    return np.array(pts[:21])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="work/synthetic.pkl")
    ap.add_argument("--signers", type=int, default=10)
    ap.add_argument("--trials", type=int, default=3)
    a = ap.parse_args()
    rng = np.random.default_rng(0)
    cls = []
    for c in range(NUM_CLASSES):
        cls.append(dict(ctrl=rng.uniform([-0.25, -0.35], [0.35, 0.25], (4, 2)),
                        curl0=rng.uniform(0, 1.4, 5), curl1=rng.uniform(0, 1.4, 5),
                        ang=rng.uniform(-0.8, 0.8, 2), two=rng.random() < 0.35,
                        ctrl2=rng.uniform([-0.35, -0.3], [0.1, 0.25], (4, 2))))
    users = [f"U{i}" for i in range(1, a.signers + 1)]
    samples = []
    for ui, u in enumerate(users):
        cx, cy, sc = rng.uniform(0.6, 0.75), rng.uniform(0.42, 0.52), rng.uniform(0.16, 0.24)
        lefty = ui % 4 == 3
        style = rng.normal(0, 0.06, (4, 2))          # each signer's own way of moving
        for c in range(NUM_CLASSES):
            n_tr = a.trials if rng.random() > 0.2 else max(1, a.trials - 2)   # class imbalance
            for t in range(n_tr):
                k = cls[c]; n = int(rng.integers(28, 80))
                tt = np.linspace(0, 1, n)[:, None]
                bez = lambda C: ((1 - tt) ** 3 * C[0] + 3 * (1 - tt) ** 2 * tt * C[1] + 3 * (1 - tt) * tt ** 2 * C[2] + tt ** 3 * C[3])
                noise = rng.normal(0, 0.11, (4, 2)) + style
                wr = bez(k["ctrl"] + noise); wl = bez(k["ctrl2"] + noise)
                pts = np.zeros((n, N_PTS, 2)); pres = np.ones((n, 3), bool)
                body = np.array([[0, -0.9], [0.5, 0], [-0.5, 0], [0.7, 0.6], [-0.7, 0.6], [0.5, 1.1], [-0.5, 1.1]])
                for i in range(n):
                    curl = (1 - tt[i, 0]) * k["curl0"] + tt[i, 0] * k["curl1"] + rng.normal(0, .25, 5)
                    pts[i, :7] = body
                    pts[i, 7:28] = hand(wl[i], k["ang"][1], curl[::-1], 0.35) if k["two"] else 0
                    pts[i, 28:49] = hand(wr[i], k["ang"][0], curl, 0.35)
                    pts[i, 6] = wr[i] + [0, 0.1]
                pres[:, 1] = k["two"]
                pts[:, :, 0] *= -1                         # image x grows to the signer's right
                if lefty:
                    pts = mirror(pts); pres = pres[:, [0, 2, 1]]
                pts = pts * sc + [cx, cy]
                drop = rng.random(n) < rng.uniform(0.02, 0.2)                 # tracking dropouts
                pres[drop, 1:] = False
                pts[drop, 7:] = 0
                samples.append(dict(pts=pts.astype(np.float16), pres=pres, label=c, word=LABELS[c]["id"],
                                    user=u, hand="LeftHand" if lefty else "RightHand", video=f"{u}{LABELS[c]['id']}F",
                                    trial=t, fps=30.0))
    os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)
    pickle.dump(samples, open(a.out, "wb"))
    print(f"{len(samples)} synthetic trials -> {a.out}")


if __name__ == "__main__":
    main()
