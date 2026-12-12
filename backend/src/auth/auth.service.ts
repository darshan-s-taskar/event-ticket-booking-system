import type { DatabaseSync } from "node:sqlite";
import { insertUser } from "./auth.repository.ts";
import { hashPassword } from "./password.ts";

export async function register(db: DatabaseSync, email: string, password: string) {
  return insertUser(db, email.trim().toLowerCase(), await hashPassword(password));
}
