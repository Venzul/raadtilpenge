import { NextResponse } from "next/server";
import { ensureSchema, getSql, hasDatabase } from "../../../lib/db";
import type { MadplanState } from "../../../madplan/types";

export const dynamic = "force-dynamic";

const STATE_ID = "family";

function isMadplanState(value: unknown): value is MadplanState {
  if (!value || typeof value !== "object") return false;
  const state = value as MadplanState;
  return (
    state.version === 2 &&
    Array.isArray(state.storeIds) &&
    Array.isArray(state.freezers) &&
    typeof state.week === "object"
  );
}

export async function GET() {
  if (!hasDatabase()) {
    return NextResponse.json(
      { ok: false, error: "DATABASE_URL is not configured", localOnly: true },
      { status: 503 },
    );
  }

  try {
    await ensureSchema();
    const db = getSql();
    const rows = await db`
      SELECT state, updated_at
      FROM madplan_state
      WHERE id = ${STATE_ID}
      LIMIT 1
    `;
    const row = rows[0] as
      | { state: MadplanState; updated_at: string | Date }
      | undefined;
    if (!row) {
      return NextResponse.json({ ok: true, state: null, updatedAt: null });
    }
    return NextResponse.json({
      ok: true,
      state: row.state,
      updatedAt:
        row.updated_at instanceof Date
          ? row.updated_at.toISOString()
          : String(row.updated_at),
    });
  } catch (error) {
    console.error("madplan state read failed", error);
    return NextResponse.json(
      { ok: false, error: "Kunne ikke hente madplanen" },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  if (!hasDatabase()) {
    return NextResponse.json(
      { ok: false, error: "DATABASE_URL is not configured", localOnly: true },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const state =
    body && typeof body === "object" && "state" in body
      ? (body as { state: unknown }).state
      : body;

  if (!isMadplanState(state)) {
    return NextResponse.json(
      { ok: false, error: "Ugyldig madplan" },
      { status: 400 },
    );
  }

  const updatedAt = new Date().toISOString();
  const nextState = { ...state, updatedAt };

  try {
    await ensureSchema();
    const db = getSql();
    await db`
      INSERT INTO madplan_state (id, state, updated_at)
      VALUES (${STATE_ID}, ${nextState}, ${updatedAt})
      ON CONFLICT (id) DO UPDATE
      SET state = EXCLUDED.state,
          updated_at = EXCLUDED.updated_at
    `;
    return NextResponse.json({ ok: true, updatedAt, state: nextState });
  } catch (error) {
    console.error("madplan state write failed", error);
    return NextResponse.json(
      { ok: false, error: "Kunne ikke gemme madplanen" },
      { status: 500 },
    );
  }
}
