import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test as baseTest } from "vitest";
import { openDatabase } from "../src/database/database.ts";

const test = baseTest.extend<{ directory: string }>({
  directory: async ({}, use) => {
    const directory = mkdtempSync(join(tmpdir(), "event-tickets-"));
    try {
      await use(directory);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  },
});

test("persists data after closing and reopening a database file", ({ directory }) => {
  const filename = join(directory, "data", "tickets.sqlite");

  {
    using database = openDatabase(filename);
    database.exec("CREATE TABLE persistence_probe (value TEXT NOT NULL) STRICT");
    database.prepare("INSERT INTO persistence_probe VALUES (?)").run("saved");
  }

  expect(existsSync(filename)).toBe(true);
  using reopened = openDatabase(filename);
  expect(reopened.prepare("SELECT value FROM persistence_probe").get()).toEqual({
    value: "saved",
  });
});

test("keeps schema changes isolated to the selected database file", ({ directory }) => {
  using first = openDatabase(join(directory, "first.sqlite"));
  first.exec("CREATE TABLE isolation_probe (id INTEGER PRIMARY KEY) STRICT");

  using second = openDatabase(join(directory, "second.sqlite"));
  expect(
    second.prepare("SELECT name FROM sqlite_schema WHERE name = ?").get("isolation_probe"),
  ).toBeUndefined();
});

test("users survive reopening with a default role and constrained email and role", ({ directory }) => {
  const filename = join(directory, "tickets.sqlite");
  const hash = randomBytes(32).toString("hex");
  {
    using db = openDatabase(filename);
    db.prepare("INSERT INTO users (email, password_hash) VALUES (?, ?)").run("one@example.org", hash);
  }

  using db = openDatabase(filename);
  expect(db.prepare("SELECT * FROM users").get()).toEqual({
    id: 1, email: "one@example.org", password_hash: hash, role: "user",
  });
  const insert = db.prepare("INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)");
  expect(() => insert.run("ONE@example.org", hash, "user")).toThrow(/unique/i);
  expect(() => insert.run("two@example.org", hash, "owner")).toThrow(/check/i);
  expect(() => insert.run("two@example.org", null, "admin")).toThrow(/not null/i);
  expect(insert.run("two@example.org", hash, "admin").changes).toBe(1);
});

test("events persist all required fields with database constraints", ({ directory }) => {
  const filename = join(directory, "tickets.sqlite");
  const values = ["MUSIC-1", "Live Music", "City Hall", "Concert", 1_900_000_000_000, 10010, 50] as const;
  const insert = `
    INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price_paise, available_seats)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `;
  {
    using db = openDatabase(filename);
    db.prepare(insert).run(...values);
  }

  using db = openDatabase(filename);
  expect(db.prepare("SELECT * FROM events").get()).toEqual({
    id: 1, event_code: values[0], name: values[1], venue: values[2], category: values[3],
    starts_at: values[4], ticket_price_paise: values[5], available_seats: values[6],
  });
  const write = db.prepare(insert);
  expect(() => write.run("music-1", ...values.slice(1))).toThrow(/unique/i);
  expect(() => write.run("MUSIC-2", ...values.slice(1, 5), -1, 0)).toThrow(/check/i);
  expect(() => write.run("MUSIC-2", ...values.slice(1, 5), 0, -1)).toThrow(/check/i);
  expect(() => write.run("MUSIC-2", null, ...values.slice(2))).toThrow(/not null/i);
});
