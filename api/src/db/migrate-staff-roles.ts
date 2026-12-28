import postgres from "postgres";

/**
 * One-time conversion of single staff roles to role lists:
 * `practice_staff_memberships.role` → `roles text[]` and
 * `practice_invitations.intended_role` → `intended_roles text[]`.
 * Safe to re-run; steps already applied are skipped. Run before `db:push`.
 */
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required");
}

const sql = postgres(connectionString, { max: 1 });

type Conversion = { table: string; oldColumn: string; newColumn: string };

const conversions: Conversion[] = [
  { table: "practice_staff_memberships", oldColumn: "role", newColumn: "roles" },
  { table: "practice_invitations", oldColumn: "intended_role", newColumn: "intended_roles" },
];

async function columnExists(tx: postgres.TransactionSql, table: string, column: string) {
  const rows = await tx`
    select 1 from information_schema.columns
    where table_schema = current_schema() and table_name = ${table} and column_name = ${column}
  `;
  return rows.length > 0;
}

try {
  await sql.begin(async (tx) => {
    for (const { table, oldColumn, newColumn } of conversions) {
      const hasOld = await columnExists(tx, table, oldColumn);
      const hasNew = await columnExists(tx, table, newColumn);

      if (!hasOld && hasNew) {
        console.log(`${table}: already converted, skipping.`);
        continue;
      }
      if (!hasOld && !hasNew) {
        console.log(`${table}: neither column exists, skipping (db:push will create ${newColumn}).`);
        continue;
      }

      if (!hasNew) {
        await tx.unsafe(`alter table ${table} add column ${newColumn} text[]`);
      }
      const filled = await tx.unsafe(
        `update ${table} set ${newColumn} = array[${oldColumn}]::text[] where ${newColumn} is null`,
      );
      await tx.unsafe(`alter table ${table} alter column ${newColumn} set not null`);
      await tx.unsafe(`alter table ${table} drop column ${oldColumn}`);
      console.log(`${table}: copied ${filled.count} row(s) from ${oldColumn} into ${newColumn}.`);
    }
  });
  console.log("Staff roles migration complete.");
} finally {
  await sql.end();
}
