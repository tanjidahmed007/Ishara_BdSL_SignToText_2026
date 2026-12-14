"""Dump hand landmarks + Python features + model probabilities for the JS parity test."""
import json, sys, os, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "pipeline"))
from train_handsign import features_from_P, to_P
model = json.load(open(sys.argv[1])); L = json.load(open(sys.argv[2]))
mean, std = np.array(model["mean"]), np.array(model["std"])
def proba(f):
    x = (f - mean) / std
    for i, l in enumerate(model["layers"]):
        x = x @ np.array(l["W"]).reshape(l["shape"]) + np.array(l["b"])
        if i < len(model["layers"]) - 1: x = np.maximum(x, 0)
    e = np.exp(x - x.max()); return e / e.sum()
cases = []
for k, o in L.items():
    lm = o["hands"][0]["lm"]; P = to_P([[p["x"], p["y"], p["z"]] for p in lm], o["asp"])
    f = features_from_P(P); cases.append(dict(name=k, asp=o["asp"], lm=lm, f=f.tolist(), p=proba(f).tolist()))
json.dump(cases, open(sys.argv[3], "w")); print(len(cases), "cases")
