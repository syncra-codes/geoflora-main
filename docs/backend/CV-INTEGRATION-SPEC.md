# Computer Vision Integration Specification (v1 — MobileNetV4)

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Related Module:** [PLAN-BE-07 — Mobile API & Offline Catalog Sync](PLAN-BE-07.md)
> - **Owner:** Kyle Zoleta (`PastelSalt`)
> - **Audience:** Computer Vision (CV) Engineer & Mobile App Developer
> - **Status:** Active v1 Specification (Handover Contract)

---

## 1. Purpose & v1 Architectural Boundary

This document defines the **fixed integration contract** for GeoFlora's mobile leaf-identification model so the CV engineer can train, calibrate, export, and hand off a model that plugs straight into the mobile app and matches the MongoDB backend without guesswork.

- **On-device, single-photo inference in v1:** Leaf identification runs **100% locally on the phone** from a captured photo (not real-time 30 FPS video), so scanning works offline and on weak connections. The Express backend does **not** run ML inference in v1.
- **Accuracy over minimal size:** Because scanning is single-photo capture rather than continuous video, **prioritize recognition accuracy and reliable probability calibration** over shrinking the model aggressively.
- **Backend responsibility:** The backend owns the official published catalog (`plants`), exact-location occurrence records (`records`), crowd sighting submissions (`sightings`), toxic-plant warnings, and EXIF-stripped WebP images stored in **MongoDB GridFS** (`media` bucket; `BE-09`).

---

## 2. Non-Negotiable Requirements (Fixed Contract)

### 2.1 Mandatory 10 Core Species (PITAHC Directory)
Source: [PITAHC Directory of Herbs](https://pitahc.gov.ph/herbs-directory/). All **10 species below MUST be supported** in v1, and every model class label MUST map to its exact, **immutable `slug`** — never to editable display names or MongoDB `_id`s.

| # | Immutable `slug` | Filipino / Tagalog Name | English Name | Scientific Name |
| :---: | --- | --- | --- | --- |
| 1 | `bawang` | Bawang | Garlic | *Allium sativum* |
| 2 | `sambong` | Sambong | Ngai camphor | *Blumea balsamifera* |
| 3 | `tsaang-gubat` | Tsaang-gubat | Wild tea | *Carmona retusa* |
| 4 | `ampalaya` | Ampalaya | Bitter melon | *Momordica charantia* |
| 5 | `yerba-buena` | Yerba buena | Mint | *Mentha cordifolia* |
| 6 | `ulasimang-bato` | Ulasimang bato (Pansit-pansitan) | Shiny bush | *Peperomia pellucida* |
| 7 | `bayabas` | Bayabas | Guava | *Psidium guajava* |
| 8 | `akapulko` | Akapulko | Ringworm bush | *Senna alata* |
| 9 | `lagundi` | Lagundi | Five-leaved chaste tree | *Vitex negundo* |
| 10 | `niyog-niyogan` | Niyog-niyogan | Rangoon creeper | *Quisqualis indica* |

*(Extra species such as Tawa-tawa or toxic lookalikes like Oleander may be added only after registering their immutable `slug` with the backend team before dataset freeze.)*

> **Catalog scope (decision 13 in [PLAN-BE-00 §6](PLAN-BE-00.md)):** the catalog is dynamic and can hold any number of plants. The model contract stays at these 10 mandatory herbs, plus extras registered with the backend team.

### 2.2 Model Architecture, Packaging, Size & Export Format
- **Architecture:** **MobileNetV4** — accuracy-first selection (larger variants such as `Hybrid-M` or `Hybrid-L` are encouraged over tiny variants if they improve field accuracy and calibration).
- **Precision / quantization:** **`FP16` or `FP32` preferred** if they preserve better accuracy and confidence calibration; `INT8` is acceptable only if held-out accuracy and calibration match the float model (document any drop in `evaluation_report.md`).
- **No hard model size limit:** There is **no strict MB cap** for v1. As practical mobile hygiene (app install size and phone RAM), aim to keep the bundled model reasonably sized *(soft guidance: under ~100 MB)* so it installs cleanly without triggering store expansion packs or OOM crashes on mid-range Android devices.
- **Packaging:** **Bundled directly inside the mobile app binary** for v1 (no backend model-hosting server required in v1).
- **Export format:** **LiteRT / TensorFlow Lite (`.tflite`)** as the v1 default. **ONNX Runtime Mobile (`.onnx`)** is acceptable **only** if confirmed in advance with the Mobile developer.
- **Not accepted for mobile handoff:** Raw training checkpoints (`.pt`, `.pth`, `.h5`, SavedModel folders).

### 2.3 Required Handoff Deliverables (5 Items)
Deliver all five items together for each model release:

1. **`geoflora_mobilenetv4_v1.tflite`** *(or agreed `.onnx`)* — final inference artifact.
2. **`labels.json`** — exact mapping from output tensor index to GeoFlora `slug`:
   ```json
   {
     "modelVersion": "1.0.0",
     "classes": [
       { "index": 0, "slug": "akapulko", "scientificName": "Senna alata", "isPitahcCore": true },
       { "index": 1, "slug": "ampalaya", "scientificName": "Momordica charantia", "isPitahcCore": true }
     ]
   }
   ```
3. **`model_config.json`** — exact runtime preprocessing, tensor layout, and confidence thresholds:
   ```json
   {
     "modelVersion": "1.0.0",
     "architecture": "MobileNetV4",
     "format": "tflite",
     "precision": "fp16",
     "inputShape": [1, 384, 384, 3],
     "inputDtype": "uint8",
     "colorSpace": "RGB",
     "resizeStrategy": "center-crop",
     "normalization": "embedded",
     "topK": 5,
     "highConfidenceThreshold": 0.95,
     "uncertainThreshold": 0.25
   }
   ```
   *(If normalization is not embedded in the graph, set `"inputDtype": "float32"` and provide explicit `"normalization": { "mean": [...], "std": [...] }`.)*
4. **`evaluation_report.md`** — held-out test metrics (overall Top-1 and Top-5 accuracy, macro F1, per-class precision/recall/F1, confusion matrix across all 10 PITAHC herbs, calibration summary / ECE, and non-plant negative test results), flagging any frequently confused pairs or toxic lookalikes.
5. **`golden_tests/` parity test pack** — **3 to 5 real sample leaf photos** plus `expected_outputs.json` containing the exact **Top-5** class slugs and softmax probabilities generated by the CV engineer's Python reference script. The Mobile developer runs these same images on-device to verify identical predictions before release.

### 2.4 Camera → Model Preprocessing Contract
Preprocessing mismatches are the #1 cause of models working well in Python and failing on real phones. Follow these rules:
- **EXIF orientation first:** Always rotate captured phone photos upright using EXIF orientation before resizing/cropping (camera photos are often stored sideways).
- **Explicit resize/crop rule:** Document `"resizeStrategy": "center-crop"` or `"letterbox"` (with pad color) inside `model_config.json` — never leave aspect-ratio distortion unspecified for `4:3` / `16:9` phone photos.
- **Channel order & dtype:** Always **`RGB`** (never `BGR`). **Strongly recommended:** bake mean/std normalization directly inside the exported `.tflite` graph so the mobile app passes raw `uint8 [0..255]` RGB pixels identically to Python.

### 2.5 Field-Condition Testing & `95%` Calibration
Because `>= 95%` immediately opens a plant profile, overconfident wrong predictions are unacceptable:
- **Calibrate softmax probabilities** (e.g., **temperature scaling** on the validation set) before freezing thresholds — raw cross-entropy softmax scores are often overconfident.
- **Evaluate on realistic phone/field photos**, not only clean studio or white-background images: include shadows, hand-held leaves, soil/grass backgrounds, angled shots, partial occlusion, wet/dusty leaves, and mildly damaged leaves.
- **Non-plant negative test set:** Evaluate against a small set of non-plant / unrelated images (e.g., hands, walls, soil, roads, non-leaf objects, and blurry shots). **Zero** non-plant negative images should trigger `>= 95%` confidence.

### 2.6 Confidence Gating, Toxic Plant Safety & Acceptance Bar
The model outputs calibrated softmax probabilities supporting **Top-5** predictions:

| Top-1 Confidence | App Behavior |
| --- | --- |
| **`>= 0.95` (`95%+`)** | Immediately show/open the matched plant profile from the synced catalog (`PLAN-BE-07`). |
| **`0.25 – 0.94` (`25%–94%`)** | Do **not** claim a single definitive match. Display the **Top-5 most likely plants with confidence percentages**, a *"Verify carefully before relying on this result"* notice, and an option to submit a crowd sighting (`POST /api/mobile/sightings`). |
| **`< 0.25` (`< 25%`)** *(or `unknown` class)* | Show **"Plant not clearly recognized"** (low-confidence Top-5 shown only with a clear disclaimer) and prompt crowd sighting submission for Admin + Verifier review. |

- **Toxic safety rule (non-negotiable):** Whenever **any** species flagged `isToxic: true` in the synced catalog appears as the direct match or anywhere inside the **Top-5** candidates, display a prominent **Toxic Plant Warning** banner immediately and suppress preparation/consumption notes.

**Minimum v1 Shipping Acceptance Bar:**
- **Single-photo latency:** **`<= 1.5 – 2.0 s`** on-device on a mid-range Android phone (no real-time FPS requirement).
- **Held-out field accuracy (all 10 PITAHC herbs):** target **`>= 85%` Top-1** and **`>= 95%` Top-5** (report actual per-class metrics in `evaluation_report.md`).
- **Golden parity:** Mobile on-device probabilities match Python reference outputs in `golden_tests/expected_outputs.json` within **`±0.01`**.
- **False-confidence safety:** **`0`** images in the non-plant negative test set score `>= 95%`.

### 2.7 Retraining Data Compatibility (Backend Guarantee)
- Every approved crowd sighting photo stored in MongoDB GridFS (`PLAN-BE-09`) is preserved as an EXIF-stripped WebP image (`max 1200 px` wide, zero uploader PII) so approved field photos can be exported later as a clean v2 retraining dataset.

---

## 3. Flexible Details (CV Engineer's Discretion)

The CV engineer has full discretion over the following inside the contract above:
- Training framework (`PyTorch / timm` vs `TensorFlow / Keras`), optimizer, loss/label smoothing, learning-rate schedule, and data augmentations.
- Exact **MobileNetV4** sub-variant (`Conv-M`, `Hybrid-M`, `Hybrid-L`, etc.) and precision (`FP32`, `FP16`, or validated `INT8`) — pick the best accuracy/calibration trade-off within reasonable single-photo latency.
- Input resolution (`224×224`, `256×256`, or `384×384`) as long as `model_config.json` and `golden_tests/` match the exported graph.
- Unknown-leaf strategy (dedicated `unknown` / background class vs calibrated softmax thresholding / temperature scaling).
- Optional extra species beyond the 10 mandatory PITAHC herbs (register their `slug`s before freeze).

---

## 4. Handoff Sign-Off Record (Complete Upon Delivery)

| Field | Value |
| --- | --- |
| Model filename & version | *(e.g. `geoflora_mobilenetv4_v1.tflite`, `1.0.0`)* |
| MobileNetV4 variant | *(e.g. `Hybrid-M` / `Hybrid-L` / `Conv-M`)* |
| Export format & precision | *(`tflite` / `onnx`, `fp16` / `fp32` / `int8`)* |
| Final file size (MB) | *(no hard cap; note soft guidance `< 100 MB`)* |
| Input shape, dtype & resize rule | *(e.g. `[1, 384, 384, 3]`, `uint8`, `center-crop`)* |
| Calibration method | *(e.g. temperature scaling, `T = ...`)* |
| On-device single-photo latency | *(ms on named mid-range Android test phone)* |
| Golden parity pack verified | *(Yes / No — max diff `<= 0.01`)* |
| Field Top-1 / Top-5 accuracy & Macro F1 | *(from `evaluation_report.md`)* |
| Non-plant negative `>= 95%` count | *(must be `0`)* |
| Extra species beyond PITAHC 10 | *(None, or list `slug`s)* |
| Delivered by & date | *(name, YYYY-MM-DD)* |
