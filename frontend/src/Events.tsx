import { useState } from "react";
import { Results } from "./Results";
import { messageFor, type Booking, type CustomerApi, type UpcomingEvent } from "./api";
import { OrderForm } from "./OrderForm";
import { EventDetails, inr, useStarted } from "./Ticket";
import { Search } from "./Search";

type Props = { api: CustomerApi; busy: boolean; setBusy: (value: boolean) => void };

export function Events({ api, busy, setBusy }: Props) {
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState("");

  async function book(event: UpcomingEvent, tickets: number) {
    if (busy || Date.now() >= Date.parse(event.startsAt)) return;
    setBusy(true);
    setNotice("");
    setProblem("");
    try {
      const result = await api<Booking>("/events/" + event.id + "/book", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tickets }),
      });
      setNotice("Booking confirmed for " + event.name + " · " + inr(result.totalPrice));
    } catch (err) {
      setProblem(messageFor(err));
    } finally {
      setBusy(false);
      setRevision(value => value + 1);
    }
  }

  return (
    <>
      <h1>Upcoming events</h1>
      <fieldset disabled={busy}>
        <Search onSearch={value => {
          setQuery(value);
          setProblem("");
          setNotice("");
          setRevision(revision + 1);
        }} />
      </fieldset>
      {notice && <p role="status">{notice}</p>}
      {problem && <p role="alert">{problem}</p>}
      <Results<UpcomingEvent> key={revision} api={api} path={query ? "/events/search?" + query : "/events"}
        empty={query ? "No matching events. Try a different search." : "No upcoming events."}>
        {event => <EventRow key={event.id} event={event} busy={busy} book={book} />}
      </Results>
    </>
  );
}

type RowProps = { event: UpcomingEvent; busy: boolean; book: (event: UpcomingEvent, tickets: number) => void };

function EventRow({ event, busy, book }: RowProps) {
  const [open, setOpen] = useState(false);
  const started = useStarted(event.startsAt);
  const seats = event.availableSeats;
  return (
    <article>
      <EventDetails event={event} />
      <strong>{inr(event.ticketPrice)}</strong>
      <span>{seats} {seats === 1 ? "seat" : "seats"} left</span>
      <button disabled={started || !seats || busy} aria-expanded={open && !started} onClick={() => setOpen(!open)}>
        {started ? "Started" : !seats ? "Sold out" : open ? "Close" : "Book"}
      </button>
      {open && !started && <OrderForm event={event} busy={busy} onBook={tickets => book(event, tickets)} />}
    </article>
  );
}
