import { useState } from "react";
import { Results } from "./Results";
import { useTicketAction, type PageProps } from "./useTicketAction";
import type { Booking, UpcomingEvent } from "./api";
import { OrderForm } from "./OrderForm";
import { EventDetails, inr, useStarted } from "./Ticket";
import { Search } from "./Search";

export function Events({ api, busy, setBusy }: PageProps) {
  const action = useTicketAction(busy, setBusy);
  const [query, setQuery] = useState("");

  function book(event: UpcomingEvent, tickets: number) {
    action.submit(event.startsAt, async () => {
      const result = await api<Booking>("/events/" + event.id + "/book", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tickets }),
      });
      return "Booking confirmed for " + event.name + " · " + inr(result.totalPrice);
    });
  }

  return (
    <>
      <h1>Upcoming events</h1>
      <fieldset disabled={busy}>
        <Search onSearch={value => {
          setQuery(value);
          action.reset();
        }} />
      </fieldset>
      {action.feedback}
      <Results<UpcomingEvent> key={action.revision} api={api} path={query ? "/events/search?" + query : "/events"}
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
    <article aria-label={event.name}>
      <div className="ticket">
        <EventDetails event={event} />
        <div className="stub">
          <div className="cost">
            <strong>{inr(event.ticketPrice)}</strong>
            <span>{seats} {seats === 1 ? "seat" : "seats"} left</span>
          </div>
          <button className="dark" disabled={started || !seats || busy}
            aria-expanded={open && !started} onClick={() => setOpen(!open)}>
            {started ? "Started" : !seats ? "Sold out" : open ? "Close" : "Book"}
          </button>
        </div>
      </div>
      {open && !started && <OrderForm event={event} busy={busy} onBook={tickets => book(event, tickets)} />}
    </article>
  );
}
