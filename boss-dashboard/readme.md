# Discover Tanauan Boss Dashboard — source-corrected build

This build immediately loads dated inspector stats from three files in the user-designated Google Drive folder `INSPECTION ENCODED`:
- inspection.xlsx: inspection date B, inspector J, type K;
- 1st notice.xlsx: first notice date N, assigned inspector O;
- final notice.xlsx: final notice date Q, assigned inspector R.

Snapshot generated from files accessed Nov 3, 2026. Stats are preloaded from source, not live synchronized. No business-owner names or addresses from these three Excel workbooks are packaged. The snapshot includes dates, inspector names, and inspection categories. The static site will not discover future Google Drive updates; a server-side sync or a generated updated snapshot is needed.

Field Data map and photos still require import or a protected backend. Photos read from the Remarks column J. Existing reports carousel uses Drive file links. This Netlify static ZIP does not implement office-only access controls.


## Branding update
The temporary Jhaims Café coffee-emblem wordmark replaces the DC icon. The exact original Jhaims Café artwork was not included with the supplied dashboard files; replace jhaims-logo.svg and jhaims-icon.png with the original approved logo if desired. The long introductory source banner has been removed. Snapshot information remains in the overview text.


Search fix: Single search field for business, owner, or barangay. Field Data is bundled as a dated snapshot from 2026-11-03; changes in Google Sheets do not sync automatically. "Only with pictures" uses Cloudinary links in Remarks (Column J).

Update: official logo supplied by Google Drive, added as branding/favicon. Boss-facing Data Sources section removed; data is still bundled as snapshots. Admin upload controls intentionally not exposed.


### November 3 update: Inspector statistics
Inspection portion refreshed from user-provided inspection.xlsx (3,508 numbered rows). This file excludes notices, so 1st notice and final notice snapshots remain from prior separate workbooks. Normalizes Adrian Mosqueda and Adrian S Mosqueda into ADRIAN S MOSQUEDA for management statistics. No live Google Drive synchronization.
