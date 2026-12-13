import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { json, session, show, signIn } from "./helpers";

test("searches by name alone, combines filters as local days, and resets the list", async () => {
  const { user, fetcher } = await signIn(json([show]));
  const name = screen.getByLabelText("Event name");
  await user.type(name, " A&B ");
  await user.keyboard("{Enter}");
  expect(fetcher.mock.calls[2][0]).toBe("/api/events/search?name=A%26B");
  expect(await screen.findByText(/no matching events/i)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Filters" }));
  await user.type(screen.getByLabelText("Venue"), "Hall");
  await user.type(screen.getByLabelText("Category"), "Music");
  await user.type(screen.getByLabelText("From date"), "2030-03-10");
  await user.type(screen.getByLabelText("To date"), "2030-03-11");
  await user.type(screen.getByLabelText("Min price (₹)"), "0");
  await user.type(screen.getByLabelText("Max price (₹)"), "2500.10");
  fetcher.mockResolvedValueOnce(json([show]));
  await user.click(screen.getByRole("button", { name: "Search" }));
  const [path, options] = fetcher.mock.calls[3];
  const url = new URL(String(path), location.origin);
  expect(url.pathname).toBe("/api/events/search");
  expect(Object.fromEntries(url.searchParams)).toEqual({
    name: "A&B", venue: "Hall", category: "Music", minPrice: "0", maxPrice: "2500.10",
    dateFrom: new Date(2030, 2, 10).toISOString(), dateTo: new Date(2030, 2, 11, 23, 59, 59, 999).toISOString(),
  });
  expect(new Headers(options?.headers).get("Authorization") === "Bearer " + session.token).toBe(true);
  expect(await screen.findByText(show.name)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Reset" }));
  expect(fetcher.mock.calls[4][0]).toBe("/api/events");
  expect(name).toHaveValue("");
});

test("rejects reversed dates, fractional paise and reversed prices before fetching", async () => {
  const { user, fetcher } = await signIn();
  await user.click(screen.getByRole("button", { name: "Filters" }));
  const submit = screen.getByRole("button", { name: "Search" });
  await user.type(screen.getByLabelText("From date"), "2030-03-10");
  const end = screen.getByLabelText("To date");
  await user.type(end, "2030-03-09");
  await user.click(submit);
  expect(screen.getByRole("alert")).toHaveTextContent(/date/i);
  await user.clear(end);
  const min = screen.getByLabelText("Min price (₹)");
  await user.type(min, "10.001");
  await user.click(submit);
  expect(screen.getByRole("alert")).toHaveTextContent(/decimal/i);
  await user.clear(min);
  await user.type(min, "10.02");
  await user.type(screen.getByLabelText("Max price (₹)"), "10.01");
  await user.click(submit);
  expect(screen.getByRole("alert")).toHaveTextContent(/minimum price/i);
  expect(fetcher).toHaveBeenCalledTimes(2);
});
