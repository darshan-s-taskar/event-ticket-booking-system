import type { DatabaseSync } from "node:sqlite";
import { Router } from "express";
import { authenticate } from "../middleware/authenticate.ts";
import { requireAdmin } from "../middleware/requireAdmin.ts";
import { insertEvent, listUpcoming, toEventResponse } from "./event.repository.ts";
import { parseNewEvent } from "./event.service.ts";

export function eventRoutes(db: DatabaseSync, secret: string, now: () => number) {
  const router = Router();
  router.use(authenticate(db, secret));

  router.get("/", (_req, res) => {
    res.json(listUpcoming(db, now()).map(toEventResponse));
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
