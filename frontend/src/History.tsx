import type { Booking, CustomerApi, EventInfo } from "./api";
import { Results } from "./Results";
import { EventDetails, inr, useStarted } from "./Ticket";

type RecordWithEvent = Booking & { event: EventInfo };

export function History({ api }: { api: CustomerApi }) {
  return (
    <>
      <h1>My bookings</h1>
      <Results<RecordWithEvent> api={api} path="/bookings/me" empty="No bookings yet.">
        {entry => <BookingRow key={entry.id} entry={entry} />}
      </Results>
    </>
  );
}

function BookingRow({ entry }: { entry: RecordWithEvent }) {
  const started = useStarted(entry.event.startsAt);
  const confirmed = entry.status === "confirmed";
  return (
    <article>
      <EventDetails event={entry.event} />
      <p>Booked <time dateTime={entry.bookedAt}>{new Date(entry.bookedAt).toLocaleString("en-IN")}</time></p>
      <strong>{inr(entry.totalPrice)}</strong>
      <span>{entry.tickets} {entry.tickets === 1 ? "ticket" : "tickets"}</span>
      <span>{confirmed ? "Confirmed" : "Cancelled"}</span>
      {confirmed && !started && <button>Cancel booking</button>}
    </article>
  );
}
