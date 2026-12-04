# TanauanDB Cloudflare deployment notes

- Cloudflare Pages project: `tanauandb-portal`
- Production branch: `main`
- Public landing page: `/`
- Public reference database binding: `BPTFO_REFERENCE_DB`
- Separate operational database binding: `TANAUAN_OPERATIONS_DB`
- Operational daily API: intentionally returns HTTP 503 until staff authentication and authorization are implemented.
- Public reference search: `/api/reference-search`

Do not add personal information, business-owner records, inspection records, photos, credentials, or production exports to this public repository.
