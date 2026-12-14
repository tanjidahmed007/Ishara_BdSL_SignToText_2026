# Ishara — Bangla Sign Language → Text

Real-time sign-to-text for Deaf and hard-of-hearing users. MediaPipe Holistic landmarks feed a CNN + Bi-GRU (or Bi-LSTM) model with attention, trained on **BdSLW60** (60 Bangla sign words, 9,307 trials, 18 signers). Output is shown in **Bangla and English**, with speech.

```
package.json, serve.js          ← `npm start` runs the website locally
BdSL_SignToText_Kaggle.ipynb   ← run this on Kaggle (everything end to end)
pipeline/
  labels.json                  60 words: id, Bangla, English, category
  common.py                    cleaning, normalisation, features, augmentation (shared logic)
  extract_landmarks.py         step 1: videos → MediaPipe Holistic landmarks (cached, resumable)
  eda.py                       step 2: class balance, signers, lengths, missing frames
  train.py                     step 3: CV, final model, test, per-class metrics, export
  make_synthetic.py            fake data for a quick smoke test only
web/                           the website (static files)
  index.html, js/app.js        UI, 3D hand (three.js), studio, teach mode, dashboard
  js/signtext.js               JavaScript port of common.py + the model (verified against Keras)
  mediapipe/                   MediaPipe Holistic for the browser (Apache-2.0)
  results.json                 dashboard data (replace with your Kaggle run)
  model/model.json             ← put your trained model here (not included yet)
tests/                         parity, photo, handshape and video tests; screenshots; notebook builder
```

## 1. Train (Kaggle, GPU)
1. New notebook → *File → Import notebook* → `BdSL_SignToText_Kaggle.ipynb`.
2. *Add Input* → **BdSLW60** (`hasaniut/bdslw60`). Settings: GPU on, Internet on.
3. *Save & Run All*. Landmark extraction takes a few hours the first time (cached), training ~20–40 min.
4. Download `ishara_model.zip` (model.json, results.json, charts, model.keras).

Locally instead: `pip install -r requirements.txt`, then
```
python pipeline/extract_landmarks.py --data path/to/BdSLW60 --out work/landmarks.pkl
python pipeline/train.py --data work/landmarks.pkl --out work/run
```

## 2. What the training does
| Problem | Fix in this pipeline |
|---|---|
| Hands lost for a few frames | linear interpolation over gaps ≤ 8 frames, edge fill |
| Signers at different distances / positions | centre on mid-shoulder, divide by shoulder width |
| Left-handed signers | detect the dominant hand, mirror so it is always "right" |
| Different sign speeds and lengths | resample every sign to 32 frames |
| Class imbalance | balanced sampler (default) or `--balance weights`; label smoothing 0.1 |
| Small data / overfitting | rotation, scale, shift, time-crop, noise, hand-dropout augmentation; dropout; AdamW + cosine LR; early stopping |
| Leaky validation | StratifiedGroupKFold **grouped by signer**; test signers U4, U8 never seen (same split as the paper) |
| Photos (single frame) | 8% of training samples are still frames, so a photo still gets a sensible guess |

Model: Conv1D(128,k5)+BN → Conv1D(128,k3)+BN → Bi-GRU(96) → Bi-GRU(64) → attention pooling + average pooling → Dense(128) → softmax(60).
Features per frame (368): 49 body-relative points, hand shape relative to each wrist, hand-present flags, and frame-to-frame deltas.

Outputs: `results.json` (EDA, per-fold CV accuracy/F1, training curves, test accuracy, top-5, macro F1, per-class accuracy/precision/recall/F1, confusion matrix), `model.json` (for the website), `model.keras`, PNG charts.

Published baselines on the same split: SVM 67.6 %, attention Bi-LSTM 75.1 % (Rubaiyeat et al., 2024).

## 3. Run the website
Needs [Node.js](https://nodejs.org) 16 or newer; nothing else to install.
```
npm start                          # opens http://localhost:8000
```
Run it in the folder that holds `package.json` (the top folder of the zip). If port 8000 is busy it tries 8001, 8002 and so on.
`npm test` runs the Python-vs-JavaScript parity test and the handshape test.
Without Node: `cd web` then `python -m http.server 8000`.
The live camera needs `localhost` or `https`. Copy your `model.json` to `web/model/model.json` (or use **Load trained model.json** in the studio) and `results.json` to `web/results.json`.
No model yet? Use **Teach**: record 3 samples per word and the page recognises them by nearest-neighbour matching on the same features.

## 4. Photo hand-sign model (BdSL47): train it yourself in about a minute
Static signs from a photo (digits ০–৯ and 37 letters) come from a model trained on **BdSL47**: 47 one-handed signs, 10 signers each, MediaPipe hand points, CC BY 4.0.
1. Download the BdSL47 CSV files: Mendeley Data `10.17632/pbb3w3f92y` (or on Kaggle: *Bangla Sign Language Dataset CSV Files*).
2. Train (no GPU, only numpy + scikit-learn):
   ```
   pip install numpy scikit-learn
   python pipeline/train_handsign.py --data "C:\path\to\Bangla Sign Language Dataset CSV Files"
   ```
   It writes `web/model/handsign.json`; `npm start` then loads it automatically. Or run `BdSL47_HandSign_Kaggle.ipynb` on Kaggle.
3. It reports signer-independent 5-fold accuracy (new people), per-sign accuracy, and how often the website's rule (≥ 60% sure and 25 points ahead) accepts a photo.

Letter names: only ০–৯ and অ (00), চ (14), দ (26), ঁ (36) are confirmed from the paper; the others show as "Letter sign NN" until you fill `pipeline/handsign_labels.json` from Table 2 of the BdSL47 paper and train again.

Photos are checked in this order: your taught photo samples → the BdSL47 hand-sign model → the 60-word model (only with head and shoulders in view) → built-in hand signs.

## 5. Photos: what to expect
A sign word in BdSLW60 is a movement, so a photo holds only one moment of it. The page handles photos like this:

| Photo | What the page does |
|---|---|
| No hand in it (cat, cup, noise...) | "No hands found" — nothing added |
| A built-in hand sign (no teaching needed) | numbers 1–10 by counted fingers (6–10 = open hand + other hand), thumbs up (ভালো), thumbs down (খারাপ), OK (ঠিক আছে), I love you (ভালোবাসি), call me (ফোন করো), fist (মুষ্টি) |
| Any other handshape, nothing taught | "this handshape is not a built-in sign" — nothing added |
| A hand close-up, taught with Teach → *Sample from photo* | the taught word (e.g. মা) if every finger and the hand angle match; otherwise "Not a sign I know" |
| Head, shoulders and hands, with a trained `model.json` | the model's word, only if confidence ≥ 50% and at least 20 points ahead of the second word |
| A hand close-up with only the trained model | "Hand found, but no head and shoulders in view" — the 60-word model needs the upper body |

Why the first version said "No hands found" on a clear palm: MediaPipe Holistic finds hands *through the body*. In a close-up it sometimes finds no body (so no hands), and sometimes invents one (a "nose" on the palm). Photos now also go through MediaPipe Hands, a dedicated hand detector, and `bodyOK()` throws away invented bodies.

## 6. Checks done
* `tests/parity.js`: Python features vs JavaScript features max diff 1.8e-7, Keras vs JavaScript probabilities max diff 1.8e-7, top-1 agreement 6/6.
* `tests/photo_suite.py` (Chrome): 13 photos × 3 situations (no model, palm taught as মা, trained model) = 39 checks, 0 failures — palm variants (rotated ±10–12°, mirrored, zoomed, darker, 3× size) give মা only when taught; cat, cup, rocket, astronaut, noise, gradient give "No hands found"; nothing wrong is ever added.
* `tests/handshape_test.js`: real palm landmarks vs. the same hand with fingers bent (fist, point, V, pinky down, thumb folded, half-curled): all rejected (distance 1.76–3.68 vs. limit 1.0); same palm variants match (≤ 0.34); two taught words are told apart; an invented body is rejected by `bodyOK`.
* `tests/handsign_test.js`: built-in signs on real photos (palm → পাঁচ ×6, V sign → দুই ×3) and on the real 3D hand bent at its joints into every built-in sign, tilted ±20–25°, two-hand 7 and 10, and half-bent fingers that must say "not sure": 28/28 pass.
* `tests/photo_suite.py` now has 16 photos × 3 situations = 48 checks, 0 failures.
* Hand-sign model: `train_handsign.py` on BdSL47-format test CSVs (78 files, 7,800 samples, 12 signers) ran in 29 s; JavaScript vs Python features identical, probabilities within 8e-9, 9/9 same answers (`tests/handsign_parity.js`); in Chrome with that model, 16/16 photos right (palm → ৫, V sign → ২, 6 pictures without hands → nothing) — `tests/handmodel_browser.py`. The test CSVs are made from a real hand bent into shapes, not real BdSL47 data.
* `tests/video_test.py`: a hand-only video with the trained model adds no word.
* Full pipeline smoke test on synthetic landmarks (`make_synthetic.py`): extraction format → EDA → 5-fold CV → test → export → website.
