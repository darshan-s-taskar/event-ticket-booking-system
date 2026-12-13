import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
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
  const fill = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });
  fill("Event code", "SKY-1");
  fill("Event title", "Skyline");
  fill("Event venue", "Town Hall");
  fill("Event category", "Theatre");
  await user.type(field("Local start"), "2099-01-20T19:05");
  fill("Ticket price (₹)", "100.10");
  fill("Available seats", "0");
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
  fill("Event code", "SKY-2");
  fill("Ticket price (₹)", "0");
  fetcher.mockResolvedValueOnce(json(show, 201));
  await user.click(button("Create event"));
  expect(JSON.parse(String(fetcher.mock.calls[4][1]?.body))).toMatchObject({ eventCode: "SKY-2", ticketPrice: "0" });
});

test("create rejects missing fields, invalid prices and unsafe or fractional seats", async () => {
  const { user, fetcher, field, fill } = await newEvent();
  const submit = button("Create event");
  for (const name of ["Event code", "Event title", "Event venue", "Event category", "Local start"]) {
    const previous = (field(name) as HTMLInputElement).value;
    fill(name, "");
    await user.click(submit);
    expect(screen.getByRole("alert")).toHaveTextContent(/required/i);
    fill(name, previous);
  }
  for (const price of ["-1", "10.001", "90071992547409.92"]) {
    fill("Ticket price (₹)", price);
    await user.click(submit);
    expect(screen.getByRole("alert")).toHaveTextContent(/price/i);
  }
  fill("Ticket price (₹)", "0");
  for (const seats of ["-1", "1.5", "9007199254740992"]) {
    fill("Available seats", seats);
    await user.click(submit);
    expect(screen.getByRole("alert")).toHaveTextContent(/seat/i);
  }
  expect(fetcher).toHaveBeenCalledTimes(3);
  await user.click(button("Cancel"));
  expect(button("New event")).toHaveFocus();
});

test("edit prepopulates details and sends an inventory-free PUT with the exact timestamp and price", async () => {
  const { user, fetcher } = await manage();
  const event = { ...show, startsAt: "2099-01-10T18:35:27.123Z", ticketPrice: "90071992547409.91" };
  fetcher.mockResolvedValueOnce(json([event]));
  await user.type(screen.getByLabelText("Event name"), "Open{Enter}");
  await user.click(button("Edit"));
  const field = (name: string) => screen.getByLabelText(name);
  expect(field("Event code")).toHaveValue(show.eventCode);
  expect(field("Event title")).toHaveValue(show.name);
  expect(field("Event venue")).toHaveValue(show.venue);
  expect(field("Event category")).toHaveValue(show.category);
  expect(field("Ticket price (₹)")).toHaveValue(event.ticketPrice);
  expect(new Date((field("Local start") as HTMLInputElement).value).toISOString()).toBe(event.startsAt);
  expect(screen.queryByLabelText("Available seats")).toBeNull();
  await user.type(field("Event title"), " Live");
  const pending = pendingResponse();
  const updated = { ...event, name: "Open Air Live", availableSeats: 6 };
  fetcher.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(json([updated]));
  await user.dblClick(button("Save changes"));
  expect(button("Saving…")).toBeDisabled();
  expect(fetcher).toHaveBeenCalledTimes(5);
  const [path, options] = fetcher.mock.calls[4];
  expect(path).toBe("/api/events/42");
  expect(options?.method).toBe("PUT");
  expect(new Headers(options?.headers).get("Authorization") === "Bearer " + admin.token).toBe(true);
  expect(JSON.parse(String(options?.body))).toEqual({
    eventCode: event.eventCode, name: updated.name, category: event.category,
    venue: event.venue, startsAt: event.startsAt, ticketPrice: event.ticketPrice,
  });
  pending.resolve(json(updated));
  expect(await screen.findByText(updated.name)).toBeVisible();
  expect(screen.getByText("6 available")).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent(/updated/i);
  expect(fetcher.mock.calls[5][0]).toBe("/api/events/search?name=Open");
});

test("edit allows correcting duplicate codes and rescheduling in local time", async () => {
  const { user, fetcher } = await manage();
  await user.click(button("Edit"));
  const code = screen.getByLabelText("Event code");
  fireEvent.change(code, { target: { value: "TAKEN" } });
  fetcher.mockResolvedValueOnce(json({ error: "Event code is already in use." }, 409));
  await user.click(button("Save changes"));
  expect(await screen.findByRole("alert")).toHaveTextContent(/code is already in use/i);
  expect(code).toHaveValue("TAKEN");
  fireEvent.change(code, { target: { value: show.eventCode } });
  fireEvent.change(screen.getByLabelText("Local start"), { target: { value: "2099-05-01T16:15" } });
  fetcher.mockResolvedValueOnce(json(show));
  await user.click(button("Save changes"));
  expect(JSON.parse(String(fetcher.mock.calls[4][1]?.body))).toMatchObject({
    eventCode: show.eventCode, startsAt: new Date(2099, 4, 1, 16, 15).toISOString(),
  });
});

test("adding seats sends a single authenticated increment and reloads server inventory", async () => {
  const { user, fetcher } = await manage();
  await user.click(button("Add seats"));
  const quantity = screen.getByLabelText("Seats to add");
  expect(quantity).toHaveFocus();
  const pending = pendingResponse();
  fetcher.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(json([{ ...show, availableSeats: 57 }]));
  await user.type(quantity, "50");
  await user.dblClick(button("Confirm addition"));
  expect(button("Adding…")).toBeDisabled();
  expect(fetcher).toHaveBeenCalledTimes(4);
  const [path, options] = fetcher.mock.calls[3];
  expect(path).toBe("/api/events/42/add-seats");
  expect(options?.method).toBe("POST");
  expect(new Headers(options?.headers).get("Authorization") === "Bearer " + admin.token).toBe(true);
  expect(JSON.parse(String(options?.body))).toEqual({ seats: 50 });
  pending.resolve(json({ ...show, availableSeats: 58 }));
  expect(await screen.findByText("57 available")).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent(/50 seats added/i);
});

test("adding seats blocks invalid quantities and lets admins correct an inventory overflow", async () => {
  const { user, fetcher } = await manage();
  await user.click(button("Add seats"));
  const field = screen.getByLabelText("Seats to add");
  for (const value of ["", "0", "-1", "1.5", "1e2", "9007199254740992"]) {
    fireEvent.change(field, { target: { value } });
    await user.click(button("Confirm addition"));
    expect(screen.getByRole("alert")).toHaveTextContent(/positive whole number/i);
  }
  expect(fetcher).toHaveBeenCalledTimes(3);
  fetcher.mockResolvedValueOnce(json({ error: "Seat availability would exceed the supported limit." }, 409));
  fireEvent.change(field, { target: { value: "12" } });
  await user.click(button("Confirm addition"));
  expect(await screen.findByRole("alert")).toHaveTextContent(/supported limit/i);
  expect(field).toHaveValue("12");
  await user.click(button("Cancel"));
  expect(button("Add seats")).toHaveFocus();
  expect(screen.getByText("8 available")).toBeVisible();
});

test("deletion requires explicit confirmation, handles an empty 204 and refreshes", async () => {
  const { user, fetcher } = await manage();
  await user.click(button("Delete"));
  expect(screen.getByRole("heading", { name: /Delete Open Air/ })).toBeVisible();
  expect(button("Keep event")).toHaveFocus();
  await user.click(button("Keep event"));
  expect(button("Delete")).toHaveFocus();
  expect(fetcher).toHaveBeenCalledTimes(3);
  await user.click(button("Delete"));
  const pending = pendingResponse();
  fetcher.mockReturnValueOnce(pending.promise);
  await user.dblClick(button("Confirm deletion"));
  expect(button("Deleting…")).toBeDisabled();
  expect(fetcher).toHaveBeenCalledTimes(4);
  const [path, options] = fetcher.mock.calls[3];
  expect(path).toBe("/api/events/42");
  expect(options?.method).toBe("DELETE");
  expect(options?.body).toBeUndefined();
  expect(new Headers(options?.headers).get("Authorization") === "Bearer " + admin.token).toBe(true);
  pending.resolve(new Response(null, { status: 204 }));
  expect(await screen.findByText(/Open Air deleted/)).toBeVisible();
  expect(await screen.findByText("No upcoming events.")).toBeVisible();
  expect(fetcher.mock.calls[4][0]).toBe("/api/events");
});

test("deletion conflict explains that confirmed and cancelled bookings both prevent deletion", async () => {
  const { user, fetcher } = await manage();
  await user.click(button("Delete"));
  fetcher.mockResolvedValueOnce(json({ error: "Event cannot be deleted while it has related records." }, 409));
  await user.click(button("Confirm deletion"));
  expect(await screen.findByRole("alert")).toHaveTextContent(/confirmed or cancelled bookings/i);
  expect(screen.queryByRole("button", { name: "Confirm deletion" })).toBeNull();
  expect(button("Delete")).toBeEnabled();
});

test.each([401, 403, 404])("admin write handles HTTP %i without leaving stale controls", async status => {
  const { user, fetcher } = await manage();
  await user.click(button("Edit"));
  fetcher.mockResolvedValueOnce(json({ error: "Request denied." }, status));
  await user.click(button("Save changes"));
  const message = await screen.findByRole("alert");
  if (status === 401) {
    expect(message).toHaveTextContent(/sign in again/i);
    expect(screen.queryByRole("navigation")).toBeNull();
  } else if (status === 403) {
    expect(message).toHaveTextContent(/administrator access/i);
    expect(screen.queryByRole("button", { name: "Manage events" })).toBeNull();
    expect(button("My bookings")).toBeEnabled();
  } else {
    expect(message).toHaveTextContent(/no longer available/i);
    expect(await screen.findByText("No upcoming events.")).toBeVisible();
    expect(button("New event")).toBeEnabled();
  }
  expect(screen.queryByRole("button", { name: "Save changes" })).toBeNull();
});

test("a lost seat response reloads inventory and warns against submitting twice", async () => {
  const { user, fetcher } = await manage();
  await user.click(button("Add seats"));
  await user.type(screen.getByLabelText("Seats to add"), "5");
  fetcher.mockRejectedValueOnce(new TypeError("Connection interrupted"))
    .mockResolvedValueOnce(json([{ ...show, availableSeats: 13 }]));
  await user.click(button("Confirm addition"));
  expect(await screen.findByRole("alert")).toHaveTextContent(/check.*before retrying/i);
  expect(await screen.findByText("13 available")).toBeVisible();
  expect(fetcher.mock.calls[4][0]).toBe("/api/events");
  expect(fetcher).toHaveBeenCalledTimes(5);
});

test("correcting a rejected event code clears obsolete feedback before the next submit", async () => {
  const { user, fetcher } = await manage();
  await user.click(button("Edit"));
  const code = screen.getByLabelText("Event code");
  fireEvent.change(code, { target: { value: "TAKEN" } });
  fetcher.mockResolvedValueOnce(json({ error: "Event code is already in use." }, 409));
  await user.click(button("Save changes"));
  expect(await screen.findByRole("alert")).toHaveTextContent(/already in use/i);
  await user.clear(code);
  await user.type(code, "FREE");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(button("Save changes")).toBeEnabled();
});

test("an event cannot silently move to a later time in a daylight-saving gap", async () => {
  vi.stubEnv("TZ", "America/New_York");
  try {
    const { user, fetcher, fill } = await newEvent();
    // The local clock advances directly from 01:59 to 03:00 on this date.
    expect(new Date(2030, 2, 10, 2, 30).getHours()).toBe(3);
    fill("Local start", "2030-03-10T02:30");
    await user.click(button("Create event"));
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(screen.getByRole("alert")).toHaveTextContent(/valid local start/i);
  } finally {
    vi.unstubAllEnvs();
  }
});
