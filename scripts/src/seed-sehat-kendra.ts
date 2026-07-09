import {
  db,
  pool,
  facilitiesTable,
  staffTable,
  medicinesTable,
  stockItemsTable,
  stockLedgerTable,
  wardsTable,
  bedsTable,
  footfallTable,
  attendanceTable,
  diagnosticsTable,
} from "@workspace/db";

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

async function main() {
  console.log("Seeding SehatKendra data...");

  const [pgh, chcRampur, phcBairagarh] = await db
    .insert(facilitiesTable)
    .values([
      { name: "PHC Govindpura", type: "PHC", district: "Bhopal", block: "Huzur", lat: 23.2599, lng: 77.4126 },
      { name: "CHC Rampur", type: "CHC", district: "Bhopal", block: "Berasia", lat: 23.45, lng: 77.42 },
      { name: "PHC Bairagarh", type: "PHC", district: "Bhopal", block: "Huzur", lat: 23.3, lng: 77.35 },
    ])
    .returning();

  const [phcKesla, chcSohagpur] = await db
    .insert(facilitiesTable)
    .values([
      { name: "PHC Kesla", type: "PHC", district: "Hoshangabad", block: "Kesla", lat: 22.65, lng: 77.85 },
      { name: "CHC Sohagpur", type: "CHC", district: "Hoshangabad", block: "Sohagpur", lat: 22.7, lng: 78.2 },
    ])
    .returning();

  const facilities = [pgh, chcRampur, phcBairagarh, phcKesla, chcSohagpur];

  const staff = await db
    .insert(staffTable)
    .values([
      { name: "Anita Sharma", phone: "9999999991", role: "health_worker", facilityId: pgh.id, languagePref: "hi" },
      { name: "Ravi Verma", phone: "9800000002", role: "health_worker", facilityId: chcRampur.id, languagePref: "en" },
      { name: "Sunita Yadav", phone: "9800000003", role: "health_worker", facilityId: phcBairagarh.id, languagePref: "hi" },
      { name: "Dr. Meera Joshi", phone: "9999999992", role: "medical_officer", facilityId: pgh.id, languagePref: "en" },
      { name: "Dr. Arvind Rao", phone: "9800000011", role: "medical_officer", facilityId: chcRampur.id, languagePref: "en" },
      { name: "Dr. Kavita Singh", phone: "9800000012", role: "medical_officer", facilityId: phcKesla.id, languagePref: "hi" },
      { name: "Dr. Sanjay Mishra", phone: "9800000013", role: "medical_officer", facilityId: chcSohagpur.id, languagePref: "en" },
      { name: "Priya Nair", phone: "9999999993", role: "district_admin", facilityId: null, languagePref: "en" },
    ])
    .returning();

  const medicines = await db
    .insert(medicinesTable)
    .values([
      { name: "Paracetamol 500mg", unit: "strips", category: "Analgesic" },
      { name: "ORS Sachets", unit: "sachets", category: "Rehydration" },
      { name: "Amoxicillin 250mg", unit: "strips", category: "Antibiotic" },
      { name: "Iron Folic Acid Tablets", unit: "strips", category: "Supplement" },
      { name: "IV Fluids (Normal Saline)", unit: "bottles", category: "Fluid" },
      { name: "Oxytocin Injection", unit: "vials", category: "Maternal Care" },
      { name: "Anti-Rabies Vaccine", unit: "vials", category: "Vaccine" },
      { name: "BCG Vaccine", unit: "vials", category: "Vaccine" },
    ])
    .returning();

  // Stock: give each facility a stock item for every medicine, with varied qty vs reorder point
  const stockPlan: Record<string, number[]> = {
    // [currentQty, reorderPoint] pairs per medicine index, deliberately varied for demo
  };

  const stockItems: (typeof stockItemsTable.$inferSelect)[] = [];
  for (const facility of facilities) {
    for (let i = 0; i < medicines.length; i++) {
      const medicine = medicines[i];
      // Vary stock levels: some healthy, some at_risk, some stockout, spread across facilities
      const seedIndex = (facility.id + i) % 5;
      let currentQty: number;
      const reorderPoint = 20 + i * 5;
      if (seedIndex === 0) currentQty = 0; // stockout
      else if (seedIndex === 1) currentQty = Math.round(reorderPoint * 0.6); // at_risk
      else if (seedIndex === 2) currentQty = reorderPoint; // exactly at reorder point (at_risk)
      else if (seedIndex === 3) currentQty = reorderPoint * 2; // surplus (healthy)
      else currentQty = reorderPoint * 3; // big surplus, for redistribution matching

      const [item] = await db
        .insert(stockItemsTable)
        .values({
          facilityId: facility.id,
          medicineId: medicine.id,
          currentQty,
          reorderPoint,
        })
        .returning();
      stockItems.push(item);
    }
  }

  // Stock ledger: 14 days of dispensed history per stock item (light synthetic usage)
  const ledgerRows: (typeof stockLedgerTable.$inferInsert)[] = [];
  for (const item of stockItems) {
    for (let d = 14; d >= 1; d--) {
      const dailyUse = 1 + ((item.id + d) % 4);
      ledgerRows.push({
        stockItemId: item.id,
        delta: -dailyUse,
        reason: "dispensed",
        staffId: staff[0].id,
        timestamp: new Date(`${daysAgo(d)}T09:00:00Z`),
      });
    }
  }
  if (ledgerRows.length > 0) {
    await db.insert(stockLedgerTable).values(ledgerRows);
  }

  // Wards + beds
  for (const facility of facilities) {
    const wardNames = facility.type === "CHC"
      ? ["General Ward", "Maternity Ward", "Emergency Ward"]
      : ["General Ward", "Maternity Ward"];
    for (const wardName of wardNames) {
      const [ward] = await db
        .insert(wardsTable)
        .values({ facilityId: facility.id, name: wardName })
        .returning();

      const bedCount = wardName === "Emergency Ward" ? 4 : 8;
      const bedRows = [];
      for (let b = 1; b <= bedCount; b++) {
        const statusRoll = (ward.id + b) % 5;
        const status =
          statusRoll === 0 ? "cleaning" : statusRoll <= 2 ? "occupied" : statusRoll === 3 ? "reserved" : "vacant";
        bedRows.push({ wardId: ward.id, label: `${wardName.slice(0, 1)}-${b}`, status });
      }
      await db.insert(bedsTable).values(bedRows);
    }
  }

  // Footfall: last 8 days per facility
  const footfallRows: (typeof footfallTable.$inferInsert)[] = [];
  for (const facility of facilities) {
    for (let d = 7; d >= 0; d--) {
      const base = 20 + (facility.id % 4) * 5;
      const surge = d === 0 ? 1.6 : 1; // today has a surge for demo
      footfallRows.push({
        facilityId: facility.id,
        date: daysAgo(d),
        opd: Math.round(base * surge),
        emergency: Math.round((base / 4) * surge),
        maternity: Math.round(base / 6),
        locked: d !== 0,
      });
    }
  }
  await db.insert(footfallTable).values(footfallRows);

  // Attendance: last 14 days for medical officers rostered at each facility
  const officersByFacility = new Map<number, (typeof staff)[number][]>();
  for (const s of staff) {
    if (s.role !== "medical_officer" || s.facilityId == null) continue;
    const list = officersByFacility.get(s.facilityId) ?? [];
    list.push(s);
    officersByFacility.set(s.facilityId, list);
  }

  const attendanceRows: (typeof attendanceTable.$inferInsert)[] = [];
  for (const [facilityId, officers] of officersByFacility) {
    for (const officer of officers) {
      for (let d = 13; d >= 0; d--) {
        const date = daysAgo(d);
        const absent = (officer.id + d) % 6 === 0; // occasional absence
        attendanceRows.push({
          facilityId,
          staffId: officer.id,
          date,
          rosterExpected: true,
          checkInTs: absent ? null : new Date(`${date}T09:15:00Z`),
          checkOutTs: absent ? null : new Date(`${date}T17:00:00Z`),
        });
      }
    }
  }
  if (attendanceRows.length > 0) {
    await db.insert(attendanceTable).values(attendanceRows);
  }

  // Diagnostics
  const diagnosticNames = ["Blood Glucose", "Hemoglobin Test", "Malaria RDT", "Pregnancy Test", "X-Ray"];
  const diagnosticRows: (typeof diagnosticsTable.$inferInsert)[] = [];
  for (const facility of facilities) {
    for (let i = 0; i < diagnosticNames.length; i++) {
      const roll = (facility.id + i) % 4;
      const status = roll === 0 ? "unavailable" : roll === 1 ? "awaiting_technician" : "available";
      diagnosticRows.push({ facilityId: facility.id, name: diagnosticNames[i], status });
    }
  }
  await db.insert(diagnosticsTable).values(diagnosticRows);

  console.log(
    `Seeded ${facilities.length} facilities, ${staff.length} staff, ${medicines.length} medicines, ${stockItems.length} stock items.`,
  );
  console.log("Demo login numbers: 9800000001 (health worker), 9800000010 (medical officer), 9800000020 (district admin)");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
