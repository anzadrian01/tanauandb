# Discover Tanauan Inspector v4 - restored photo uploads

This release restores the *original working* direct-to-Cloudinary unsigned photo upload and Google Apps Script record submission from the original Discover Tanauan ZIP. It keeps the v3 logo-click dark mode and offline queue. No Cloudinary environment variables or Netlify Functions are required for these original upload paths.

Deploy the ZIP to the INSPECTOR Netlify site only. Public version stays unchanged. After deploy, hard refresh or clear site data if a stale service worker remains. Test with a non-sensitive sample inspection first.

SECURITY WARNING: An unlisted Netlify site is NOT private. The unsigned Cloudinary upload preset and Google Apps Script submission endpoint are present in downloadable browser code, meaning third parties could potentially submit data and uploads. Restrict access at the provider/backend, restrict the Cloudinary preset, or add proper server-side authentication before using this with sensitive or operational data. Merely removing the login screen or using a separate site does not prevent abuse.

The previously added Netlify Functions were removed from this package; they are not required for the restored original workflow. Existing records are not modified.


## V8: Unified Help Center
Removed the duplicate About/FAQ card from Search and combined its five searchable-directory questions with the inspector FAQs. The same single About + Help Center section now appears on Search and Add Inspection. The upload and submission integrations are unchanged.


## v11 review
Footer consolidated and aligned across Search, Inspection, and Privacy. Legacy theme toolbar removed from Privacy. The existing Cloudinary and Apps Script submission JavaScript is unchanged. No operational deployment testing performed.
