"""Shared preprocessing for BdSL sign-to-text.

The SAME steps are re-implemented in web/index.html (JavaScript) so that the
browser sees exactly what the model saw during training. If you change any
constant or step here, change it there too.

Per frame we keep 49 landmarks from MediaPipe Holistic:
  7 upper-body pose points  (nose, shoulders, elbows, wrists)
  21 left-hand points, 21 right-hand points
Coordinates are image-normalised x (multiplied by width/height so x and y share
units) and y.  Presence flags: [pose, left hand, right hand].
"""
import json, os
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
LABELS = json.load(open(os.path.join(HERE, "labels.json"), encoding="utf-8"))
WORD_TO_IDX = {l["id"]: i for i, l in enumerate(LABELS)}
NUM_CLASSES = len(LABELS)

POSE_IDX = [0, 11, 12, 13, 14, 15, 16]      # nose, L/R shoulder, L/R elbow, L/R wrist
N_POSE, N_HAND = 7, 21
N_PTS = N_POSE + 2 * N_HAND                 # 49
LH = slice(N_POSE, N_POSE + N_HAND)
RH = slice(N_POSE + N_HAND, N_PTS)
POSE_MIRROR = [0, 2, 1, 4, 3, 6, 5]         # swap left/right pose points
T = 32                                      # frames per sample after resampling
MAX_GAP = 8                                 # interpolate missing hands over gaps up to this
FEAT_DIM = (N_PTS * 2 + 2 * N_HAND * 2 + 2) * 2   # 368


# ---------------------------------------------------------------- cleaning
def _fill_gaps(pts, present, max_gap=MAX_GAP):
    """Linear interpolation of a landmark block over short missing runs,
    plus forward/backward fill at the edges (up to max_gap frames)."""
    n = len(present)
    idx = np.where(present)[0]
    if len(idx) == 0:
        return pts, present
    out, pres = pts.copy(), present.copy()
    # interior gaps
    for a, b in zip(idx[:-1], idx[1:]):
        if 1 < b - a <= max_gap + 1:
            for t in range(a + 1, b):
                w = (t - a) / (b - a)
                out[t] = (1 - w) * pts[a] + w * pts[b]
                pres[t] = True
    # edges
    first, last = idx[0], idx[-1]
    for t in range(max(0, first - max_gap), first):
        out[t] = pts[first]; pres[t] = True
    for t in range(last + 1, min(n, last + 1 + max_gap)):
        out[t] = pts[last]; pres[t] = True
    return out, pres


def clean(pts, pres):
    """pts (n,49,2) float, pres (n,3) bool -> cleaned copies."""
    pts = pts.astype(np.float32).copy()
    pres = pres.astype(bool).copy()
    pose, pres[:, 0] = _fill_gaps(pts[:, :N_POSE], pres[:, 0], max_gap=10**6)
    pts[:, :N_POSE] = pose
    pts[:, LH], pres[:, 1] = _fill_gaps(pts[:, LH], pres[:, 1])
    pts[:, RH], pres[:, 2] = _fill_gaps(pts[:, RH], pres[:, 2])
    return pts, pres


def normalize(pts, pres):
    """Centre on mid-shoulder, scale by shoulder width, zero missing hands,
    and mirror left-dominant signing so the dominant hand is always 'right'."""
    pts = pts.copy(); pres = pres.copy()
    if pres[:, 0].any():
        sh = pts[:, 1:3]                                   # (n,2,2)
        center = sh.mean(1)                                # (n,2)
        width = np.linalg.norm(sh[:, 0] - sh[:, 1], axis=-1)
        scale = float(np.median(width[pres[:, 0]]))
        center[~pres[:, 0]] = center[pres[:, 0]].mean(0)
    else:  # no body found: fall back to hand centroid
        hp = pts[:, N_POSE:][np.repeat(pres[:, 1:], N_HAND, axis=1)]
        center = np.tile(hp.mean(0) if len(hp) else np.zeros(2), (len(pts), 1))
        scale = 0.0
    if not scale or scale < 1e-3:
        scale = 0.25
    pts = (pts - center[:, None, :]) / scale
    pts[:, LH][~pres[:, 1]] = 0
    pts[:, RH][~pres[:, 2]] = 0
    # ---- dominant hand canonicalisation (dataset lets signers switch hands)
    def energy(block, p):
        if p.sum() < 2:
            return float(p.sum())
        c = block[p].mean(1)
        return float(p.sum()) + 20.0 * float(np.abs(np.diff(c, axis=0)).sum())
    if energy(pts[:, LH], pres[:, 1]) > 1.15 * energy(pts[:, RH], pres[:, 2]):
        pts = mirror(pts); pres = pres[:, [0, 2, 1]]
    return pts.astype(np.float32), pres


def mirror(pts):
    out = pts.copy()
    out[..., 0] *= -1
    out[:, :N_POSE] = out[:, POSE_MIRROR]
    lh, rh = out[:, LH].copy(), out[:, RH].copy()
    out[:, LH], out[:, RH] = rh, lh
    return out


def resample(pts, pres, t_out=T, start=0.0, end=1.0):
    """Linear time resampling of the [start,end] fraction of the clip to t_out frames."""
    n = len(pts)
    if n == 1:
        return np.repeat(pts, t_out, 0), np.repeat(pres, t_out, 0)
    pos = np.linspace(start * (n - 1), end * (n - 1), t_out)
    i0 = np.floor(pos).astype(int); i1 = np.minimum(i0 + 1, n - 1)
    w = (pos - i0)[:, None, None]
    out = (1 - w) * pts[i0] + w * pts[i1]
    pr = pres[np.rint(pos).astype(int)]
    # a hand missing at either neighbour stays zero
    out[:, LH][~pr[:, 1]] = 0
    out[:, RH][~pr[:, 2]] = 0
    return out.astype(np.float32), pr


def features(pts, pres):
    """(T,49,2) + (T,3) -> (T, 368): body-relative coords, hand shape relative
    to wrist, hand-present flags, and their frame-to-frame deltas."""
    t = len(pts)
    body = pts.reshape(t, -1)
    shapes = []
    for sl, p in ((LH, pres[:, 1]), (RH, pres[:, 2])):
        h = pts[:, sl] - pts[:, sl][:, :1]
        size = np.linalg.norm(h, axis=-1).max(1, keepdims=True)[..., None] + 1e-6
        h = h / size
        h[~p] = 0
        shapes.append(h.reshape(t, -1))
    flags = pres[:, 1:].astype(np.float32)
    f = np.concatenate([body] + shapes + [flags], 1)
    d = np.diff(f, axis=0, prepend=f[:1])
    return np.concatenate([f, d], 1).astype(np.float32)


def prepare(pts, pres):
    """Full deterministic pipeline used for validation, test and the browser."""
    p, pr = clean(pts, pres)
    p, pr = normalize(p, pr)
    p, pr = resample(p, pr)
    return features(p, pr)


# ---------------------------------------------------------------- augmentation
def augment(pts, pres, rng):
    """pts/pres already cleaned + normalised (variable length). Returns features."""
    n = len(pts)
    if rng.random() < 0.08:                       # still-frame sample (helps photo input)
        k = rng.integers(n // 4, max(n // 4 + 1, 3 * n // 4))
        p, pr = resample(pts[k:k + 1], pres[k:k + 1])
    else:
        span = rng.uniform(0.8, 1.0)
        s = rng.uniform(0, 1 - span)
        p, pr = resample(pts, pres, start=s, end=s + span)
    p = p.copy()
    a = np.deg2rad(rng.uniform(-12, 12))
    R = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]], np.float32)
    S = rng.uniform(0.85, 1.15) * np.array([rng.uniform(0.92, 1.08), 1], np.float32)
    shift = rng.uniform(-0.1, 0.1, 2).astype(np.float32)
    mask = np.ones(p.shape[:2], bool)
    mask[:, LH] = pr[:, 1:2]; mask[:, RH] = pr[:, 2:3]
    p = (p @ R.T) * S + shift
    p += rng.normal(0, 0.015, p.shape).astype(np.float32)
    drop = rng.random(len(p)) < 0.05              # simulate tracking dropouts
    pr = pr.copy(); pr[drop, 1:] = False
    mask[:, LH] &= pr[:, 1:2]; mask[:, RH] &= pr[:, 2:3]
    p[~mask] = 0
    return features(p, pr)
