import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { App } from "../src/App";
import { account, enterCredentials, json, password, session, signIn, start } from "./helpers";

test("registration sends only credentials and invites sign-in", async () => {
  const { user, fetcher } = start();
  await user.click(screen.getByRole("button", { name: "Create account" }));
  await enterCredentials(user);
  fetcher.mockResolvedValueOnce(json(account, 201));
  await user.click(screen.getByRole("button", { name: "Create account" }));
  expect(await screen.findByText(/Account created/i)).toBeVisible();
  expect(fetcher.mock.calls[0][0]).toBe("/api/auth/register");
  const options = fetcher.mock.calls[0][1]!;
  expect(options.method).toBe("POST");
  expect(JSON.stringify({ email: account.email, password }) === options.body).toBe(true);
  expect(screen.getByLabelText("Password")).toHaveValue("");
  expect(screen.queryByRole("navigation")).toBeNull();
});

test("sign-in validates credentials and surfaces API errors", async () => {
  const { user, fetcher } = start();
  const submit = screen.getByRole("button", { name: "Sign in" });
  await user.type(screen.getByLabelText("Email address"), "wrong");
  await user.click(submit);
  expect(screen.getByRole("alert")).toHaveTextContent(/valid email/i);
  await user.clear(screen.getByLabelText("Email address"));
  await user.type(screen.getByLabelText("Email address"), account.email);
  await user.click(submit);
  expect(screen.getByRole("alert")).toHaveTextContent(/8/);
  expect(fetcher).not.toHaveBeenCalled();
  await user.type(screen.getByLabelText("Password"), password);
  fetcher.mockResolvedValueOnce(json({ error: "Invalid email or password." }, 401));
  await user.click(submit);
  expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");
  expect(screen.queryByRole("navigation")).toBeNull();
});

test("sign-in protects customer navigation and logout discards the in-memory session", async () => {
  const { user, fetcher, view } = await signIn();
  expect(fetcher.mock.calls[0][0]).toBe("/api/auth/login");
  expect(screen.getByRole("navigation")).toHaveTextContent("My bookings");
  expect(localStorage.length + sessionStorage.length).toBe(0);
  await user.click(screen.getByRole("button", { name: "Log out" }));
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(screen.getByLabelText("Password")).toHaveValue("");
  fetcher.mockResolvedValueOnce(json(session));
  await enterCredentials(user);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
  await screen.findByRole("navigation");
  view.unmount();
  render(<App />);
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(localStorage.length + sessionStorage.length).toBe(0);
});
