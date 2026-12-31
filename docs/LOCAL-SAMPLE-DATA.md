# Local Database Sample Data Reference

This document catalogs every record seeded into the **local MongoDB database** by `npm run local` and the standalone `server/scripts/*.js` seeders. Plant profiles, sources, and planting/care guides use **real Philippine medicinal plant reference data** (for educational reference only). Accounts, distribution records, crowd sightings, name issues, notifications, and credential requests are **local test fixtures**.

> **Safety guards:** `seed-test-accounts.js` and `sample-data.js` refuse to run when `NODE_ENV=production` or when `MONGODB_URI` is not a local database. `npm run local` never reads `server/.env` and never sends real email.

---

## 1. How to Seed & Run Locally

### Full local stack (recommended)

```powershell
# Start isolated MongoDB + API + Staff Portal + Public Website
fnm exec --using=22 cmd /c npm run local

# Wipe .local-test/ and regenerate fresh sample data & passwords
fnm exec --using=22 cmd /c npm run local -- --fresh
```

| Service | Local Address | Port |
| --- | --- | :---: |
| MongoDB (`.local-test/db`) | `mongodb://127.0.0.1:27117/geoflora_local` | `27117` |
| Express API | `http://localhost:5050` | `5050` |
| Staff Portal (Admin & Verifier) | `http://localhost:5173/admin/access/sign-in` | `5173` |
| Public Website | `http://localhost:3000` | `3000` |

### Standalone server seed commands (if using your own local MongoDB)

```powershell
npm run seed --prefix server               # Owner account + Luzon provinces
npm run seed:test-accounts --prefix server # 6 @geoflora.test accounts -> server/test-accounts.local.txt
npm run seed:sample --prefix server        # Sources, plants, records, release, sightings, etc.
```

---

## 2. Test Accounts (`users`)

Generated passwords are unique on every run and written to:
- `.local-test/accounts.txt` (when using `npm run local`)
- `server/test-accounts.local.txt` (when using `npm run seed:test-accounts --prefix server`)

Both files are Git-ignored. Never commit or share generated passwords.

| Email | Display Name | Code Role | UI Label | Access Level | Status | Purpose |
| --- | --- | --- | --- | --- | --- | --- |
| `superadmin@geoflora.test` | Test Super Admin | `super_admin` (`isOwner: true`) | Super Admin | `read_write` | `active` | Full Admin access + Admin account oversight |
| `admin@geoflora.test` | Test Admin | `super_admin` | Admin | `read_write` | `active` | Manage catalog, sources, GIS, imports, releases, Verifiers |
| `verifier@geoflora.test` | Test Verifier | `admin` | Verifier | `read_write` | `active` | Review queues, sightings, name decisions, profile (`profession: Botanist`) |
| `viewer@geoflora.test` | Test Read-only Verifier | `admin` | Verifier | `read_only` | `active` | Verify read-only restrictions (no mutating actions) |
| `newverifier@geoflora.test` | Test New Verifier | `admin` | Verifier | `read_write` | `invited` | First sign-in flow (`mustChangePassword: true`) |
| `disabled@geoflora.test` | Test Disabled Verifier | `admin` | Verifier | `read_write` | `disabled` | Verify disabled accounts are refused sign-in |

---

## 3. Provinces (`provinces`)

Seeded idempotently from `server/data/luzon-provinces.geojson` (Natural Earth public-domain Luzon boundaries). Each document stores `code`, `name`, `islandGroup`, `aliases`, and GeoJSON `boundary` polygons.

---

## 4. Sources (`sources`)

| Title | Author | Year | Type | URL / Reference |
| --- | --- | :---: | --- | --- |
| PITAHC Philippine Medicinal Plants Directory | Department of Health — PITAHC | 2023 | Book | `https://pitahc.gov.ph/herbs-directory/` |
| Philippine Medicinal Plants — StuartXchange | Godofredo U. Stuart Jr., M.D. | 2024 | Other | `https://www.stuartxchange.org/` |

All seeded plant entries cite these two sources on `basic`, `overview`, `care`, and `uses` with locator `Directory entry`.

---

## 5. Plants (`plants`)

All **10 official DOH-PITAHC medicinal plants** are seeded and published in `v1.0.0`. Every plant includes researched reference text (`summary`, `description`, `habitat`, `season`, `reportedUses`, `preparationNotes`, and `cautions`) plus a full `cultivation` planting and care guide covering: `planting`, `light`, `water`, `soil`, `maintenance`, `pests`, and `harvest`.

| Slug | Tagalog Name | English Name | Scientific Name | Family | Parts Used | Status | Photo | Published in `v1.0.0` | Summary |
| --- | --- | --- | --- | --- | --- | --- | :---: | :---: | --- |
| `akapulko` | Akapulko | Ringworm bush | *Senna alata* | Fabaceae | `Leaf` | `published` | Yes (generated PNG) | Yes | Coarse flowering shrub with bright yellow candle-like spikes traditionally used as a topical antifungal. |
| `ampalaya` | Ampalaya | Bitter gourd | *Momordica charantia* | Cucurbitaceae | `Leaf`, `Fruit` | `published` | No | Yes | Climbing vine with warty bitter fruits and lobed leaves studied as an adjunct for blood sugar support. |
| `bawang` | Bawang | Garlic | *Allium sativum* | Amaryllidaceae | `Root`, `Whole plant` | `published` | No | Yes | Pungent bulbous herb widely cultivated for culinary use and studied for cholesterol and blood pressure support. |
| `bayabas` | Bayabas | Guava | *Psidium guajava* | Myrtaceae | `Leaf`, `Bark`, `Fruit` | `published` | No | Yes | Hardy tropical fruit tree whose aromatic leaves are endorsed as an antiseptic wash and oral rinse. |
| `lagundi` | Lagundi | Five-leaved chaste tree | *Vitex negundo* | Lamiaceae | `Leaf`, `Flower` | `published` | No | Yes | DOH-recognized shrub with five-leaflet aromatic foliage widely used for cough, asthma, and fever relief. |
| `niyog-niyogan` | Niyog-niyogan | Rangoon creeper | *Quisqualis indica* | Combretaceae | `Seed` | `published` | No | Yes | Woody climbing vine with fragrant color-changing flowers whose dried mature seeds expel intestinal worms. |
| `sambong` | Sambong | Ngai camphor | *Blumea balsamifera* | Asteraceae | `Leaf` | `published` | No | Yes | Tall camphor-scented shrub recognized by DOH-PITAHC as a diuretic and aid against urinary stones. |
| `tsaang-gubat` | Tsaang Gubat | Wild tea | *Carmona retusa* | Boraginaceae | `Leaf` | `published` | No | Yes | Dense small-leafed shrub used as an herbal tea for stomachaches, diarrhea, and fluoride-rich oral care. |
| `ulasimang-bato` | Ulasimang Bato | Silver bush | *Peperomia pellucida* | Piperaceae | `Whole plant`, `Leaf`, `Stem` | `published` | No | Yes | Succulent translucent herb common in damp shaded yards, endorsed to help lower uric acid in gout. |
| `yerba-buena` | Yerba Buena | Philippine mint | *Clinopodium douglasii* | Lamiaceae | `Leaf`, `Stem` | `published` | No | Yes | Creeping aromatic mint traditionally used as an analgesic for body aches, headaches, and toothaches. |

---

## 6. Distribution Records (`records`)

All 13 sample records use `sourceType: "Manual"`, `sourceLabel: "Sample field visit"`, `sourceId: PITAHC Philippine Medicinal Plants Directory`, `verificationFlag: "unverified"`, and exact GeoJSON `Point` coordinates (`[longitude, latitude]`).

| Plant Slug | Municipality | Coordinates (`lat, lng`) | GeoJSON `[lng, lat]` | Year | Confidence | Verification | Status | Published in `v1.0.0` |
| --- | --- | :---: | :---: | :---: | :---: | :---: | --- | :---: |
| `akapulko` | Samal | `14.77, 120.54` | `[120.54, 14.77]` | 2024 | `high` | `unverified` | `published` | Yes |
| `ampalaya` | Los Baños | `14.17, 121.24` | `[121.24, 14.17]` | 2023 | `high` | `unverified` | `published` | Yes |
| `bawang` | La Trinidad | `16.45, 120.59` | `[120.59, 16.45]` | 2024 | `high` | `unverified` | `published` | Yes |
| `bayabas` | Camiling | `15.69, 120.41` | `[120.41, 15.69]` | 2024 | `high` | `unverified` | `published` | Yes |
| `lagundi` | Tanay | `14.50, 121.29` | `[121.29, 14.5]` | 2024 | `high` | `unverified` | `published` | Yes |
| `niyog-niyogan` | Orani | `14.72, 120.45` | `[120.45, 14.72]` | 2024 | `high` | `unverified` | `published` | Yes |
| `sambong` | Balanga | `14.68, 120.54` | `[120.54, 14.68]` | 2024 | `high` | `unverified` | `published` | Yes |
| `tsaang-gubat` | Tagaytay | `14.11, 120.96` | `[120.96, 14.11]` | 2024 | `high` | `unverified` | `published` | Yes |
| `ulasimang-bato` | San Fernando | `15.03, 120.69` | `[120.69, 15.03]` | 2024 | `high` | `unverified` | `published` | Yes |
| `yerba-buena` | Lucena | `13.94, 121.62` | `[121.62, 13.94]` | 2024 | `high` | `unverified` | `published` | Yes |
| `yerba-buena` | Tanay | `14.50, 121.29` | `[121.29, 14.5]` | 2024 | `high` | `unverified` | `approved` | No (ready to publish) |
| `lagundi` | Orani | `14.72, 120.45` | `[120.45, 14.72]` | 2024 | `high` | `unverified` | `in_admin_review` | No |
| `lagundi` | Balanga | `14.68, 120.54` | `[120.54, 14.68]` | 2024 | `medium` | `unverified` | `in_verifier_review` | No |

---

## 7. Published Release (`releases`)

| Version | Changelog | Published By | Included Items |
| --- | --- | --- | --- |
| `1.0.0` | `Initial local release with the 10 DOH-PITAHC medicinal plants, care guides, and unverified distribution records.` | `admin@geoflora.test` | Plants: all 10 DOH-PITAHC plants · Records: 10 `unverified` Luzon records (1 per plant) |

---

## 8. Crowd Sightings (`sightings`)

Each sighting includes a generated placeholder `SAMPLE PHOTO` PNG, `dateSeen` set 3 days before seeding, `namedPlace: "Near the barangay hall"`, and `submitterNote: "Sample note: growing beside the road."`.

| Submitter Code | Reported Plant Name | Matched Plant | Coordinates (`lat, lng`) | Status |
| --- | --- | --- | :---: | --- |
| `User 0142` | Lagundi | — | `14.721, 120.452` | `submitted` (awaiting Admin triage) |
| `User 0007` | Unknown shrub | — | `14.60, 121.05` | `submitted` (awaiting Admin triage) |
| `User 0031` | Lagundi | `lagundi` | `14.721, 120.452` | `in_verifier_review` |

---

## 9. Name Issues, Notifications & Credential Requests

### Name Issues (`nameissues`)
| Label | Question | Dataset Row | Status |
| --- | --- | :---: | --- |
| `Lagundii` | `Is this a misspelling of Lagundi?` | `12` | Open (waiting for Verifier decision) |

### Notifications (`notifications`)
| Type | Recipient | Subject | Status | Attempts | Last Error |
| --- | --- | --- | --- | :---: | --- |
| `review_waiting` | `verifier@geoflora.test` | `Waiting for your review: Lagundi (Balanga)` | `failed` | `1` | `Sample failure: no mail server` |

### Credential Change Requests (`credentialrequests`)
| User | Requested Profession | Reason | Attachment | Status |
| --- | --- | --- | --- | --- |
| `verifier@geoflora.test` | `Pharmacist` | `Sample request.` | Generated PNG (`Proof of licence`) | `pending` |

---

## 10. Sample Bulk Import CSV

To test **GIS → Excel bulk import**, upload [sample-import.csv](backend/sample-import.csv) (one valid row ready to accept, four rows demonstrating duplicate, unknown plant, province mismatch, and missing coordinates):

```csv
Plant,Latitude,Longitude,Province,Municipality,Source type,Source,Year,Confidence
Akapulko,14.6802,120.4501,Bataan,Balanga,Excel,Sample spreadsheet,2025,high
Akapulko,14.6802,120.4501,Bataan,Balanga,Excel,Sample spreadsheet,2025,high
Sample unknown plant,14.6512,120.4702,Bataan,Balanga,Excel,Sample spreadsheet,2025,medium
Lagundi,14.6712,120.5402,Laguna,Balanga,Excel,Sample spreadsheet,2025,medium
Lagundi,,,Bataan,Orani,Excel,Sample spreadsheet,2025,low
```
