import type { DatabaseSync } from "node:sqlite";
import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { findUserById, type User } from "../auth/auth.repository.ts";

declare global {
  namespace Express {
    interface Locals {
      user?: User;
    }
  }
}

function verifiedUserId(header: string | undefined, secret: string) {
  const token = header?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!token) return undefined;

  try {
    const claims = jwt.verify(token, secret, { algorithms: ["HS256"] });
    if (typeof claims === "string" || typeof claims.exp !== "number") return undefined;
    if (typeof claims.sub !== "string" || !/^[1-9]\d*$/.test(claims.sub)) return undefined;
    const id = Number(claims.sub);
    return Number.isSafeInteger(id) ? id : undefined;
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) return undefined;
    throw error;
  }
}

export function authenticate(db: DatabaseSync, secret: string): RequestHandler {
  return (req, res, next) => {
    const id = verifiedUserId(req.get("Authorization"), secret);
    const user = id === undefined ? undefined : findUserById(db, id);
    if (!user) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    res.locals.user = user;
    next();
  };
}
