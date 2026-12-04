import { sql } from "../../src/lib/db.js";

export async function handler() {
  try {
    if (!sql) {
      return {
        statusCode: 200,
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
        body: JSON.stringify({ success: true, count: 0 }),
      };
    }

    await sql`
      CREATE TABLE IF NOT EXISTS site_visits (
        id INTEGER PRIMARY KEY,
        count INTEGER NOT NULL DEFAULT 0,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `;
    await sql`
      INSERT INTO site_visits (id, count)
      SELECT 1, COALESCE((SELECT COUNT(*)::int FROM visits), 0)
      WHERE NOT EXISTS (SELECT 1 FROM site_visits WHERE id = 1);
    `;

    const result = await sql`
      INSERT INTO site_visits (id, count, updated_at)
      VALUES (1, 1, NOW())
      ON CONFLICT (id)
      DO UPDATE SET count = site_visits.count + 1, updated_at = NOW()
      RETURNING count;
    `;

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
      body: JSON.stringify({ success: true, count: Number(result[0]?.count ?? 0) }),
    };
  } catch (err) {
    console.error("❌ Increment visit error:", err);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Failed to increment visit" }),
    };
  }
}
