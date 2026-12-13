import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { account, json, session, show, signIn, start } from "./helpers";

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
