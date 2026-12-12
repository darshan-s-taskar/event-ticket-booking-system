import type { DatabaseSync } from "node:sqlite";
import express from "express";
import { authRoutes } from "./auth/auth.routes.ts";

export function createApp(db: DatabaseSync) {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRoutes(db));
  return app;
}
