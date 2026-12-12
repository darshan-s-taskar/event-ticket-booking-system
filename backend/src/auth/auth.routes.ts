import type { DatabaseSync } from "node:sqlite";
import { Router } from "express";
import { register } from "./auth.service.ts";

export function authRoutes(db: DatabaseSync) {
  const router = Router();

  router.post("/register", async (req, res) => {
    const user = await register(db, req.body.email, req.body.password);
    res.status(201).json(user);
  });

  return router;
}
