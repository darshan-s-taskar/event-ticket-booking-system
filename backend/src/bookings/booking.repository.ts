import type { DatabaseSync } from "node:sqlite";

export type Booking = {
  id: number;
  event_id: number;
  tickets: number;
  total_price_paise: number;
  booked_at: number;
  status: "confirmed" | "cancelled";
};

type HistoryRow = Booking & {
  event_code: string;
  name: string;
  venue: string;
  category: string;
  starts_at: number;
};

export function listUserBookings(db: DatabaseSync, userId: number) {
  return db.prepare(`
    SELECT b.id, b.event_id, b.tickets, b.total_price_paise, b.booked_at, b.status,
           e.event_code, e.name, e.venue, e.category, e.starts_at
    FROM bookings b JOIN events e ON e.id = b.event_id
    WHERE b.user_id = ?
    ORDER BY b.booked_at DESC, b.id DESC
  `).all(userId) as HistoryRow[];
}

export function inTransaction<T>(db: DatabaseSync, operation: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = operation();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}

export function findBooking(db: DatabaseSync, bookingId: number) {
  return db.prepare(`
    SELECT b.*, e.starts_at FROM bookings b JOIN events e ON e.id = b.event_id
    WHERE b.id = ?
  `).get(bookingId) as (Booking & { user_id: number; starts_at: number }) | undefined;
}

export function markCancelled(db: DatabaseSync, bookingId: number, userId: number) {
  return db.prepare(`
    UPDATE bookings SET status = 'cancelled'
    WHERE id = ? AND user_id = ? AND status = 'confirmed'
    RETURNING id, event_id, tickets, total_price_paise, booked_at, status
  `).get(bookingId, userId) as Booking | undefined;
}

export function restoreSeats(db: DatabaseSync, booking: Booking) {
  const result = db.prepare("UPDATE events SET available_seats = available_seats + ? WHERE id = ?")
    .run(booking.tickets, booking.event_id);
  if (result.changes !== 1) throw new Error("Seat restoration failed");
}

export function findEvent(db: DatabaseSync, eventId: number) {
  return db.prepare("SELECT ticket_price_paise, starts_at, available_seats FROM events WHERE id = ?")
    .get(eventId) as { ticket_price_paise: number; starts_at: number; available_seats: number } | undefined;
}

export function deductSeats(db: DatabaseSync, eventId: number, tickets: number) {
  const result = db.prepare(`
    UPDATE events SET available_seats = available_seats - ?
    WHERE id = ? AND available_seats >= ?
  `).run(tickets, eventId, tickets);
  if (result.changes !== 1) throw new Error("Seat deduction failed");
}

export function insertBooking(db: DatabaseSync, userId: number, eventId: number,
  tickets: number, total: number, bookedAt: number) {
  const booking = db.prepare(`
    INSERT INTO bookings (user_id, event_id, tickets, total_price_paise, booked_at, status)
    VALUES (?, ?, ?, ?, ?, 'confirmed')
    RETURNING id, event_id, tickets, total_price_paise, booked_at, status
  `).get(userId, eventId, tickets, total, bookedAt) as Booking | undefined;
  if (!booking) throw new Error("Booking insertion failed");
  return booking;
}
