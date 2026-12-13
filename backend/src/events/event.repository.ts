import type { DatabaseSync } from "node:sqlite";
import type { EventDetails } from "./event.service.ts";

type EventRow = {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  starts_at: number;
  ticket_price_paise: number;
  available_seats: number;
};

export function insertEvent(db: DatabaseSync, event: EventDetails & { availableSeats: number }) {
  return db.prepare(`
    INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price_paise, available_seats)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(event_code) DO NOTHING
    RETURNING *
  `).get(event.eventCode, event.name, event.venue, event.category,
    event.startsAt, event.ticketPricePaise, event.availableSeats) as EventRow | undefined;
}

export function listUpcoming(db: DatabaseSync, now: number) {
  return db.prepare("SELECT * FROM events WHERE starts_at > ? ORDER BY starts_at, id")
    .all(now) as EventRow[];
}

export function toEventResponse(row: EventRow) {
  const paise = String(row.ticket_price_paise).padStart(3, "0");
  return {
    id: row.id,
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    startsAt: new Date(row.starts_at).toISOString(),
    ticketPrice: paise.slice(0, -2) + "." + paise.slice(-2),
    availableSeats: row.available_seats,
  };
}
