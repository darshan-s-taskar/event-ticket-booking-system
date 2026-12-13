import { useEffect, useRef, useState } from "react";
import { messageFor, type UpcomingEvent } from "./api";
import { EventForm } from "./EventForm";
import { Results } from "./Results";
import { Search } from "./Search";
import { EventDetails, inr } from "./Ticket";
import type { PageProps } from "./useTicketAction";

export function AdminEvents({ api, busy, setBusy }: PageProps) {
  const [query, setQuery] = useState("");
  const [revision, setRevision] = useState(0);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const opener = useRef<HTMLButtonElement | null>(null);
  const feedback = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!creating) {
      (feedback.current ?? opener.current)?.focus();
      opener.current = null;
    }
  }, [creating]);

  async function create(data: Omit<UpcomingEvent, "id">) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const saved = await api<UpcomingEvent>("/events", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
      });
      setNotice(saved.name + " created.");
      setCreating(false);
      setRevision(value => value + 1);
    } catch (err) {
      setError(messageFor(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {creating && <EventForm busy={busy} error={error} save={create} cancel={() => setCreating(false)} />}
      <div hidden={creating}>
      <div className="manage-heading">
        <h1>Manage events</h1>
        <button className="primary" onClick={e => {
          opener.current = e.currentTarget;
          setError("");
          setNotice("");
          setCreating(true);
        }}>New event</button>
      </div>
      <Search onSearch={value => {
        setNotice("");
        setQuery(value);
        setRevision(revision + 1);
      }} />
      {notice && <p ref={feedback} tabIndex={-1} role="status">{notice}</p>}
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
      </div>
    </>
  );
}
