# Tanauan City setup

## Menu (app-shell.js)
Overview, Initial Business Assessment Form, Daily, Head, Business Mapping, Business Map, Gas Price Inspection, Management, Zonal Value, Tax Code, Procedure, FAQ.

## Wired
| Module | Source |
|---|---|
| Business Mapping + Business Map (`field-inspection/`) | Field Inspection DB workbook, its Apps Script, published CSV |
| Gas Price Inspection (`gas-price-inspection/`) | Gas Price workbook, its Apps Script, published CSV |
| Daily + Head (`daily-dashboard/`, `head-inspector/`) | Daily workbook Apps Script via `/api/daily-api` proxies |
| Management (`boss-dashboard/`) | Under construction page (old draft kept in `dashboard-draft.html`) |
| Zonal Value, Tax Code | Calamba data as placeholder, with a banner on the page |
| Procedure, FAQ | Unchanged (Calamba renamed to Tanauan in the text) |

## Apps Script files (`apps-script/`)
Bind each to its workbook (Extensions > Apps Script), deploy as web app (Execute as: Me, Access: Anyone).

| File | Workbook |
|---|---|
| `FieldInspection.gs` | Field Inspection DB (tab `Sheet1`); set `PHOTO_FOLDER_ID` in the editor only, run `authorize` once |
| `GasPrice.gs` | Gas Price (keep a tab named `Gas Price Template`); set `PHOTO_FOLDER_ID`, run `authorize` once |
| `DailyInspection.gs` | Initial Business Assessment + Daily Inspection (tab `Data`) |
| `InitialAssessment.gs` | Same workbook; deploy as a SECOND web app and paste its URL over `REPLACE_WITH_TANAUAN_ASSESSMENT_FORM_URL` in `initial-business-assessment/index.html`. Run `setupHeaders` once. |

After changing code: Deploy > Manage deployments > edit > New version.

## Data tab headers
`Data` must have headers in A-V as in `InitialAssessment.gs`, W blank, X Assigned Inspector, Y Date, Z Map Link, AA Date Inspected. `setupHeaders()` adds W-AA.

## Still placeholders
AdSense ID (`ca-pub-REPLACE_WITH_TANAUAN_ADSENSE_ID`, remove ads or use your own), Cloudflare worker/pages names for the AI assistant (`REPLACE_WITH_TANAUAN_WORKER_SUBDOMAIN`, `..._PAGES_DOMAIN`), and the disabled Business Map sources (Previous Inspection, Map Data, Permits CSVs in `field-inspection/index.html`).
