export async function onRequestGet(context) {
  const db = context.env.BPTFO_REFERENCE_DB;
  if (!db) {
    return Response.json({ ok: false, error: "Tanauan City reference database binding is not configured." }, { status: 500 });
  }

  const url = new URL(context.request.url);
  const action = url.searchParams.get("action") || "search";
  const q = (url.searchParams.get("q") || "").trim();
  const category = (url.searchParams.get("category") || "").trim();
  const barangay = (url.searchParams.get("barangay") || "").trim();
  const street = (url.searchParams.get("street") || "").trim();
  const vicinity = (url.searchParams.get("vicinity") || "").trim();
  const classification = (url.searchParams.get("classification") || "").trim();
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 100), 1), 2000);

  try {
    if (action === "stats") {
      const row = await db.prepare("SELECT COUNT(*) AS total_records, COUNT(DISTINCT barangay) AS barangays FROM zonal_values").first();
      const sections = await db.prepare("SELECT COUNT(*) AS count FROM revenue_code_sections").first();
      const fees = await db.prepare("SELECT COUNT(*) AS count FROM revenue_code_fees").first();
      return Response.json({ ok: true, ...row, revenue_sections: Number(sections?.count || 0), revenue_fees: Number(fees?.count || 0) });
    }

    if (action === "filters") {
      const [barangays, streets, vicinities, classifications] = await Promise.all([
        db.prepare("SELECT DISTINCT barangay FROM zonal_values ORDER BY barangay").all(),
        db.prepare("SELECT DISTINCT street_subdivision FROM zonal_values WHERE street_subdivision IS NOT NULL AND street_subdivision <> '' ORDER BY street_subdivision").all(),
        db.prepare("SELECT DISTINCT vicinity FROM zonal_values WHERE vicinity IS NOT NULL AND vicinity <> '' ORDER BY vicinity").all(),
        db.prepare("SELECT DISTINCT classification FROM zonal_values ORDER BY classification").all()
      ]);
      return Response.json({
        ok: true,
        barangays: barangays.results.map(x => x.barangay),
        streets: streets.results.map(x => x.street_subdivision),
        vicinities: vicinities.results.map(x => x.vicinity),
        classifications: classifications.results.map(x => x.classification)
      });
    }

    if (action === "revenue") {
      const pattern = q ? `%${q.replace(/[%_]/g, "")}%` : "%";
      if (category === "procedures") {
        const result = await db.prepare(`SELECT id, section_ref, title, chapter, article, page, content, source
          FROM revenue_code_sections
          WHERE (? = '%' OR LOWER(section_ref) LIKE LOWER(?) OR LOWER(title) LIKE LOWER(?) OR LOWER(chapter) LIKE LOWER(?) OR LOWER(article) LIKE LOWER(?) OR LOWER(content) LIKE LOWER(?))
            AND (LOWER(title) LIKE '%inspection%' OR LOWER(title) LIKE '%procedure%' OR LOWER(title) LIKE '%permit%' OR LOWER(title) LIKE '%compliance%'
              OR LOWER(content) LIKE '%inspection%' OR LOWER(content) LIKE '%procedure%' OR LOWER(content) LIKE '%permit%' OR LOWER(content) LIKE '%compliance%')
          ORDER BY page, id LIMIT ?`).bind(pattern, pattern, pattern, pattern, pattern, pattern, limit).all();
        return Response.json({ ok: true, category, records: result.results, count: result.results.length });
      }

      const sections = await db.prepare(`SELECT id, section_ref, title, chapter, article, page, content, source
        FROM revenue_code_sections
        WHERE ? = '%' OR LOWER(section_ref) LIKE LOWER(?) OR LOWER(title) LIKE LOWER(?) OR LOWER(chapter) LIKE LOWER(?) OR LOWER(article) LIKE LOWER(?) OR LOWER(content) LIKE LOWER(?)
        ORDER BY page, id LIMIT ?`).bind(pattern, pattern, pattern, pattern, pattern, pattern, limit).all();

      const fees = await db.prepare(`SELECT id, fee_name, category, amount, conditions, section_ref, page, source
        FROM revenue_code_fees
        WHERE ? = '%' OR LOWER(fee_name) LIKE LOWER(?) OR LOWER(category) LIKE LOWER(?) OR LOWER(amount) LIKE LOWER(?) OR LOWER(conditions) LIKE LOWER(?) OR LOWER(section_ref) LIKE LOWER(?)
        ORDER BY page, id LIMIT ?`).bind(pattern, pattern, pattern, pattern, pattern, pattern, limit).all();

      return Response.json({ ok: true, category: "tax", sections: sections.results, fees: fees.results, count: sections.results.length + fees.results.length });
    }

    let sql = `SELECT id, barangay, street_subdivision, vicinity, classification, zonal_value, unit, source_file, source_sheet, source_row
                FROM zonal_values WHERE 1=1`;
    const params = [];

    if (barangay) { sql += " AND barangay = ?"; params.push(barangay); }
    if (street) { sql += " AND street_subdivision LIKE ?"; params.push(`%${street}%`); }
    if (vicinity) { sql += " AND vicinity LIKE ?"; params.push(`%${vicinity}%`); }
    if (classification) { sql += " AND classification = ?"; params.push(classification); }

    if (q) {
      sql += ` AND (
        LOWER(barangay) LIKE LOWER(?) OR
        LOWER(street_subdivision) LIKE LOWER(?) OR
        LOWER(vicinity) LIKE LOWER(?) OR
        LOWER(classification) LIKE LOWER(?)
      )`;
      const term = `%${q}%`;
      params.push(term, term, term, term);
    }

    sql += " LIMIT ?";
    params.push(limit);

    const result = await db.prepare(sql).bind(...params).all();
    return Response.json({
      ok: true,
      records: result.results,
      count: result.results.length
    }, {
      headers: { "cache-control": "public, max-age=60, s-maxage=300" }
    });
  } catch (error) {
    return Response.json({ ok: false, error: error?.message || "Reference database query failed." }, { status: 500 });
  }
}
