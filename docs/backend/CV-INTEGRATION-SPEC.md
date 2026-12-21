# Computer Vision Integration Specification (v1 — MobileNetV4)

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Related Module:** [PLAN-BE-07 — Mobile API & Offline Catalog Sync](PLAN-BE-07.md)
> - **Owner:** Kyle Zoleta (`PastelSalt`)
> - **Audience:** Computer Vision (CV) Engineer & Mobile App Developer
> - **Status:** Active v1 Specification (Handover Contract)

---

## 1. Purpose & v1 Architectural Boundary

This document defines the **fixed integration contract** for GeoFlora's mobile leaf-identification model so the CV engineer can train, export, and hand off a model that plugs straight into the mobile app and matches the MongoDB backend without guesswork.

- **On-device inference only in v1:** Leaf identification runs **100% locally on the phone** so scanning works offline and on weak connections. The Express backend does **not** run ML inference in v1.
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

### 2.2 Model Architecture, Packaging & Export Format
- **Architecture:** **MobileNetV4** (quantized `INT8` or `FP16`).
- **Packaging:** **Bundled directly inside the mobile app binary** for v1 (no backend model-hosting server required in v1).
- **File size budget:** **≤ 25 MB** hard maximum (target **≤ 15 MB** quantized).
- **Export format:** **LiteRT / TensorFlow Lite (`.tflite`)** as the v1 default. **ONNX Runtime Mobile (`.onnx`)** is acceptable **only** if confirmed in advance with the Mobile developer.
- **Not accepted for mobile handoff:** Raw training checkpoints (`.pt`, `.pth`, `.h5`, SavedModel folders).

### 2.3 Required Handoff Deliverables (4 Files)
Deliver all four files together for each model release:

1. **`geoflora_mobilenetv4_v1.tflite`** *(or agreed `.onnx`)* — final quantized inference artifact.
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
3. **`model_config.json`** — exact runtime preprocessing and confidence settings:
   ```json
   {
     "modelVersion": "1.0.0",
     "architecture": "MobileNetV4",
     "format": "tflite",
     "quantization": "int8",
     "inputShape": [1, 224, 224, 3],
     "colorSpace": "RGB",
     "normalization": { "mean": [0.485, 0.456, 0.406], "std": [0.229, 0.224, 0.225] },
     "topK": 5,
     "highConfidenceThreshold": 0.95,
     "uncertainThreshold": 0.25
   }
   ```
4. **`evaluation_report.md`** — held-out test metrics (overall accuracy, macro F1, per-class precision/recall/F1, and confusion matrix across all 10 PITAHC herbs), explicitly flagging any frequently confused pairs or toxic lookalikes.

### 2.4 Confidence Gating & Toxic Plant Safety Rules
The model must output calibrated softmax probabilities supporting **Top-5** predictions. The mobile app does **not** pretend to be 100% certain unless confidence reaches `95%`:

| Top-1 Confidence | App Behavior |
| --- | --- |
| **`>= 0.95` (`95%+`)** | Immediately show/open the matched plant profile from the synced catalog (`PLAN-BE-07`). |
| **`0.25 – 0.94` (`25%–94%`)** | Do **not** claim a single definitive match. Display the **Top-5 most likely plants with confidence percentages**, a *"Verify carefully before relying on this result"* notice, and an option to submit a crowd sighting (`POST /api/mobile/sightings`). |
| **`< 0.25` (`< 25%`)** *(or `unknown` class)* | Show **"Plant not clearly recognized"** (still allowing review of the low-confidence Top-5 list only with a clear disclaimer) and prompt crowd sighting submission for Admin + Verifier review. |

- **Toxic safety rule (non-negotiable):** Whenever **any** species flagged `isToxic: true` in the synced catalog appears as the direct match or anywhere inside the **Top-5** candidates, display a prominent **Toxic Plant Warning** banner immediately and suppress preparation/consumption notes.

### 2.5 Retraining Data Compatibility (Backend Guarantee)
- Every approved crowd sighting photo stored in MongoDB GridFS (`PLAN-BE-09`) is preserved as an EXIF-stripped WebP image (`max 1200 px` wide, zero uploader PII) so approved records can be exported later as a clean v2 retraining dataset.

---

## 3. Flexible Details (CV Engineer's Discretion)

The CV engineer has full discretion over the following inside the constraints above:
- Training framework (`PyTorch / timm` vs `TensorFlow / Keras`), optimizer, learning-rate schedule, and data augmentations.
- Exact **MobileNetV4** sub-variant (`Conv-S`, `Conv-M`, `Hybrid-M`, etc.) within the `≤ 25 MB` file budget.
- Quantization pipeline (`PTQ` vs `QAT`, `INT8` vs `FP16`) provided accuracy degradation stays documented in `evaluation_report.md`.
- Input resolution (`224×224`, `256×256`, or `384×384`) as long as `model_config.json` reflects the exact tensor shape.
- Unknown-leaf strategy (dedicated `unknown` class vs calibrated softmax thresholding / temperature scaling).
- Optional extra species beyond the 10 mandatory PITAHC herbs (register their `slug`s before freeze).

---

## 4. Handoff Sign-Off Record (Complete Upon Delivery)

| Field | Value |
| --- | --- |
| Model filename & version | *(e.g. `geoflora_mobilenetv4_v1.tflite`, `1.0.0`)* |
| MobileNetV4 variant | *(e.g. `Conv-S` / `Conv-M` / `Hybrid-M`)* |
| Export format & quantization | *(`tflite` / `onnx`, `int8` / `fp16`)* |
| Final file size (MB) | *(must be `<= 25 MB`)* |
| Input tensor shape | *(e.g. `[1, 224, 224, 3]`)* |
| Extra species added beyond PITAHC 10 | *(None, or list `slug`s)* |
| Overall accuracy / Macro F1 | *(from `evaluation_report.md`)* |
| Delivered by & date | *(name, YYYY-MM-DD)* |
