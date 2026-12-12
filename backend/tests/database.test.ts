import { existsSync, mkdtempSync, rmSync } from "node:fs";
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
