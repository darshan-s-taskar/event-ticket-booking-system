import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const prefix = ["scrypt", options.N, options.r, options.p].join("$");

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, options, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt);
  return [prefix, salt.toString("hex"), key.toString("hex")].join("$");
}

export async function verifyPassword(password: string, stored?: string) {
  // Do the same expensive work for an unknown email.
  const parts = stored?.split("$");
  const salt = parts ? Buffer.from(parts[4] ?? "", "hex") : randomBytes(16);
  const candidate = await deriveKey(password, salt);
  if (!parts || parts.length !== 6 || parts.slice(0, 4).join("$") !== prefix) return false;
  const expected = Buffer.from(parts[5], "hex");
  return expected.length === candidate.length && timingSafeEqual(candidate, expected);
}
