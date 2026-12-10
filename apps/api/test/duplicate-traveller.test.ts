// Same traveller on the same route and date (lib/duplicate-traveller.ts) on SQLite (D1 stand-in).
import test, { before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { findDuplicateTraveller } from "../src/lib/duplicate-traveller.js";
import { createTestDb, type TestSql } from "./fixtures/d1-sqlite.js";

const T = "tenant-dup";
let db: any;
let pg: TestSql;
let n = 0;

before(async () => {
  ({ db, pg } = createTestDb());
  await pg.query(`INSERT INTO tenants (id, name, slug) VALUES ($1, 'Dup', 'dup')`, [T]);
});
beforeEach(async () => { await pg.exec(`DELETE FROM booking_passengers; DELETE FROM payments; DELETE FROM bookings;`); });

async function booking(status: string, names: [string, string][], opts: { tenant?: string; date?: string; route?: [string, string]; paid?: boolean } = {}) {
  const id = `b${++n}`;
  const [o, d] = opts.route ?? ["DEL", "BOM"];
  await pg.query(`INSERT INTO bookings (id, tenant_id, channel, status, trip_type, origin, destination, departure_date, flight_data, base_fare, taxes, total_amount, currency, supplier)
    VALUES ($1, $2, 'B2C_WEB', $3, 'ONEWAY', $4, $5, $6, '{}', 100, 0, 100, 'INR', 'TRIPJACK')`, [id, opts.tenant ?? T, status, o, d, `${opts.date ?? "2026-12-18"}T00:00:00.000Z`]);
  for (const [f, l] of names) await pg.query(`INSERT INTO booking_passengers (booking_id, passenger_type, first_name, last_name) VALUES ($1, 'ADULT', $2, $3)`, [id, f, l]);
  if (opts.paid) await pg.query(`INSERT INTO payments (booking_id, gateway, amount, currency, status) VALUES ($1, 'MANUAL', 100, 'INR', 'SUCCESS')`, [id]);
  return id;
}
const trip = (names: string[], date = "2026-12-18") => ({ origin: "del", destination: "bom", departureDate: date, names });

test("same traveller on a confirmed booking (same route + date) is a duplicate, any case / spacing", async () => {
  await booking("CONFIRMED", [["Ali", "Khan"]]);
  assert.equal(await findDuplicateTraveller(db, T, trip(["Sara Ahmed", "ali   KHAN"])), "ali   KHAN");
});

test("held and ticketed count; cancelled, failed and other dates / routes / tenants do not", async () => {
  await booking("HELD", [["Held", "Person"]]);
  await booking("CANCELLED", [["Gone", "Person"]]);
  await booking("CONFIRMED", [["Other", "Date"]], { date: "2026-12-19" });
  await booking("CONFIRMED", [["Other", "Route"]], { route: ["BOM", "DEL"] });
  await booking("CONFIRMED", [["Other", "Tenant"]], { tenant: "elsewhere" }).catch(() => null);
  assert.equal(await findDuplicateTraveller(db, T, trip(["Held Person"])), "Held Person");
  for (const nm of ["Gone Person", "Other Date", "Other Route", "Other Tenant"]) assert.equal(await findDuplicateTraveller(db, T, trip([nm])), null, nm);
});

test("an unpaid PAYMENT_PENDING booking (customer left the payment page) is not a duplicate; a paid one is", async () => {
  await booking("PAYMENT_PENDING", [["Left", "Payment"]]);
  await booking("PAYMENT_PENDING", [["Paid", "Waiting"]], { paid: true });
  assert.equal(await findDuplicateTraveller(db, T, trip(["Left Payment"])), null);
  assert.equal(await findDuplicateTraveller(db, T, trip(["Paid Waiting"])), "Paid Waiting");
});

test("half-typed names (one word) are not checked", async () => {
  await booking("CONFIRMED", [["Ali", "Khan"]]);
  assert.equal(await findDuplicateTraveller(db, T, trip(["Ali"])), null);
});
