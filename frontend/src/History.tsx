import { useState } from "react";
import { useTicketAction, type PageProps } from "./useTicketAction";
import type { Booking, EventInfo } from "./api";
import { Results } from "./Results";
import { EventDetails, inr, useStarted } from "./Ticket";

type RecordWithEvent = Booking & { event: EventInfo };

export function History({ api, busy, setBusy }: PageProps) {
  const action = useTicketAction(busy, setBusy);

  function cancel(entry: RecordWithEvent) {
    action.submit(entry.event.startsAt, async () => {
      await api("/bookings/" + entry.id + "/cancel", { method: "POST" });
      return "Booking cancelled for " + entry.event.name + ".";
    });
  }

  return (
    <>
      <h1>My bookings</h1>
      {action.feedback}
      <Results<RecordWithEvent> key={action.revision} api={api} path="/bookings/me" empty="No bookings yet.">
        {entry => <BookingRow key={entry.id} entry={entry} busy={busy} cancel={cancel} />}
      </Results>
    </>
  );
}

type RowProps = { entry: RecordWithEvent; busy: boolean; cancel: (entry: RecordWithEvent) => void };

function BookingRow({ entry, busy, cancel }: RowProps) {
  const [confirm, setConfirm] = useState(false);
  const started = useStarted(entry.event.startsAt);
  const confirmed = entry.status === "confirmed";
  return (
    <article>
      <EventDetails event={entry.event} />
      <p>Booked <time dateTime={entry.bookedAt}>{new Date(entry.bookedAt).toLocaleString("en-IN")}</time></p>
      <strong>{inr(entry.totalPrice)}</strong>
      <span>{entry.tickets} {entry.tickets === 1 ? "ticket" : "tickets"}</span>
      <span>{confirmed ? "Confirmed" : "Cancelled"}</span>
      {confirmed && !started && <>
        <button disabled={busy} aria-expanded={confirm} onClick={() => setConfirm(!confirm)}>Cancel booking</button>
        {confirm && <div>
          <p>Cancel all tickets for {entry.event.name}?</p>
          <button disabled={busy} onClick={() => setConfirm(false)}>Keep tickets</button>
          <button disabled={busy} onClick={() => cancel(entry)}>{busy ? "Cancelling…" : "Confirm cancellation"}</button>
        </div>}
      </>}
    </article>
  );
}
