"""Step 2 - Exploratory data analysis of the extracted landmarks.

Usage: python eda.py --data work/landmarks.pkl --out work/report
Writes PNG charts and eda.json (also embedded in results.json for the website).
"""
import argparse, json, os, pickle, sys
from collections import Counter
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import LABELS, NUM_CLASSES


def run_eda(samples, out):
    os.makedirs(out, exist_ok=True)
    labels = np.array([s["label"] for s in samples])
    lens = np.array([len(s["pts"]) for s in samples])
    users = Counter(s["user"] for s in samples)
    hands = Counter(s["hand"] for s in samples)
    cc = np.bincount(labels, minlength=NUM_CLASSES)
    pres = np.concatenate([s["pres"] for s in samples]).astype(bool)
    miss = {"pose": float(1 - pres[:, 0].mean()), "left_hand": float(1 - pres[:, 1].mean()),
            "right_hand": float(1 - pres[:, 2].mean()),
            "no_hand": float((~pres[:, 1] & ~pres[:, 2]).mean())}
    no_hand_trials = int(sum((~s["pres"][:, 1:].astype(bool)).all() for s in samples))
    per_class_len = [float(np.median(lens[labels == c])) if (labels == c).any() else 0 for c in range(NUM_CLASSES)]
    hist, edges = np.histogram(lens, bins=24)
    eda = dict(
        n_samples=int(len(samples)), n_classes=NUM_CLASSES, n_signers=len(users),
        class_counts=cc.tolist(),
        imbalance_ratio=float(cc.max() / max(cc[cc > 0].min(), 1)),
        signer_counts=dict(sorted(users.items(), key=lambda kv: int(kv[0][1:]) if kv[0] and kv[0][1:].isdigit() else 0)),
        hand_counts=dict(hands),
        length=dict(mean=float(lens.mean()), median=float(np.median(lens)), min=int(lens.min()), max=int(lens.max()),
                    hist=hist.tolist(), edges=[round(float(e), 1) for e in edges]),
        per_class_median_len=per_class_len,
        missing_frame_rate=miss, trials_without_hands=no_hand_trials,
    )
    json.dump(eda, open(os.path.join(out, "eda.json"), "w"), indent=1)

    names = [f'{l["id"]} {l["en"]}' for l in LABELS]
    fig, ax = plt.subplots(figsize=(16, 5))
    ax.bar(range(NUM_CLASSES), cc, color="#2bb3a3"); ax.axhline(cc.mean(), color="#e4572e", ls="--", label="mean")
    ax.set_xticks(range(NUM_CLASSES)); ax.set_xticklabels(names, rotation=90, fontsize=7)
    ax.set_title("Trials per class"); ax.legend(); fig.tight_layout(); fig.savefig(f"{out}/eda_class_counts.png", dpi=120); plt.close(fig)

    fig, axs = plt.subplots(1, 3, figsize=(16, 4))
    axs[0].hist(lens, bins=30, color="#4c6ef5"); axs[0].set_title("Trial length (frames)")
    axs[1].bar(list(eda["signer_counts"].keys()), list(eda["signer_counts"].values()), color="#f59f00"); axs[1].set_title("Trials per signer")
    axs[1].tick_params(axis="x", rotation=60)
    axs[2].bar(list(miss.keys()), list(miss.values()), color="#e4572e"); axs[2].set_title("Fraction of frames missing")
    fig.tight_layout(); fig.savefig(f"{out}/eda_overview.png", dpi=120); plt.close(fig)

    print(json.dumps({k: v for k, v in eda.items() if k not in ("class_counts", "per_class_median_len", "length")}, indent=1, ensure_ascii=False))
    return eda


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default="work/landmarks.pkl")
    ap.add_argument("--out", default="work/report")
    a = ap.parse_args()
    run_eda(pickle.load(open(a.data, "rb")), a.out)
