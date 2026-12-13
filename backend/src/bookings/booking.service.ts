import type { DatabaseSync } from "node:sqlite";
import { deductSeats, findEvent, insertBooking, inTransaction } from "./booking.repository.ts";

function validRequest(input: unknown): input is { tickets: number } {
  return !!input && typeof input === "object" && Object.keys(input).length === 1
    && "tickets" in input && typeof input.tickets === "number"
    && Number.isSafeInteger(input.tickets) && input.tickets > 0;
}

export function bookTickets(db: DatabaseSync, userId: number, eventId: number, body: unknown, now: () => number) {
  if (!validRequest(body)) return "invalid-tickets";
  const { tickets } = body;
  return inTransaction(db, () => {
    const event = findEvent(db, eventId);
    if (!event) return "missing-event" as const;

    const bookedAt = now();
    if (event.starts_at <= bookedAt) return "started" as const;
    if (tickets > event.available_seats) return "insufficient-seats" as const;
    const total = tickets * event.ticket_price_paise;
    if (!Number.isSafeInteger(total)) return "total-overflow" as const;

    deductSeats(db, eventId, tickets);
    return insertBooking(db, userId, eventId, tickets, total, bookedAt);
  });
}
