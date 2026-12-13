import { useEffect, useState } from "react";
import { messageFor, type CustomerApi, type UpcomingEvent } from "./api";
import { EventDetails, inr, useStarted } from "./Ticket";
import { Search } from "./Search";

export function Events({ api }: { api: CustomerApi }) {
  const [events, setEvents] = useState<UpcomingEvent[]>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setEvents(undefined);
    setError("");
    api<UpcomingEvent[]>(query ? "/events/search?" + query : "/events", { signal })
      .then(rows => { if (!signal.aborted) setEvents(rows); })
      .catch(err => { if (!signal.aborted) setError(messageFor(err)); });
    return () => controller.abort();
  }, [api, revision, query]);

  return (
    <>
      <h1>Upcoming events</h1>
      <Search onSearch={value => { setQuery(value); setRevision(revision + 1); }} />
      {error ? <div role="alert">{error} <button onClick={() => setRevision(revision + 1)}>Try again</button></div>
        : !events ? <p role="status">Loading events…</p>
        : events.length === 0 ? <p>{query ? "No matching events. Try a different search." : "No upcoming events."}</p>
        : events.map(event => <EventRow key={event.id} event={event} />)}
    </>
  );
}

function EventRow({ event }: { event: UpcomingEvent }) {
  const started = useStarted(event.startsAt);
  const seats = event.availableSeats;
  return (
    <article>
      <EventDetails event={event} />
      <strong>{inr(event.ticketPrice)}</strong>
      <span>{seats} {seats === 1 ? "seat" : "seats"} left</span>
      <button disabled={started || !seats}>{started ? "Started" : !seats ? "Sold out" : "Book"}</button>
    </article>
  );
}
