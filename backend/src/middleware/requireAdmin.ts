import type { RequestHandler } from "express";

export const requireAdmin: RequestHandler = (_req, res, next) => {
  if (res.locals.user?.role !== "admin") {
    res.status(403).json({ error: "Administrator access required." });
    return;
  }
  next();
};
