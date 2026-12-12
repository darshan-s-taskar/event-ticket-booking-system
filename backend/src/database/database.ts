import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

export function openDatabase(filename: string): DatabaseSync {
  const path = resolve(filename);
  mkdirSync(dirname(path), { recursive: true });
  return new DatabaseSync(path);
}
