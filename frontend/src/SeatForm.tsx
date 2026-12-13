import type { UpcomingEvent } from "./api";

type Props = {
  event: UpcomingEvent;
  busy: boolean;
  error: string;
  setError: (message: string) => void;
  cancel: () => void;
  add: (event: UpcomingEvent, seats: number) => void;
};

export function SeatForm({ event, busy, error, setError, cancel, add }: Props) {
  return (
    <section className="editor compact">
      <h1>Add seats</h1>
      <p>{event.name} · {event.eventCode} · {event.availableSeats} available</p>
      <form noValidate onChange={() => setError("")} onSubmit={e => {
        e.preventDefault();
        const value = String(new FormData(e.currentTarget).get("seats")).trim();
        const seats = Number(value);
        if (!/^\d+$/.test(value) || !Number.isSafeInteger(seats) || seats < 1) {
          setError("Enter a positive whole number up to 9007199254740991.");
          return;
        }
        add(event, seats);
      }}>
        <label>Seats to add<input autoFocus required name="seats" inputMode="numeric" disabled={busy} /></label>
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          <button type="button" className="outline-btn" disabled={busy} onClick={cancel}>Cancel</button>
          <button className="primary" disabled={busy}>{busy ? "Adding…" : "Confirm addition"}</button>
        </div>
      </form>
    </section>
  );
}
