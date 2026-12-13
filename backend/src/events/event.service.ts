export type EventDetails = {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: number;
  ticketPricePaise: number;
};

export type EventFilters = {
  name?: string;
  venue?: string;
  category?: string;
  dateFrom?: number;
  dateTo?: number;
  minPrice?: number;
  maxPrice?: number;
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

function isObject(input: unknown): input is Record<string, unknown> {
  return !!input && typeof input === "object" && !Array.isArray(input);
}

export function parseNewEvent(body: unknown) {
  if (!isObject(body)) return { error: "Event details are required." };
  const details = parseDetails(body);
  if ("error" in details) return details;
  const seats = body.availableSeats;
  if (typeof seats !== "number" || !Number.isSafeInteger(seats) || seats < 0) {
    return { error: "Available seats must be a nonnegative whole number." };
  }
  return { ...details, availableSeats: seats };
}

export function parseEventUpdate(body: unknown) {
  if (!isObject(body)) return { error: "Event details are required." };
  if ("availableSeats" in body) return { error: "Use add-seats to change seat availability." };
  return parseDetails(body);
}

export function parseSeatsToAdd(body: unknown) {
  if (!isObject(body) || Object.keys(body).length !== 1) return undefined;
  const { seats } = body;
  return typeof seats === "number" && Number.isSafeInteger(seats) && seats > 0 ? seats : undefined;
}

export function parseEventId(value: string) {
  const id = Number(value);
  return /^[1-9]\d*$/.test(value) && Number.isSafeInteger(id) ? id : undefined;
}

export function parseSearch(query: Record<string, unknown>): EventFilters | { error: string } {
  const filters: EventFilters = {};
  for (const key of ["name", "venue", "category"] as const) {
    const value = query[key];
    if (value === undefined) continue;
    const text = trimmedText(value);
    if (!text) return { error: key + " must be a nonempty search term." };
    filters[key] = text.toLowerCase();
  }

  for (const key of ["dateFrom", "dateTo"] as const) {
    const value = query[key];
    if (value === undefined) continue;
    if (typeof value !== "string") return { error: key + " must be a single date." };
    const day = parseDay(value);
    const time = day === undefined ? parseTimestamp(value) : day + (key === "dateTo" ? 86_399_999 : 0);
    if (time === undefined) return { error: key + " must be a valid date or a timestamp with a timezone." };
    filters[key] = time;
  }

  for (const key of ["minPrice", "maxPrice"] as const) {
    const value = query[key];
    if (value === undefined) continue;
    const price = parsePrice(value);
    if (price === undefined) return { error: key + " must be a nonnegative decimal price." };
    filters[key] = price;
  }
  if (filters.dateFrom !== undefined && filters.dateTo !== undefined && filters.dateFrom > filters.dateTo) {
    return { error: "The start of the date range must precede or equal the end." };
  }
  if (filters.minPrice !== undefined && filters.maxPrice !== undefined && filters.minPrice > filters.maxPrice) {
    return { error: "Minimum price must not exceed maximum price." };
  }
  return filters;
}
