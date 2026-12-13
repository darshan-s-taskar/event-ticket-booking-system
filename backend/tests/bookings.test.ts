import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { Worker } from "node:worker_threads";
import { openDatabase } from "../src/database/database.ts";
import type { DatabaseSync } from "node:sqlite";
import jwt from "jsonwebtoken";
import request from "supertest";
import { expect } from "vitest";
import { createApp } from "../src/app.ts";
import { test } from "./helpers.ts";

const book = "/api/events/1/book";
const startsAt = "2030-06-10T12:00:00.000Z";
const start = Date.parse(startsAt);
const event = {
  eventCode: "LIVE", name: "Live Jazz", venue: "Hall", category: "Concert",
  startsAt, ticketPrice: "10.01",
};
const confirmed = {
  id: 1, eventId: 1, tickets: 2, totalPrice: "20.02",
  bookedAt: new Date(start - 1).toISOString(), status: "confirmed",
};

function setup(db: DatabaseSync, seats = 3, price = 1001) {
  const secret = randomBytes(32).toString("hex");
  const clock = { time: start - 1 };
  const api = request(createApp(db, secret, () => clock.time));
  function token(email: string, role = "user") {
    const { lastInsertRowid } = db.prepare("INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)")
      .run(email, "unused", role);
    return "Bearer " + jwt.sign({}, secret, { subject: String(lastInsertRowid), expiresIn: "1h" });
  }
  db.prepare(`
    INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price_paise, available_seats)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(event.eventCode, event.name, event.venue, event.category, start, price, seats);
  const owner = token("owner@example.org");
  const other = token("other@example.org");
  const admin = token("admin@example.org", "admin");
  return { api, clock, secret, owner, other, admin };
}

function inventory(db: DatabaseSync) {
  return db.prepare("SELECT available_seats FROM events WHERE id = 1").get()?.available_seats;
}

function records(db: DatabaseSync) {
  return db.prepare("SELECT * FROM bookings ORDER BY id").all();
}

test("booking requires a valid JWT", async ({ db }) => {
  const { api } = setup(db);
  await api.post(book).send({ tickets: 1 }).expect(401);
  await api.post(book).set("Authorization", "Bearer invalid").send({ tickets: 1 }).expect(401);
  expect(inventory(db)).toBe(3);
  expect(records(db)).toEqual([]);
});

test("booking one millisecond before start commits the price, identity, time and seats", async ({ db }) => {
  const { api, owner, admin } = setup(db);
  await api.post(book).set("Authorization", owner).send({ tickets: 2 }).expect(201, confirmed);
  expect(inventory(db)).toBe(1);
  expect(records(db)).toEqual([{
    id: 1, user_id: 1, event_id: 1, tickets: 2, total_price_paise: 2002,
    booked_at: start - 1, status: "confirmed",
  }]);
  await api.delete("/api/events/1").set("Authorization", admin).expect(409);
  expect(inventory(db)).toBe(1);
  expect(records(db)).toHaveLength(1);
});

test("booking the exact remaining seats works for a free event", async ({ db }) => {
  const { api, owner } = setup(db, 2, 0);
  await api.post(book).set("Authorization", owner).send({ tickets: 2 })
    .expect(201, { ...confirmed, totalPrice: "0.00" });
  expect(inventory(db)).toBe(0);
});

test("booking rolls back the deduction on insert failure and the connection remains usable", async ({ db }) => {
  const { api, owner } = setup(db);
  db.exec(`
    CREATE TEMP TRIGGER fail_booking BEFORE INSERT ON bookings
    WHEN (SELECT available_seats FROM events WHERE id = NEW.event_id) = 1
    BEGIN SELECT RAISE(ABORT, 'forced insert error'); END
  `);
  await api.post(book).set("Authorization", owner).send({ tickets: 2 })
    .expect(500, { error: "Internal server error." });
  expect(inventory(db)).toBe(3);
  expect(records(db)).toEqual([]);
  expect(db.isTransaction).toBe(false);
  db.exec("DROP TRIGGER fail_booking");
  await api.post(book).set("Authorization", owner).send({ tickets: 2 }).expect(201, confirmed);
});

test("a skipped insert cannot commit a seat deduction without a booking", async ({ db }) => {
  const { api, owner } = setup(db);
  db.exec("CREATE TEMP TRIGGER skip_booking BEFORE INSERT ON bookings BEGIN SELECT RAISE(IGNORE); END");
  await api.post(book).set("Authorization", owner).send({ tickets: 2 })
    .expect(500, { error: "Internal server error." });
  expect(inventory(db)).toBe(3);
  expect(records(db)).toEqual([]);
  expect(db.isTransaction).toBe(false);
});

test.for([
  {}, { tickets: 0 }, { tickets: -1 }, { tickets: 1.5 }, { tickets: "2" }, { tickets: null },
  { tickets: true }, { tickets: [] }, { seats: 1 }, { tickets: 1, userId: 2 },
  { tickets: 1, totalPrice: "1.00" }, { tickets: Number.MAX_SAFE_INTEGER + 1 },
])("booking rejects invalid input %j without writes", async (body, { db }) => {
  const { api, owner } = setup(db);
  await api.post(book).set("Authorization", owner).send(body)
    .expect(400, { error: "Provide a positive whole number in the tickets field." });
  expect(inventory(db)).toBe(3);
  expect(records(db)).toEqual([]);
});

test("booking reports malformed and unknown event IDs", async ({ db }) => {
  const { api, owner } = setup(db);
  await api.post("/api/events/1x/book").set("Authorization", owner).send({ tickets: 1 }).expect(400);
  await api.post("/api/events/999/book").set("Authorization", owner).send({ tickets: 1 })
    .expect(404, { error: "Event not found." });
  expect(inventory(db)).toBe(3);
  expect(records(db)).toEqual([]);
});

test.for([
  [start, 3, 1001, 1, "Event has already started."],
  [start + 1, 3, 1001, 1, "Event has already started."],
  [start - 1, 0, 1001, 1, "Not enough seats available."],
  [start - 1, 3, 1001, 4, "Not enough seats available."],
  [start - 1, 3, 4503599627370496, 2, "Booking total exceeds the supported limit."],
] as const)("booking conflict %j leaves the event and bookings unchanged", async (
  [time, seats, price, tickets, error], { db },
) => {
  const { api, owner, clock } = setup(db, seats, price);
  clock.time = time;
  await api.post(book).set("Authorization", owner).send({ tickets }).expect(409, { error });
  expect(inventory(db)).toBe(seats);
  expect(records(db)).toEqual([]);
  expect(db.isTransaction).toBe(false);
});

test("booking conflict after a successful purchase preserves the original record", async ({ db }) => {
  const { api, owner, other } = setup(db, 3, Number.MAX_SAFE_INTEGER);
  await api.post(book).set("Authorization", owner).send({ tickets: 1 })
    .expect(201, { ...confirmed, tickets: 1, totalPrice: "90071992547409.91" });
  const before = records(db);
  await api.post(book).set("Authorization", other).send({ tickets: 3 }).expect(409);
  expect(inventory(db)).toBe(2);
  expect(records(db)).toEqual(before);
});

const history = "/api/bookings/me";
const eventInfo = {
  eventCode: event.eventCode, name: event.name, venue: event.venue, category: event.category, startsAt,
};

test("history requires a valid JWT and returns an empty list for a new user", async ({ db }) => {
  const { api, owner } = setup(db);
  await api.get(history).expect(401);
  await api.get(history).set("Authorization", "Bearer invalid").expect(401);
  await api.get(history).set("Authorization", owner).expect(200, []);
});

test("history stays private and preserves prices after an administrator edits an event", async ({ db }) => {
  const { api, owner, other, admin, clock } = setup(db, 4);
  await api.post(book).set("Authorization", owner).send({ tickets: 2 }).expect(201, confirmed);
  await api.put("/api/events/1").set("Authorization", admin)
    .send({ ...event, ticketPrice: "25.05" }).expect(200);
  const second = { ...confirmed, id: 2, tickets: 1, totalPrice: "25.05" };
  await api.post(book).set("Authorization", owner).send({ tickets: 1 }).expect(201, second);
  await api.post(book).set("Authorization", other).send({ tickets: 1 }).expect(201);
  clock.time = start + 1;

  await api.get(history).query({ userId: 2 }).set("Authorization", owner)
    .expect(200, [{ ...second, event: eventInfo }, { ...confirmed, event: eventInfo }]);
  await api.get(history).set("Authorization", other).expect(200, [{ ...second, id: 3, event: eventInfo }]);
  await api.get(history).query({ userId: 1 }).set("Authorization", admin).expect(200, []);
  expect(records(db).map((row) => row.total_price_paise)).toEqual([2002, 2505, 2505]);
});

const cancel = "/api/bookings/1/cancel";

test("cancel requires a valid JWT and the owner, even for an administrator", async ({ db }) => {
  const { api, owner, other, admin } = setup(db);
  await api.post(book).set("Authorization", owner).send({ tickets: 2 }).expect(201);
  const before = records(db);
  await api.post(cancel).expect(401);
  await api.post(cancel).set("Authorization", "Bearer invalid").expect(401);
  for (const unauthorized of [other, admin]) {
    await api.post(cancel).set("Authorization", unauthorized).send({ userId: 1 })
      .expect(403, { error: "Only the booking owner can cancel." });
  }
  expect(inventory(db)).toBe(1);
  expect(records(db)).toEqual(before);
});

test("cancel restores exactly once and retains cancelled history and deletion protection", async ({ db }) => {
  const { api, owner, admin } = setup(db);
  await api.post(book).set("Authorization", owner).send({ tickets: 2 }).expect(201);
  await api.post(book).set("Authorization", owner).send({ tickets: 1 }).expect(201);
  const cancelled = { ...confirmed, status: "cancelled" };
  await api.post(cancel).set("Authorization", owner).expect(200, cancelled);
  expect(inventory(db)).toBe(2);
  await api.post(cancel).set("Authorization", owner)
    .expect(409, { error: "Booking is already cancelled." });
  expect(inventory(db)).toBe(2);
  await api.get(history).set("Authorization", owner).expect(200, [
    { ...confirmed, id: 2, tickets: 1, totalPrice: "10.01", event: eventInfo },
    { ...cancelled, event: eventInfo },
  ]);
  await api.post("/api/bookings/2/cancel").set("Authorization", owner).expect(200);
  expect(inventory(db)).toBe(3);
  await api.delete("/api/events/1").set("Authorization", admin).expect(409);
  expect(records(db).map((row) => row.status)).toEqual(["cancelled", "cancelled"]);
});

test("cancel allows an admin to cancel their own booking", async ({ db }) => {
  const { api, admin } = setup(db);
  await api.post(book).set("Authorization", admin).send({ tickets: 2 }).expect(201);
  await api.post(cancel).set("Authorization", admin).expect(200, { ...confirmed, status: "cancelled" });
  expect(inventory(db)).toBe(3);
});

test.for([start, start + 1])("cancel rejects an event starting now or in the past at %i", async (time, { db }) => {
  const { api, owner, clock } = setup(db);
  await api.post(book).set("Authorization", owner).send({ tickets: 2 }).expect(201);
  clock.time = time;
  await api.post(cancel).set("Authorization", owner).expect(409, { error: "Event has already started." });
  expect(inventory(db)).toBe(1);
  expect(records(db)[0].status).toBe("confirmed");
});

test("cancel validates booking IDs and reports missing bookings", async ({ db }) => {
  const { api, owner } = setup(db);
  await api.post("/api/bookings/0/cancel").set("Authorization", owner).expect(400);
  await api.post(cancel).set("Authorization", owner).expect(404, { error: "Booking not found." });
});

test("cancel rolls back the status change if restoring seats fails", async ({ db }) => {
  const { api, owner } = setup(db);
  await api.post(book).set("Authorization", owner).send({ tickets: 2 }).expect(201);
  db.exec(`
    CREATE TEMP TRIGGER fail_restore BEFORE UPDATE OF available_seats ON events
    WHEN (SELECT status FROM bookings WHERE id = 1) = 'cancelled'
    BEGIN SELECT RAISE(ABORT, 'forced restoration error'); END
  `);
  await api.post(cancel).set("Authorization", owner).expect(500, { error: "Internal server error." });
  expect(inventory(db)).toBe(1);
  expect(records(db)[0].status).toBe("confirmed");
  expect(db.isTransaction).toBe(false);
  db.exec("DROP TRIGGER fail_restore");
  await api.post(cancel).set("Authorization", owner).expect(200);
  expect(inventory(db)).toBe(3);
});

test.for(["book", "cancel"])("a skipped seat update cannot commit a %s operation", async (action, { db }) => {
  const { api, owner } = setup(db);
  if (action === "cancel") {
    await api.post(book).set("Authorization", owner).send({ tickets: 2 }).expect(201);
  }
  const seatsBefore = inventory(db);
  const bookingsBefore = records(db);
  db.exec("CREATE TEMP TRIGGER skip_seats BEFORE UPDATE OF available_seats ON events BEGIN SELECT RAISE(IGNORE); END");

  const attempt = action === "book" ? api.post(book).send({ tickets: 2 }) : api.post(cancel);
  await attempt.set("Authorization", owner).expect(500, { error: "Internal server error." });
  expect(inventory(db)).toBe(seatsBefore);
  expect(records(db)).toEqual(bookingsBefore);
  expect(db.isTransaction).toBe(false);
});

test("capacity reserves room to cancel every confirmed booking after admin seat additions", async ({ db }) => {
  const limit = Number.MAX_SAFE_INTEGER;
  const { api, owner, other, admin } = setup(db, limit - 2);
  await api.post(book).set("Authorization", owner).send({ tickets: 2 }).expect(201);
  await api.post(book).set("Authorization", other).send({ tickets: 1 }).expect(201);
  const add = (seats: number) => api.post("/api/events/1/add-seats").set("Authorization", admin).send({ seats });
  await add(2).expect(200);
  expect(inventory(db)).toBe(limit - 3);
  await add(1).expect(409, { error: "Seat availability would exceed the supported limit." });
  expect(inventory(db)).toBe(limit - 3);
  await api.post(cancel).set("Authorization", owner).expect(200);
  expect(inventory(db)).toBe(limit - 1);
  await add(1).expect(409);
  await api.post("/api/bookings/2/cancel").set("Authorization", other).expect(200);
  expect(inventory(db)).toBe(limit);
  expect(records(db).map((row) => row.status)).toEqual(["cancelled", "cancelled"]);
});

test("capacity excludes cancelled bookings from the reservation", async ({ db }) => {
  const { api, owner, admin } = setup(db, Number.MAX_SAFE_INTEGER - 1);
  await api.post(book).set("Authorization", owner).send({ tickets: 2 }).expect(201);
  await api.post(cancel).set("Authorization", owner).expect(200);
  await api.post("/api/events/1/add-seats").set("Authorization", admin).send({ seats: 1 }).expect(200);
  expect(inventory(db)).toBe(Number.MAX_SAFE_INTEGER);
});

async function compete(db: DatabaseSync, secret: string, tokens: string[], path: string, body?: object) {
  const workers = tokens.map((token) => new Worker(new URL("./bookingWorker.ts", import.meta.url), {
    execArgv: [],
    workerData: { filename: db.location(), secret, time: start - 1, token, path, body },
  }));
  try {
    const ready = await Promise.all(workers.map((worker) => once(worker, "message")));
    expect(ready).toEqual([["ready"], ["ready"]]);
    // Hold the writer lock until both independent HTTP servers receive their requests.
    db.exec("BEGIN IMMEDIATE");
    const results = await Promise.all(workers.map(async (worker) => {
      const entered = once(worker, "message");
      worker.postMessage("go");
      expect(await entered).toEqual(["entered"]);
      return { status: once(worker, "message") };
    }));
    const responses = Promise.all(results.map((result) => result.status));
    await delay(150);
    db.exec("COMMIT");
    return (await responses).map(([status]) => status).sort();
  } finally {
    if (db.isTransaction) db.exec("ROLLBACK");
    await Promise.all(workers.map((worker) => worker.terminate()));
  }
}

test("concurrent buyers cannot oversell the last seat", async ({ db }) => {
  const { secret, owner, other } = setup(db, 1);
  expect(await compete(db, secret, [owner, other], book, { tickets: 1 })).toEqual([201, 409]);
  expect(inventory(db)).toBe(0);
  expect(records(db)).toHaveLength(1);
  expect(records(db)[0]).toMatchObject({ tickets: 1, status: "confirmed", total_price_paise: 1001 });
}, 15000);

test("concurrent cancellations restore the booked seats only once", async ({ db }) => {
  const { api, secret, owner } = setup(db);
  await api.post(book).set("Authorization", owner).send({ tickets: 2 }).expect(201);
  expect(await compete(db, secret, [owner, owner], cancel)).toEqual([200, 409]);
  expect(inventory(db)).toBe(3);
  expect(records(db).map((row) => row.status)).toEqual(["cancelled"]);
}, 15000);

test("concurrent writes report a bounded busy failure without modifying data", async ({ db }) => {
  const { api, owner } = setup(db);
  using lock = openDatabase(db.location()!);
  db.exec("PRAGMA busy_timeout = 20");
  lock.exec("BEGIN IMMEDIATE");
  try {
    await api.post(book).set("Authorization", owner).send({ tickets: 2 })
      .expect(503, { error: "Database busy. Please try again." });
  } finally {
    lock.exec("ROLLBACK");
  }
  expect(inventory(db)).toBe(3);
  expect(records(db)).toEqual([]);
});
