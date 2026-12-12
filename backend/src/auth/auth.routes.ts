import type { DatabaseSync } from "node:sqlite";
import { Router } from "express";
import { parseCredentials, register } from "./auth.service.ts";

export function authRoutes(db: DatabaseSync) {
  const router = Router();

  router.post("/register", async (req, res) => {
    const input = parseCredentials(req.body);
    if (input.error !== undefined) {
      res.status(400).json({ error: input.error });
      return;
    }
    const user = await register(db, input.email, input.password);
    if (!user) {
      res.status(409).json({ error: "Email is already registered." });
      return;
    }
    res.status(201).json(user);
  });

  return router;
}
