import { act, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { json, pendingResponse, session, show, signIn } from "./helpers";

const booking = {
  id: 17, eventId: show.id, tickets: 2, totalPrice: "1500.01", status: "confirmed",
  bookedAt: "2026-01-02T15:00:00.000Z", event: show,
};

test("loads only my history, with historical totals and cancellation only before the start", async () => {
  const { user, fetcher } = await signIn();
  const pending = pendingResponse();
  fetcher.mockReturnValueOnce(pending.promise);
  await user.click(screen.getByRole("button", { name: "My bookings" }));
  expect(screen.getByRole("status")).toHaveTextContent(/loading/i);
  const [path, options] = fetcher.mock.calls[2];
  expect(path).toBe("/api/bookings/me");
  expect(new Headers(options?.headers).get("Authorization") === "Bearer " + session.token).toBe(true);
  vi.useFakeTimers({ now: Date.parse(show.startsAt) - 500 });
  await act(async () => pending.resolve(json([
    booking,
    { ...booking, id: 18, status: "cancelled" },
    { ...booking, id: 19, event: { ...show, startsAt: "2026-01-10T10:00:00Z" } },
  ])));
  expect(screen.getAllByText("Confirmed")).toHaveLength(2);
  expect(screen.getByText("Cancelled")).toBeVisible();
  expect(screen.getAllByText("₹1,500.01")).toHaveLength(3);
  expect(screen.getAllByText("2 tickets")).toHaveLength(3);
  expect(screen.getAllByText(show.name)).toHaveLength(3);
  expect(document.querySelector('time[datetime="' + booking.bookedAt + '"]')).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Cancel booking" })).toBeEnabled();
  act(() => vi.advanceTimersByTime(500));
  expect(screen.queryByRole("button", { name: "Cancel booking" })).toBeNull();
});

test("history recovers from a network failure, handles no bookings and refreshes on navigation", async () => {
  const { user, fetcher } = await signIn();
  fetcher.mockRejectedValueOnce(new TypeError());
  await user.click(screen.getByRole("button", { name: "My bookings" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(/network/i);
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText(/no bookings yet/i)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Events" }));
  expect(await screen.findByText(/no upcoming events/i)).toBeVisible();
  fetcher.mockResolvedValueOnce(json([booking]));
  await user.click(screen.getByRole("button", { name: "My bookings" }));
  expect(await screen.findByText("Confirmed")).toBeVisible();
});
