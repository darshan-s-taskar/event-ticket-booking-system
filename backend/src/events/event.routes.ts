import type { DatabaseSync } from "node:sqlite";
import { Router } from "express";
import { authenticate } from "../middleware/authenticate.ts";
import { requireAdmin } from "../middleware/requireAdmin.ts";
import { insertEvent, listUpcoming, toEventResponse } from "./event.repository.ts";
import { parseNewEvent, parseSearch } from "./event.service.ts";

export function eventRoutes(db: DatabaseSync, secret: string, now: () => number) {
  const router = Router();
  router.use(authenticate(db, secret));

  router.get("/", (_req, res) => {
    res.json(listUpcoming(db, now()).map(toEventResponse));
  });

  router.get("/search", (req, res) => {
    const filters = parseSearch(req.query);
    if ("error" in filters) {
      res.status(400).json(filters);
      return;
    }
    res.json(listUpcoming(db, now(), filters).map(toEventResponse));
  });

  router.post("/", requireAdmin, (req, res) => {
    const input = parseNewEvent(req.body);
    if ("error" in input) {
      res.status(400).json(input);
      return;
    }

    const event = insertEvent(db, input);
    if (!event) {
      res.status(409).json({ error: "Event code is already in use." });
      return;
    }
    res.status(201).json(toEventResponse(event));
  });

  return router;
}
