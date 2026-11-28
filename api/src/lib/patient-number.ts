import { eq, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "../db/schema.js";

export async function nextPatientNumber(
  db: PostgresJsDatabase<typeof schema>,
  practiceId: string,
): Promise<string> {
  const year = new Date().getFullYear();
  const updated = await db
    .insert(schema.patientNumberSequences)
    .values({ practiceId, lastValue: 1 })
    .onConflictDoUpdate({
      target: schema.patientNumberSequences.practiceId,
      set: { lastValue: sql`${schema.patientNumberSequences.lastValue} + 1` },
    })
    .returning({ lastValue: schema.patientNumberSequences.lastValue });

  const seq = updated[0]?.lastValue ?? 1;
  const padded = String(seq).padStart(6, "0");
  const practiceShort = practiceId.replace(/-/g, "").slice(0, 8).toUpperCase();
  return `MC-${year}-${practiceShort}-${padded}`;
}