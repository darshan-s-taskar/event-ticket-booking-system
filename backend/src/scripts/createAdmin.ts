import { createInterface } from "node:readline";
import { createAccount, parseCredentials } from "../auth/auth.service.ts";
import { openDatabase } from "../database/database.ts";

async function readCredentials() {
  // Terminal mode disables local echo. Omit readline output and history for both fields.
  const input = createInterface({
    input: process.stdin, terminal: Boolean(process.stdin.isTTY), historySize: 0,
  });
  try {
    const lines = input[Symbol.asyncIterator]();
    process.stdout.write("Admin email (hidden): ");
    const email = (await lines.next()).value;
    process.stdout.write("\nPassword (hidden): ");
    const password = (await lines.next()).value;
    process.stdout.write("\n");
    return parseCredentials({ email, password });
  } finally {
    input.close();
  }
}

async function provision() {
  const input = await readCredentials();
  if (input.error !== undefined) return input.error;
  using db = openDatabase();
  const admin = await createAccount(db, input.email, input.password, "admin");
  if (!admin) return "Email is already registered.";
}

const error = await provision().catch(() => "Could not create administrator.");
if (error) {
  console.error(error);
  process.exitCode = 1;
} else {
  console.info("Administrator created.");
}
