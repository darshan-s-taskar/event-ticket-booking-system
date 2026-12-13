import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { json, pendingResponse, session, show, signIn } from "./helpers";

test("previews exact paise, posts once and refreshes availability from the server", async () => {
  const { user, fetcher } = await signIn(json([show]));
  await user.click(screen.getByRole("button", { name: "Book" }));
  const quantity = screen.getByLabelText("Tickets");
  await user.clear(quantity);
  await user.type(quantity, "3");
  expect(screen.getByText("₹3,750.30")).toBeVisible();
  const pending = pendingResponse();
  fetcher.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(json([{ ...show, availableSeats: 4 }]));
  await user.dblClick(screen.getByRole("button", { name: "Confirm booking" }));
  expect(screen.getByRole("button", { name: "Booking…" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "My bookings" })).toBeDisabled();
  expect(fetcher).toHaveBeenCalledTimes(3);
  const [path, options] = fetcher.mock.calls[2];
  expect(path).toBe("/api/events/42/book");
  expect(options?.method).toBe("POST");
  expect(JSON.parse(String(options?.body))).toEqual({ tickets: 3 });
  const headers = new Headers(options?.headers);
  expect(headers.get("Content-Type")).toBe("application/json");
  expect(headers.get("Authorization") === "Bearer " + session.token).toBe(true);
  pending.resolve(json({
    id: 8, eventId: 42, tickets: 3, bookedAt: new Date().toISOString(), totalPrice: "3750.33", status: "confirmed",
  }, 201));
  expect(await screen.findByText(/Booking confirmed.*₹3,750.33/)).toBeVisible();
  expect(await screen.findByText("4 seats left")).toBeVisible();
  expect(fetcher.mock.calls[3][0]).toBe("/api/events");
});

test("prevents invalid ticket quantities and totals beyond the paise limit", async () => {
  const { user, fetcher } = await signIn(json([{ ...show, ticketPrice: "90071992547409.91" }]));
  await user.click(screen.getByRole("button", { name: "Book" }));
  const field = screen.getByLabelText("Tickets");
  const submit = screen.getByRole("button", { name: "Confirm booking" });
  expect(submit).toBeEnabled();
  for (const value of ["", "0", "-1", "1.5", "9", "2"]) {
    await user.clear(field);
    if (value) await user.type(field, value);
    expect(submit).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent(value === "2" ? /limit/i : /whole number.*8/i);
  }
  expect(fetcher).toHaveBeenCalledTimes(2);
});

test("a conflict reloads the filtered inventory without repeating the booking", async () => {
  const { user, fetcher } = await signIn();
  fetcher.mockResolvedValueOnce(json([show]));
  await user.type(screen.getByLabelText("Event name"), "Open{Enter}");
  await user.click(await screen.findByRole("button", { name: "Book" }));
  fetcher.mockResolvedValueOnce(json({ error: "Not enough seats available." }, 409))
    .mockResolvedValueOnce(json([{ ...show, availableSeats: 0 }]));
  await user.click(screen.getByRole("button", { name: "Confirm booking" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Not enough seats available.");
  expect(await screen.findByRole("button", { name: "Sold out" })).toBeDisabled();
  expect(fetcher.mock.calls[4][0]).toBe("/api/events/search?name=Open");
});

test("a lost booking response focuses recovery advice without repeating a possibly successful order", async () => {
  const { user, fetcher } = await signIn(json([show]));
  await user.click(screen.getByRole("button", { name: "Book" }));
  fetcher.mockRejectedValueOnce(new TypeError("offline"));
  await user.click(screen.getByRole("button", { name: "Confirm booking" }));
  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent(/check my bookings/i);
  expect(alert).toHaveFocus();
  expect(fetcher.mock.calls.filter(([, options]) => options?.method === "POST")).toHaveLength(2);
});
