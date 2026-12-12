import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { existsSync, mkdtempDisposableSync } from "node:fs";
import { expect, test } from "vitest";

test.each(["missing", "too short"])("rejects a %s JWT secret before opening SQLite", (condition) => {
  using directory = mkdtempDisposableSync(join(tmpdir(), "tickets-config-"));
  const env: NodeJS.ProcessEnv = {
    ...process.env, DATABASE_PATH: join(directory.path, "tickets.sqlite"), PORT: "0",
  };
  delete env.JWT_SECRET;
  if (condition === "too short") env.JWT_SECRET = "x";
  const result = spawnSync(process.execPath, ["src/server.ts"], {
    env, timeout: 3000, encoding: "utf8",
  });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("JWT_SECRET");
  expect(existsSync(env.DATABASE_PATH!)).toBe(false);
}, 6000);
