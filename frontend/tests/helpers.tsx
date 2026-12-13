import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { App } from "../src/App";

export const account = { id: 1, email: "listener@example.org", role: "user" };
export const session = { user: account, token: crypto.randomUUID() };
export const password = crypto.randomUUID();

export function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}

export function start() {
  const fetcher = vi.fn<typeof fetch>(async () => json([]));
  vi.stubGlobal("fetch", fetcher);
  const user = userEvent.setup();
  const view = render(<App />);
  return { user, fetcher, view };
}

export async function enterCredentials(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Email address"), account.email);
  await user.type(screen.getByLabelText("Password"), password);
}

export async function signIn() {
  const context = start();
  context.fetcher.mockResolvedValueOnce(json(session));
  await enterCredentials(context.user);
  await context.user.click(screen.getByRole("button", { name: "Sign in" }));
  await screen.findByRole("heading", { name: "Upcoming events" });
  return context;
}
