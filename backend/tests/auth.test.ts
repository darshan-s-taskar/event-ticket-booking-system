import { scryptSync } from "node:crypto";
import request from "supertest";
import { expect } from "vitest";
import { createApp } from "../src/app.ts";
import { credentials, test } from "./helpers.ts";

const register = "/api/auth/register";

test("registration returns a public user and stores independently salted scrypt hashes", async ({ db }) => {
  const api = request(createApp(db));
  const input = credentials();
  await api.post(register).send({ ...input, email: " Person@EXAMPLE.org " })
    .expect(201, { id: 1, email: input.email, role: "user" });
  await api.post(register).send({ ...input, email: "second@example.org" }).expect(201);

  const rows = db.prepare("SELECT password_hash FROM users").all();
  expect(rows).toHaveLength(2);
  const salts = new Set<string>();
  for (const row of rows) {
    const [scheme, cost, block, parallelism, salt, key] = String(row.password_hash).split("$");
    expect([scheme, cost, block, parallelism]).toEqual(["scrypt", "32768", "8", "3"]);
    expect(salt).toMatch(/^[a-f0-9]{32}$/);
    salts.add(salt);
    const expected = scryptSync(input.password, Buffer.from(salt, "hex"), 64, {
      N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024,
    });
    expect(key === expected.toString("hex")).toBe(true);
  }
  expect(salts.size).toBe(2);
});

test.for([
  ["missing email", { email: undefined }],
  ["malformed email", { email: "bad address" }],
  ["non-string email", { email: 123 }],
  ["missing password", { password: undefined }],
  ["short password", { password: "x" }],
  ["blank password", { password: " ".repeat(12) }],
  ["non-string password", { password: [] }],
  ["oversized password", { password: "x".repeat(129) }],
  ["admin role", { role: "admin" }],
  ["admin flag", { isAdmin: true }],
] as const)("registration rejects %s without writing a user", async ([, changes], { db }) => {
  const response = await request(createApp(db)).post(register)
    .send({ ...credentials(), ...changes }).expect(400);
  expect(response.body).toEqual({ error: expect.any(String) });
  expect(db.prepare("SELECT id FROM users").get()).toBeUndefined();
});

test("missing and malformed JSON receive safe errors", async ({ db }) => {
  const api = request(createApp(db));
  await api.post(register).expect(400, { error: "Email and password are required." });
  await api.post(register).type("json").send("{").expect(400, { error: "Invalid JSON." });
});

test("a duplicate normalized email returns a conflict without replacing the first user", async ({ db }) => {
  const api = request(createApp(db));
  await api.post(register).send(credentials()).expect(201);
  const first = db.prepare("SELECT * FROM users").get();
  await api.post(register).send({ ...credentials(), email: " PERSON@example.org " })
    .expect(409, { error: "Email is already registered." });
  expect(db.prepare("SELECT * FROM users").all()).toEqual([first]);
});
