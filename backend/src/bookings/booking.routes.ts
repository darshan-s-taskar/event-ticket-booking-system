import type { DatabaseSync } from "node:sqlite";
import type { RequestHandler } from "express";
import { parseEventId } from "../events/event.service.ts";
import type { Booking } from "./booking.repository.ts";
import { bookTickets } from "./booking.service.ts";

function bookingResponse(row: Booking) {
  const paise = String(row.total_price_paise).padStart(3, "0");
  return {
    id: row.id,
    eventId: row.event_id,
    tickets: row.tickets,
    totalPrice: paise.slice(0, -2) + "." + paise.slice(-2),
    bookedAt: new Date(row.booked_at).toISOString(),
    status: row.status,
  };
}

export function bookEvent(db: DatabaseSync, now: () => number): RequestHandler<{ id: string }> {
  return (req, res) => {
    const id = parseEventId(req.params.id);
    if (id === undefined) {
      res.status(400).json({ error: "Event ID must be a positive whole number." });
      return;
    }
    const result = bookTickets(db, res.locals.user!.id, id, req.body, now);
    if (result === "invalid-tickets") {
      res.status(400).json({ error: "Provide a positive whole number in the tickets field." });
    } else if (result === "missing-event") {
      res.status(404).json({ error: "Event not found." });
    } else if (result === "started") {
      res.status(409).json({ error: "Event has already started." });
    } else if (result === "insufficient-seats") {
      res.status(409).json({ error: "Not enough seats available." });
    } else if (result === "total-overflow") {
      res.status(409).json({ error: "Booking total exceeds the supported limit." });
    } else {
      res.status(201).json(bookingResponse(result));
    }
  };
}
