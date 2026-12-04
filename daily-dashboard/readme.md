DAILY BUSINESS INSPECTION DASHBOARD

FILES
- index.html, styles.css, app.js: responsive dashboard interface
- netlify/functions/daily-api.mjs: server-side proxy to the deployed Google Apps Script web app
- Code.gs: Apps Script backend (open development mode)

IMPORTANT: OPEN DEVELOPMENT MODE
This build intentionally has NO PIN or role authentication. Anyone who can reach the public dashboard/API can view records and submit changes to columns X, Y, and AA. Add access controls after the workflow has been tested and finalized.

GOOGLE SHEET STRUCTURE
Spreadsheet ID: 1ALujW-oAoGWHLR_V70Pa2RDdWSLItMsfBdTmH9cKst8
Tab: Data
Eligibility date: R
Record ID / duplicate matching: T
Assigned Inspector: X
Scheduled Date: Y
Map Link: Z
Date Inspected: AA
The Apps Script writes only X, Y, and AA. It does not modify columns A:V, Z, or any other columns.

DEPLOYMENT
1. In the Google Apps Script editor, replace the existing Code.gs with the Code.gs included in this package.
2. Save and run disableSecurityForDevelopment() once. Authorize the script.
3. Deploy > Manage deployments > Edit the existing Web App deployment > select New version > Deploy. Keep the same deployment URL so the Netlify proxy continues to work.
4. Confirm the web app is deployed with access appropriate for this temporary development phase. The dashboard intentionally has no app-level security.
5. Deploy this folder through a Git-connected Netlify site or Netlify CLI. The Netlify Function proxy must be deployed with the static site; a static-only drag-and-drop upload will not run the API proxy.
6. Open the Netlify site URL. The API proxy is available at /.netlify/functions/daily-api.

TESTING
- The health indicator should show Connected · Data.
- Daily Dashboard should list records where column R contains a valid date yesterday, today, or later.
- Head Inspector saves Assigned Inspector in X and Scheduled Date in Y.
- Inspector View saves Actual Inspection Date in AA.
- Status is Pending when AA is empty and Inspected when AA contains a valid date.
- Dates in Y do not change the inspection status.

NOTES
- The app uses a Netlify Function to proxy requests to Apps Script and avoid browser CORS limitations.
- The code matches records internally by column T, not Business Name. Column T IDs are never displayed; business cards show the Owner from column G.
- The map button uses Z first, then V as a fallback.


CURRENT APPS SCRIPT DEPLOYMENT URL
https://script.google.com/macros/s/AKfycbwIK_kaWtCNQxvSai6qkCyu8ObPyrXN-rlC1KRQuiTBaUjUc0nsIndnqpH7M-vVzC30/exec
