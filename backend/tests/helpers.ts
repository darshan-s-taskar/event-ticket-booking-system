import { randomBytes } from "node:crypto";
import { mkdtempDisposableSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { test as baseTest } from "vitest";
import { openDatabase } from "../src/database/database.ts";

export const test = baseTest.extend<{ db: DatabaseSync }>({
  db: async ({}, use) => {
    using directory = mkdtempDisposableSync(join(tmpdir(), "tickets-auth-"));
    using db = openDatabase(join(directory.path, "tickets.sqlite"));
    await use(db);
  },
});

export function credentials() {
  return { email: "person@example.org", password: randomBytes(24).toString("hex") };
}
