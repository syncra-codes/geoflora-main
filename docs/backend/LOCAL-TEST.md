# Trying GeoFlora on your own computer

Everything runs locally against a test database with made-up content. `server/.env` is not read, the real database is not touched and no email is sent.

## Before the first run

- MongoDB Community Server installed. The command starts its own copy, so the Windows service can stay stopped.
- Node 22.
- Packages installed once, from the repository root:

```powershell
fnm exec --using=22 cmd /c npm run install:all
```

## Start

```powershell
fnm exec --using=22 cmd /c npm run local
```

Wait for `GeoFlora is running on this computer`. Stop with `Ctrl+C`.

| Address | What it is |
| --- | --- |
| http://localhost:5173/admin/access/sign-in | Staff portal (Admin and Verifier) |
| http://localhost:3000 | Public website, showing the published version |

To throw away your changes and get new sample data and passwords:

```powershell
fnm exec --using=22 cmd /c npm run local -- --fresh
```

## Accounts

Emails and passwords are written to `.local-test/accounts.txt`, which Git ignores.

| Account | Use it to check |
| --- | --- |
| `admin@geoflora.test` | Everything the Admin does |
| `superadmin@geoflora.test` | The same, plus oversight of Admin accounts |
| `verifier@geoflora.test` | Verifier queues, decisions and profile |
| `viewer@geoflora.test` | A read-only account: no button that changes anything |
| `newverifier@geoflora.test` | First sign-in, which forces a new password |
| `disabled@geoflora.test` | Sign-in is refused |

Temporary passwords and reset links are printed in the terminal, in blocks that start with `[email]`.

## What to try

### As the Admin

1. **Dashboard:** counts, what needs attention, recent activity.
2. **Plant Data:** open a draft (Lagundi or Sambong), edit it, add an image, submit it.
3. **Sources Library** and **Shared app texts:** add, edit, delete an unused one.
4. **GIS:** add a record by clicking the map, edit it, submit it.
5. **Review Queue:** check the Catalog, GIS and Sightings tabs. Match a sighting to a plant and send it on, or reject it.
6. **Publish:** publish the waiting plant and record, open the version history, then roll back.
7. **Account Management:** approve or return the Verifier's credential request, create an account, disable one, read the activity log.
8. **Excel bulk import:** on GIS, choose it and upload [sample-import.csv](sample-import.csv). One row is ready and the other four show why they are not.
9. **Import occurrence data:** on GIS, choose it and fetch for Lagundi. This needs the internet and asks GBIF and iNaturalist.

### As the Verifier

1. Dashboard and the queues.
2. Review the waiting catalog entry (Tawa-tawa), the GIS record and the sighting: approve or return each.
3. Answer the name question ("Lagundii").
4. Reference library, history, profile and password change.

A change only reaches the public website after the Admin publishes it.

### Public website

- Home, `/plants` with search, a plant page with its warning, sources and small map, `/map` with its filters.
- Publish something as the Admin, reload, and it appears.

## What cannot be tried here

| Not available | Why |
| --- | --- |
| Sending a sighting from the mobile app | The app is not in this repository. Three sample sightings stand in for it |
| Leaf identification | The website only illustrates it |
| Applying a Verifier's name decision to the catalog | No screen yet (FRONTEND-GAPS S2) |
| Marking a source as checked | No screen yet (FRONTEND-GAPS S3) |
| Real email | No mail server is used |
| The deployed site using this data | The API is not hosted |

## If something fails

- **A port is in use:** close the other GeoFlora terminal or dev server, then start again.
- **The database could not be prepared:** look at `.local-test/database.log`, or delete the `.local-test` folder.
- **`mongod` not found:** set `MONGOD_PATH` to your `mongod.exe`.
