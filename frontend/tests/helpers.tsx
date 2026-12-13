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
  await user.click(screen.getByLabelText("Email address"));
  await user.paste(account.email);
  await user.click(screen.getByLabelText("Password"));
  await user.paste(password);
}

export const show = {
  id: 42, eventCode: "LIVE-01", name: "Open Air", category: "Music", venue: "Cubbon Park",
  startsAt: "2099-06-20T15:00:00.000Z", ticketPrice: "1250.10", availableSeats: 8,
};

export function pendingResponse() {
  let resolve!: (response: Response) => void;
  const promise = new Promise<Response>(done => { resolve = done; });
  return { promise, resolve };
}

export async function signIn(...responses: (Response | Promise<Response>)[]) {
  const context = start();
  context.fetcher.mockResolvedValueOnce(json(session));
  for (const response of responses) context.fetcher.mockImplementationOnce(async () => response);
  await enterCredentials(context.user);
  await context.user.click(screen.getByRole("button", { name: "Sign in" }));
  await screen.findByRole("heading", { name: "Upcoming events" });
  return context;
}
