import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { account, json, pendingResponse, session, show, signIn, start } from "./helpers";

const admin = { ...session, user: { ...account, role: "admin" } };
const button = (name: string) => screen.getByRole("button", { name });

async function manage() {
  const context = start();
  const { user, fetcher } = context;
  fetcher.mockResolvedValueOnce(json(admin)).mockResolvedValueOnce(json([show]))
    .mockResolvedValueOnce(json([show]));
  await user.click(screen.getByLabelText("Email address"));
  await user.paste(account.email);
  await user.click(screen.getByLabelText("Password"));
  await user.paste(crypto.randomUUID());
  await user.click(button("Sign in"));
  await user.click(await screen.findByRole("button", { name: "Manage events" }));
  await screen.findByRole("heading", { name: "Manage events" });
  return context;
}

test("regular users see no admin navigation or event controls", async () => {
  await signIn(json([show]));
  expect(button("Book")).toBeEnabled();
  expect(screen.queryByRole("button", { name: /manage events|new event|edit|add seats|delete/i })).toBeNull();
});

test("admins can search upcoming events and still use customer screens", async () => {
  const { user, fetcher } = await manage();
  expect(button("Manage events")).toHaveAttribute("aria-current", "page");
  expect(screen.getByText(show.name)).toBeVisible();
  expect(fetcher.mock.calls[2][0]).toBe("/api/events");
  await user.type(screen.getByLabelText("Event name"), "Air{Enter}");
  expect(fetcher.mock.calls[3][0]).toBe("/api/events/search?name=Air");
  expect(await screen.findByText(/no matching events/i)).toBeVisible();
  await user.click(button("My bookings"));
  expect(await screen.findByText(/no bookings yet/i)).toBeVisible();
  fetcher.mockResolvedValueOnce(json([show]));
  await user.click(button("Events"));
  expect(button("Book")).toBeEnabled();
  await user.click(button("Log out"));
  expect(screen.queryByRole("navigation")).toBeNull();
});

async function newEvent() {
  const context = await manage();
  const { user } = context;
  await user.click(button("New event"));
  const field = (name: string) => screen.getByLabelText(name);
  const fill = async (name: string, value: string) => {
    await user.clear(field(name));
    await user.click(field(name));
    await user.paste(value);
  };
  await fill("Event code", "SKY-1");
  await fill("Event title", "Skyline");
  await fill("Event venue", "Town Hall");
  await fill("Event category", "Theatre");
  await user.type(field("Local start"), "2099-01-20T19:05");
  await fill("Ticket price (₹)", "100.10");
  await fill("Available seats", "0");
  return { ...context, field, fill };
}

test("create sends all fields once, uses UTC and reloads the event list", async () => {
  const { user, fetcher } = await newEvent();
  const pending = pendingResponse();
  fetcher.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(json([{ ...show, name: "Skyline" }]));
  await user.dblClick(button("Create event"));
  expect(button("Saving…")).toBeDisabled();
  expect(button("Cancel")).toBeDisabled();
  expect(fetcher).toHaveBeenCalledTimes(4);
  const [path, options] = fetcher.mock.calls[3];
  expect(path).toBe("/api/events");
  expect(options?.method).toBe("POST");
  const headers = new Headers(options?.headers);
  expect(headers.get("Authorization") === "Bearer " + admin.token).toBe(true);
  expect(headers.get("Content-Type")).toBe("application/json");
  expect(JSON.parse(String(options?.body))).toEqual({
    eventCode: "SKY-1", name: "Skyline", venue: "Town Hall", category: "Theatre",
    startsAt: new Date(2099, 0, 20, 19, 5).toISOString(), ticketPrice: "100.10", availableSeats: 0,
  });
  pending.resolve(json({ ...show, name: "Skyline" }, 201));
  expect(await screen.findByText("Skyline")).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent(/created/i);
  expect(screen.getByRole("status")).toHaveFocus();
  expect(fetcher.mock.calls[4][0]).toBe("/api/events");
});

test("create retains entries on a duplicate code and allows correction", async () => {
  const { user, fetcher, field, fill } = await newEvent();
  fetcher.mockResolvedValueOnce(json({ error: "Event code is already in use." }, 409));
  await user.click(button("Create event"));
  expect(await screen.findByRole("alert")).toHaveTextContent(/code is already in use/i);
  expect(field("Event title")).toHaveValue("Skyline");
  await fill("Event code", "SKY-2");
  await fill("Ticket price (₹)", "0");
  fetcher.mockResolvedValueOnce(json(show, 201));
  await user.click(button("Create event"));
  expect(JSON.parse(String(fetcher.mock.calls[4][1]?.body))).toMatchObject({ eventCode: "SKY-2", ticketPrice: "0" });
});

test("create rejects missing fields, invalid prices and unsafe or fractional seats", async () => {
  const { user, fetcher, field, fill } = await newEvent();
  const submit = button("Create event");
  for (const name of ["Event code", "Event title", "Event venue", "Event category", "Local start"]) {
    const previous = (field(name) as HTMLInputElement).value;
    await user.clear(field(name));
    await user.click(submit);
    expect(screen.getByRole("alert")).toHaveTextContent(/required/i);
    await user.type(field(name), previous);
  }
  for (const price of ["-1", "10.001", "90071992547409.92"]) {
    await fill("Ticket price (₹)", price);
    await user.click(submit);
    expect(screen.getByRole("alert")).toHaveTextContent(/price/i);
  }
  await fill("Ticket price (₹)", "0");
  for (const seats of ["-1", "1.5", "9007199254740992"]) {
    await fill("Available seats", seats);
    await user.click(submit);
    expect(screen.getByRole("alert")).toHaveTextContent(/seat/i);
  }
  expect(fetcher).toHaveBeenCalledTimes(3);
  await user.click(button("Cancel"));
  expect(button("New event")).toHaveFocus();
});
