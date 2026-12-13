import type { FormEvent } from "react";
import type { UpcomingEvent } from "./api";
import { parsePrice } from "./price";

export type EventInput = Omit<UpcomingEvent, "id" | "availableSeats"> & { availableSeats?: number };

function localStart(date: Date) {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, -1);
}

type Props = {
  event?: UpcomingEvent;
  busy: boolean;
  error: string;
  setError: (message: string) => void;
  cancel: () => void;
  save: (data: EventInput) => void;
};

export function EventForm({ event, busy, error, setError, cancel, save }: Props) {
  const initialStart = event && localStart(new Date(event.startsAt));

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (field: string) => String(form.get(field) ?? "").trim();
    const eventCode = text("eventCode");
    const name = text("name");
    const venue = text("venue");
    const category = text("category");
    const ticketPrice = text("ticketPrice");
    const local = text("startsAt");
    const start = new Date(local);
    const seats = text("availableSeats");
    if (!eventCode || !name || !venue || !category || !local || !ticketPrice || (!event && !seats)) {
      return setError("All event fields are required.");
    }
    // Date normalizes skipped daylight-saving times instead of reporting an invalid date.
    if (!Number.isFinite(start.getTime()) || start.getUTCFullYear() > 9999 ||
        localStart(start).slice(0, 16) !== local.slice(0, 16)) {
      return setError("Choose a valid local start date and time.");
    }
    if (!Number.isSafeInteger(parsePrice(ticketPrice))) {
      return setError("Use a nonnegative ticket price within the supported range with up to two decimal places.");
    }
    if (!event && (!/^\d+$/.test(seats) || !Number.isSafeInteger(Number(seats)))) {
      return setError("Available seats must be a whole number from 0 to 9007199254740991.");
    }
    // Keep the original instant for unchanged local times, including a repeated hour during DST.
    const startsAt = event && localStart(start) === initialStart ? event.startsAt : start.toISOString();
    const details = { eventCode, name, venue, category, startsAt, ticketPrice };
    save(event ? details : { ...details, availableSeats: Number(seats) });
  }

  return (
    <section className="editor">
      <h1>{event ? "Edit event" : "New event"}</h1>
      <p>All fields are required. Enter the start in your local time ({Intl.DateTimeFormat().resolvedOptions().timeZone}).</p>
      <form onSubmit={submit} onChange={() => setError("")} noValidate>
        <fieldset className="event-fields" disabled={busy}>
          <label>Event title<input autoFocus required name="name" defaultValue={event?.name} /></label>
          <label>Event code<input required name="eventCode" defaultValue={event?.eventCode} placeholder="JAZZ-26" /></label>
          <label>Event category<input required name="category" defaultValue={event?.category} /></label>
          <label>Event venue<input required name="venue" defaultValue={event?.venue} /></label>
          <label>Local start<input required name="startsAt" type="datetime-local" step="any" defaultValue={initialStart} /></label>
          <label>Ticket price (₹)<input required name="ticketPrice" defaultValue={event?.ticketPrice} inputMode="decimal" placeholder="0.00" /></label>
          {event ? <p>Seat inventory stays unchanged. Use Add seats to increase availability.</p>
            : <label>Available seats<input required name="availableSeats" inputMode="numeric" /></label>}
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          <button type="button" className="outline-btn" onClick={cancel} disabled={busy}>Cancel</button>
          <button className="primary" disabled={busy}>{busy ? "Saving…" : event ? "Save changes" : "Create event"}</button>
        </div>
      </form>
    </section>
  );
}
