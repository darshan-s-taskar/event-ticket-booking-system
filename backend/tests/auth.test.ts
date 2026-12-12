import { randomBytes, scryptSync } from "node:crypto";
import jwt from "jsonwebtoken";
import request from "supertest";
import { expect } from "vitest";
import { createApp } from "../src/app.ts";
import { credentials, test } from "./helpers.ts";

const register = "/api/auth/register";
const login = "/api/auth/login";
const secret = randomBytes(32).toString("hex");

test("registration returns a public user and stores independently salted scrypt hashes", async ({ db }) => {
  const api = request(createApp(db, secret));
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
  ["empty email segment", { email: "one..two@example.org" }],
  ["invalid domain label", { email: "one@-invalid.example" }],
  ["embedded null byte", { email: "one\u0000@example.org" }],
  ["non-string email", { email: 123 }],
  ["missing password", { password: undefined }],
  ["short password", { password: "x" }],
  ["blank password", { password: " ".repeat(12) }],
  ["non-string password", { password: [] }],
  ["oversized password", { password: "x".repeat(129) }],
  ["admin role", { role: "admin" }],
  ["admin flag", { isAdmin: true }],
] as const)("registration rejects %s without writing a user", async ([, changes], { db }) => {
  const response = await request(createApp(db, secret)).post(register)
    .send({ ...credentials(), ...changes }).expect(400);
  expect(response.body).toEqual({ error: expect.any(String) });
  expect(db.prepare("SELECT id FROM users").get()).toBeUndefined();
});

test("missing and malformed JSON receive safe errors", async ({ db }) => {
  const api = request(createApp(db, secret));
  await api.post(register).expect(400, { error: "Email and password are required." });
  await api.post(register).type("json").send("{").expect(400, { error: "Invalid JSON." });
});

test("a duplicate normalized email returns a conflict without replacing the first user", async ({ db }) => {
  const api = request(createApp(db, secret));
  await api.post(register).send(credentials()).expect(201);
  const first = db.prepare("SELECT * FROM users").get();
  await api.post(register).send({ ...credentials(), email: " PERSON@example.org " })
    .expect(409, { error: "Email is already registered." });
  expect(db.prepare("SELECT * FROM users").all()).toEqual([first]);
});

test("login verifies the password and issues a one-hour identity token", async ({ db }) => {
  const api = request(createApp(db, secret));
  const input = credentials();
  const user = { id: 1, email: input.email, role: "user" };
  await api.post(register).send(input).expect(201);
  const response = await api.post(login).send({ ...input, email: " PERSON@example.org " }).expect(200);
  expect(response.body).toEqual({ user, token: expect.any(String) });
  const claims = jwt.verify(response.body.token, secret, { algorithms: ["HS256"] });
  if (typeof claims === "string") throw new Error("Expected token claims");
  expect(claims).toEqual({ sub: "1", iat: expect.any(Number), exp: expect.any(Number) });
  expect(claims.exp! - claims.iat!).toBe(3600);
});

test("login gives the same safe failure for unknown users and incorrect passwords", async ({ db }) => {
  const api = request(createApp(db, secret));
  await api.post(register).send(credentials()).expect(201);
  const error = { error: "Invalid email or password." };
  await api.post(login).send(credentials()).expect(401, error);
  await api.post(login).send({ ...credentials(), email: "missing@example.org" }).expect(401, error);
});

test.for([{}, { email: "bad" }, { password: false }, { role: "admin" }])(
  "login rejects invalid input %j",
  async (changes, { db }) => {
    const response = await request(createApp(db, secret)).post(login)
      .send(Object.keys(changes).length ? { ...credentials(), ...changes } : {}).expect(400);
    expect(response.body).toEqual({ error: expect.any(String) });
  },
);
