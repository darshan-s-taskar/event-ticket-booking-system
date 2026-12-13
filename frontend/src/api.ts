export type User = { id: number; email: string; role: "user" | "admin" };
export type Session = { user: User; token: string };

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function request<T>(path: string, options: RequestInit): Promise<T> {
  const response = await fetch("/api" + path, options);
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    throw new ApiError(response.status, data?.error ?? "The server could not complete your request.");
  }
  return data;
}

export function messageFor(error: unknown) {
  return error instanceof ApiError ? error.message : "Connection failed. Check your network and try again.";
}
