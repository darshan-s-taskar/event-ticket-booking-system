import { useState } from "react";
import type { UpcomingEvent } from "./api";
import { Results } from "./Results";
import { Search } from "./Search";
import { EventDetails, inr } from "./Ticket";
import type { PageProps } from "./useTicketAction";

export function AdminEvents({ api }: PageProps) {
  const [query, setQuery] = useState("");
  const [revision, setRevision] = useState(0);

  return (
    <>
      <h1>Manage events</h1>
      <Search onSearch={value => {
        setQuery(value);
        setRevision(revision + 1);
      }} />
      <Results<UpcomingEvent> key={revision} api={api} path={query ? "/events/search?" + query : "/events"}
        empty={query ? "No matching events. Try a different search." : "No upcoming events."}>
        {event => (
          <article key={event.id} aria-label={event.name}>
            <div className="ticket">
              <EventDetails event={event} />
              <div className="stub">
                <div className="cost">
                  <strong>{inr(event.ticketPrice)}</strong>
                  <span>{event.availableSeats} available</span>
                </div>
              </div>
            </div>
          </article>
        )}
      </Results>
    </>
  );
}
