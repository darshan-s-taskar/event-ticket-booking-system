import type { DatabaseSync } from "node:sqlite";

export type User = { id: number; email: string; role: "user" | "admin" };

export function findUserById(db: DatabaseSync, id: number) {
  return db.prepare("SELECT id, email, role FROM users WHERE id = ?").get(id) as User | undefined;
}

export function findAccount(db: DatabaseSync, email: string) {
  return db.prepare("SELECT id, email, role, password_hash FROM users WHERE email = ?")
    .get(email) as (User & { password_hash: string }) | undefined;
}

export function insertUser(db: DatabaseSync, email: string, passwordHash: string, role: User["role"]) {
  return db.prepare(`
    INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)
    ON CONFLICT(email) DO NOTHING
    RETURNING id, email, role
  `).get(email, passwordHash, role) as User | undefined;
}
