import type { DatabaseSync } from "node:sqlite";

export function openDatabase(_filename: string): DatabaseSync {
  throw new Error("Opening a persistent database is not implemented yet");
}
