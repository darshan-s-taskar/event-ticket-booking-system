import { useEffect, useRef, useState } from "react";
import { messageFor, type UpcomingEvent } from "./api";
import { EventForm, type EventInput } from "./EventForm";
import { Results } from "./Results";
import { Search } from "./Search";
import { EventDetails, inr } from "./Ticket";
import type { PageProps } from "./useTicketAction";

type Action = { kind: "create" } | { kind: "edit"; event: UpcomingEvent };

export function AdminEvents({ api, busy, setBusy }: PageProps) {
  const [query, setQuery] = useState("");
  const [revision, setRevision] = useState(0);
  const [action, setAction] = useState<Action>();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const opener = useRef<HTMLButtonElement | null>(null);
  const feedback = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!action) {
      (feedback.current ?? opener.current)?.focus();
      opener.current = null;
    }
  }, [action]);

  function open(button: HTMLButtonElement, next: Action) {
    opener.current = button;
    setError("");
    setNotice("");
    setAction(next);
  }

  async function save(data: EventInput) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const editing = action?.kind === "edit";
      const path = editing ? "/events/" + action.event.id : "/events";
      const saved = await api<UpcomingEvent>(path, {
        method: editing ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
      });
      setNotice(saved.name + (editing ? " updated." : " created."));
      setAction(undefined);
      setRevision(value => value + 1);
    } catch (err) {
      setError(messageFor(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {action && <EventForm event={action.kind === "edit" ? action.event : undefined}
        busy={busy} error={error} save={save} cancel={() => setAction(undefined)} />}
      <div hidden={Boolean(action)}>
        <div className="manage-heading">
          <h1>Manage events</h1>
          <button className="primary" onClick={e => open(e.currentTarget, { kind: "create" })}>New event</button>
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
                  <button className="outline-btn" onClick={e => open(e.currentTarget, { kind: "edit", event })}>Edit</button>
                </div>
              </div>
            </article>
          )}
        </Results>
      </div>
    </>
  );
}
