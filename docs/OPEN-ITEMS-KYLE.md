# Open Items for Kyle

> - **Owner:** Kyle Zoleta (PastelSalt). Every item below is for Kyle to decide, do or approve.
> - **Updated:** `2026-12-24` PHT
> - **Covers:** the backend and the system as a whole.
> - **How to answer:** reply with the item number and your choice, for example "D1: yes".

## Start Here

1. Make the backend tests required to merge (**A1**). Two minutes, no code.
2. Settle where the project paper and the build disagree (**P1–P3**). These are likely to come up at a defense.
3. Get the leaf model moving (**A5**). Nothing in this repository can replace it.

## 1. Decisions To Make

| # | Question | Today (the default) | Blocks |
| :---: | --- | --- | --- |
| D1 | May a sighting that stays unverified be shown to the public? | No. Approved sightings appear at the next release ([decision 15](backend/PLAN-BE-00.md)) | Closing decision 15 |
| D2 | Keep the 10-second undo of Verifier decisions, checked by the server? | Yes, built that way ([decision 18](backend/PLAN-BE-00.md)) | Closing decision 18 |
| D3 | Should a Verifier's approval of a map record also mark it "verified"? | No. Only records made from approved sightings are marked verified automatically | Meaning of the public "verified" label |
| D4 | Which email service sends real emails? | None. Emails are only logged | Putting the server online |
| D5 | Change any of the answers used for [PLAN-BE-12 §8](backend/PLAN-BE-12.md)? | Defaults used: ESLint added, missing tests only warn, `main` checks at the next release | Nothing |
| D6 | Are three languages still in scope? [INSTRUCTIONS.md](../INSTRUCTIONS.md) expects them | English only; no translation is built | Screen work and testing |

## 2. Things Only You Can Do

| # | Action | Why it needs you |
| :---: | --- | --- |
| A1 | Add `server-tests` to the required checks (GitHub **Settings → Rules → Rulesets → dev-2**) | A pull request with failing backend tests can be merged today. It is a repository setting |
| A2 | Say when to move `dev` to `main` | The live site is behind `dev`. Backend code has been kept off `main` on your instruction |
| A3 | Say when to put the server online, then create the accounts: a MongoDB Atlas database, a Render service and the email service (D4) | New accounts, and possibly costs |
| A4 | Set the production secrets on the host: `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `SEED_ADMIN_*`, `SMTP_*`, `PORTAL_URL`, `CORS_ORIGINS`, `TRUST_PROXY` (names are in [.env.example](../.env.example)) | Secrets must never go in the repository |
| A5 | Get the leaf model delivered and signed off ([CV spec §4](backend/CV-INTEGRATION-SPEC.md) is still blank) | The model is not made in this repository |
| A6 | Get the mobile app connected to `/api/mobile/*` | The app is not in this repository |
| A7 | Gather the real content: plant profiles (the 10 PITAHC herbs before the app is released), records with exact coordinates, sources, and photos you are allowed to use | The system starts empty; only sample data exists |
| A8 | Approve the website's placeholder text: privacy policy, support contact, institution credit, bibliography and image approvals, reviewer names, app store links, project updates | Only you can confirm these facts |

## 3. Where The Project Paper And The Build Disagree

[PROJECT-SPECS.md](../PROJECT-SPECS.md) is out of date in places. For each one, either change the paper or ask for the feature.

| # | The paper says | What is built or planned | Suggestion |
| :---: | --- | --- | --- |
| P1 | Public coordinates are masked, and "coordinate masking reliability" is a research variable | Exact points, with the uploader hidden ([decision 12](backend/PLAN-BE-00.md)). That variable can no longer be measured | Update the paper and pick a replacement variable |
| P2 | MobileNetV3 | MobileNetV4 ([CV spec](backend/CV-INTEGRATION-SPEC.md)) | Update the paper |
| P3 | The model trains on the PhilMedic dataset (the website calls its scope 40 species) | The model spec requires 10 herbs; the catalog holds whatever is published | Decide one story for the paper, the website and the model |
| P4 | Mapbox maps | The web app draws its own Luzon map; no Mapbox is installed | Update the paper |
| P5 | Harvest abundance heatmaps | No harvest amounts are stored; "harvest" is only a care note | Remove it from the paper, or provide the data |
| P6 | PSA and DA-BPI statistics; HDX or PhilGIS boundaries | No PSA or DA-BPI figures are in the system; boundaries are from Natural Earth | Update the paper |

## 4. System Gaps To Approve

These are work for later. None is started.

| # | Gap | Why it matters | When |
| :---: | --- | --- | --- |
| S1 | Nothing backs up the database, and photos are stored inside it | A mistake or an outage could lose everything | Before real content is entered |
| S2 | App users cannot delete their account or data, and sign-up records no consent | The paper names the Data Privacy Act and FPIC; check what they require | Before the app is released |
| S3 | No error monitoring or log service, and `/health` answers "ok" without checking the database | A broken live server could go unnoticed | When the server goes online |
| S4 | The live website has no `/api` route to a server | The live site cannot show real data until one is added | With A3 |
| S5 | Free database plans are small, and every photo takes up room | Uploads could stop when it fills | Check the limit when choosing the plan (A3) |
| S6 | No checks run on pull requests into `main` | The live branch is unprotected by tests | [PLAN-BE-12](backend/PLAN-BE-12.md), C8 |

## 5. Screens And Server Pieces Still Missing

| # | Gap | Needed |
| :---: | --- | --- |
| M1 | Marking a source as checked | Done (`feat/all/missing-actions-and-cleanup`): button in Source details with confirmation when clearing a reported problem |
| M2 | Applying a Verifier's name decision to the catalog | Done (`feat/all/missing-actions-and-cleanup`): Admin routes + **Names** tab on Review Queue + applied plant shown to Verifier |
| M3 | Two preview screens still say exact coordinates are not stored (`GisReview.jsx`, `VerifierWorkflow.jsx`) | Done (`feat/all/missing-actions-and-cleanup`): updated wording |
| M4 | The website says "40 plant species" and shows two illustrated plants on the home page | Depends on P3 ([FRONTEND-GAPS](backend/FRONTEND-GAPS.md), D10 and D12) |

For the other screen-by-screen details, see [FRONTEND-GAPS](backend/FRONTEND-GAPS.md).
