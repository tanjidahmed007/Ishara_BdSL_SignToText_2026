"""Train the photo hand-sign model on BdSL47 (static Bangla sign digits and letters).

BdSL47: 47 one-handed static signs (letters = labels 0-36, digits ০-৯ = labels 37-46),
10 signers per part, 100 MediaPipe hand samples per CSV (21 points x, y, z).
Download the CSV files (Mendeley 10.17632/pbb3w3f92y, or the Kaggle copy
"Bangla Sign Language Dataset CSV Files"), then:

    pip install numpy scikit-learn
    python pipeline/train_handsign.py --data "path/to/Bangla Sign Language Dataset CSV Files"

Writes web/model/handsign.json (loaded by the website automatically) and
work/handsign/results_handsign.json. Runs in about a minute on a laptop CPU.

The same features are computed in web/js/signtext.js (handFeatures); the parity
test tests/handsign_parity.js checks that both give the same numbers and answers.
"""
import argparse, csv, glob, json, os, re, time
import numpy as np
from sklearn.neural_network import MLPClassifier
from sklearn.model_selection import GroupKFold
from sklearn.metrics import accuracy_score, f1_score, confusion_matrix, precision_recall_fscore_support

HERE = os.path.dirname(os.path.abspath(__file__))
TIPS = [4, 8, 12, 16, 20]
DATA_ASP = 640 / 480          # BdSL47 images are 640 x 480


# ------------------------------------------------------------------ features (keep in step with signtext.js)
def features_from_P(P):
    """P: (21, 3) points already multiplied by aspect (x, z). Returns 78 features:
    63 wrist-relative coords scaled by hand size, 5 finger reach ratios, 10 fingertip distances."""
    P = P - P[0]
    scale = np.max(np.linalg.norm(P[:, :2], axis=1)) or 1.0
    P = P / scale
    d = lambda i, j: float(np.linalg.norm(P[i] - P[j])) or 1e-6
    reach = [d(4, 17) / d(5, 17)] + [d(t, 0) / d(p, 0) for t, p in ((8, 6), (12, 10), (16, 14), (20, 18))]
    palm = d(0, 9)
    tipd = [d(TIPS[a], TIPS[b]) / palm for a in range(5) for b in range(a + 1, 5)]
    return np.concatenate([P.ravel(), reach, tipd]).astype(np.float32)


def to_P(pts, asp):
    P = np.asarray(pts, np.float64).reshape(21, 3).copy()
    P[:, 0] *= asp; P[:, 2] *= asp
    return P


def augment(P, rng):
    """random in-plane rotation, mirror (left/right hand), depth scale and jitter"""
    P = P - P[0]
    a = np.deg2rad(rng.uniform(-18, 18)); c, s = np.cos(a), np.sin(a)
    P = P @ np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]).T
    if rng.random() < 0.5:
        P[:, 0] *= -1
    P[:, 2] *= rng.uniform(0.7, 1.3)
    span = np.max(np.linalg.norm(P[:, :2], axis=1))
    return P + rng.normal(0, 0.012 * span, P.shape)


# ------------------------------------------------------------------ data
def label_from_name(path):
    name = os.path.basename(path)
    m = re.search(r"\((\d+)\)", name)                 # digits: "Sign 0 (37).csv"
    if m: return int(m.group(1))
    m = re.search(r"[Ss]ign\D*?(\d+)", name)          # letters: "Sign_00", "Sign - 00", "sign 00"
    return int(m.group(1)) if m else None


def load(root):
    files = sorted(glob.glob(os.path.join(root, "**", "*.csv"), recursive=True))
    X, y, g, skipped = [], [], [], 0
    for f in files:
        lab_file = label_from_name(f)
        with open(f, newline="", encoding="utf-8", errors="ignore") as fh:
            rows = list(csv.reader(fh))
        if not rows: continue
        start, li = 0, None
        if any(c.strip().lower() in ("x00", "x0") for c in rows[0]):
            start = 1
            li = next((i for i, c in enumerate(rows[0]) if c.strip().lower() == "label"), None)
        for r in rows[start:]:
            try:
                vals = [float(v) for v in r[1:64]]
            except (ValueError, IndexError):
                skipped += 1; continue
            if len(vals) != 63 or not np.isfinite(vals).all() or not np.any(vals):
                skipped += 1; continue
            lab = lab_file
            if lab is None and li is not None and li < len(r):
                try: lab = int(float(r[li]))
                except ValueError: pass
            if lab is None or not 0 <= lab <= 46:
                skipped += 1; continue
            X.append(vals); y.append(lab); g.append(os.path.dirname(f))
    print(f"{len(files)} CSV files, {len(X)} samples, {len(set(g))} signers, {skipped} rows skipped")
    return np.array(X, np.float64), np.array(y), np.array(g)


def make_set(X, y, rng, copies):
    F, Y = [], []
    for x, lab in zip(X, y):
        P = to_P(x, DATA_ASP)
        F.append(features_from_P(P)); Y.append(lab)
        for _ in range(copies):
            F.append(features_from_P(augment(P, rng))); Y.append(lab)
    return np.array(F), np.array(Y)


def fit(X, y, seed, copies):
    rng = np.random.default_rng(seed)
    F, Y = make_set(X, y, rng, copies)
    mean, std = F.mean(0), F.std(0) + 1e-6
    clf = MLPClassifier(hidden_layer_sizes=(256, 128), activation="relu", alpha=1e-3, batch_size=256,
                        learning_rate_init=1e-3, max_iter=200, early_stopping=True, n_iter_no_change=12, random_state=seed)
    clf.fit((F - mean) / std, Y)
    return clf, mean, std


def predict(clf, mean, std, X):
    F = np.array([features_from_P(to_P(x, DATA_ASP)) for x in X])
    return clf.predict_proba((F - mean) / std)


def export(clf, mean, std, path, labels):
    names = {l["n"]: l for l in labels}
    layers = [dict(shape=list(W.shape), W=W.astype(np.float32).ravel().round(6).tolist(), b=b.astype(np.float32).round(6).tolist())
              for W, b in zip(clf.coefs_, clf.intercepts_)]
    out = dict(format="bdsl-handsign-v1", features=78, activation="relu",
               classes=[int(c) for c in clf.classes_], mean=mean.round(6).tolist(), std=std.round(6).tolist(), layers=layers,
               labels=[{"n": int(c), "bn": names.get(int(c), {}).get("bn", ""), "en": names.get(int(c), {}).get("en", "")} for c in clf.classes_])
    os.makedirs(os.path.dirname(path), exist_ok=True)
    json.dump(out, open(path, "w", encoding="utf-8"), ensure_ascii=False)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True, help="folder holding the BdSL47 CSV files (searched recursively)")
    ap.add_argument("--out", default=os.path.join(HERE, "..", "web", "model", "handsign.json"))
    ap.add_argument("--report", default=os.path.join(HERE, "..", "work", "handsign"))
    ap.add_argument("--folds", type=int, default=5)
    ap.add_argument("--aug", type=int, default=3, help="augmented copies per sample")
    ap.add_argument("--synthetic", action="store_true", help="mark results as a synthetic smoke test")
    a = ap.parse_args()
    t0 = time.time()
    labels = json.load(open(os.path.join(HERE, "handsign_labels.json"), encoding="utf-8"))["labels"]
    X, y, g = load(a.data)
    if not len(X): raise SystemExit("No samples found. Point --data at the folder with the BdSL47 CSV files.")
    classes = sorted(set(y.tolist()))
    folds = []
    k = min(a.folds, len(set(g)))
    allp, ally = np.zeros((len(y), len(classes))), y.copy()
    for i, (tr, va) in enumerate(GroupKFold(n_splits=k).split(X, y, g), 1):
        clf, mean, std = fit(X[tr], y[tr], i, a.aug)
        p = predict(clf, mean, std, X[va])
        full = np.zeros((len(va), len(classes)))
        for j, c in enumerate(clf.classes_): full[:, classes.index(c)] = p[:, j]
        allp[va] = full
        pred = np.array(classes)[full.argmax(1)]
        folds.append(dict(fold=i, signers=sorted({os.path.basename(s) for s in g[va]}), acc=float(accuracy_score(y[va], pred)),
                          macro_f1=float(f1_score(y[va], pred, average="macro"))))
        print(f"fold {i}/{k}: accuracy {folds[-1]['acc']:.4f}  macro-F1 {folds[-1]['macro_f1']:.4f}  (held-out signers: {len(folds[-1]['signers'])})")
    pred = np.array(classes)[allp.argmax(1)]
    conf = allp.max(1)
    prf = precision_recall_fscore_support(ally, pred, labels=classes, zero_division=0)
    cm = confusion_matrix(ally, pred, labels=classes)
    # how often the website's acceptance rule (p >= 0.6 and 0.25 ahead of the next) is right / refuses
    srt = np.sort(allp, 1); margin = srt[:, -1] - srt[:, -2]
    acc_mask = (conf >= 0.6) & (margin >= 0.25)
    res = dict(meta=dict(dataset="BdSL47", synthetic=a.synthetic, samples=int(len(y)), signers=int(len(set(g))), classes=classes,
                         folds=k, aug=a.aug, created=time.strftime("%Y-%m-%d %H:%M")),
               cv=dict(folds=folds, mean_acc=float(np.mean([f["acc"] for f in folds])), std_acc=float(np.std([f["acc"] for f in folds]))),
               accepted=dict(share=float(acc_mask.mean()), accuracy_when_accepted=float((pred[acc_mask] == ally[acc_mask]).mean()) if acc_mask.any() else 0.0),
               per_class=[dict(n=int(c), acc=float(cm[i, i] / max(cm[i].sum(), 1)), precision=float(prf[0][i]), recall=float(prf[1][i]),
                               f1=float(prf[2][i]), support=int(prf[3][i])) for i, c in enumerate(classes)],
               confusion=cm.tolist())
    print(f"\nSigner-independent CV accuracy {res['cv']['mean_acc']:.4f} ± {res['cv']['std_acc']:.4f}")
    print(f"Website rule accepts {res['accepted']['share']:.1%} of photos; accuracy on those {res['accepted']['accuracy_when_accepted']:.4f}")
    clf, mean, std = fit(X, y, 99, a.aug)
    export(clf, mean, std, os.path.abspath(a.out), labels)
    os.makedirs(a.report, exist_ok=True)
    json.dump(res, open(os.path.join(a.report, "results_handsign.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"Model -> {os.path.abspath(a.out)}  ({time.time() - t0:.0f}s)")


if __name__ == "__main__":
    main()
