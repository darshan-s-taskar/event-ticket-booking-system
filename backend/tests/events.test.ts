import { randomBytes } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import jwt from "jsonwebtoken";
import request from "supertest";
import { expect } from "vitest";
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
  const insert = db.prepare("INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?) RETURNING id");
  const bearerFor = (role: "admin" | "user") => {
    const result = insert.get(`${role}@example.org`, "unused", role);
    const token = jwt.sign({}, secret, { subject: String(result?.id), expiresIn: "1h" });
    return `Bearer ${token}`;
  };

  return {
    api: request(createApp(db, secret, clock)),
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

function searchable(db: DatabaseSync) {
  const start = seedEvent(db, "START", {
    name: "Jazz 100%_ Live", venue: "Café Hall", category: "Concert",
    startsAt: "2030-06-11T00:00:00.000Z", ticketPrice: "10.10",
  });
  const end = seedEvent(db, "END", {
    name: "Jazz Evening", venue: "City Arena", category: "Concert",
    startsAt: "2030-06-12T23:59:59.999Z", ticketPrice: "20.20",
  });
  seedEvent(db, "LATER", {
    name: "Jazz After Hours", venue: "Café Hall", category: "Concert",
    startsAt: "2030-06-13T00:00:00.000Z", ticketPrice: "5.00",
  });
  const other = seedEvent(db, "OTHER", {
    name: "City Theatre", venue: "Town Hall", category: "Theatre",
    startsAt: "2030-06-10T23:59:59.999Z", ticketPrice: "5.00",
  });
  seedEvent(db, "PAST", {
    ...start, eventCode: "PAST", startsAt: "2030-06-09T00:00:00.000Z",
  });
  return { start, end, other };
}

test("search requires authentication and combines all filter dimensions", async ({ db }) => {
  const { api, user } = eventApi(db, () => now);
  const { start } = searchable(db);
  const filters = { name: "jAzZ", venue: "CAFÉ", category: "concert", dateFrom: "2030-06-11",
    dateTo: "2030-06-12", minPrice: "10.10", maxPrice: "20.20" };
  await api.get(path + "/search").query(filters).expect(401);
  await api.get(path + "/search").set("Authorization", "Bearer invalid").expect(401);
  await api.get(path + "/search").set("Authorization", user).query(filters).expect(200, [start]);
});

test.for([
  [{ name: "100%_" }, ["start"]],
  [{ name: "jazz eve" }, ["end"]],
  [{ venue: "CAFÉ HALL", maxPrice: "6" }, ["LATER"]],
  [{ venue: "city ARENA" }, ["end"]],
  [{ category: "THEATRE" }, ["other"]],
  [{ category: "thea" }, []],
  [{ dateFrom: "2030-06-11", dateTo: "2030-06-12" }, ["start", "end"]],
  [{ dateFrom: "2030-06-11T05:30:00+05:30", dateTo: "2030-06-11T00:00:00Z" }, ["start"]],
  [{ minPrice: "10.10", maxPrice: "20.20" }, ["start", "end"]],
  [{ minPrice: "20.21" }, []],
  [{ name: "no results" }, []],
] as const)("search applies %j across upcoming events", async ([query, expected], { db }) => {
  const { api, user } = eventApi(db, () => now);
  const { start, end, other } = searchable(db);
  const rows = { start, end, other };
  const response = await api.get(path + "/search").set("Authorization", user).query(query).expect(200);
  expect(response.body.map((item: typeof publicEvent) => item.eventCode)).toEqual(
    expected.map((key) => key === "LATER" ? key : rows[key].eventCode),
  );
});

test.for([
  "dateFrom=2030-02-30", "dateTo=2030-06-12T10%3A00", "dateFrom=2030-06-12&dateTo=2030-06-11",
  "minPrice=1.001", "maxPrice=-1", "minPrice=20&maxPrice=10", "name=a&name=b",
])("search rejects invalid query %s", async (query, { db }) => {
  const { api, user } = eventApi(db, () => now);
  const response = await api.get(path + "/search?" + query).set("Authorization", user).expect(400);
  expect(response.body).toEqual({ error: expect.any(String) });
});

test("search without filters returns the same upcoming results as the listing", async ({ db }) => {
  const { api, user } = eventApi(db, () => now);
  searchable(db);
  const listing = await api.get(path).set("Authorization", user).expect(200);
  await api.get(path + "/search").set("Authorization", user).expect(200, listing.body);
});

const { availableSeats: initialSeats, ...eventDetails } = event;

test("update requires authentication and admin rights on the actual route", async ({ db }) => {
  const { api, user } = eventApi(db);
  const existing = seedEvent(db, event.eventCode);
  await api.put(path + "/" + existing.id).send(eventDetails).expect(401);
  await api.put(path + "/" + existing.id).set("Authorization", user).send(eventDetails).expect(403);
  expect(db.prepare("SELECT available_seats FROM events").get()).toEqual({ available_seats: initialSeats });
});

test("update can retain its own code or adopt a new one while preserving seats", async ({ db }) => {
  const { api, admin } = eventApi(db);
  const existing = seedEvent(db, event.eventCode, { availableSeats: 7 });
  const details = {
    eventCode: " jazz-1 ", name: "Afternoon Session", venue: "New Hall", category: "Theatre",
    startsAt: "2030-06-11T19:30:00+05:30", ticketPrice: "200.01",
  };
  const expected = { ...existing, ...details, eventCode: event.eventCode, startsAt: "2030-06-11T14:00:00.000Z" };
  await api.put(path + "/" + existing.id).set("Authorization", admin).send(details).expect(200, expected);
  await api.put(path + "/" + existing.id).set("Authorization", admin)
    .send({ ...details, eventCode: "new-1" }).expect(200, { ...expected, eventCode: "NEW-1" });
});

test("update rejects another event's normalized code and leaves both rows unchanged", async ({ db }) => {
  const { api, admin } = eventApi(db);
  const existing = seedEvent(db, event.eventCode);
  seedEvent(db, "TAKEN");
  const read = db.prepare("SELECT * FROM events ORDER BY id");
  const before = read.all();
  await api.put(path + "/" + existing.id).set("Authorization", admin)
    .send({ ...eventDetails, eventCode: " taken ", name: "After" }).expect(409, { error: "Event code is already in use." });
  expect(read.all()).toEqual(before);
});

test.for([{ availableSeats: 20 }, { venue: "" }, { startsAt: "invalid" }, { ticketPrice: "NaN" }])(
  "update rejects invalid details %j without modifying the event",
  async (changes, { db }) => {
    const { api, admin } = eventApi(db);
    const existing = seedEvent(db, event.eventCode);
    const read = db.prepare("SELECT * FROM events");
    const before = read.get();
    const response = await api.put(path + "/" + existing.id).set("Authorization", admin)
      .send({ ...eventDetails, name: "After", ...changes }).expect(400);
    expect(response.body).toEqual({ error: expect.any(String) });
    expect(read.get()).toEqual(before);
  },
);

test("update rejects malformed IDs and returns 404 for a missing event", async ({ db }) => {
  const { api, admin } = eventApi(db);
  await api.put(path + "/1.5").set("Authorization", admin).send(eventDetails).expect(400);
  await api.put(path + "/1").set("Authorization", admin).send(eventDetails).expect(404, { error: "Event not found." });
});

test("delete requires authentication and admin rights on the actual route", async ({ db }) => {
  const { api, user } = eventApi(db);
  const existing = seedEvent(db, event.eventCode);
  await api.delete(path + "/" + existing.id).expect(401);
  await api.delete(path + "/" + existing.id).set("Authorization", user).expect(403);
  expect(db.prepare("SELECT id FROM events").all()).toEqual([{ id: existing.id }]);
});

test("delete removes only the selected event and returns 404 after it is gone", async ({ db }) => {
  const { api, admin } = eventApi(db, () => now);
  const existing = seedEvent(db, event.eventCode);
  const other = seedEvent(db, "KEEP");
  const target = path + "/" + existing.id;
  await api.delete(target).set("Authorization", admin).expect(204, "");
  await api.delete(target).set("Authorization", admin).expect(404, { error: "Event not found." });
  await api.get(path).set("Authorization", admin).expect(200, [other]);
});

test("delete refuses to remove an event referenced by another record", async ({ db }) => {
  const { api, admin } = eventApi(db);
  const existing = seedEvent(db, event.eventCode);
  db.exec("CREATE TABLE event_reference (event_id INTEGER REFERENCES events (id)) STRICT");
  db.prepare("INSERT INTO event_reference VALUES (?)").run(existing.id);
  await api.delete(path + "/" + existing.id).set("Authorization", admin)
    .expect(409, { error: "Event cannot be deleted while it has related records." });
  expect(db.prepare("SELECT id FROM events").get()).toEqual({ id: existing.id });
  expect(db.prepare("SELECT event_id FROM event_reference").get()).toEqual({ event_id: existing.id });
});

test("delete rejects a malformed event ID", async ({ db }) => {
  const { api, admin } = eventApi(db);
  await api.delete(path + "/-1").set("Authorization", admin).expect(400);
});

test("add-seats requires authentication and admin rights on the actual route", async ({ db }) => {
  const { api, user } = eventApi(db);
  const existing = seedEvent(db, event.eventCode);
  const target = path + "/" + existing.id + "/add-seats";
  await api.post(target).send({ seats: 50 }).expect(401);
  await api.post(target).set("Authorization", user).send({ seats: 50 }).expect(403);
  expect(db.prepare("SELECT available_seats FROM events").get()).toEqual({ available_seats: 50 });
});

test("add-seats increases the selected event's inventory by the supplied whole number", async ({ db }) => {
  const { api, admin } = eventApi(db, () => now);
  const existing = seedEvent(db, event.eventCode, { availableSeats: 0 });
  const other = seedEvent(db, "UNCHANGED");
  const updated = { ...existing, availableSeats: 50 };
  await api.post(path + "/" + existing.id + "/add-seats").set("Authorization", admin)
    .send({ seats: 50 }).expect(200, updated);
  await api.get(path).set("Authorization", admin).expect(200, [updated, other]);
});

test.for([
  {}, { tickets: 5 }, { seats: 0 }, { seats: -1 }, { seats: 1.5 }, { seats: "50" },
  { seats: null }, { seats: Number.MAX_SAFE_INTEGER + 1 }, { seats: 1, availableSeats: 500 },
])("add-seats rejects %j without changing inventory", async (body, { db }) => {
  const { api, admin } = eventApi(db);
  const existing = seedEvent(db, event.eventCode);
  const response = await api.post(path + "/" + existing.id + "/add-seats").set("Authorization", admin)
    .send(body).expect(400);
  expect(response.body).toEqual({ error: expect.any(String) });
  expect(db.prepare("SELECT available_seats FROM events").get()).toEqual({ available_seats: 50 });
});

test("add-seats rejects overflow and leaves the last safe inventory unchanged", async ({ db }) => {
  const { api, admin } = eventApi(db);
  const max = Number.MAX_SAFE_INTEGER;
  const existing = seedEvent(db, event.eventCode, { availableSeats: max - 1 });
  const target = path + "/" + existing.id + "/add-seats";
  await api.post(target).set("Authorization", admin).send({ seats: 1 }).expect(200, { ...existing, availableSeats: max });
  await api.post(target).set("Authorization", admin).send({ seats: 1 })
    .expect(409, { error: "Seat availability would exceed the supported limit." });
  expect(db.prepare("SELECT available_seats FROM events").get()).toEqual({ available_seats: max });
});

test("add-seats rejects malformed IDs and returns 404 for a missing event", async ({ db }) => {
  const { api, admin } = eventApi(db);
  await api.post(path + "/x/add-seats").set("Authorization", admin).send({ seats: 1 }).expect(400);
  await api.post(path + "/1/add-seats").set("Authorization", admin).send({ seats: 1 })
    .expect(404, { error: "Event not found." });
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
