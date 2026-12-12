import { randomBytes } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import jwt from "jsonwebtoken";
import request from "supertest";
import { expect } from "vitest";
import { createApp } from "../src/app.ts";
import { authenticate } from "../src/middleware/authenticate.ts";
import { requireAdmin } from "../src/middleware/requireAdmin.ts";
import { credentials, test } from "./helpers.ts";

const secret = randomBytes(32).toString("hex");

function protectedApp(db: DatabaseSync) {
  const app = createApp(db, secret);
  app.get("/private", authenticate(db, secret), (_req, res) => res.json(res.locals.user));
  app.get("/admin", authenticate(db, secret), requireAdmin, (_req, res) => res.sendStatus(204));
  return request(app);
}

test("a login token resolves to the current database user until the account is removed", async ({ db }) => {
  const api = protectedApp(db);
  const input = credentials();
  const user = (await api.post("/api/auth/register").send(input).expect(201)).body;
  const { token } = (await api.post("/api/auth/login").send(input).expect(200)).body;
  const header = `Bearer ${token}`;
  await api.get("/private").set("Authorization", header).expect(200, user);
  db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(user.id);
  await api.get("/private").set("Authorization", header).expect(200, { ...user, role: "admin" });
  db.prepare("DELETE FROM users WHERE id = ?").run(user.id);
  await api.get("/private").set("Authorization", header).expect(401);
});

const valid = jwt.sign({ sub: "1" }, secret, { expiresIn: "1h" });
const [header, payload, signature] = valid.split(".");
const tampered = [header, payload, (signature[0] === "A" ? "B" : "A") + signature.slice(1)].join(".");

test.for([
  ["missing", ""],
  ["wrong scheme", `Basic ${valid}`],
  ["invalid", "Bearer invalid"],
  ["tampered", `Bearer ${tampered}`],
  ["expired", `Bearer ${jwt.sign({ sub: "1", exp: 1 }, secret)}`],
  ["no expiration", `Bearer ${jwt.sign({ sub: "1" }, secret)}`],
  ["wrong algorithm", `Bearer ${jwt.sign({ sub: "1" }, secret, { algorithm: "HS512", expiresIn: "1h" })}`],
  ["invalid subject", `Bearer ${jwt.sign({ sub: "1x" }, secret, { expiresIn: "1h" })}`],
])("authentication rejects %s credentials", async ([, authorization], { db }) => {
  db.prepare("INSERT INTO users (email, password_hash) VALUES (?, ?)").run("one@example.org", "unused");
  const probe = protectedApp(db).get("/private");
  if (authorization) probe.set("Authorization", authorization);
  const response = await probe.expect(401);
  expect(response.body).toEqual({ error: "Authentication required." });
});

test("only the current admin role grants access, even when a token claims admin", async ({ db }) => {
  const api = protectedApp(db);
  await api.get("/admin").expect(401);
  await api.post("/api/auth/register").send(credentials()).expect(201);
  const token = jwt.sign({ sub: "1", role: "admin" }, secret, { expiresIn: "1h" });
  const access = () => api.get("/admin").set("Authorization", `Bearer ${token}`);
  await access().expect(403, { error: "Administrator access required." });
  const changeRole = db.prepare("UPDATE users SET role = ? WHERE id = 1");
  changeRole.run("admin");
  await access().expect(204);
  changeRole.run("user");
  await access().expect(403);
});
