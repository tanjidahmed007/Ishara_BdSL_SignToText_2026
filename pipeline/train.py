"""Step 3 - Train, cross-validate, test and export the sign classifier.

Usage (Kaggle GPU):
  python train.py --data work/landmarks.pkl --out work/run --arch cnn_bigru --folds 5

What it does
  * cleans landmarks (gap interpolation, shoulder normalisation, dominant-hand mirroring)
  * EDA report (eda.py)
  * signer-independent split: test signers (default U4, U8, as in the BdSLW60 paper)
  * StratifiedGroupKFold cross-validation grouped by signer on the training signers
  * class balancing: balanced sampler (default) or class weights + label smoothing
  * strong augmentation: time crop/speed, rotation, scale, shift, noise, hand dropout
  * CNN (Conv1D) front-end + Bi-GRU or Bi-LSTM + attention pooling
  * final model on all training signers -> held-out test: accuracy, top-5, macro F1,
    per-class precision/recall/F1/accuracy, confusion matrix
  * exports web/model.json (weights for the website) and results.json (dashboard)
"""
import argparse, json, os, pickle, sys, time
os.environ.setdefault("KERAS_BACKEND", "tensorflow")
import numpy as np
import keras
from keras import layers, ops
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.metrics import (accuracy_score, f1_score, precision_recall_fscore_support,
                             confusion_matrix, top_k_accuracy_score)

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (LABELS, NUM_CLASSES, T, FEAT_DIM, clean, normalize, resample, features, augment)
from eda import run_eda


# ---------------------------------------------------------------- model
@keras.saving.register_keras_serializable()
class AttnPool(layers.Layer):
    """Softmax attention over time: w_t = softmax(h_t . v + b); out = sum_t w_t h_t."""
    def build(self, shape):
        self.v = self.add_weight(name="v", shape=(shape[-1], 1), initializer="glorot_uniform")
        self.b = self.add_weight(name="b", shape=(1,), initializer="zeros")
    def call(self, h):
        w = ops.softmax(ops.matmul(h, self.v) + self.b, axis=1)
        return ops.sum(h * w, axis=1)


def build_model(arch="cnn_bigru", width=128, rnn=96, drop=0.3):
    inp = keras.Input((T, FEAT_DIM), name="x")
    x = layers.Conv1D(width, 5, padding="same", name="c1")(inp)
    x = layers.BatchNormalization(name="b1")(x); x = layers.Activation("relu")(x)
    x = layers.Dropout(drop * 0.6)(x)
    x = layers.Conv1D(width, 3, padding="same", name="c2")(x)
    x = layers.BatchNormalization(name="b2")(x); x = layers.Activation("relu")(x)
    x = layers.Dropout(drop * 0.6)(x)
    Cell = layers.GRU if "gru" in arch else layers.LSTM
    x = layers.Bidirectional(Cell(rnn, return_sequences=True), name="r1")(x)
    x = layers.Dropout(drop)(x)
    x = layers.Bidirectional(Cell(rnn // 3 * 2, return_sequences=True), name="r2")(x)
    a = AttnPool(name="att")(x)
    g = layers.GlobalAveragePooling1D()(x)
    x = layers.Concatenate()([a, g])
    x = layers.Dense(128, activation="relu", name="d1")(x)
    x = layers.Dropout(drop + 0.1)(x)
    out = layers.Dense(NUM_CLASSES, activation="softmax", name="out")(x)
    return keras.Model(inp, out, name=arch)


# ---------------------------------------------------------------- data
class Batches(keras.utils.PyDataset):
    def __init__(self, items, mean, std, batch=64, balance="sampler", seed=0, **kw):
        super().__init__(**kw)
        self.items, self.mean, self.std, self.batch = items, mean, std, batch
        self.rng = np.random.default_rng(seed)
        y = np.array([it[2] for it in items])
        cnt = np.bincount(y, minlength=NUM_CLASSES).astype(float)
        self.p = (1.0 / cnt[y]) if balance == "sampler" else np.ones(len(y))
        self.p /= self.p.sum()
        self.on_epoch_end()
    def __len__(self):
        return int(np.ceil(len(self.items) / self.batch))
    def on_epoch_end(self):
        self.order = self.rng.choice(len(self.items), len(self.items), p=self.p)
    def __getitem__(self, i):
        idx = self.order[i * self.batch:(i + 1) * self.batch]
        X = np.stack([augment(self.items[j][0], self.items[j][1], self.rng) for j in idx])
        y = keras.utils.to_categorical([self.items[j][2] for j in idx], NUM_CLASSES)
        return (X - self.mean) / self.std, y


def prepared(samples):
    items, X = [], []
    for s in samples:
        p, pr = normalize(*clean(s["pts"], s["pres"]))
        items.append((p, pr, s["label"]))
        X.append(features(*resample(p, pr)))
    return items, np.stack(X)


def fit(items_tr, Xv, yv, args, class_weight=None, epochs=None, seed=0):
    keras.utils.set_random_seed(seed)
    allX = np.concatenate([features(*resample(p, pr)) for p, pr, _ in items_tr])
    mean, std = allX.mean(0), allX.std(0) + 1e-4
    ds = Batches(items_tr, mean, std, args.batch, args.balance, seed)
    model = build_model(args.arch, args.width, args.rnn, args.dropout)
    ep = epochs or args.epochs
    sched = keras.optimizers.schedules.CosineDecay(0.0, ep * len(ds), warmup_target=args.lr,
                                                   warmup_steps=2 * len(ds), alpha=0.02)
    model.compile(keras.optimizers.AdamW(sched, weight_decay=1e-4),
                  keras.losses.CategoricalCrossentropy(label_smoothing=0.1), metrics=["accuracy"])
    cbs = []
    val = None
    if Xv is not None:
        val = ((Xv - mean) / std, keras.utils.to_categorical(yv, NUM_CLASSES))
        cbs.append(keras.callbacks.EarlyStopping("val_accuracy", patience=args.patience, mode="max",
                                                 restore_best_weights=True, start_from_epoch=max(10, ep // 4)))
    h = model.fit(ds, validation_data=val, epochs=ep, callbacks=cbs, class_weight=class_weight, verbose=2)
    return model, mean, std, h.history


def evaluate(model, X, y, mean, std):
    prob = model.predict((X - mean) / std, verbose=0, batch_size=256)
    pred = prob.argmax(1)
    labels = list(range(NUM_CLASSES))
    p, r, f, sup = precision_recall_fscore_support(y, pred, labels=labels, zero_division=0)
    cm = confusion_matrix(y, pred, labels=labels)
    per_acc = np.divide(cm.diagonal(), cm.sum(1), out=np.zeros(NUM_CLASSES), where=cm.sum(1) > 0)
    return dict(acc=float(accuracy_score(y, pred)),
                top5=float(top_k_accuracy_score(y, prob, k=5, labels=labels)),
                macro_f1=float(f1_score(y, pred, average="macro", labels=labels, zero_division=0)),
                per_class=[dict(acc=float(a), precision=float(pp), recall=float(rr), f1=float(ff), support=int(s))
                           for a, pp, rr, ff, s in zip(per_acc, p, r, f, sup)],
                confusion=cm.tolist())


# ---------------------------------------------------------------- export for the browser
def export_web(model, mean, std, path):
    import base64
    def enc(a):
        return base64.b64encode(np.asarray(a, "<f4").tobytes()).decode()
    L = {}
    for name in ["c1", "b1", "c2", "b2", "att", "d1", "out"]:
        L[name] = [dict(shape=list(w.shape), data=enc(w)) for w in model.get_layer(name).get_weights()]
    for name in ["r1", "r2"]:
        bl = model.get_layer(name)
        L[name] = dict(fw=[dict(shape=list(w.shape), data=enc(w)) for w in bl.forward_layer.get_weights()],
                       bw=[dict(shape=list(w.shape), data=enc(w)) for w in bl.backward_layer.get_weights()])
    cell = "gru" if "gru" in model.name else "lstm"
    json.dump(dict(format="bdsl-signtext-v1", cell=cell, T=T, feat_dim=FEAT_DIM, bn_eps=1e-3,
                   mean=enc(mean), std=enc(std), layers=L,
                   labels=[{k: l[k] for k in ("id", "bn", "en")} for l in LABELS]), open(path, "w"))


def plots(res, out):
    import matplotlib; matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    names = [f'{l["id"]} {l["en"]}' for l in LABELS]
    cm = np.array(res["test"]["confusion"], float); cm /= np.maximum(cm.sum(1, keepdims=True), 1)
    fig, ax = plt.subplots(figsize=(15, 13)); ax.imshow(cm, cmap="viridis")
    ax.set_xticks(range(NUM_CLASSES)); ax.set_xticklabels(names, rotation=90, fontsize=6)
    ax.set_yticks(range(NUM_CLASSES)); ax.set_yticklabels(names, fontsize=6)
    ax.set_title(f'Test confusion (row-normalised) acc={res["test"]["acc"]:.3f}')
    fig.tight_layout(); fig.savefig(f"{out}/confusion.png", dpi=110); plt.close(fig)
    acc = [c["acc"] for c in res["test"]["per_class"]]; o = np.argsort(acc)
    fig, ax = plt.subplots(figsize=(16, 5)); ax.bar(range(NUM_CLASSES), np.array(acc)[o], color="#2bb3a3")
    ax.set_xticks(range(NUM_CLASSES)); ax.set_xticklabels(np.array(names)[o], rotation=90, fontsize=7)
    ax.set_title("Per-class test accuracy"); fig.tight_layout(); fig.savefig(f"{out}/per_class.png", dpi=110); plt.close(fig)
    h = res["history"]
    fig, axs = plt.subplots(1, 2, figsize=(12, 4))
    axs[0].plot(h["loss"], label="train"); axs[0].set_title("loss")
    axs[1].plot(h["accuracy"], label="train (augmented)"); axs[1].set_title("accuracy")
    for f in res["cv"]["folds"]:
        axs[1].plot(f["val_curve"], alpha=.5, label=f'fold {f["fold"]} val')
    axs[1].legend(fontsize=7); fig.tight_layout(); fig.savefig(f"{out}/curves.png", dpi=110); plt.close(fig)


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default="work/landmarks.pkl")
    ap.add_argument("--out", default="work/run")
    ap.add_argument("--arch", default="cnn_bigru", choices=["cnn_bigru", "cnn_bilstm"])
    ap.add_argument("--test-signers", default="U4,U8")
    ap.add_argument("--folds", type=int, default=5)
    ap.add_argument("--epochs", type=int, default=120)
    ap.add_argument("--patience", type=int, default=20)
    ap.add_argument("--batch", type=int, default=64)
    ap.add_argument("--lr", type=float, default=2e-3)
    ap.add_argument("--width", type=int, default=128)
    ap.add_argument("--rnn", type=int, default=96)
    ap.add_argument("--dropout", type=float, default=0.3)
    ap.add_argument("--balance", default="sampler", choices=["sampler", "weights", "none"])
    ap.add_argument("--synthetic", action="store_true", help="mark results as synthetic smoke test")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    t0 = time.time()

    samples = pickle.load(open(a.data, "rb"))
    print(f"{len(samples)} trials loaded")
    eda = run_eda(samples, a.out)

    test_users = set(a.test_signers.split(","))
    if not any(s["user"] in test_users for s in samples):
        users = sorted({s["user"] for s in samples}); test_users = set(users[-max(1, len(users) // 8):])
    tr = [s for s in samples if s["user"] not in test_users]
    te = [s for s in samples if s["user"] in test_users]
    print(f"train {len(tr)} trials | test {len(te)} trials (signers {sorted(test_users)})")
    items_tr, X_tr = prepared(tr); y_tr = np.array([s["label"] for s in tr]); g_tr = np.array([s["user"] for s in tr])
    _, X_te = prepared(te); y_te = np.array([s["label"] for s in te])

    cw = None
    if a.balance == "weights":
        cnt = np.bincount(y_tr, minlength=NUM_CLASSES)
        cw = {c: float(len(y_tr) / (NUM_CLASSES * max(cnt[c], 1))) for c in range(NUM_CLASSES)}

    # ---- signer-grouped stratified cross-validation
    folds = []
    cv = StratifiedGroupKFold(n_splits=a.folds, shuffle=True, random_state=42)
    for k, (i_tr, i_va) in enumerate(cv.split(X_tr, y_tr, g_tr), 1):
        print(f"\n===== fold {k}/{a.folds}  val signers: {sorted(map(str, set(g_tr[i_va])))}")
        m, mean, std, hist = fit([items_tr[i] for i in i_tr], X_tr[i_va], y_tr[i_va], a, cw, seed=k)
        ev = evaluate(m, X_tr[i_va], y_tr[i_va], mean, std)
        best = int(np.argmax(hist["val_accuracy"])) + 1
        folds.append(dict(fold=k, val_signers=sorted(map(str, set(g_tr[i_va]))), n_val=int(len(i_va)), acc=ev["acc"],
                          macro_f1=ev["macro_f1"], top5=ev["top5"], best_epoch=best,
                          val_curve=[float(v) for v in hist["val_accuracy"]],
                          per_class_acc=[c["acc"] for c in ev["per_class"]]))
        print(f"fold {k}: acc={ev['acc']:.4f} macroF1={ev['macro_f1']:.4f} best epoch={best}")
    accs = [f["acc"] for f in folds]
    print(f"\nCV accuracy {np.mean(accs):.4f} ± {np.std(accs):.4f}")

    # ---- final model on all training signers, fixed epoch budget from CV
    ep = max(int(np.median([f["best_epoch"] for f in folds]) * 1.15) + 2, a.epochs // 4)
    print(f"\n===== final model, {ep} epochs on all training signers")
    model, mean, std, hist = fit(items_tr, None, None, a, cw, epochs=ep, seed=99)
    test = evaluate(model, X_te, y_te, mean, std)
    print(f"TEST acc={test['acc']:.4f} top5={test['top5']:.4f} macroF1={test['macro_f1']:.4f}")
    worst = np.argsort([c["acc"] for c in test["per_class"]])[:8]
    print("hardest classes:", [(LABELS[i]["en"], round(test["per_class"][i]["acc"], 3)) for i in worst])

    model.save(os.path.join(a.out, "model.keras"))
    export_web(model, mean, std, os.path.join(a.out, "model.json"))
    res = dict(meta=dict(dataset="BdSLW60", synthetic=a.synthetic, arch=a.arch, T=T, feat_dim=FEAT_DIM,
                         params=int(model.count_params()), balance=a.balance, folds=a.folds,
                         test_signers=sorted(map(str, test_users)), n_train=len(tr), n_test=len(te),
                         backend=keras.backend.backend(), minutes=round((time.time() - t0) / 60, 1),
                         created=time.strftime("%Y-%m-%d %H:%M")),
               eda=eda,
               cv=dict(folds=folds, mean_acc=float(np.mean(accs)), std_acc=float(np.std(accs)),
                       mean_f1=float(np.mean([f["macro_f1"] for f in folds])), final_epochs=ep),
               history={k: [float(v) for v in vals] for k, vals in hist.items()},
               test=test,
               labels=[{k: l[k] for k in ("id", "bn", "en")} for l in LABELS])
    json.dump(res, open(os.path.join(a.out, "results.json"), "w"), ensure_ascii=False)
    plots(res, a.out)
    print(f"\nDone in {res['meta']['minutes']} min -> {a.out}/model.json, results.json, *.png")


if __name__ == "__main__":
    main()
