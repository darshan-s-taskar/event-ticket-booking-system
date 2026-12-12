import { randomBytes } from "node:crypto";
import request from "supertest";
import { expect } from "vitest";
import { test } from "./helpers.ts";
import { createApp } from "../src/app.ts";

test("the Express app accepts JSON without starting the production server", async ({ db }) => {
  const app = createApp(db, randomBytes(32).toString("hex"));
  app.post("/probe", (req, res) => {
    res.json({ received: req.body });
  });

  const response = await request(app)
    .post("/probe")
    .send({ value: "example" })
    .expect(200);

  expect(response.body).toEqual({ received: { value: "example" } });
});
