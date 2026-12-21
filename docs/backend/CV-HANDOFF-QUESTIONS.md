# Computer Vision (CV) Handoff Questions — Leaf Identification

> - **Master Plan:** [PLAN-BE-00](PLAN-BE-00.md)
> - **Related Module:** [PLAN-BE-07 — Mobile API & Offline Catalog Sync](PLAN-BE-07.md)
> - **Owner:** Kyle Zoleta (`PastelSalt`)
> - **Purpose:** Plain-English checklist for aligning with the Computer Vision engineer before finalizing the mobile Leaf-ID model format, hosting, and database label mapping.
> - **Status:** Open — awaiting CV engineer discussion

---

## 1. Current v1 Boundary (Backend vs On-Device)

- **Planned model architecture:** **MobileNetV4** *(tentative — confirm exact variant & export format with CV engineer)*. Because MobileNetV4 is designed specifically for fast on-device mobile inference (typically ~4–15 MB once quantized), running it locally on the phone keeps Leaf-ID working offline / on weak connections without adding GPU/ML hosting cost to the backend.
- **Where leaf identification runs in v1:** **On the phone (on-device)** inside the mobile app, so scanning keeps working even with weak or no internet connection.
- **What the Express backend does *not* do in v1:** There is **no** `/api/ml/*` leaf-classification inference endpoint in the Node.js backend.
- **What the Express backend *does* provide:**
  - The official published catalog (`plants`), exact-location occurrences (`records`), and toxic-plant warnings served via `/api/public/*` and `/api/mobile/catalog/sync`.
  - Authenticated crowd sighting submission (`POST /api/mobile/sightings`) with optional `matchedPlantId` and EXIF-stripped WebP photos saved in **MongoDB GridFS** (`media` bucket; `BE-09`).
  - Two-step review (Admin triage → Verifier approval) before crowd sightings become published records.

---

## 2. Questions to Ask the Computer Vision Engineer

1. **Training framework, export format & mobile runtime (MobileNetV4)**
   - Which training framework is being used (`PyTorch / timm` vs `TensorFlow / Keras`), and what mobile export format will **MobileNetV4** be exported to (e.g., **LiteRT / TFLite `.tflite`**, **ONNX Runtime Mobile `.onnx`**, **ExecuTorch**, or **CoreML**)?
   - *Why it matters:* The mobile app needs a compatible runtime library that works smoothly on target phones (Android/iOS).

2. **MobileNetV4 variant, model file size & delivery / updates**
   - Which exact MobileNetV4 variant is being used (e.g., `Conv-S`, `Conv-M`, `Hybrid-M`), and what is the expected quantized size (`INT8` / `FP16`, e.g., 4–15 MB)?
   - Should it be **bundled directly inside the mobile app** for v1, or downloaded/updated separately as a versioned file later?
   - *Why it matters:* Affects app install size and whether the backend needs to serve a model version manifest/download URL in a future release.

3. **Class labels ↔ MongoDB `plants` mapping *(critical)***
   - How will the model's output class numbers (e.g., `class 0`, `class 1`, …) map to GeoFlora's MongoDB `plants` entries?
   - Can we agree on a **permanent, unchanging key** per species (such as `slug`, `scientificName`, or a dedicated immutable `cvClassId` field + versioned `labels.json`)?
   - *Why it matters:* If someone edits a plant's common name in the Admin portal later, the trained model must never point to the wrong species.

4. **Mandatory v1 species list (PITAHC 10 herbs) & any extras**
   - GeoFlora's **non-negotiable core target set** comes from the [PITAHC Directory of Herbs](https://pitahc.gov.ph/herbs-directory/) (exact canonical `slug`s below must match `server/scripts/seed.js` and MobileNetV4 labels):
     1. `bawang` — Bawang / Garlic (*Allium sativum*)
     2. `sambong` — Sambong / Ngai camphor (*Blumea balsamifera*)
     3. `tsaang-gubat` — Tsaang-gubat / Wild tea (*Carmona retusa*)
     4. `ampalaya` — Ampalaya / Bitter melon (*Momordica charantia*)
     5. `yerba-buena` — Yerba buena / Mint (*Mentha cordifolia*)
     6. `ulasimang-bato` — Ulasimang bato (Pansit-pansitan) / Shiny bush (*Peperomia pellucida*)
     7. `bayabas` — Bayabas / Guava (*Psidium guajava*)
     8. `akapulko` — Akapulko / Ringworm bush (*Senna alata*)
     9. `lagundi` — Lagundi / Five-leaved chaste tree (*Vitex negundo*)
     10. `niyog-niyogan` — Niyog-niyogan / Rangoon creeper (*Quisqualis indica*)
   - *Confirm with CV engineer:* Are any **additional** species beyond these 10 (e.g., Tawa-tawa or toxic lookalikes like Oleander) also included in the v1 MobileNetV4 training set?

5. **Confidence thresholds & unknown leaves**
   - What minimum confidence score counts as a reliable match (e.g., `>= 75%`)?
   - Should the app show only the top match or the **top 3 candidates**?
   - What happens when confidence is low or the photo isn't a supported leaf? *(Recommended: prompt the user to submit it as a crowd sighting for Admin + Verifier review instead of guessing.)*

6. **Toxic plant lookalike safety handling**
   - How should the app warn users when a scan is borderline or when a **toxic species** (e.g., Oleander) appears in the top-3 candidates?
   - *Why it matters:* GeoFlora must surface clear toxic-plant warnings immediately from the synced catalog (`isToxic`, `toxicWarningText`) and never imply edibility.

7. **Image preprocessing & future retraining data**
   - What exact MobileNetV4 input resolution (`224×224`, `256×256`, or `384×384`), crop, and color normalization does the exported model expect on the phone?
   - For future v2 retraining, should **approved sighting photos** stored in MongoDB GridFS (`1200 px` WebP, EXIF-stripped) be exportable later as a labeled training dataset?
   - *Why it matters:* Confirms whether our `sharp` WebP settings in `PLAN-BE-09.md` preserve enough detail for future dataset curation.

---

## 3. Meeting Decision Record (Fill In With CV Engineer)

| # | Topic | CV Engineer Decision | Impact on Backend / Mobile | Date |
| :---: | --- | --- | --- | --- |
| 1 | Model format & runtime | MobileNetV4 *(confirm framework & export format)* | Mobile inference package | — |
| 2 | Model size & delivery (bundled vs download) | *(confirm MobileNetV4 variant & INT8/FP16 size)* | App binary vs versioned asset hosting | — |
| 3 | Label ↔ MongoDB `plants` key | *(pending)* | Add `cvClassId` / `labels.json` contract if needed | — |
| 4 | Exact v1 species list | 10 PITAHC herbs mandatory (`pitahc.gov.ph/herbs-directory/`); confirm any extras | Seed all 10 + any confirmed extras in `server/scripts/seed.js` | — |
| 5 | Confidence threshold & top-K | *(pending)* | Mobile scan UI + fallback sighting submission | — |
| 6 | Toxic lookalike handling | *(pending)* | Mobile warning banner rules | — |
| 7 | Input specs & v2 retraining export | *(pending)* | Confirm `BE-09` WebP resolution & future export script | — |
