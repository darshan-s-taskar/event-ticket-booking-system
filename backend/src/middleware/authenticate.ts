import type { DatabaseSync } from "node:sqlite";
import type { RequestHandler } from "express";

export function authenticate(_db: DatabaseSync, _secret: string): RequestHandler {
  return (_req, res) => { res.sendStatus(501); };
}
