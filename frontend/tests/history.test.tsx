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

test.each([200, 409])("confirms cancellation once and reloads authoritative history after %i", async status => {
  const { user, fetcher } = await signIn(json([show]));
  fetcher.mockResolvedValueOnce(json([booking]));
  await user.click(screen.getByRole("button", { name: "My bookings" }));
  const cancel = screen.getByRole("button", { name: "Cancel booking" });
  await user.click(cancel);
  await user.click(screen.getByRole("button", { name: "Keep tickets" }));
  expect(fetcher).toHaveBeenCalledTimes(3);
  await user.click(cancel);
  const pending = pendingResponse();
  const cancelled = { ...booking, status: "cancelled" };
  fetcher.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(json([cancelled]));
  await user.dblClick(screen.getByRole("button", { name: "Confirm cancellation" }));
  expect(screen.getByRole("button", { name: "Cancelling…" })).toBeDisabled();
  expect(fetcher).toHaveBeenCalledTimes(4);
  const [path, options] = fetcher.mock.calls[3];
  expect(path).toBe("/api/bookings/17/cancel");
  expect(options?.method).toBe("POST");
  expect(options?.body).toBeUndefined();
  expect(new Headers(options?.headers).get("Authorization") === "Bearer " + session.token).toBe(true);
  pending.resolve(json(status === 200 ? cancelled : { error: "Booking is already cancelled." }, status));
  expect(await screen.findByText("Cancelled")).toBeVisible();
  expect(screen.getByRole(status === 200 ? "status" : "alert")).toHaveTextContent(
    status === 200 ? "Booking cancelled" : "Booking is already cancelled.",
  );
  expect(screen.queryByRole("button", { name: "Cancel booking" })).toBeNull();
  expect(fetcher.mock.calls[4][0]).toBe("/api/bookings/me");
  fetcher.mockResolvedValueOnce(json([{ ...show, availableSeats: 10 }]));
  await user.click(screen.getByRole("button", { name: "Events" }));
  expect(await screen.findByText("10 seats left")).toBeVisible();
});
