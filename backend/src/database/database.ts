import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

const defaultPath = fileURLToPath(new URL("../../data/tickets.sqlite", import.meta.url));

export function openDatabase(filename = process.env.DATABASE_PATH || defaultPath): DatabaseSync {
  const path = resolve(filename);
  mkdirSync(dirname(path), { recursive: true });
  const database = new DatabaseSync(path, { timeout: 2000 });
  try {
    database.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL COLLATE NOCASE UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin'))
      ) STRICT
    `);
    database.exec(`
      CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_code TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK (length(trim(event_code)) > 0),
        name TEXT NOT NULL CHECK (length(trim(name)) > 0),
        venue TEXT NOT NULL CHECK (length(trim(venue)) > 0),
        category TEXT NOT NULL CHECK (length(trim(category)) > 0),
        starts_at INTEGER NOT NULL,
        ticket_price_paise INTEGER NOT NULL CHECK (ticket_price_paise BETWEEN 0 AND 9007199254740991),
        available_seats INTEGER NOT NULL CHECK (available_seats BETWEEN 0 AND 9007199254740991)
      ) STRICT;
      CREATE INDEX IF NOT EXISTS events_by_start ON events (starts_at)
    `);
    database.exec(`
      CREATE TABLE IF NOT EXISTS bookings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id),
        event_id INTEGER NOT NULL REFERENCES events(id),
        tickets INTEGER NOT NULL CHECK (tickets BETWEEN 1 AND 9007199254740991),
        total_price_paise INTEGER NOT NULL CHECK (total_price_paise BETWEEN 0 AND 9007199254740991),
        booked_at INTEGER NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('confirmed', 'cancelled'))
      ) STRICT;
      CREATE INDEX IF NOT EXISTS bookings_by_user ON bookings (user_id, booked_at, id);
      CREATE INDEX IF NOT EXISTS bookings_by_event ON bookings (event_id, status)
    `);
    database.function("lowercase", { deterministic: true }, (value) => String(value).toLowerCase());
    return database;
  } catch (error) {
    database.close();
    throw error;
  }
}
