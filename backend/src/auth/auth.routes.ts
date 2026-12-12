import type { DatabaseSync } from "node:sqlite";
import { Router } from "express";
import { createAccount, login, parseCredentials } from "./auth.service.ts";

export function authRoutes(db: DatabaseSync, secret: string) {
  const router = Router();

  router.post("/register", async (req, res) => {
    const input = parseCredentials(req.body);
    if (input.error !== undefined) {
      res.status(400).json({ error: input.error });
      return;
    }
    const user = await createAccount(db, input.email, input.password, "user");
    if (!user) {
      res.status(409).json({ error: "Email is already registered." });
      return;
    }
    res.status(201).json(user);
  });

  router.post("/login", async (req, res) => {
    const input = parseCredentials(req.body);
    if (input.error !== undefined) {
      res.status(400).json({ error: input.error });
      return;
    }
    const session = await login(db, secret, input.email, input.password);
    if (!session) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }
    res.json(session);
  });

  return router;
}
