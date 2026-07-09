import { pool } from "@workspace/db";

async function main() {
  await pool.query(
    `TRUNCATE TABLE alerts, redistribution_suggestions, stock_ledger, stock_items, beds, wards, footfall, attendance, diagnostics, staff, medicines, facilities RESTART IDENTITY CASCADE;`,
  );
  console.log("Truncated SehatKendra tables");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
