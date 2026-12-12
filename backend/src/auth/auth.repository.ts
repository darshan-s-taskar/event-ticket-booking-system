import type { DatabaseSync } from "node:sqlite";

export type User = { id: number; email: string; role: "user" | "admin" };

export function insertUser(db: DatabaseSync, email: string, passwordHash: string): User | undefined {
  return db.prepare(`
    INSERT INTO users (email, password_hash) VALUES (?, ?)
    ON CONFLICT(email) DO NOTHING
    RETURNING id, email, role
  `).get(email, passwordHash) as User | undefined;
}
