import type { RequestHandler } from "express";

export const requireAdmin: RequestHandler = (_req, res) => {
  res.sendStatus(501);
};
