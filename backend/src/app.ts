import type { DatabaseSync } from "node:sqlite";
import express, { type ErrorRequestHandler } from "express";
import { authRoutes } from "./auth/auth.routes.ts";
import { bookingRoutes } from "./bookings/booking.routes.ts";
import { eventRoutes } from "./events/event.routes.ts";

const SQLITE_BUSY = 5;

const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error.type === "entity.parse.failed") {
    res.status(400).json({ error: "Invalid JSON." });
  } else if (error.type === "entity.too.large") {
    res.status(413).json({ error: "Request body too large." });
  } else if (error.code === "ERR_SQLITE_ERROR" && error.errcode === SQLITE_BUSY) {
    res.status(503).json({ error: "Database busy. Please try again." });
  } else {
    res.status(500).json({ error: "Internal server error." });
  }
};

export function createApp(db: DatabaseSync, secret: string, now = Date.now) {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRoutes(db, secret));
  app.use("/api/events", eventRoutes(db, secret, now));
  app.use("/api/bookings", bookingRoutes(db, secret, now));
  app.use(handleError);
  return app;
}
