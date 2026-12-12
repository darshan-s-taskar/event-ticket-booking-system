import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import request from "supertest";
import { expect } from "vitest";
import { createApp } from "../src/app.ts";
import { credentials, test } from "./helpers.ts";

function provision(db: DatabaseSync, input: ReturnType<typeof credentials>) {
  const path = db.location();
  if (!path) throw new Error("Expected a file-based database");
  const result = spawnSync(process.execPath, ["src/scripts/createAdmin.ts"], {
    env: { ...process.env, DATABASE_PATH: path },
    input: [input.email, input.password, ""].join("\n"),
    encoding: "utf8",
    timeout: 5000,
  });
  expect(result.error).toBeUndefined();
  expect((result.stdout + result.stderr).includes(input.password)).toBe(false);
  return result;
}

test("the local command creates an admin who can log in with the supplied password", async ({ db }) => {
  const input = credentials();
  expect(provision(db, input).status).toBe(0);
  const api = request(createApp(db, randomBytes(32).toString("hex")));
  const login = await api.post("/api/auth/login").send(input).expect(200);
  expect(login.body.user).toEqual({ id: 1, email: input.email, role: "admin" });
});

test("provisioning refuses to promote or overwrite an existing account", async ({ db }) => {
  const api = request(createApp(db, randomBytes(32).toString("hex")));
  await api.post("/api/auth/register").send(credentials()).expect(201);
  const original = db.prepare("SELECT * FROM users").get();
  const result = provision(db, credentials());
  expect(result.status).toBe(1);
  expect(result.stderr.includes("already registered")).toBe(true);
  expect(db.prepare("SELECT * FROM users").all()).toEqual([original]);
});

test("provisioning rejects invalid credentials without creating a user", ({ db }) => {
  const result = provision(db, { ...credentials(), email: "bad" });
  expect(result.status).toBe(1);
  expect(result.stderr.includes("valid email")).toBe(true);
  expect(db.prepare("SELECT id FROM users").get()).toBeUndefined();
});
