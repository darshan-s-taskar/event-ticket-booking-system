import { randomBytes } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import jwt from "jsonwebtoken";
import request from "supertest";
import { expect, onTestFinished, vi } from "vitest";
import { createApp } from "../src/app.ts";
import { test } from "./helpers.ts";

const path = "/api/events";
const secret = randomBytes(32).toString("hex");
const event = {
  eventCode: "JAZZ-1",
  name: "Night Jazz",
  venue: "Town Hall",
  category: "Concert",
  startsAt: "2030-06-10T19:30:00+05:30",
  ticketPrice: "100.10",
  availableSeats: 50,
};
const publicEvent = { id: 1, ...event, startsAt: "2030-06-10T14:00:00.000Z" };

function eventApi(db: DatabaseSync, clock?: () => number) {
  if (clock) {
    const mock = vi.spyOn(Date, "now").mockImplementation(clock);
    onTestFinished(() => { mock.mockRestore(); });
  }
  const insert = db.prepare("INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?) RETURNING id");
  const bearerFor = (role: "admin" | "user") => {
    const result = insert.get(`${role}@example.org`, "unused", role);
    const token = jwt.sign({}, secret, { subject: String(result?.id), expiresIn: "1h" });
    return `Bearer ${token}`;
  };

  return {
    api: request(createApp(db, secret)),
    admin: bearerFor("admin"),
    user: bearerFor("user"),
  };
}

test("create requires authentication and the admin role on the actual route", async ({ db }) => {
  const { api, user } = eventApi(db);
  await api.post(path).send(event).expect(401);
  await api.post(path).set("Authorization", user).send(event).expect(403);
  expect(db.prepare("SELECT id FROM events").all()).toEqual([]);
});

const now = Date.parse("2030-06-10T00:00:00Z");

function seedEvent(db: DatabaseSync, code: string, changes: Partial<typeof publicEvent> = {}) {
  const seeded = { ...publicEvent, eventCode: code, ...changes };
  const { lastInsertRowid } = db.prepare(`
    INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price_paise, available_seats)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(seeded.eventCode, seeded.name, seeded.venue, seeded.category,
    Date.parse(seeded.startsAt), Number(seeded.ticketPrice.replace(".", "")), seeded.availableSeats);
  return { ...seeded, id: Number(lastInsertRowid) };
}

test("listing requires a valid token and starts strictly after the clock, sorted chronologically", async ({ db }) => {
  const { api, user } = eventApi(db, () => now);
  const later = seedEvent(db, "LATER");
  const first = seedEvent(db, "FIRST", { startsAt: "2030-06-10T00:00:00.001Z", availableSeats: 0 });
  const sameTime = seedEvent(db, "SAME-TIME", { startsAt: first.startsAt });
  seedEvent(db, "STARTED", { startsAt: "2030-06-10T00:00:00.000Z" });
  seedEvent(db, "PAST", { startsAt: "2030-06-09T23:59:59.999Z" });

  await api.get(path).expect(401);
  await api.get(path).set("Authorization", "Bearer invalid").expect(401);
  await api.get(path).set("Authorization", user).expect(200, [first, sameTime, later]);
});

test("listing returns an empty array when there are no upcoming events", async ({ db }) => {
  const { api, user } = eventApi(db, () => now);
  await api.get(path).set("Authorization", user).expect(200, []);
});

test("create persists a normalized code, UTC start, integer price and seat count", async ({ db }) => {
  const { api, admin } = eventApi(db);
  await api.post(path).set("Authorization", admin)
    .send({ ...event, name: " Night Jazz ", eventCode: " jazz-1 " }).expect(201, publicEvent);
  expect(db.prepare("SELECT * FROM events").get()).toEqual({
    id: 1, event_code: "JAZZ-1", name: "Night Jazz", venue: "Town Hall", category: "Concert",
    starts_at: Date.parse(event.startsAt), ticket_price_paise: 10010, available_seats: 50,
  });
  await api.post(path).set("Authorization", admin)
    .send({ ...event, eventCode: "FREE", ticketPrice: "0", availableSeats: 0 })
    .expect(201, { ...publicEvent, id: 2, eventCode: "FREE", ticketPrice: "0.00", availableSeats: 0 });
});

test("create rejects duplicates after code normalization and preserves the original event", async ({ db }) => {
  const { api, admin } = eventApi(db);
  await api.post(path).set("Authorization", admin).send(event).expect(201);
  await api.post(path).set("Authorization", admin).send({ ...event, name: "Other", eventCode: " jazz-1 " })
    .expect(409, { error: "Event code is already in use." });
  expect(db.prepare("SELECT name FROM events").all()).toEqual([{ name: "Night Jazz" }]);
});

test.for([
  { eventCode: "" }, { name: "  " }, { venue: null }, { category: 37 },
  { startsAt: "2030-06-10T14:00:00" }, { startsAt: "2030-02-30T14:00:00Z" },
  { startsAt: "2030-06-10T24:00:00Z" }, { startsAt: undefined },
  { ticketPrice: "-1" }, { ticketPrice: "12.345" }, { ticketPrice: "1e2" },
  { ticketPrice: "90071992547409.92" }, { ticketPrice: 10.1 }, { ticketPrice: undefined },
  { availableSeats: -1 }, { availableSeats: 1.5 }, { availableSeats: "50" },
  { availableSeats: Number.MAX_SAFE_INTEGER + 1 }, { availableSeats: undefined },
])("create rejects invalid fields %j without inserting an event", async (changes, { db }) => {
  const { api, admin } = eventApi(db);
  const result = await api.post(path).set("Authorization", admin).send({ ...event, ...changes }).expect(400);
  expect(result.body).toEqual({ error: expect.any(String) });
  expect(db.prepare("SELECT id FROM events").all()).toEqual([]);
});
