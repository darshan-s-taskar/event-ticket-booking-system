export type EventDetails = {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: number;
  ticketPricePaise: number;
};

export function parsePrice(value: unknown): number | undefined {
  if (typeof value !== "string" || !/^\d{1,14}(?:\.\d{1,2})?$/.test(value)) return undefined;
  const [whole, fraction = ""] = value.split(".");
  const paise = Number(whole + fraction.padEnd(2, "0"));
  return Number.isSafeInteger(paise) ? paise : undefined;
}

function parseDay(value: string): number | undefined {
  const time = Date.parse(value + "T00:00:00Z");
  if (Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value) return time;
}

function parseTimestamp(value: unknown): number | undefined {
  if (typeof value !== "string") return undefined;
  const format = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
  if (!format.test(value) || parseDay(value.slice(0, 10)) === undefined) return undefined;
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : undefined;
}

function trimmedText(value: unknown) {
  return typeof value === "string" && !/[\u0000-\u001f\u007f]/.test(value) ? value.trim() : "";
}

function parseDetails(body: Record<string, unknown>): EventDetails | { error: string } {
  const eventCode = trimmedText(body.eventCode).toUpperCase();
  const name = trimmedText(body.name);
  const venue = trimmedText(body.venue);
  const category = trimmedText(body.category);
  if (!eventCode || !name || !venue || !category) {
    return { error: "Event code, name, venue and category are required." };
  }
  const startsAt = parseTimestamp(body.startsAt);
  if (startsAt === undefined) return { error: "Use a valid ISO 8601 start time with a timezone." };
  const ticketPricePaise = parsePrice(body.ticketPrice);
  if (ticketPricePaise === undefined) {
    return { error: "Ticket price must be a nonnegative decimal string with at most two decimal places." };
  }
  return { eventCode, name, venue, category, startsAt, ticketPricePaise };
}

export function parseNewEvent(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { error: "Event details are required." };
  const body = input as Record<string, unknown>;
  const details = parseDetails(body);
  if ("error" in details) return details;
  const seats = body.availableSeats;
  if (typeof seats !== "number" || !Number.isSafeInteger(seats) || seats < 0) {
    return { error: "Available seats must be a nonnegative whole number." };
  }
  return { ...details, availableSeats: seats };
}
