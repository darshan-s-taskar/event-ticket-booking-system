export type User = { id: number; email: string; role: "user" | "admin" };
export type Session = { user: User; token: string };
export type EventInfo = {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
};
export type UpcomingEvent = EventInfo & {
  id: number;
  ticketPrice: string;
  availableSeats: number;
};

export function customerApi(token: string, expire: () => void) {
  return async function authorized<T>(path: string, options: RequestInit = {}) {
    const headers = new Headers(options.headers);
    headers.set("Authorization", "Bearer " + token);
    try {
      return await request<T>(path, { ...options, headers });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) expire();
      throw error;
    }
  };
}

export type CustomerApi = ReturnType<typeof customerApi>;

export type Booking = {
  id: number;
  eventId: number;
  tickets: number;
  totalPrice: string;
  bookedAt: string;
  status: "confirmed" | "cancelled";
};

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function request<T>(path: string, options: RequestInit): Promise<T> {
  const response = await fetch("/api" + path, options);
  const data = response.status === 204 && options.method === "DELETE"
    ? undefined : await response.json().catch(() => null);
  if (!response.ok || data === null) {
    throw new ApiError(response.status, data?.error ?? "The server could not complete your request.");
  }
  return data;
}

export function messageFor(error: unknown) {
  return error instanceof ApiError ? error.message : "Connection failed. Check your network and try again.";
}
