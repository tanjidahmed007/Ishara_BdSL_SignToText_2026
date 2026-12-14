import json, os
P = "/home/claude/bdsl/pipeline"
def md(s): return {"cell_type": "markdown", "metadata": {}, "source": s}
def code(s): return {"cell_type": "code", "metadata": {}, "execution_count": None, "outputs": [], "source": s}
cells = [md("""# Ishara — Bangla Sign Language → Text (BdSLW60)
End-to-end pipeline: **MediaPipe Holistic landmarks → cleaning & EDA → CNN + Bi-GRU/LSTM with attention → signer-grouped cross-validation → held-out test with per-class accuracy → export for the website.**

**Before running:** *Add Input* → search **BdSLW60** (`hasaniut/bdslw60`) · *Settings* → Accelerator **GPU T4/P100**, Internet **On**.

Landmark extraction is the slow part (about 2–4 h on Kaggle's CPUs for 9,307 trials). It is cached in `/kaggle/working/work/cache`, so if the session stops you can re-run and it continues. Save a version with *Save & Run All* to keep the outputs.""")]
cells.append(md("## 1 · Write the pipeline files"))
for f in ["labels.json", "common.py", "extract_landmarks.py", "eda.py", "train.py"]:
    cells.append(code(f"%%writefile pipeline/{f}\n" + open(os.path.join(P, f), encoding="utf-8").read()))
cells.insert(2, code("import os; os.makedirs('pipeline', exist_ok=True); os.makedirs('work', exist_ok=True)"))
cells += [
 md("## 2 · Isolated MediaPipe environment\nMediaPipe Holistic needs `numpy<2` and an older protobuf, which would break Kaggle's TensorFlow. It goes in its own virtual environment and only the extractor runs there."),
 code("!python -m venv /kaggle/working/mpenv && /kaggle/working/mpenv/bin/pip -q install mediapipe==0.10.21 opencv-python-headless==4.10.0.84\n!/kaggle/working/mpenv/bin/python -c \"import mediapipe as mp; print(mp.__version__, hasattr(mp, 'solutions'))\""),
 md("## 3 · Find the dataset and extract landmarks"),
 code("import glob, os\nann = glob.glob('/kaggle/input/**/output1.json', recursive=True)\nvids = glob.glob('/kaggle/input/**/*.mp4', recursive=True)\nprint(len(ann), 'annotation files,', len(vids), 'videos')\nDATA = os.path.commonpath([os.path.dirname(os.path.dirname(a)) for a in ann]) if ann else os.path.commonpath(vids)\nprint('dataset root:', DATA)"),
 code("!/kaggle/working/mpenv/bin/python pipeline/extract_landmarks.py --data \"$DATA\" --out work/landmarks.pkl --cache work/cache --workers 4"),
 md("## 4 · EDA"),
 code("!python pipeline/eda.py --data work/landmarks.pkl --out work/run\nfrom IPython.display import Image, display\nfor f in ['eda_class_counts.png', 'eda_overview.png']: display(Image('work/run/' + f))"),
 md("## 5 · Train: 5-fold signer-grouped CV + final model + test on signers U4, U8\nOptions: `--arch cnn_bilstm` for Bi-LSTM, `--balance weights` for class weights instead of the balanced sampler, `--folds 10`."),
 code("!python pipeline/train.py --data work/landmarks.pkl --out work/run --arch cnn_bigru --folds 5 --epochs 120 --patience 20"),
 md("## 6 · Results"),
 code("import json\nR = json.load(open('work/run/results.json'))\nprint(f\"CV  {R['cv']['mean_acc']:.4f} ± {R['cv']['std_acc']:.4f}\")\nprint(f\"TEST acc {R['test']['acc']:.4f} | top-5 {R['test']['top5']:.4f} | macro-F1 {R['test']['macro_f1']:.4f}\")\nimport pandas as pd\ndf = pd.DataFrame([{**l, **c} for l, c in zip(R['labels'], R['test']['per_class'])]).sort_values('acc')\ndisplay(df.head(15))\nfor f in ['curves.png', 'per_class.png', 'confusion.png']: display(Image('work/run/' + f))"),
 md("## 7 · Package for the website\nDownload `ishara_model.zip` from the Output panel. In the website: **Load trained model.json** (studio) and **Load results.json** (insights) — or put them at `web/model/model.json` and `web/results.json`."),
 code("!cd work/run && zip -q ../../ishara_model.zip model.json results.json *.png model.keras && ls -lh /kaggle/working/ishara_model.zip"),
]
nb = {"cells": cells, "metadata": {"kernelspec": {"name": "python3", "display_name": "Python 3", "language": "python"}, "language_info": {"name": "python"}}, "nbformat": 4, "nbformat_minor": 5}
json.dump(nb, open("/home/claude/bdsl/BdSL_SignToText_Kaggle.ipynb", "w"), indent=1, ensure_ascii=False)
print("notebook cells:", len(cells))
