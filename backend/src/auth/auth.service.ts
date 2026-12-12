import type { DatabaseSync } from "node:sqlite";
import jwt from "jsonwebtoken";
import { findAccount, insertUser, type User } from "./auth.repository.ts";
import { hashPassword, verifyPassword } from "./password.ts";

function isValidEmail(email: string) {
  if (email.length > 254) return false;
  const [local, domain, extra] = email.split("@");
  if (!domain || extra !== undefined || local.length > 64) return false;

  const atom = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+$/;
  const label = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
  return local.split(".").every((part) => atom.test(part))
    && domain.includes(".")
    && domain.split(".").every((part) => label.test(part));
}

export function parseCredentials(input: unknown) {
  if (!input || typeof input !== "object" || !("email" in input) || !("password" in input)) {
    return { error: "Email and password are required." };
  }
  if (Object.keys(input).some((key) => key !== "email" && key !== "password")) {
    return { error: "Only email and password are accepted." };
  }
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  if (!isValidEmail(email)) {
    return { error: "Enter a valid email address." };
  }
  const { password } = input;
  if (typeof password !== "string" || !password.trim() || password.length < 8 || password.length > 128) {
    return { error: "Use a nonblank password of 8 to 128 characters." };
  }
  return { email, password };
}

export async function createAccount(db: DatabaseSync, email: string, password: string, role: User["role"]) {
  return insertUser(db, email, await hashPassword(password), role);
}

export async function login(db: DatabaseSync, secret: string, email: string, password: string) {
  const account = findAccount(db, email);
  const valid = await verifyPassword(password, account?.password_hash);
  if (!account || !valid) return undefined;

  const { id, role } = account;
  const token = jwt.sign({}, secret, {
    algorithm: "HS256", subject: String(id), expiresIn: "1h",
  });
  return { token, user: { id, email: account.email, role } };
}
