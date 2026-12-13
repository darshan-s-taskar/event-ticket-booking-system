import type { DatabaseSync } from "node:sqlite";
import { Router } from "express";
import { authenticate } from "../middleware/authenticate.ts";
import { requireAdmin } from "../middleware/requireAdmin.ts";
import { deleteEvent, insertEvent, listUpcoming, toEventResponse, updateEvent } from "./event.repository.ts";
import { parseEventId, parseEventUpdate, parseNewEvent, parseSearch } from "./event.service.ts";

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

  router.put("/:id", requireAdmin, (req, res) => {
    const id = parseEventId(req.params.id);
    if (id === undefined) {
      res.status(400).json({ error: "Event ID must be a positive whole number." });
      return;
    }

    const input = parseEventUpdate(req.body);
    if ("error" in input) {
      res.status(400).json(input);
      return;
    }

    const event = updateEvent(db, id, input);
    if (event === "duplicate-code") {
      res.status(409).json({ error: "Event code is already in use." });
      return;
    }
    if (!event) {
      res.status(404).json({ error: "Event not found." });
      return;
    }
    res.json(toEventResponse(event));
  });

  router.delete("/:id", requireAdmin, (req, res) => {
    const id = parseEventId(req.params.id);
    if (id === undefined) {
      res.status(400).json({ error: "Event ID must be a positive whole number." });
      return;
    }

    const result = deleteEvent(db, id);
    if (result === "referenced") {
      res.status(409).json({ error: "Event cannot be deleted while it has related records." });
      return;
    }
    if (result === "missing") {
      res.status(404).json({ error: "Event not found." });
      return;
    }
    res.status(204).end();
  });

  return router;
}
