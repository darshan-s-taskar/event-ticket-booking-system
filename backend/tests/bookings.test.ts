import { randomBytes } from "node:crypto";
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
