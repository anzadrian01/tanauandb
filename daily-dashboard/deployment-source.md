# Daily Inspection Dashboard — deployment source

This deployment was imported from Netlify deploy `6afe501bd7caec59036a18a4` for project `stupendous-bienenstitch-cd5ed5`.

- Netlify production site: https://stupendous-bienenstitch-cd5ed5.netlify.app/
- Netlify deploy: https://6afe501bd7caec59036a18a4--stupendous-bienenstitch-cd5ed5.netlify.app/
- Original deploy included 1 Netlify Function: `api`.
- Google Apps Script upstream is kept in the Netlify function and Cloudflare Worker source.
- Cloudflare Worker source: `cloudflare/bplo-daily-inspection/src/index.js`
- Cloudflare Worker name: `bplo-daily-inspection`
- Cloudflare workers.dev URL after deployment: https://bplo-daily-inspection.REPLACE_WITH_TANAUAN_WORKER_SUBDOMAIN.workers.dev/

The Netlify function remains available as a fallback. The Cloudflare Worker is the new edge proxy we can use for future development.
