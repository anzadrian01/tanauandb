# Discover Tanauan live-data dashboard

This package includes a working Netlify Function (`netlify/functions/live-data.js`) and browser automatic refresh (every 5 minutes). It is **NOT connected to your private Drive until service-account credentials and Drive access are configured.** Until then, the dashboard clearly uses a snapshot.

## Setup
1. Create a Google Cloud project and enable **Google Drive API** and **Google Sheets API**.
2. Create a **service account**, then create a JSON key. Keep this key PRIVATE.
3. In Netlify Site configuration → Environment variables, create `GOOGLE_SERVICE_ACCOUNT_JSON` and paste the entire JSON key, preferably through Netlify secrets management. Never place it in the ZIP, site HTML, or Git repository.
4. Share these 3 Drive folders with the service-account `client_email` as **Viewer**: `INSPECTION ENCODED` (1s4JAgDcxR26hI8AAWHlm6lqyoQsbgfrg), `INSPECTION MAP DB` (19eIf30QRlbpmvEnz4_zFF71SeHEhawCh), `Completed TASK` (1GT2dPEmepesLBcihpmPzPC9uQBtikS34). Verify access to the underlying files or grant access individually if permissions are not inherited.
5. Upload this ZIP as a new Netlify site or deploy via Git/build. Confirm Netlify Functions installs the `xlsx` npm dependency and deploys `/.netlify/functions/live-data`.
6. In Netlify logs, verify the function returns `200` and a fresh `refreshedAt`. Its status will display **Live**. The browser polls every 5 minutes while visible; the function caches for five minutes.

## Critical data protection
**This is an office-only dataset and includes business-owner identities, field GPS positions, photographic evidence and internal inspection activity. A publicly accessible Netlify URL AND its function endpoint allow unauthenticated visitors to retrieve these records.** The service account protects credentials but does **not** restrict who can call the endpoint. Before entering the service-account key, restrict the entire site's public access with a network/edge access policy or authenticated gateway. An unprotected 'secret URL' alone is not private. The user requested no website password; office IP restrictions, VPN-only ingress or an office SSO gateway are alternatives. Do not deploy live data publicly without one of these controls.

## Source rules
- Inspector statistics: `inspection.xlsx` plus separate `1st notice.xlsx` / `final notice.xlsx` (all read by filename from encoded folder).
- Map: every Sheets/XLSX file in map folder with `Business Name` header. Original `Field Data` given priority by sorting first; all source rows preserved, not silently merged.
- PDF reports: listing of PDFs in `Completed TASK` folder.
- Source files are never modified.
- Popup scroll lock included.
- If live API is unavailable dashboard shows stored snapshot, clearly labeled.
