{
/* ================================================================ data */
const LABELS = [["W1","বাবা","Father","family"],["W2","আত্মীয়","Relatives","family"],["W3","ভাই","Brother","family"],["W4","বোন","Sister","family"],["W5","বউ","Wife","family"],["W6","চাচা","Paternal uncle","family"],["W7","চাচী","Paternal aunt","family"],["W8","দাদা/নানা","Grandfather","family"],["W9","দাদী/নানী","Grandmother","family"],["W10","দায়িত্ব","Responsibility","family"],["W11","দেবর","Brother-in-law","family"],["W12","দুলাভাই","Sister's husband","family"],["W19","কন্যা","Daughter","family"],["W20","মা","Mother","family"],["W37","আম","Mango","food"],["W38","আলু","Potato","food"],["W39","আনারস","Pineapple","food"],["W40","আঙুর","Grapes","food"],["W41","আপেল","Apple","food"],["W42","বিস্কুট","Biscuits","food"],["W43","বরই","Jujube","food"],["W44","কেক","Cake","food"],["W45","চা","Tea","food"],["W46","চাল","Rice","food"],["W47","চিনি","Sugar","food"],["W48","চিপস","Chips","food"],["W49","চকলেট","Chocolate","food"],["W50","ডাল","Lentils","food"],["W91","বোতাম","Button","things"],["W92","টুপি","Cap","things"],["W93","চাদর","Shawl","things"],["W94","চিরুনি","Comb","things"],["W95","চশমা","Spectacles","things"],["W96","চুড়ি","Bangles","things"],["W97","ক্লিপ","Clip","things"],["W98","ক্রিম","Cream","things"],["W99","তথ্য","Data","things"],["W100","দেনাদার","Indebted","things"],["W111","জমজ","Twin baby","things"],["W112","জুতা","Shoe","things"],["W211","টুথপেস্ট","Toothpaste","home"],["W212","টি-শার্ট","T-shirt","home"],["W213","টিউবলাইট","Tubelight","home"],["W214","টিভি","Television","home"],["W215","এসি","Air conditioner","home"],["W216","অ্যাপার্টমেন্ট","Apartment","home"],["W217","অডিও ক্যাসেট","Audio cassette","home"],["W218","আয়না","Mirror","home"],["W219","বালতি","Bucket","home"],["W220","বালু","Sand","home"],["W351","এইডস","AIDS","health"],["W352","বাত","Arthritis","health"],["W353","ব্যান্ডেজ","Bandage","health"],["W354","ক্যাপসুল","Capsule","health"],["W355","চিকিৎসা","Treatment","health"],["W356","চোখ ওঠা","Conjunctivitis","health"],["W357","ডেঙ্গু","Dengue","health"],["W358","ডাক্তার","Doctor","health"],["W359","দংশন","Bite","health"],["W360","দুর্বল","Weak","health"]]
  .map(([id, bn, en, cat]) => ({ id, bn, en, cat }));
const BY_ID = Object.fromEntries(LABELS.map(l => [l.id, l]));
SignText.HAND_SIGNS.forEach(h => { BY_ID[h.id] = { ...h, cat: "hand" }; });  // built-in photo hand signs
const CATS = { all: ["All", "সব"], family: ["Family", "পরিবার"], food: ["Food", "খাবার"], things: ["Things", "জিনিস"], home: ["Home", "ঘর"], health: ["Health", "স্বাস্থ্য"], hand: ["Hand signs (photo)", "হাতের ইশারা (ছবি)"] };
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } } };
const pct = x => (x * 100).toFixed(1) + "%";

/* ================================================================ i18n */
const TX = {
  brand: ["Ishara", "ইশারা"], nStudio: ["Studio", "স্টুডিও"], nTeach: ["Teach", "শেখান"], nInsights: ["Insights", "ফলাফল"], nPipeline: ["How it works", "কীভাবে কাজ করে"], nWords: ["60 words", "৬০টি শব্দ"],
  heroH: ["<em>Signs</em> become sentences.", "<em>ইশারা</em> হয়ে ওঠে বাক্য।"],
  heroP: ["Show a Bangla sign to your camera, drop in a video or a photo. Ishara tracks 49 body and hand points and turns them into Bangla and English words, live.", "ক্যামেরার সামনে বাংলা ইশারা দেখান, অথবা একটি ভিডিও বা ছবি দিন। ইশারা শরীর ও হাতের ৪৯টি বিন্দু অনুসরণ করে সেগুলোকে বাংলা ও ইংরেজি শব্দে রূপ দেয়।"],
  ctaTry: ["Open the studio", "স্টুডিও খুলুন"], ctaRes: ["See model results", "মডেলের ফলাফল দেখুন"],
  sW: ["Bangla sign words", "বাংলা ইশারা শব্দ"], sV: ["video trials in BdSLW60", "BdSLW60-এ ভিডিও ট্রায়াল"], sS: ["signers", "ইশারাকারী"], chipConf: ["landmarks tracked", "ল্যান্ডমার্ক ট্র্যাক হচ্ছে"],
  stH: ["Recognition studio", "শনাক্তকরণ স্টুডিও"],
  stP: ["Pick a source. Each sign is cut out automatically when your hands appear and drop again, then decoded into a word and added to the sentence.", "একটি উৎস বেছে নিন। হাত ওঠা ও নামার সাথে সাথে প্রতিটি ইশারা আলাদা করে শব্দে রূপান্তর করা হয় এবং বাক্যে যোগ হয়।"],
  tCam: ["Live camera", "লাইভ ক্যামেরা"], tVid: ["Video file", "ভিডিও ফাইল"], tImg: ["Photo", "ছবি"],
  mHello: ["Ready when you are", "আপনি প্রস্তুত হলেই শুরু"], mHello2: ["Start the camera, or open a video or photo of a sign.", "ক্যামেরা চালু করুন, অথবা একটি ইশারার ভিডিও বা ছবি খুলুন।"],
  camStart: ["Start camera", "ক্যামেরা চালু"], camStop: ["Stop camera", "ক্যামেরা বন্ধ"], thr: ["Confidence", "নিশ্চয়তা"],
  pickVid: ["Choose a video", "ভিডিও বাছুন"], pickImg: ["Choose a photo", "ছবি বাছুন"],
  imgNote: ["Built in: numbers 1–10, thumbs up/down, OK, I love you, call me, fist. Other signs: teach them, or use the trained model. Unsure answers are never added.", "বিল্ট-ইন: ১–১০ সংখ্যা, থাম্বস আপ/ডাউন, ঠিক আছে, ভালোবাসি, ফোন করো, মুষ্টি। অন্য ইশারা: শিখিয়ে দিন বা প্রশিক্ষিত মডেল ব্যবহার করুন। অনিশ্চিত উত্তর যোগ হয় না।"],
  sent: ["Sentence", "বাক্য"], outPh: ["Recognised words appear here.", "শনাক্ত শব্দগুলো এখানে দেখা যাবে।"],
  speak: ["Speak", "শুনুন"], copy: ["Copy", "কপি"], undo: ["Undo word", "শেষ শব্দ মুছুন"], clear: ["Clear", "মুছে ফেলুন"], loadModel: ["Load trained model.json", "প্রশিক্ষিত model.json লোড"],
  tH: ["Teach it your signs", "নিজের ইশারা শেখান"],
  tP: ["No trained model yet? Pick a word, then sign it 3 times with the camera or a video. Ishara stores the landmark sequences in this browser and matches new signs against them. A model trained on BdSLW60 takes over once you load it.", "এখনও প্রশিক্ষিত মডেল নেই? একটি শব্দ বেছে ক্যামেরা বা ভিডিওতে ৩ বার ইশারা করুন। ইশারা এই ব্রাউজারে ল্যান্ডমার্ক সংরক্ষণ করে নতুন ইশারার সাথে মিলিয়ে দেখে। BdSLW60-এ প্রশিক্ষিত মডেল লোড করলে সেটিই কাজ করবে।"],
  tHow: ["Record the sign once with the camera (it stops when your hands drop), or add photos of the handshape. 3 samples per word work best; a photo is matched only against photo samples.", "ক্যামেরায় একবার ইশারা করুন (হাত নামালে থামবে), অথবা হাতের আকারের ছবি দিন। প্রতি শব্দে ৩টি নমুনা ভালো কাজ করে; ছবি শুধু ছবির নমুনার সাথে মেলানো হয়।"],
  tRec: ["Record a sample", "নমুনা রেকর্ড"], tFromVid: ["Sample from video", "ভিডিও থেকে নমুনা"], tClear: ["Forget all samples", "সব নমুনা মুছুন"], tFromImg: ["Sample from photo", "ছবি থেকে নমুনা"],
  iP: ["Everything the training script measures: data quality, class balance, signer-grouped cross-validation, and accuracy for each of the 60 words on signers the model never saw.", "প্রশিক্ষণ স্ক্রিপ্ট যা মাপে: ডেটার মান, শ্রেণি ভারসাম্য, ইশারাকারী-ভিত্তিক ক্রস-ভ্যালিডেশন, এবং অদেখা ইশারাকারীদের উপর ৬০টি শব্দের প্রতিটির নির্ভুলতা।"],
  sampleB: ["Sample run.", "নমুনা রান।"], sampleT: ["These numbers come from the pipeline smoke test on synthetic landmarks, not BdSLW60. Run the Kaggle notebook and load its results.json here.", "এই সংখ্যাগুলো কৃত্রিম ল্যান্ডমার্কে পাইপলাইন পরীক্ষার, BdSLW60-এর নয়। Kaggle নোটবুক চালিয়ে results.json এখানে লোড করুন।"],
  loadRes: ["Load results.json", "results.json লোড"],
  cvH: ["Cross-validation by signer", "ইশারাকারী অনুযায়ী ক্রস-ভ্যালিডেশন"], cvP: ["Each fold holds out whole signers, so the score reflects new people.", "প্রতিটি ফোল্ডে পুরো ইশারাকারী বাদ রাখা হয়, তাই স্কোর নতুন মানুষের জন্য প্রযোজ্য।"],
  balH: ["Class balance", "শ্রেণি ভারসাম্য"], qH: ["Data quality", "ডেটার মান"], qP: ["Share of frames where the tracker lost a part. Short gaps are filled by interpolation before training.", "যেসব ফ্রেমে ট্র্যাকার কোনো অংশ হারিয়েছে তার হার। প্রশিক্ষণের আগে ছোট ফাঁক ইন্টারপোলেশনে পূরণ করা হয়।"],
  lenH: ["Sign length", "ইশারার দৈর্ঘ্য"], pcH: ["Accuracy per word (test signers)", "প্রতিটি শব্দের নির্ভুলতা (টেস্ট ইশারাকারী)"], pcP: ["Sorted from hardest to easiest. Colour runs from coral (weak) to green (strong).", "কঠিন থেকে সহজ ক্রমে সাজানো। লাল দুর্বল, সবুজ শক্তিশালী।"],
  cmH: ["Confusion matrix", "কনফিউশন ম্যাট্রিক্স"], cmP: ["Rows are true words, columns predictions; a bright diagonal is good.", "সারি আসল শব্দ, কলাম পূর্বাভাস; উজ্জ্বল কর্ণ মানে ভালো।"],
  refH: ["Where this stands", "তুলনা"], refP: ["Published BdSLW60 results on the same signer-independent test split.", "একই ইশারাকারী-স্বাধীন টেস্ট বিভাজনে প্রকাশিত BdSLW60 ফলাফল।"],
  pH: ["How it works", "কীভাবে কাজ করে"], pP: ["The same preprocessing runs in Python for training and in this page for recognition, so the model always sees the same kind of input.", "প্রশিক্ষণে Python-এ এবং শনাক্তকরণে এই পেজে একই প্রিপ্রসেসিং চলে, তাই মডেল সবসময় একই ধরনের ইনপুট পায়।"],
  runK: ["Train on Kaggle (GPU, BdSLW60 attached)", "Kaggle-এ প্রশিক্ষণ (GPU, BdSLW60 যুক্ত)"],
  wH: ["The 60-word vocabulary", "৬০ শব্দের শব্দভান্ডার"], wP: ["Family, food, everyday things, home and health: the BdSLW60 words the model learns to read.", "পরিবার, খাবার, নিত্যপ্রয়োজনীয় জিনিস, ঘর ও স্বাস্থ্য: মডেল যে BdSLW60 শব্দগুলো পড়তে শেখে।"],
  foot: ["Ishara · MediaPipe Holistic + CNN / Bi-GRU · trained on BdSLW60 · runs in your browser, nothing is uploaded.", "ইশারা · MediaPipe Holistic + CNN / Bi-GRU · BdSLW60-এ প্রশিক্ষিত · আপনার ব্রাউজারেই চলে, কিছুই আপলোড হয় না।"],
};
let lang = store.get("ishara.lang", "en");
const tr = k => (TX[k] || [k, k])[lang === "bn" ? 1 : 0];
function applyLang() {
  document.documentElement.lang = lang;
  $$("[data-t]").forEach(el => { el.innerHTML = tr(el.dataset.t); });
  $("#lgEn").setAttribute("aria-pressed", lang === "en"); $("#lgBn").setAttribute("aria-pressed", lang === "bn");
  $("#camBtn").innerHTML = tr(camOn ? "camStop" : "camStart");
  renderVocab(); renderGrid(); renderLib(); renderFlow(); if (results) renderResults(results); setModelStatus();
}

/* ================================================================ 3D hand */
const HC = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
const POSES = [[0,0,0,0,0],[1.1,0,1.6,1.6,1.6],[1.1,0,0,1.6,1.6],[0,1.6,1.6,1.6,1.6],[0.8,0.95,0.1,0.05,0],[1.2,1.6,1.6,1.6,1.6],[1,1.6,1.6,1.6,0]];
const BASES = [[-0.32,0.22,0.05],[-0.24,0.9,0],[0,0.95,0],[0.22,0.9,0],[0.42,0.78,0]], SPR = [-0.55,-0.12,0,0.12,0.26], LEN = [[.36,.3,.26],[.42,.26,.2],[.46,.3,.22],[.42,.28,.2],[.34,.22,.18]];
function procHand(curl) {
  const P = [[0, 0, 0]];
  for (let f = 0; f < 5; f++) {
    let p = BASES[f].slice(); P.push(p.slice()); let th = 0;
    for (let j = 0; j < 3; j++) {
      th += curl[f] * (j ? 1.0 : 0.75);
      let d = f === 0 ? [-0.8 * Math.cos(th) + 0.55 * Math.sin(th), 0.6 * Math.cos(th), -0.6 * Math.sin(th)] : [SPR[f] * Math.cos(th), Math.cos(th), -Math.sin(th)];
      const n = Math.hypot(...d); p = p.map((v, i) => v + d[i] / n * LEN[f][j]); P.push(p.slice());
    }
  }
  return P; // 21 points, mediapipe order
}
function makeHand3D(canvas, hero) {
  if (!window.THREE) return null;
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  R.setPixelRatio(Math.min(2, devicePixelRatio));
  const S = new THREE.Scene(), C = new THREE.PerspectiveCamera(hero ? 38 : 34, 1, .1, 100);
  C.position.set(0, 0.2, hero ? 5.6 : 4.4);
  S.add(new THREE.AmbientLight(0x88ffcc, .55));
  const l1 = new THREE.PointLight(0x3ddc97, 2.2, 20); l1.position.set(2, 2, 3); S.add(l1);
  const l2 = new THREE.PointLight(0xf42a41, 1.8, 20); l2.position.set(-3, -1, 2); S.add(l2);
  const g = new THREE.Group(); S.add(g);
  const jm = new THREE.MeshStandardMaterial({ color: 0xeafff5, emissive: 0x1d8f65, roughness: .3, metalness: .2 });
  const tm = new THREE.MeshStandardMaterial({ color: 0xffd1d6, emissive: 0xf42a41, emissiveIntensity: .8, roughness: .3 });
  const bm = new THREE.MeshStandardMaterial({ color: 0x3ddc97, emissive: 0x0b6b4a, transparent: true, opacity: .85, roughness: .25, metalness: .4 });
  const tips = [4, 8, 12, 16, 20];
  const joints = [...Array(21)].map((_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(i === 0 ? .1 : tips.includes(i) ? .075 : .065, 20, 14), tips.includes(i) ? tm : jm); g.add(m); return m; });
  const cyl = new THREE.CylinderGeometry(.038, .038, 1, 12), up = new THREE.Vector3(0, 1, 0);
  const bones = HC.map(() => { const m = new THREE.Mesh(cyl, bm); g.add(m); return m; });
  const palm = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x3ddc97, emissive: 0x0b6b4a, transparent: true, opacity: .25, side: THREE.DoubleSide }));
  palm.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(4 * 9), 3)); g.add(palm);
  let ring, sprites = [];
  if (hero) {
    ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, .012, 8, 120), new THREE.MeshBasicMaterial({ color: 0x3ddc97, transparent: true, opacity: .35 }));
    ring.rotation.x = 1.25; ring.position.y = -.2; S.add(ring);
    const r2 = ring.clone(); r2.scale.setScalar(1.3); r2.material = ring.material.clone(); r2.material.opacity = .15; S.add(r2); ring.r2 = r2;
    const letters = "অআইঈউএওকখগঘচছজঝটঠডঢতথদধনপফবভমযরলশসহ";
    for (let i = 0; i < 46; i++) {
      const cv = document.createElement("canvas"); cv.width = cv.height = 64; const x = cv.getContext("2d");
      x.font = "700 44px 'Baloo Da 2', sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = i % 5 ? "#9fe9c6" : "#ff8b98"; x.fillText(letters[i % letters.length], 32, 36);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: .2 + Math.random() * .5, depthWrite: false }));
      const a = Math.random() * Math.PI * 2, rad = 1.8 + Math.random() * 2.2;
      sp.userData = { a, rad, y: (Math.random() - .5) * 4, sp: .08 + Math.random() * .18 };
      sp.scale.setScalar(.22 + Math.random() * .28); S.add(sp); sprites.push(sp);
    }
  }
  let cur = procHand(POSES[0]).map(p => new THREE.Vector3(...p)), target = null, liveUntil = 0, mx = 0, my = 0, visible = true;
  const v = new THREE.Vector3();
  canvas.addEventListener("pointermove", e => { const r = canvas.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - .5; my = (e.clientY - r.top) / r.height - .5; });
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(canvas);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const api = { poseIndex: 0, onPose: null,
    setLandmarks(lms, mirrorX) {
      if (!lms) return;
      const w = lms[0], m9 = lms[9], sc = 1 / (Math.hypot(m9.x - w.x, m9.y - w.y) + 1e-6) * 0.95;
      target = lms.map(p => new THREE.Vector3((p.x - w.x) * sc * (mirrorX ? -1 : 1), -(p.y - w.y) * sc - .6, -(p.z - w.z) * sc));
      liveUntil = performance.now() + 600;
    } };
  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible) return;
    const W = canvas.clientWidth, H = canvas.clientHeight;
    if (canvas.width !== Math.round(W * R.getPixelRatio()) || canvas.height !== Math.round(H * R.getPixelRatio())) { R.setSize(W, H, false); C.aspect = W / H; C.updateProjectionMatrix(); }
    const t = reduce ? 0 : now / 1000;
    let goal;
    if (target && now < liveUntil) goal = target;
    else {
      const k = Math.floor(t / 2.4) % POSES.length, nx = POSES[(k + 1) % POSES.length];
      if (k !== api.poseIndex) { api.poseIndex = k; api.onPose && api.onPose(k); }
      const pa = procHand(POSES[k]), pb = procHand(nx), q = Math.max(0, (t % 2.4 - 1.5) / .9), e2 = q * q * (3 - 2 * q);
      goal = pa.map((p, i) => new THREE.Vector3(p[0] + (pb[i][0] - p[0]) * e2, p[1] - .6 + (pb[i][1] - p[1]) * e2, p[2] + (pb[i][2] - p[2]) * e2));
    }
    cur.forEach((p, i) => p.lerp(goal[i], .22));
    joints.forEach((m, i) => m.position.copy(cur[i]));
    HC.forEach(([a, b], i) => { const A = cur[a], B = cur[b]; v.subVectors(B, A); const L = v.length(); bones[i].position.copy(A).addScaledVector(v, .5); bones[i].scale.set(1, L, 1); bones[i].quaternion.setFromUnitVectors(up, v.normalize()); });
    const pa = palm.geometry.attributes.position.array, tri = [[0, 5, 9], [0, 9, 13], [0, 13, 17], [0, 1, 5]];
    tri.forEach((tt, i) => tt.forEach((j, q) => { pa[i * 9 + q * 3] = cur[j].x; pa[i * 9 + q * 3 + 1] = cur[j].y; pa[i * 9 + q * 3 + 2] = cur[j].z; }));
    palm.geometry.attributes.position.needsUpdate = true; palm.geometry.computeVertexNormals();
    g.rotation.y = Math.sin(t * .5) * .45 + mx * .8; g.rotation.x = -.1 + my * .5 + Math.sin(t * .37) * .08; g.position.y = Math.sin(t * .9) * .06 + (hero ? .25 : .5);
    if (ring) { ring.rotation.z = t * .2; ring.r2.rotation.z = -t * .12; ring.r2.rotation.x = 1.25; ring.r2.position.y = -.2; }
    sprites.forEach(s => { const u = s.userData; s.position.set(Math.cos(u.a + t * u.sp) * u.rad, u.y + Math.sin(t * u.sp * 3 + u.a) * .2, Math.sin(u.a + t * u.sp) * u.rad - 1); });
    R.render(S, C);
  }
  requestAnimationFrame(frame);
  return api;
}

/* ================================================================ state */
let model = null, handModel = null, results = null, camOn = false, holistic = null, mpReady = false, mode = "cam", stream = null;
let teach = store.get("ishara.teach.v1", []).map(e => ({ label: e.label, X: decodeX(e.q) }));
let photoTeach = store.get("ishara.photo.v2", []).map(e => ({ label: e.label, n: e.n, v: Float32Array.from(e.v) }));
let selWord = LABELS[13].id, armed = false, seqM = null, photoM = null;
const sentence = []; // {id, p}
function encodeX(X) { const q = new Int16Array(X.length); for (let i = 0; i < X.length; i++) q[i] = Math.max(-32767, Math.min(32767, Math.round(X[i] * 1000))); let s = ""; const u = new Uint8Array(q.buffer); for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); }
function decodeX(b) { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); const q = new Int16Array(u.buffer), X = new Float32Array(q.length); for (let i = 0; i < q.length; i++) X[i] = q[i] / 1000; return X; }
const storageFull = () => { $("#tStat").textContent = lang === "bn" ? "ব্রাউজারের স্টোরেজ ভরা বা বন্ধ; পেজ বন্ধ না করা পর্যন্ত নমুনা থাকবে।" : "Browser storage is full or blocked; samples last until you close the page."; };
function saveTeach() { if (!store.set("ishara.teach.v1", teach.map(e => ({ label: e.label, q: encodeX(e.X) })))) storageFull(); rebuild(); }
function savePhoto() { if (!store.set("ishara.photo.v2", photoTeach.map(e => ({ label: e.label, n: e.n, v: Array.from(e.v, x => +x.toFixed(4)) })))) storageFull(); rebuild(); }
/* matchers that can answer "unknown" (signtext.js Matcher): video/live samples by feature RMS distance,
   photo samples by mean landmark distance in hand-size units */
function rebuild() {
  seqM = teach.length ? new SignText.Matcher(teach.map(e => ({ label: e.label, n: 0, v: e.X })), SignText.rmsDist, 0.12, 0.06, 0.2) : null;
  photoM = photoTeach.length ? new SignText.Matcher(photoTeach, SignText.photoDist, 1, 1, 1) : null;
}
rebuild();

function setModelStatus() {
  const d = $("#mdDot"), t = $("#mdTxt"); if (!d) return;
  const nW = new Set([...teach, ...photoTeach].map(e => e.label)).size, nS = teach.length + photoTeach.length;
  if (model) { d.className = "dot ok"; t.textContent = (lang === "bn" ? `মডেল লোড হয়েছে (${model.cell.toUpperCase()}, ${model.labels.length}টি শব্দ)` : `Trained model loaded (${model.cell.toUpperCase()}, ${model.labels.length} words)`) + (nS ? (lang === "bn" ? ` + ${nS}টি শেখানো নমুনা` : ` + ${nS} taught samples`) : ""); }
  else if (nS) { d.className = "dot"; t.textContent = lang === "bn" ? `শেখানো মোড: ${nW}টি শব্দের ${nS}টি নমুনা` : `Teach mode: ${nS} samples of ${nW} words`; }
  else { d.className = "dot bad"; t.textContent = lang === "bn" ? "মডেল নেই — model.json লোড করুন বা নিচে ইশারা শেখান" : "No model yet — load model.json or teach signs below"; }
  if (handModel) { if (d.classList.contains("bad")) { d.className = "dot ok"; t.textContent = ""; } t.textContent += (t.textContent ? " · " : "") + (lang === "bn" ? `ছবির ইশারা মডেল: ${handModel.classes.length}টি চিহ্ন` : `Photo hand-sign model: ${handModel.classes.length} signs`); }
}

/* classify a run of frames. Returns {top, ok, why}: ok=false means "do not add a word".
   The 60-word model is only trusted when the head and shoulders are really in view
   (body-relative features) and its answer is confident and clearly ahead. */
function classify(frames) {
  if (!frames.length) return { top: [], ok: false, why: "empty" };
  const { X } = SignText.prepare(frames);
  const bodyShare = frames.filter(f => f.s[0]).length / frames.length;
  let best = null;
  if (seqM && frames.length > 1) {
    const m = seqM.match(X, 0);
    best = { top: m.ranked.map(r => ({ id: r.label, p: r.p })), ok: m.ok, why: m.reason };
    if (best.ok) return best;
  }
  if (model) {
    if (bodyShare < 0.5) return best && best.top.length ? best : { top: [], ok: false, why: "nobody" };
    const p = model.predict(X), still = frames.length === 1;
    const top = [...p].map((v, i) => ({ id: model.labels[i].id, p: v })).sort((a, b) => b.p - a.p).slice(0, 5);
    const ok = SignText.acceptModel(top, Math.max(+$("#thr").value, still ? 0.5 : 0), still ? 0.2 : 0.1);
    return { top, ok, why: ok ? "" : "unsure" };
  }
  return best || { top: [], ok: false, why: "nomodel" };
}

/* ================================================================ output */
function showTop(top, live) {
  const box = $("#top5");
  if (!top.length) { box.innerHTML = ""; return; }
  const b = BY_ID[top[0].id] || { bn: top[0].id, en: "" };
  $("#nowBn").textContent = b.bn; $("#nowEn").textContent = b.en + (live ? " …" : "");
  box.innerHTML = top.map(r => { const l = BY_ID[r.id] || { bn: r.id, en: "" }; return `<div><span>${esc(l.bn)} · ${esc(l.en)}</span><s><i style="width:${(r.p * 100).toFixed(1)}%"></i></s><b>${Math.round(r.p * 100)}%</b></div>`; }).join("");
}
const WHY = {
  nobody: ["Hand found, but no head and shoulders in view. The 60-word model reads signs with the upper body: step back, or teach this sign.", "হাত পাওয়া গেছে, কিন্তু মাথা ও কাঁধ দেখা যাচ্ছে না। ৬০ শব্দের মডেল শরীরসহ ইশারা পড়ে: একটু পিছিয়ে দাঁড়ান, অথবা ইশারাটি শেখান।"],
  unsure: ["Not sure — no word added", "নিশ্চিত নয় — কোনো শব্দ যোগ হয়নি"],
  "too-far": ["Not a sign I know — no word added", "পরিচিত কোনো ইশারা নয় — শব্দ যোগ হয়নি"],
  ambiguous: ["Too close to two words — no word added", "দুটি শব্দের মাঝামাঝি — শব্দ যোগ হয়নি"],
  "no-samples": ["No taught samples of this kind yet", "এই ধরনের শেখানো নমুনা নেই"],
  "teach-photo": ["Hand found. No word is taught for this handshape yet: Teach → choose the word → Sample from photo.", "হাত পাওয়া গেছে। এই হাতের আকারের জন্য কোনো শব্দ শেখানো হয়নি: শেখান → শব্দ বাছুন → ছবি থেকে নমুনা।"],
  nomodel: ["Load a model or teach words first", "মডেল লোড করুন বা শব্দ শেখান"],
  "unknown-shape": ["Hand found, but this handshape is not a built-in sign (numbers 1–10, thumbs up/down, OK, I love you, call me, fist) or a taught one. To add it: Teach → choose the word → Sample from photo.", "হাত পাওয়া গেছে, কিন্তু এই আকারটি বিল্ট-ইন ইশারা (১–১০ সংখ্যা, থাম্বস আপ/ডাউন, ঠিক আছে, ভালোবাসি, ফোন করো, মুষ্টি) বা শেখানো কোনো ইশারা নয়। যোগ করতে: শেখান → শব্দ বাছুন → ছবি থেকে নমুনা।"],
};
function showResult(c, live) {
  showTop(c.top, live);
  $("#top5").classList.toggle("dim", !c.ok && !live);
  if (!c.ok && !live) { $("#nowBn").textContent = "?"; $("#nowEn").textContent = (WHY[c.why] || WHY.unsure)[lang === "bn" ? 1 : 0]; }
  if (c.ok && c.source === "hand") $("#nowEn").textContent = BY_ID[c.top[0].id].en + (lang === "bn" ? " · BdSL47 মডেল" : " · BdSL47 model");
  if (c.ok && c.builtin) { $("#nowEn").textContent = BY_ID[c.top[0].id].en + (lang === "bn" ? " · হাতের ইশারা" : " · built-in hand sign"); $("#top5").innerHTML = ""; }
}
function renderSentence() {
  const ol = $("#outLang").value;
  const bn = sentence.map(s => BY_ID[s.id].bn).join(" "), en = sentence.map(s => BY_ID[s.id].en.toLowerCase()).join(" ");
  const enS = en ? en[0].toUpperCase() + en.slice(1) + "." : "";
  $("#outBn").innerHTML = sentence.length ? esc(ol === "en" ? enS : bn + (bn ? "।" : "")) : `<span class="ph">${tr("outPh")}</span>`;
  $("#outEn").textContent = ol === "both" ? enS : "";
}
function addWord(top) { if (!top.length) return; sentence.push({ id: top[0].id, p: top[0].p }); renderSentence(); }
$("#outLang").onchange = renderSentence;
$("#undo").onclick = () => { sentence.pop(); renderSentence(); };
$("#clear").onclick = () => { sentence.length = 0; renderSentence(); $("#seg").innerHTML = ""; };
$("#copy").onclick = async () => { const t = [$("#outBn").textContent, $("#outEn").textContent].filter(Boolean).join("\n"); try { await navigator.clipboard.writeText(t); $("#copy").textContent = "✓"; } catch (e) { $("#copy").textContent = "×"; } setTimeout(() => $("#copy").innerHTML = tr("copy"), 1200); };
$("#speak").onclick = () => {
  try {
    speechSynthesis.cancel(); const ol = $("#outLang").value;
    if (ol !== "en" && sentence.length) { const u = new SpeechSynthesisUtterance(sentence.map(s => BY_ID[s.id].bn).join(" ")); u.lang = "bn-BD"; speechSynthesis.speak(u); }
    if (ol !== "bn" && sentence.length) { const u = new SpeechSynthesisUtterance($("#outEn").textContent || $("#outBn").textContent); u.lang = "en-US"; speechSynthesis.speak(u); }
  } catch (e) { }
};

/* ================================================================ tracking */
const overlay = $("#overlay"), octx = overlay.getContext("2d"), video = $("#video"), photo = $("#photo");
const POSE_C = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16]];
function draw(res, w, h) {
  if (overlay.width !== w || overlay.height !== h) { overlay.width = w; overlay.height = h; }
  octx.clearRect(0, 0, w, h);
  const lw = Math.max(2, w / 260);
  const line = (pts, conn, col) => { octx.strokeStyle = col; octx.lineWidth = lw * 1.6; octx.shadowColor = col; octx.shadowBlur = 12; octx.beginPath(); conn.forEach(([a, b]) => { octx.moveTo(pts[a].x * w, pts[a].y * h); octx.lineTo(pts[b].x * w, pts[b].y * h); }); octx.stroke(); octx.shadowBlur = 0; };
  const dots = (pts, col, r) => { octx.fillStyle = col; pts.forEach(p => { octx.beginPath(); octx.arc(p.x * w, p.y * h, r, 0, 7); octx.fill(); }); };
  if (res.poseLandmarks) { line(res.poseLandmarks, POSE_C, "rgba(255,200,87,.9)"); dots([11, 12, 13, 14, 15, 16].map(i => res.poseLandmarks[i]), "#ffc857", lw * 2); }
  if (res.leftHandLandmarks) { line(res.leftHandLandmarks, HC, "#3ddc97"); dots(res.leftHandLandmarks, "#eafff5", lw * 1.6); }
  if (res.rightHandLandmarks) { line(res.rightHandLandmarks, HC, "#ff6b7d"); dots(res.rightHandLandmarks, "#fff0f2", lw * 1.6); }
}
let onRes = null;
let trackerP = null;
function ensureTracker() { if (!trackerP) trackerP = loadTracker().then(ok => { if (!ok) trackerP = null; return ok; }); return trackerP; }
async function loadTracker() {
  if (mpReady) return true;
  if (!window.Holistic) { mpStatus("bad", "MediaPipe Holistic could not load"); return false; }
  mpStatus("", lang === "bn" ? "ট্র্যাকার লোড হচ্ছে (~২০ MB, একবারই)…" : "Loading tracker (~20 MB, first time only)…");
  try {
    holistic = new Holistic({ locateFile: f => "mediapipe/" + f + (/\.(data|binarypb|tflite)$/.test(f) ? ".wasm" : "") }); // the artifact host only serves known binary types
    holistic.setOptions({ modelComplexity: 1, smoothLandmarks: true, refineFaceLandmarks: false, minDetectionConfidence: .5, minTrackingConfidence: .5 });
    holistic.onResults(r => onRes && onRes(r));
    await holistic.initialize();
    mpReady = true; mpStatus("ok", lang === "bn" ? "ট্র্যাকার প্রস্তুত — MediaPipe Holistic" : "Tracker ready — MediaPipe Holistic");
    return true;
  } catch (e) { mpStatus("bad", "Tracker failed: " + (e.message || e)); return false; }
}
function mpStatus(c, t) { $("#mpDot").className = "dot " + c; $("#mpTxt").textContent = t; }
async function track(src, w, h) {
  return new Promise(async res => { onRes = r => { onRes = null; res(r); }; try { await holistic.send({ image: src }); } catch (e) { onRes = null; res(null); } });
}
const msg = (b, s) => { const m = $("#msg"); if (!b) { m.hidden = true; return; } m.hidden = false; m.innerHTML = `<div><b>${esc(b)}</b><span>${esc(s || "")}</span></div>`; };
const recUI = (on, t) => { $("#rec").classList.toggle("on", on); $("#recTxt").textContent = t; };

/* ---- live camera segmentation */
let seg = [], pre = [], active = false, absent = 0, run = 0, sinceLive = 0, noBody = 0;
function onLiveFrame(f, res) {
  const hands = f.s[1] || f.s[2];
  if (!active) {
    pre.push(f); if (pre.length > 4) pre.shift();
    run = hands ? run + 1 : 0;
    if (run >= 3) { active = true; seg = pre.slice(); absent = 0; recUI(true, armed ? "teaching…" : "signing…"); }
    return;
  }
  seg.push(f); absent = hands ? 0 : absent + 1; sinceLive++;
  if (!armed && sinceLive >= 8 && seg.length >= 10 && (model || seqM)) { sinceLive = 0; const c = classify(seg); if (c.top.length) showTop(c.top, true); }
  if (absent >= 10 || seg.length >= 120) {
    const clip = seg.slice(0, seg.length - absent); active = false; run = 0; seg = []; recUI(false, "idle");
    if (clip.length >= 8) finishSegment(clip);
  }
}
function finishSegment(clip) {
  if (armed) { addSample(clip); return; }
  if (!model && !seqM) { msgHint(); return; }
  const c = classify(clip); showResult(c, false);
  if (c.ok) { addWord(c.top); pushSeg(c.top[0], 1); } else pushSeg(null, 1);
}
function msgHint() { $("#nowBn").textContent = "?"; $("#nowEn").textContent = WHY.nomodel[lang === "bn" ? 1 : 0]; $("#top5").innerHTML = ""; }
function pushSeg(top, w) {
  if (!top) { $("#seg").insertAdjacentHTML("beforeend", `<i style="flex:${w};background:var(--line);color:var(--mute)" title="not recognised">?</i>`); return; }
  const l = BY_ID[top.id]; $("#seg").insertAdjacentHTML("beforeend", `<i style="flex:${w}" title="${esc(l.en)} ${Math.round(top.p * 100)}%">${esc(l.bn)}</i>`);
}

async function camLoop() {
  if (!camOn) return;
  if (video.readyState >= 2 && mpReady) {
    const r = await track(video);
    if (r && camOn) {
      draw(r, video.videoWidth, video.videoHeight);
      const f = SignText.frameFromHolistic(r, video.videoWidth, video.videoHeight);
      const hl = r.rightHandLandmarks || r.leftHandLandmarks; if (hl) { mini && mini.setLandmarks(hl, true); hero && hero.setLandmarks(hl, true); }
      noBody = (f.s[1] || f.s[2]) && !f.s[0] ? noBody + 1 : 0;
      if (noBody === 20 && model && !seqM) recUI(false, lang === "bn" ? "মাথা ও কাঁধ দেখান" : "show head and shoulders");
      onLiveFrame(f, r);
    }
  }
  requestAnimationFrame(camLoop);
}
async function startCam() {
  if (camOn) { stopCam(); return; }
  setMode("cam");
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { width: 960, height: 720, facingMode: "user" }, audio: false }); }
  catch (e) {
    msg(lang === "bn" ? "ক্যামেরা পাওয়া যায়নি" : "Camera unavailable here", lang === "bn" ? "এই ভিউয়ারে ক্যামেরা বন্ধ থাকতে পারে। ভিডিও বা ছবি ব্যবহার করুন, অথবা ডাউনলোড করা সাইটটি নিজের কম্পিউটারে চালান।" : "This viewer may block the camera. Use a video or photo, or run the downloaded site on your computer (python -m http.server).");
    return;
  }
  video.srcObject = stream; video.classList.add("mirror"); overlay.classList.add("mirror"); await video.play();
  msg(null); camOn = true; $("#camBtn").innerHTML = tr("camStop");
  if (await ensureTracker()) camLoop();
}
function stopCam() { camOn = false; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; $("#camBtn").innerHTML = tr("camStart"); recUI(false, "idle"); octx.clearRect(0, 0, overlay.width, overlay.height); armed = false; }
$("#camBtn").onclick = startCam;
$("#thr").oninput = e => $("#thrV").textContent = Math.round(e.target.value * 100) + "%";

/* ---- video files */
function segmentsOf(frames, gap = 6, minLen = 6) {
  const out = []; let s = -1, lastOn = -1;
  frames.forEach((f, i) => { const on = f.s[1] || f.s[2]; if (on) { if (s < 0) s = i; else if (i - lastOn > gap) { out.push([s, lastOn + 1]); s = i; } lastOn = i; } });
  if (s >= 0) out.push([s, lastOn + 1]);
  const segs = out.filter(([a, b]) => b - a >= minLen);
  return segs.length ? segs : [[0, frames.length]];
}
async function readVideo(file, label) {
  if (!(await ensureTracker())) return null;
  stopCam(); video.classList.remove("mirror"); overlay.classList.remove("mirror"); photo.hidden = true; video.hidden = false;
  video.srcObject = null; video.src = URL.createObjectURL(file);
  await new Promise(r => { video.onloadeddata = r; video.load(); });
  msg(null); holistic.reset();
  const frames = [], fps = 15, dur = video.duration || 0;
  for (let t = 0; t < dur; t += 1 / fps) {
    await new Promise(r => { video.onseeked = r; video.currentTime = Math.min(t, dur - 0.001); });
    const r = await track(video); if (!r) continue;
    draw(r, video.videoWidth, video.videoHeight);
    const hl = r.rightHandLandmarks || r.leftHandLandmarks; if (hl) mini && mini.setLandmarks(hl, false);
    frames.push(SignText.frameFromHolistic(r, video.videoWidth, video.videoHeight));
    label.textContent = (lang === "bn" ? "বিশ্লেষণ " : "Reading frames ") + Math.round(t / dur * 100) + "%";
  }
  label.textContent = frames.length + (lang === "bn" ? "টি ফ্রেম" : " frames");
  return frames;
}
$("#vidIn").onchange = async e => {
  const f = e.target.files[0]; if (!f) return; e.target.value = "";
  const frames = await readVideo(f, $("#vidProg")); if (!frames || !frames.length) return;
  if (!model && !seqM) { msgHint(); return; }
  const segs = segmentsOf(frames); $("#seg").innerHTML = "";
  let last = null;
  segs.forEach(([a, b]) => { const c = classify(frames.slice(a, b)); last = c; if (c.ok) { addWord(c.top); pushSeg(c.top[0], b - a); } else pushSeg(null, b - a); });
  if (last) showResult(last, false);
};

/* ---- photos
   Holistic finds hands through the body, so a close-up of a hand often gives no hands
   (or a made-up body). Photos therefore also go through MediaPipe Hands, a dedicated
   hand detector, and a body is used only when bodyOK() accepts it. */
let handsP = null, handsCb = null;
function ensureHands() {
  if (!handsP) handsP = (async () => {
    if (!window.Hands) return null;
    const h = new Hands({ locateFile: f => "mediapipe/hands/" + f + (/\.(data|binarypb|tflite)$/.test(f) ? ".wasm" : "") });
    h.setOptions({ maxNumHands: 2, modelComplexity: 1, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
    h.onResults(r => handsCb && handsCb(r));
    await h.initialize();
    return h;
  })().catch(() => { handsP = null; return null; });
  return handsP;
}
async function detectHands(img) {
  const h = await ensureHands(); if (!h) return null;
  const once = () => new Promise(async res => { handsCb = r => { handsCb = null; res(r); }; try { await h.send({ image: img }); } catch (e) { handsCb = null; res(null); } });
  h.reset(); const r = await once(); return (await once()) || r;
}
async function analysePhoto(img) {
  const W = img.naturalWidth, H = img.naturalHeight, asp = W / H;
  holistic.reset(); let r = await track(img); r = (await track(img)) || r;
  const body = !!r && SignText.bodyOK(r, asp);
  const res = { poseLandmarks: body ? r.poseLandmarks : null, leftHandLandmarks: body ? r.leftHandLandmarks : null, rightHandLandmarks: body ? r.rightHandLandmarks : null };
  if (!res.leftHandLandmarks && !res.rightHandLandmarks) {
    const hr = await detectHands(img);
    (hr && hr.multiHandLandmarks || []).forEach((lm, i) => {
      let side;
      if (body) { const p = r.poseLandmarks; side = Math.hypot(lm[0].x - p[15].x, lm[0].y - p[15].y) < Math.hypot(lm[0].x - p[16].x, lm[0].y - p[16].y) ? "L" : "R"; }
      else side = ((hr.multiHandedness || [])[i] || {}).label === "Right" ? "L" : "R"; // Hands labels assume a mirrored selfie; photos are not mirrored
      if (side === "L" && !res.leftHandLandmarks) res.leftHandLandmarks = lm;
      else if (side === "R" && !res.rightHandLandmarks) res.rightHandLandmarks = lm;
      else if (!res.leftHandLandmarks) res.leftHandLandmarks = lm; else res.rightHandLandmarks = lm;
    });
  }
  return { res, body, W, H, asp, vec: SignText.photoVector(res, asp) };
}
$("#imgIn").onchange = async e => {
  const f = e.target.files[0]; if (!f) return; e.target.value = "";
  if (!(await ensureTracker())) return;
  stopCam(); photo.src = URL.createObjectURL(f); await photo.decode(); photo.hidden = false; video.hidden = true; overlay.classList.remove("mirror"); msg(null);
  $("#nowBn").textContent = "…"; $("#nowEn").textContent = lang === "bn" ? "ছবি পড়া হচ্ছে" : "Reading the photo"; $("#top5").innerHTML = "";
  const A = await analysePhoto(photo), res = A.res;
  draw(res, A.W, A.H);
  const hl = res.rightHandLandmarks || res.leftHandLandmarks; if (hl) mini && mini.setLandmarks(hl, false);
  if (!A.vec) { $("#nowBn").textContent = "✋?"; $("#nowEn").textContent = lang === "bn" ? "ছবিতে হাত পাওয়া যায়নি — হাত পরিষ্কার ও আলোতে রাখুন" : "No hands found in this photo — keep the hand clear and well lit"; return; }
  let c = null;
  if (photoM) { const m = photoM.match(A.vec.v, A.vec.n); c = { top: m.ranked.map(r => ({ id: r.label, p: r.p })), ok: m.ok, why: m.reason }; }
  if ((!c || !c.ok) && handModel) {
    let best = null;
    [res.rightHandLandmarks, res.leftHandLandmarks].filter(Boolean).forEach(lm => {
      const p = handModel.predict(lm, A.asp);
      const top = p.map((v, i) => ({ id: "B" + handModel.classes[i], p: v })).sort((x, y) => y.p - x.p).slice(0, 5);
      if (!best || top[0].p > best[0].p) best = top;
    });
    const ok = SignText.acceptModel(best, 0.6, 0.25);
    if (ok || !c || !c.top.length) c = { top: best, ok, why: ok ? "" : "unsure", source: "hand" };
  }
  if ((!c || !c.ok) && model) {
    if (A.body) { const c2 = classify([SignText.frameFromHolistic(res, A.W, A.H)]); if (c2.ok || !c || !c.top.length) c = c2; }
    else if (!c || !c.top.length) c = { top: [], ok: false, why: "nobody" };
  }
  // built-in hand signs (numbers 1-10, thumbs up/down, OK, I love you, call me, fist)
  if (!c || !c.ok) {   // the trained model was missing or unsure: built-in rules
    const hs = SignText.handSign(res, A.asp);
    if (hs.id) c = { top: [{ id: hs.id, p: 1 }], ok: true, why: "", builtin: true };
    else if (!c || !c.top.length || c.why === "no-samples") c = { top: [], ok: false, why: "unknown-shape" };
  }
  showResult(c, false);
  if (c.ok) addWord(c.top);
};

function setMode(m) {
  mode = m; $$(".tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.src === m));
  $("#ctlCam").hidden = m !== "cam"; $("#ctlVid").hidden = m !== "vid"; $("#ctlImg").hidden = m !== "img";
  if (m !== "cam" && camOn) stopCam();
  photo.hidden = m !== "img"; video.hidden = m === "img";
}
$$(".tabs button").forEach(b => b.onclick = () => setMode(b.dataset.src));

/* ================================================================ model loading */
function loadHandModel(j) {
  try { handModel = new SignText.HandModel(j); } catch (e) { $("#mdTxt").textContent = "Not a valid handsign.json: " + e.message; return; }
  handModel.labels.forEach(l => { const nn = String(l.n).padStart(2, "0"); BY_ID["B" + l.n] = { id: "B" + l.n, bn: l.bn || ("চিহ্ন " + nn), en: l.en || ("Letter sign " + nn), cat: "bdsl47" }; });
  setModelStatus();
}
function loadModelJSON(j) { if (j && j.format === "bdsl-handsign-v1") return loadHandModel(j); try { model = new SignText.Model(j); j.labels.forEach(l => { if (!BY_ID[l.id]) BY_ID[l.id] = { ...l, cat: "other" }; }); } catch (e) { model = null; $("#mdTxt").textContent = "Not a valid model.json: " + e.message; return; } setModelStatus(); }
$("#modelIn").onchange = async e => { const f = e.target.files[0]; if (f) loadModelJSON(JSON.parse(await f.text())); };
fetch("model/model.json").then(r => r.ok ? r.json() : null).then(j => j && loadModelJSON(j)).catch(() => { });
fetch("model/handsign.json").then(r => r.ok ? r.json() : null).then(j => j && loadHandModel(j)).catch(() => { });

/* ================================================================ teach */
function renderGrid() {
  const q = ($("#wq").value || "").trim().toLowerCase(), cnt = {};
  [...teach, ...photoTeach].forEach(e => cnt[e.label] = (cnt[e.label] || 0) + 1);
  $("#wgrid").innerHTML = LABELS.filter(l => !q || l.bn.includes(q) || l.en.toLowerCase().includes(q) || l.id.toLowerCase() === q)
    .map(l => `<button data-id="${l.id}" aria-pressed="${l.id === selWord}"><b>${esc(l.bn)}</b><span>${esc(l.en)}</span>${cnt[l.id] ? `<em>${cnt[l.id]}×</em>` : ""}</button>`).join("");
  const s = BY_ID[selWord]; $("#tSel").textContent = `${s.bn} · ${s.en}`;
}
$("#wq").oninput = renderGrid;
$("#wgrid").onclick = e => { const b = e.target.closest("button"); if (!b) return; selWord = b.dataset.id; renderGrid(); };
function renderLib() {
  const cnt = {};
  teach.forEach(e => { (cnt[e.label] = cnt[e.label] || [0, 0])[0]++; });
  photoTeach.forEach(e => { (cnt[e.label] = cnt[e.label] || [0, 0])[1]++; });
  const ids = Object.keys(cnt), bn = lang === "bn";
  $("#lib").innerHTML = ids.length ? ids.map(id => `<div><span><b>${esc(BY_ID[id].bn)}</b> · ${esc(BY_ID[id].en)}</span><span>${cnt[id][0] ? cnt[id][0] + (bn ? "টি ভিডিও " : " video ") : ""}${cnt[id][1] ? cnt[id][1] + (bn ? "টি ছবি" : " photo") : ""}</span></div>`).join("")
    : `<div style="justify-content:center;color:var(--mute)">${bn ? "এখনও কোনো নমুনা নেই" : "No samples yet"}</div>`;
}
function addSample(frames) {
  armed = false; const { X } = SignText.prepare(frames);
  teach.push({ label: selWord, X }); saveTeach(); renderGrid(); renderLib(); setModelStatus();
  $("#tStat").textContent = (lang === "bn" ? "সংরক্ষিত: " : "Saved: ") + BY_ID[selWord].bn + ` (${frames.length} frames)`;
}
$("#tRec").onclick = async () => {
  armed = true; $("#tStat").textContent = lang === "bn" ? "ইশারা করুন… হাত নামালে থামবে" : "Make the sign now… stops when your hands drop";
  if (!camOn) { location.hash = "studio"; await startCam(); if (!camOn) { armed = false; $("#tStat").textContent = lang === "bn" ? "ক্যামেরা নেই — ভিডিও থেকে নমুনা নিন" : "No camera here — use Sample from video"; } }
};
$("#tVid").onchange = async e => {
  const f = e.target.files[0]; if (!f) return; e.target.value = ""; setMode("vid"); location.hash = "studio";
  const frames = await readVideo(f, $("#vidProg")); if (!frames || !frames.length) return;
  const segs = segmentsOf(frames);
  segs.forEach(([a, b]) => addSample(frames.slice(a, b)));
  location.hash = "teach";
};
$("#tImg").onchange = async e => {
  const files = [...e.target.files]; e.target.value = ""; if (!files.length) return;
  if (!(await ensureTracker())) return;
  let saved = 0; const missed = [];
  for (const f of files) {
    const img = new Image(); img.src = URL.createObjectURL(f);
    try { await img.decode(); } catch (er) { missed.push(f.name); continue; }
    $("#tStat").textContent = (lang === "bn" ? "ছবি পড়া হচ্ছে: " : "Reading ") + f.name;
    const A = await analysePhoto(img);
    if (!A.vec) { missed.push(f.name); continue; }
    photoTeach.push({ label: selWord, n: A.vec.n, v: A.vec.v }); saved++;
  }
  savePhoto(); renderGrid(); renderLib(); setModelStatus();
  const w = BY_ID[selWord].bn;
  $("#tStat").textContent = (lang === "bn" ? `${w}: ${saved}টি ছবি সংরক্ষিত` : `${w}: ${saved} photo sample(s) saved`) + (missed.length ? (lang === "bn" ? ` · হাত পাওয়া যায়নি: ` : ` · no hands in: `) + missed.join(", ") : "");
};
$("#tClear").onclick = () => { teach = []; photoTeach = []; saveTeach(); savePhoto(); renderGrid(); renderLib(); setModelStatus(); };

/* ================================================================ results dashboard */
const mixCol = a => { const c1 = [244, 42, 65], c2 = [255, 200, 87], c3 = [0, 140, 100]; const [A, B, t] = a < .5 ? [c1, c2, a / .5] : [c2, c3, (a - .5) / .5]; return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",")})`; };
function renderResults(R) {
  results = R; const bn = lang === "bn", m = R.meta, te = R.test, cv = R.cv, eda = R.eda;
  $("#sampleNote").hidden = !m.synthetic;
  $("#insH").textContent = bn ? `প্রশিক্ষণের ফলাফল — ${m.synthetic ? "নমুনা রান" : "BdSLW60"}` : `Training results — ${m.synthetic ? "sample run" : "BdSLW60"}`;
  const k = [[pct(te.acc), bn ? "টেস্ট নির্ভুলতা (অদেখা ইশারাকারী)" : "Test accuracy (unseen signers)"], [pct(te.top5), bn ? "টপ-৫ নির্ভুলতা" : "Top-5 accuracy"], [pct(te.macro_f1), bn ? "ম্যাক্রো F1" : "Macro F1"], [`${pct(cv.mean_acc)} <small style="font-size:.45em">±${(cv.std_acc * 100).toFixed(1)}</small>`, bn ? `${cv.folds.length}-ফোল্ড CV গড়` : `${cv.folds.length}-fold CV mean`]];
  $("#kpis").innerHTML = k.map(([v, l]) => `<div class="kpi"><b>${v}</b><span>${esc(l)} · ${esc(m.arch)}</span></div>`).join("");
  $("#cvBars").innerHTML = cv.folds.map(f => `<div><span>${bn ? "ফোল্ড" : "Fold"} ${f.fold} <small style="color:var(--mute)">${esc(f.val_signers.join(" "))}</small></span><s><i style="width:${f.acc * 100}%;background:${mixCol(f.acc)}"></i></s><b>${pct(f.acc)}</b></div>`).join("");
  const cc = eda.class_counts, mx = Math.max(...cc);
  $("#clsBars").innerHTML = cc.map((c, i) => `<i style="height:${c / mx * 100}%" title="${esc(LABELS[i].en)}: ${c}"></i>`).join("");
  $("#balP").textContent = bn ? `${eda.n_samples}টি ট্রায়াল, ${eda.n_signers} জন ইশারাকারী। সবচেয়ে বড় শ্রেণি ছোটটির ${eda.imbalance_ratio.toFixed(2)} গুণ; ব্যালান্সড স্যাম্পলার (${m.balance}) এটি সমান করে।` : `${eda.n_samples} trials from ${eda.n_signers} signers. The largest class is ${eda.imbalance_ratio.toFixed(2)}× the smallest; the ${m.balance} balancing evens this out.`;
  const ms = eda.missing_frame_rate, qn = bn ? { pose: "শরীর", left_hand: "বাম হাত", right_hand: "ডান হাত", no_hand: "কোনো হাত নেই" } : { pose: "Body", left_hand: "Left hand", right_hand: "Right hand", no_hand: "No hand at all" };
  $("#qBars").innerHTML = Object.entries(ms).map(([kk, v]) => `<div><span>${qn[kk] || kk}</span><s><i style="width:${v * 100}%;background:var(--coral)"></i></s><b>${pct(v)}</b></div>`).join("");
  const L = eda.length, hm = Math.max(...L.hist);
  $("#lenBars").innerHTML = L.hist.map((c, i) => `<i style="height:${c / hm * 100}%;background:var(--gold)" title="${L.edges[i]}–${L.edges[i + 1]}: ${c}"></i>`).join("");
  $("#lenP").textContent = bn ? `মধ্যমা ${L.median} ফ্রেম (${L.min}–${L.max})। প্রতিটি ইশারা ${m.T} ফ্রেমে রিস্যাম্পল করা হয়।` : `Median ${L.median} frames (range ${L.min}–${L.max}). Every sign is resampled to ${m.T} frames.`;
  const pc = te.per_class.map((c, i) => ({ ...c, i })).filter(c => c.support > 0).sort((a, b) => a.acc - b.acc);
  $("#pcls").innerHTML = pc.map(c => `<div style="background:${mixCol(c.acc)}"><b>${esc(LABELS[c.i].bn)} ${Math.round(c.acc * 100)}%</b>${esc(LABELS[c.i].en)} · F1 ${c.f1.toFixed(2)} · n=${c.support}</div>`).join("");
  const cvs = $("#cm"), x = cvs.getContext("2d"), n = te.confusion.length; cvs.width = cvs.height = n;
  const img = x.createImageData(n, n);
  te.confusion.forEach((row, r) => { const s = row.reduce((a, b) => a + b, 0) || 1; row.forEach((v, c) => { const a = v / s, o = (r * n + c) * 4; img.data[o] = 6 + a * 55; img.data[o + 1] = 36 + a * 184; img.data[o + 2] = 28 + a * 123; img.data[o + 3] = 255; }); });
  x.putImageData(img, 0, 0);
  cvs.onmousemove = e => { const b = cvs.getBoundingClientRect(), r = Math.floor((e.clientY - b.top) / b.height * n), c = Math.floor((e.clientX - b.left) / b.width * n); if (te.confusion[r]) cvs.title = `${LABELS[r].en} → ${LABELS[c].en}: ${te.confusion[r][c]}`; };
  const refs = [["SVM (paper)", .676], ["Attention Bi-LSTM (paper)", .751], [(bn ? "এই মডেল" : "This model") + (m.synthetic ? (bn ? " — নমুনা" : " — sample") : ""), te.acc]];
  $("#refBars").innerHTML = refs.map(([l, v], i) => `<div><span>${esc(l)}</span><s><i style="width:${v * 100}%;background:${i === 2 ? "var(--coral)" : "var(--green)"}"></i></s><b>${pct(v)}</b></div>`).join("");
}
$("#resIn").onchange = async e => { const f = e.target.files[0]; if (!f) return; try { renderResults(JSON.parse(await f.text())); } catch (er) { $("#sampleNote").insertAdjacentText("beforeend", " — " + er.message); } };
fetch("results.json").then(r => r.ok ? r.json() : null).then(j => j && renderResults(j)).catch(() => { });

/* ================================================================ static sections */
const FLOW = [["Video frames", "ভিডিও ফ্রেম", "Camera, video file or photo, read at 15–30 fps.", "ক্যামেরা, ভিডিও বা ছবি, ১৫–৩০ fps-এ।"],
  ["MediaPipe Holistic", "MediaPipe Holistic", "7 upper-body points and 21 points on each hand: 49 landmarks per frame.", "শরীরের ৭টি ও প্রতিটি হাতের ২১টি বিন্দু: প্রতি ফ্রেমে ৪৯টি।"],
  ["Repair & normalise", "মেরামত ও স্বাভাবিকীকরণ", "Fill tracking gaps, centre on the shoulders, mirror left-handed signing.", "ট্র্যাকিংয়ের ফাঁক পূরণ, কাঁধে কেন্দ্র, বাঁ-হাতি ইশারা মিরর।"],
  ["32 × 368 features", "৩২ × ৩৬৮ ফিচার", "Body position, hand shape around the wrist, presence flags and their velocities.", "শরীরের অবস্থান, কবজি ঘিরে হাতের আকার, উপস্থিতি ও বেগ।"],
  ["CNN", "CNN", "Two Conv1D blocks with batch norm pick up short motion patterns.", "দুটি Conv1D ব্লক ছোট গতির ধরন ধরে।"],
  ["Bi-GRU + attention", "Bi-GRU + অ্যাটেনশন", "Two bidirectional GRU layers read the whole sign; attention weights the key frames.", "দুটি দ্বিমুখী GRU পুরো ইশারা পড়ে; অ্যাটেনশন মূল ফ্রেমে গুরুত্ব দেয়।"],
  ["60 words → text", "৬০ শব্দ → লেখা", "Softmax over the vocabulary, then Bangla and English sentence with speech.", "শব্দভান্ডারে সফটম্যাক্স, তারপর বাংলা ও ইংরেজি বাক্য ও কণ্ঠ।"]];
function renderFlow() { const b = lang === "bn"; $("#flow").innerHTML = FLOW.map(f => `<div><b>${b ? f[1] : f[0]}</b><span>${b ? f[3] : f[2]}</span></div>`).join(""); }
let cat = "all";
function renderVocab() {
  const b = lang === "bn";
  $("#cats").innerHTML = Object.entries(CATS).map(([k, v]) => `<button data-c="${k}" aria-pressed="${k === cat}">${b ? v[1] : v[0]}</button>`).join("");
  $("#vocab").innerHTML = LABELS.filter(l => cat === "all" || l.cat === cat).map(l => `<div><small>${l.id}</small><b>${esc(l.bn)}</b><span>${esc(l.en)}</span></div>`).join("");
}
$("#cats").onclick = e => { const b = e.target.closest("button"); if (b) { cat = b.dataset.c; renderVocab(); } };
$("#cpCode").onclick = async () => { try { await navigator.clipboard.writeText($("#codeTxt").textContent); $("#cpCode").textContent = "✓"; } catch (e) { } };
$("#lgEn").onclick = () => { lang = "en"; store.set("ishara.lang", lang); applyLang(); };
$("#lgBn").onclick = () => { lang = "bn"; store.set("ishara.lang", lang); applyLang(); };

/* ================================================================ boot */
const hero = makeHand3D($("#hero3d"), true), mini = makeHand3D($("#mini3d"), false);
const HERO_WORDS = ["W20", "W45", "W358", "W3", "W41", "W1", "W95"];
if (hero) hero.onPose = k => { const l = BY_ID[HERO_WORDS[k % HERO_WORDS.length]]; $("#chipBn").textContent = l.bn; $("#chipEn").textContent = l.en; };
$(".chip3d.b b").textContent = "49";
applyLang(); renderSentence();
new IntersectionObserver((es, ob) => { if (es[0].isIntersecting) { ob.disconnect(); ensureTracker(); } }, { rootMargin: "200px" }).observe($("#studio"));
if (location.hash === "#studio") setMode("cam");
}
