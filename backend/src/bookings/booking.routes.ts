import type { DatabaseSync } from "node:sqlite";
import { Router, type RequestHandler } from "express";
import { authenticate } from "../middleware/authenticate.ts";
import { parseEventId } from "../events/event.service.ts";
import { listUserBookings, type Booking } from "./booking.repository.ts";
import { bookTickets, cancelBooking } from "./booking.service.ts";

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

export function bookingRoutes(db: DatabaseSync, secret: string, now: () => number) {
  const router = Router();
  router.use(authenticate(db, secret));

  router.get("/me", (_req, res) => {
    const rows = listUserBookings(db, res.locals.user!.id);
    res.json(rows.map((row) => ({
      ...bookingResponse(row),
      event: {
        eventCode: row.event_code,
        name: row.name,
        venue: row.venue,
        category: row.category,
        startsAt: new Date(row.starts_at).toISOString(),
      },
    })));
  });

  router.post("/:id/cancel", (req, res) => {
    const id = Number(req.params.id);
    if (!/^[1-9]\d*$/.test(req.params.id) || !Number.isSafeInteger(id)) {
      res.status(400).json({ error: "Booking ID must be a positive whole number." });
      return;
    }
    const result = cancelBooking(db, res.locals.user!.id, id, now);
    if (result === "missing-booking") {
      res.status(404).json({ error: "Booking not found." });
    } else if (result === "not-owner") {
      res.status(403).json({ error: "Only the booking owner can cancel." });
    } else if (result === "started") {
      res.status(409).json({ error: "Event has already started." });
    } else if (result === "already-cancelled") {
      res.status(409).json({ error: "Booking is already cancelled." });
    } else {
      res.json(bookingResponse(result));
    }
  });

  return router;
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
