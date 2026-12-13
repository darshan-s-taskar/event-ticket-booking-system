import { once } from "node:events";
import { createServer } from "node:http";
import { parentPort, workerData } from "node:worker_threads";
import request from "supertest";
import { createApp } from "../src/app.ts";
import { openDatabase } from "../src/database/database.ts";

if (!parentPort) throw new Error("Expected a worker thread");
const channel = parentPort;
const { filename, secret, time, token, path, body } = workerData;
using db = openDatabase(filename);
const app = createApp(db, secret, () => time);
const server = createServer((req, res) => {
  channel.postMessage("entered");
  app(req, res);
});

channel.postMessage("ready");
await once(channel, "message");
const response = await request(server).post(path).set("Authorization", token).send(body);
channel.postMessage(response.status);
