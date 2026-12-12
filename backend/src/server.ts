import { createApp } from "./app.ts";
import { openDatabase } from "./database/database.ts";

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret || Buffer.byteLength(jwtSecret.trim()) < 32) {
  throw new Error("JWT_SECRET must contain at least 32 bytes.");
}

const database = openDatabase();
const port = Number(process.env.PORT ?? "3000");
const server = createApp(database, jwtSecret).listen(port, "127.0.0.1");

server.on("close", () => database.close());
server.on("listening", () => {
  const address = server.address();
  if (address && typeof address !== "string") {
    console.info(`Backend listening on http://127.0.0.1:${address.port}`);
  }
});
