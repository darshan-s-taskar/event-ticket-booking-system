import type { DatabaseSync } from "node:sqlite";
import { Router, type Response } from "express";
import { createAccount, login, parseCredentials } from "./auth.service.ts";

function readCredentials(body: unknown, res: Response) {
  const input = parseCredentials(body);
  if (input.error === undefined) return input;
  res.status(400).json({ error: input.error });
}

export function authRoutes(db: DatabaseSync, secret: string) {
  const router = Router();

  router.post("/register", async (req, res) => {
    const input = readCredentials(req.body, res);
    if (!input) return;

    const user = await createAccount(db, input.email, input.password, "user");
    if (!user) {
      res.status(409).json({ error: "Email is already registered." });
      return;
    }
    res.status(201).json(user);
  });

  router.post("/login", async (req, res) => {
    const input = readCredentials(req.body, res);
    if (!input) return;

    const session = await login(db, secret, input.email, input.password);
    if (!session) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }
    res.json(session);
  });

  return router;
}
