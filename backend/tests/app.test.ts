import request from "supertest";
import { expect, test } from "vitest";
import { createApp } from "../src/app.ts";

test("the Express app accepts JSON without starting the production server", async () => {
  const app = createApp();
  app.post("/probe", (req, res) => {
    res.json({ received: req.body });
  });

  const response = await request(app)
    .post("/probe")
    .send({ value: "example" })
    .expect(200);

  expect(response.body).toEqual({ received: { value: "example" } });
});
