import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

let sql: NeonQueryFunction<false, false> | null = null;
let schemaReady: Promise<void> | null = null;

export function hasDatabase(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function getSql() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set");
  }
  if (!sql) {
    sql = neon(process.env.DATABASE_URL);
  }
  return sql;
}

export async function ensureSchema(): Promise<void> {
  if (!hasDatabase()) return;
  if (!schemaReady) {
    schemaReady = (async () => {
      const db = getSql();
      await db`
        CREATE TABLE IF NOT EXISTS analytics_events (
          id BIGSERIAL PRIMARY KEY,
          name TEXT NOT NULL,
          path TEXT NOT NULL,
          section TEXT,
          tab_key TEXT,
          visitor_id TEXT NOT NULL,
          props JSONB NOT NULL DEFAULT '{}'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await db`
        CREATE TABLE IF NOT EXISTS calculator_runs (
          id BIGSERIAL PRIMARY KEY,
          section TEXT NOT NULL,
          tab_key TEXT NOT NULL,
          calculator TEXT NOT NULL,
          visitor_id TEXT NOT NULL,
          inputs JSONB NOT NULL,
          outputs JSONB NOT NULL DEFAULT '{}'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await db`
        CREATE INDEX IF NOT EXISTS analytics_events_created_at_idx
        ON analytics_events (created_at DESC)
      `;
      await db`
        CREATE INDEX IF NOT EXISTS analytics_events_tab_created_idx
        ON analytics_events (section, tab_key, created_at DESC)
      `;
      await db`
        CREATE INDEX IF NOT EXISTS analytics_events_visitor_idx
        ON analytics_events (visitor_id)
      `;
      await db`
        CREATE INDEX IF NOT EXISTS calculator_runs_tab_created_idx
        ON calculator_runs (section, tab_key, created_at DESC)
      `;
      await db`
        CREATE TABLE IF NOT EXISTS skats_positivliste (
          id BIGSERIAL PRIMARY KEY,
          isin TEXT NOT NULL,
          name_shareclass TEXT,
          name_subfund TEXT,
          name TEXT,
          tax_residence TEXT,
          registered_years TEXT,
          sheet_year INT NOT NULL DEFAULT 2026,
          source TEXT,
          imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await db`
        CREATE INDEX IF NOT EXISTS skats_positivliste_isin_year_idx
        ON skats_positivliste (isin, sheet_year)
      `;
      await db`
        CREATE INDEX IF NOT EXISTS skats_positivliste_name_shareclass_idx
        ON skats_positivliste (name_shareclass)
      `;
      await db`
        CREATE INDEX IF NOT EXISTS skats_positivliste_sheet_year_idx
        ON skats_positivliste (sheet_year)
      `;
      await db`
        CREATE TABLE IF NOT EXISTS madplan_state (
          id TEXT PRIMARY KEY,
          state JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await db`
        CREATE TABLE IF NOT EXISTS madplan_offer_catalogs (
          store_id TEXT NOT NULL,
          catalog_id TEXT NOT NULL,
          store TEXT NOT NULL,
          label TEXT,
          valid_from TIMESTAMPTZ,
          valid_to TIMESTAMPTZ,
          offer_count INT,
          source_url TEXT,
          fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (store_id, catalog_id)
        )
      `;
      await db`
        CREATE TABLE IF NOT EXISTS madplan_offer_history (
          id BIGSERIAL PRIMARY KEY,
          store TEXT NOT NULL,
          store_id TEXT NOT NULL,
          item_name TEXT NOT NULL,
          normalized_name TEXT NOT NULL,
          brand TEXT,
          size_text TEXT,
          quantity_from NUMERIC,
          quantity_to NUMERIC,
          unit TEXT,
          unit_price NUMERIC,
          unit_price_unit TEXT,
          offer_price NUMERIC NOT NULL,
          normal_price NUMERIC,
          valid_from TIMESTAMPTZ,
          valid_to TIMESTAMPTZ,
          catalog_id TEXT NOT NULL,
          offer_id TEXT NOT NULL,
          source_url TEXT,
          fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          raw_json JSONB NOT NULL,
          UNIQUE (catalog_id, offer_id)
        )
      `;
      await db`
        CREATE INDEX IF NOT EXISTS madplan_offer_history_store_idx
        ON madplan_offer_history (store)
      `;
      await db`
        CREATE INDEX IF NOT EXISTS madplan_offer_history_store_id_idx
        ON madplan_offer_history (store_id)
      `;
      await db`
        CREATE INDEX IF NOT EXISTS madplan_offer_history_normalized_name_idx
        ON madplan_offer_history (normalized_name)
      `;
      await db`
        CREATE INDEX IF NOT EXISTS madplan_offer_history_valid_from_idx
        ON madplan_offer_history (valid_from)
      `;
      await db`
        CREATE INDEX IF NOT EXISTS madplan_offer_history_valid_to_idx
        ON madplan_offer_history (valid_to)
      `;
      await db`
        CREATE INDEX IF NOT EXISTS madplan_offer_history_store_valid_idx
        ON madplan_offer_history (store_id, valid_from, valid_to)
      `;
      await db`
        CREATE INDEX IF NOT EXISTS madplan_offer_history_name_unit_idx
        ON madplan_offer_history (normalized_name, unit_price_unit)
      `;
      await db`
        CREATE TABLE IF NOT EXISTS madplan_offer_snapshot (
          id TEXT PRIMARY KEY,
          payload JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
    })().catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  await schemaReady;
}
