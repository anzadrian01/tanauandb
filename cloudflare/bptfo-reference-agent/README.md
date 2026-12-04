# Tanauan City BPLO Reference Assistant — reference-only knowledge

This folder contains the Worker source and curated portal guidance for the Tanauan City BPLO Reference Assistant.

## Scope
The agent may read only:
- `zonal_values` — indexed zonal-value reference records
- `revenue_code_sections`, `revenue_code_fees`, and `revenue_code_documents` — verified Tanauan City revenue-code references (when loaded)
- `bptfo_knowledge` — curated answers grounded in portal FAQs, module UI instructions, and module readmes

It has no binding or query path to operational inspection spreadsheets, owner records, assignment feeds, photos, business permit transactions, or form submissions. It has no write endpoints. Do not add those sources without a separately scoped design and explicit authorization.

## Deploy / database update
The D1 database is the existing `BPTFO_REFERENCE_DB`. Apply `knowledge-schema.sql` and `knowledge-seed.sql` to create and populate `bptfo_knowledge`. The deployed Worker reads this table using SELECT queries only. Do not change its AI/D1/secret bindings when deploying updates.

## Sources
Every row in `knowledge-seed.json` includes a source path and source section. Source entries are drawn from this repository's:
- `faqs/faqs.js`
- `field-inspection/index.html` and `field-inspection/inspection.html`
- `gas-price-inspection/index.html` and `gas-price-inspection/inspection.html`
- `daily-dashboard/readme.md` and `head-inspector/index.html`
- `initial-business-assessment/index.html`
- `boss-dashboard/readme.md`
- `zonal-values/index.html`, `tax-code/index.html`, and `procedures/procedures.js`

Do not publish or answer with zonal values, tax rates, or fee amounts until the current Tanauan City source documents have been verified and loaded. The reference assistant must state when the required source is not present. Answers must not treat procedural guidance as a replacement for the Code or for an official office checklist. If the indexed material does not answer the question, the agent must say so rather than infer.
