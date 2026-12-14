"""Step 1 - Extract MediaPipe Holistic landmarks from BdSLW60 videos.

Usage (Kaggle):  python extract_landmarks.py --data /kaggle/input/bdslw60 --out work/landmarks.pkl

Reads every <word>/output1.json annotation (word -> user -> hand -> file ->
{FrameRate, trials:{i:{starting,ending}}}), runs Holistic once per video, and
slices each annotated trial.  Videos without an annotation become one trial.
Results are cached per video in --cache so the run can be resumed.
Needs mediapipe<=0.10.14 (the 'solutions' API, same model as the website).
"""
import argparse, glob, json, os, pickle, re, sys
from multiprocessing import Pool
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import POSE_IDX, N_PTS, WORD_TO_IDX


def run_video(args):
    path, cache_dir = args
    key = os.path.join(cache_dir, os.path.basename(path) + ".npz")
    if os.path.exists(key):
        z = np.load(key)
        return path, z["pts"], z["pres"], float(z["fps"])
    import cv2, mediapipe as mp
    cap = cv2.VideoCapture(path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    pts_all, pres_all = [], []
    with mp.solutions.holistic.Holistic(model_complexity=1, min_detection_confidence=0.5,
                                        min_tracking_confidence=0.5) as hol:
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            h, w = frame.shape[:2]
            if max(h, w) > 960:                       # speed: Holistic resizes anyway
                s = 960 / max(h, w); frame = cv2.resize(frame, (int(w * s), int(h * s)))
                h, w = frame.shape[:2]
            res = hol.process(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB))
            asp = w / h
            pts = np.zeros((N_PTS, 2), np.float32); pres = np.zeros(3, bool)
            if res.pose_landmarks:
                lm = res.pose_landmarks.landmark
                pts[:7] = [[lm[i].x * asp, lm[i].y] for i in POSE_IDX]; pres[0] = True
            for k, hand in ((1, res.left_hand_landmarks), (2, res.right_hand_landmarks)):
                if hand:
                    o = 7 + (k - 1) * 21
                    pts[o:o + 21] = [[p.x * asp, p.y] for p in hand.landmark]; pres[k] = True
            pts_all.append(pts); pres_all.append(pres)
    cap.release()
    pts_all = np.array(pts_all, np.float16).reshape(-1, N_PTS, 2)
    pres_all = np.array(pres_all, bool).reshape(-1, 3)
    np.savez_compressed(key, pts=pts_all, pres=pres_all, fps=fps)
    return path, pts_all, pres_all, fps


def parse_name(fname):
    """U4W48F_... -> ('U4', 'W48')"""
    m = re.search(r"(U\d+)(W\d+)F", os.path.basename(fname))
    return (m.group(1), m.group(2)) if m else (None, None)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True, help="folder that holds the W1, W2, ... folders")
    ap.add_argument("--out", default="work/landmarks.pkl")
    ap.add_argument("--cache", default="work/cache")
    ap.add_argument("--workers", type=int, default=os.cpu_count())
    a = ap.parse_args()
    os.makedirs(a.cache, exist_ok=True); os.makedirs(os.path.dirname(a.out) or ".", exist_ok=True)

    videos = sorted(glob.glob(os.path.join(a.data, "**", "*.mp4"), recursive=True))
    print(f"{len(videos)} videos found")
    ann = {}
    for jf in glob.glob(os.path.join(a.data, "**", "output1.json"), recursive=True):
        for word, users in json.load(open(jf, encoding="utf-8")).items():
            for user, oris in users.items():
                for ori, files in oris.items():
                    for fname, info in files.items():
                        ann[os.path.splitext(os.path.basename(fname))[0]] = (word, user, ori, info)
    print(f"{len(ann)} annotated videos")

    samples, done = [], 0
    with Pool(a.workers) as pool:
        for path, pts, pres, fps in pool.imap_unordered(run_video, [(v, a.cache) for v in videos]):
            done += 1
            stem = os.path.splitext(os.path.basename(path))[0]
            if stem in ann:
                word, user, ori, info = ann[stem]
                trials = [(int(t["starting"]), int(t["ending"])) for t in info.get("trials", {}).values()]
            else:
                user, word = parse_name(stem); ori = "Unknown"; trials = [(1, len(pts))]
            if word not in WORD_TO_IDX:
                continue
            for ti, (s, e) in enumerate(trials):
                s0, e0 = max(0, s - 1), min(len(pts), e)      # annotation frames are 1-based
                if e0 - s0 < 3:
                    continue
                samples.append(dict(pts=pts[s0:e0], pres=pres[s0:e0], label=WORD_TO_IDX[word],
                                    word=word, user=user, hand=ori, video=stem, trial=ti, fps=fps))
            if done % 50 == 0:
                print(f"  {done}/{len(videos)} videos, {len(samples)} trials")
    pickle.dump(samples, open(a.out, "wb"))
    print(f"saved {len(samples)} trials -> {a.out}")


if __name__ == "__main__":
    main()
