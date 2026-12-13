import { useState, type FormEvent } from "react";
import type { UpcomingEvent } from "./api";
import { parsePrice } from "./price";

type Props = {
  busy: boolean;
  error: string;
  cancel: () => void;
  save: (data: Omit<UpcomingEvent, "id">) => void;
};

export function EventForm({ busy, error, cancel, save }: Props) {
  const [validation, setValidation] = useState("");

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (field: string) => String(form.get(field) ?? "").trim();
    const eventCode = text("eventCode");
    const name = text("name");
    const venue = text("venue");
    const category = text("category");
    const ticketPrice = text("ticketPrice");
    const start = new Date(text("startsAt"));
    const seats = text("availableSeats");
    if (!eventCode || !name || !venue || !category || !text("startsAt") || !ticketPrice || !seats) {
      return setValidation("All event fields are required.");
    }
    if (!Number.isFinite(start.getTime()) || start.getFullYear() > 9999) {
      return setValidation("Choose a valid local start date and time.");
    }
    if (!Number.isSafeInteger(parsePrice(ticketPrice))) {
      return setValidation("Use a nonnegative ticket price within the supported range with up to two decimal places.");
    }
    if (!/^\d+$/.test(seats) || !Number.isSafeInteger(Number(seats))) {
      return setValidation("Available seats must be a whole number from 0 to 9007199254740991.");
    }
    setValidation("");
    save({ eventCode, name, venue, category, startsAt: start.toISOString(), ticketPrice, availableSeats: Number(seats) });
  }

  return (
    <section className="editor">
      <h1>New event</h1>
      <p>All fields are required. Enter the start in your local time ({Intl.DateTimeFormat().resolvedOptions().timeZone}).</p>
      <form onSubmit={submit} noValidate>
        <fieldset className="event-fields" disabled={busy}>
          <label>Event code<input autoFocus required name="eventCode" placeholder="JAZZ-26" /></label>
          <label>Event title<input required name="name" /></label>
          <label>Event venue<input required name="venue" /></label>
          <label>Event category<input required name="category" /></label>
          <label>Local start<input required name="startsAt" type="datetime-local" step="any" /></label>
          <label>Ticket price (₹)<input required name="ticketPrice" inputMode="decimal" placeholder="0.00" /></label>
          <label>Available seats<input required name="availableSeats" inputMode="numeric" /></label>
        </fieldset>
        {(validation || error) && <p role="alert">{validation || error}</p>}
        <div className="actions">
          <button type="button" className="outline-btn" onClick={cancel} disabled={busy}>Cancel</button>
          <button className="primary" disabled={busy}>{busy ? "Saving…" : "Create event"}</button>
        </div>
      </form>
    </section>
  );
}
