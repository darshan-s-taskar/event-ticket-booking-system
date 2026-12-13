import type { DatabaseSync } from "node:sqlite";
import type { EventDetails, EventFilters } from "./event.service.ts";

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

const SQLITE_CONSTRAINT_UNIQUE = 2067;
const SQLITE_CONSTRAINT_FOREIGNKEY = 787;

export function updateEvent(db: DatabaseSync, id: number, event: EventDetails) {
  try {
    return db.prepare(`
      UPDATE events
      SET event_code = ?, name = ?, venue = ?, category = ?, starts_at = ?, ticket_price_paise = ?
      WHERE id = ?
      RETURNING *
    `).get(event.eventCode, event.name, event.venue, event.category,
      event.startsAt, event.ticketPricePaise, id) as EventRow | undefined;
  } catch (error) {
    if (error instanceof Error && "errcode" in error && error.errcode === SQLITE_CONSTRAINT_UNIQUE) {
      return "duplicate-code";
    }
    throw error;
  }
}

export function deleteEvent(db: DatabaseSync, id: number) {
  try {
    const result = db.prepare("DELETE FROM events WHERE id = ?").run(id);
    return result.changes === 1 ? "deleted" : "missing";
  } catch (error) {
    if (error instanceof Error && "errcode" in error && error.errcode === SQLITE_CONSTRAINT_FOREIGNKEY) {
      return "referenced";
    }
    throw error;
  }
}

export function addSeats(db: DatabaseSync, id: number, seats: number) {
  // Every confirmed ticket must still fit if its owner later cancels.
  const updated = db.prepare(`
    UPDATE events SET available_seats = available_seats + ?
    WHERE id = ? AND available_seats <= ? - (
      SELECT COALESCE(SUM(tickets), 0) FROM bookings
      WHERE event_id = events.id AND status = 'confirmed'
    )
    RETURNING *
  `).get(seats, id, Number.MAX_SAFE_INTEGER - seats) as EventRow | undefined;
  if (updated) return updated;
  return db.prepare("SELECT id FROM events WHERE id = ?").get(id) ? "seat-limit" : undefined;
}

export function listUpcoming(db: DatabaseSync, now: number, filters: EventFilters = {}) {
  const conditions: [string, string | number | undefined][] = [
    ["starts_at > ?", now],
    ["instr(lowercase(name), ?) > 0", filters.name],
    ["instr(lowercase(venue), ?) > 0", filters.venue],
    ["lowercase(category) = ?", filters.category],
    ["starts_at >= ?", filters.dateFrom],
    ["starts_at <= ?", filters.dateTo],
    ["ticket_price_paise >= ?", filters.minPrice],
    ["ticket_price_paise <= ?", filters.maxPrice],
  ];
  const active = conditions.filter((condition): condition is [string, string | number] => condition[1] !== undefined);
  const where = active.map(([clause]) => clause).join(" AND ");
  return db.prepare("SELECT * FROM events WHERE " + where + " ORDER BY starts_at, id")
    .all(...active.map(([, value]) => value)) as EventRow[];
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
