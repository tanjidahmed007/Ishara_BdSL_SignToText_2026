import os, sys, json, pickle, numpy as np
os.environ.setdefault("KERAS_BACKEND", "jax")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "pipeline"))
import keras
from common import prepare
import train  # registers AttnPool
S = pickle.load(open(sys.argv[1], "rb"))
m = keras.models.load_model(sys.argv[2])
mj = json.load(open(sys.argv[3]))
import base64
mean = np.frombuffer(base64.b64decode(mj["mean"]), "<f4"); std = np.frombuffer(base64.b64decode(mj["std"]), "<f4")
rng = np.random.default_rng(1); out = []
idx = list(rng.choice(len(S), 6, replace=False))
for i in idx:
    s = S[i]; pts = s["pts"].astype(np.float32); pres = s["pres"].copy()
    if i == idx[0]: pts, pres = pts[:1], pres[:1]          # single still frame
    X = prepare(pts, pres)
    p = m.predict(((X - mean) / std)[None], verbose=0)[0]
    out.append(dict(pts=pts.reshape(len(pts), -1).tolist(), pres=pres.tolist(), X=X.ravel().tolist(), p=p.tolist()))
json.dump(out, open(sys.argv[4], "w"))
print("dumped", len(out))
