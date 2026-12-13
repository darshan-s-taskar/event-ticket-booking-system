import { useState } from "react";
import { messageFor, type Booking, type CustomerApi, type EventInfo } from "./api";
import { Results } from "./Results";
import { EventDetails, inr, useStarted } from "./Ticket";

type RecordWithEvent = Booking & { event: EventInfo };

type Props = { api: CustomerApi; busy: boolean; setBusy: (value: boolean) => void };

export function History({ api, busy, setBusy }: Props) {
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState("");

  async function cancel(entry: RecordWithEvent) {
    if (busy || Date.now() >= Date.parse(entry.event.startsAt)) return;
    setBusy(true);
    setNotice("");
    setProblem("");
    try {
      await api("/bookings/" + entry.id + "/cancel", { method: "POST" });
      setNotice("Booking cancelled for " + entry.event.name + ".");
    } catch (err) {
      setProblem(messageFor(err));
    } finally {
      setBusy(false);
      setRevision(value => value + 1);
    }
  }

  return (
    <>
      <h1>My bookings</h1>
      {notice && <p role="status">{notice}</p>}
      {problem && <p role="alert">{problem}</p>}
      <Results<RecordWithEvent> key={revision} api={api} path="/bookings/me" empty="No bookings yet.">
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
