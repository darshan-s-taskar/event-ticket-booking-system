import { act, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { json, pendingResponse, session, show, signIn } from "./helpers";

test("loads upcoming events with the session token and displays precise ticket data", async () => {
  const { fetcher } = await signIn(json([show]));
  expect(fetcher.mock.calls[1]?.[0]).toBe("/api/events");
  expect(new Headers(fetcher.mock.calls[1][1]?.headers).get("Authorization") === "Bearer " + session.token).toBe(true);
  for (const text of [show.name, show.category, show.venue, show.eventCode, "₹1,250.10", "8 seats left"]) {
    expect(await screen.findByText(text)).toBeVisible();
  }
  expect(document.querySelector("time")).toHaveAttribute("datetime", show.startsAt);
  expect(screen.getByRole("button", { name: "Book" })).toBeEnabled();
});

test("offers retry after a failed load and distinguishes an empty list", async () => {
  const pending = pendingResponse();
  const { user } = await signIn(pending.promise);
  expect(screen.getByRole("status")).toHaveTextContent(/loading/i);
  pending.resolve(json({ error: "Database busy." }, 503));
  expect(await screen.findByRole("alert")).toHaveTextContent("Database busy.");
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText(/no upcoming events/i)).toBeVisible();
});

test("a protected 401 ends the session and explains why", async () => {
  const pending = pendingResponse();
  await signIn(pending.promise);
  pending.resolve(json({ error: "Unauthorized." }, 401));
  expect(await screen.findByRole("alert")).toHaveTextContent(/sign in again/i);
  expect(screen.queryByRole("navigation")).toBeNull();
});

test("disables sold-out and started events and closes sales at the start time", async () => {
  const pending = pendingResponse();
  await signIn(pending.promise);
  vi.useFakeTimers({ now: Date.parse(show.startsAt) - 1000 });
  await act(async () => pending.resolve(json([
    show, { ...show, id: 2, availableSeats: 0, startsAt: "2099-06-21T15:00:00Z" },
    { ...show, id: 3, startsAt: "2020-02-01T00:00:00Z" },
  ])));
  expect(screen.getByRole("button", { name: "Sold out" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Started" })).toBeDisabled();
  act(() => vi.advanceTimersByTime(1000));
  expect(screen.getAllByRole("button", { name: "Started" })).toHaveLength(2);
  expect(screen.getByRole("button", { name: "Sold out" })).toBeDisabled();
  expect(screen.queryByRole("button", { name: "Book" })).toBeNull();
});
