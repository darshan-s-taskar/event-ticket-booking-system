import { useEffect, useRef, useState } from "react";
import { ApiError, messageFor, type UpcomingEvent } from "./api";
import { EventForm, type EventInput } from "./EventForm";
import { SeatForm } from "./SeatForm";
import { Results } from "./Results";
import { Search } from "./Search";
import { EventDetails, inr } from "./Ticket";
import type { PageProps } from "./useTicketAction";

type Action = { kind: "create" } | { kind: "edit" | "seats" | "delete"; event: UpcomingEvent };

type RowProps = {
  event: UpcomingEvent;
  open: (button: HTMLButtonElement, action: Action) => void;
};

function AdminRow({ event, open }: RowProps) {
  return (
    <article aria-label={event.name}>
      <div className="ticket managed">
        <EventDetails event={event} />
        <div className="stub">
          <div className="cost">
            <strong>{inr(event.ticketPrice)}</strong>
            <span>{event.availableSeats} available</span>
          </div>
          <button className="outline-btn" onClick={e => open(e.currentTarget, { kind: "edit", event })}>Edit</button>
          <button className="outline-btn" onClick={e => open(e.currentTarget, { kind: "seats", event })}>Add seats</button>
          <button className="link" onClick={e => open(e.currentTarget, { kind: "delete", event })}>Delete</button>
        </div>
      </div>
    </article>
  );
}

type AdminProps = PageProps & { onDenied: () => void };

export function AdminEvents({ api, busy, setBusy, onDenied }: AdminProps) {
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

  async function submit(send: () => Promise<string>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      setNotice(await send());
      setAction(undefined);
      setRevision(value => value + 1);
    } catch (err) {
      const status = err instanceof ApiError ? err.status : undefined;
      if (status === 403) {
        onDenied();
      } else if (status === 404 || !status || status >= 500 || status < 400) {
        setError(status === 404 ? "This event is no longer available."
          : "Unable to confirm the change. Check the event list before retrying.");
        setAction(undefined);
        setRevision(value => value + 1);
      } else if (action?.kind === "delete" && status === 409) {
        setError("Events with confirmed or cancelled bookings cannot be deleted.");
        setAction(undefined);
      } else {
        setError(messageFor(err));
      }
    } finally {
      setBusy(false);
    }
  }

  function save(data: EventInput) {
    submit(async () => {
      const editing = action?.kind === "edit";
      const path = editing ? "/events/" + action.event.id : "/events";
      const saved = await api<UpcomingEvent>(path, {
        method: editing ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
      });
      return saved.name + (editing ? " updated." : " created.");
    });
  }

  function addSeats(event: UpcomingEvent, seats: number) {
    submit(async () => {
      await api("/events/" + event.id + "/add-seats", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ seats }),
      });
      return seats + (seats === 1 ? " seat" : " seats") + " added to " + event.name + ".";
    });
  }

  function remove(event: UpcomingEvent) {
    submit(async () => {
      await api<void>("/events/" + event.id, { method: "DELETE" });
      return event.name + " deleted.";
    });
  }

  function cancel() {
    setError("");
    setAction(undefined);
  }

  const form = { busy, error, setError, cancel };
  return (
    <>
      {action?.kind === "seats" && <SeatForm {...form} event={action.event} add={addSeats} />}
      {action?.kind === "delete" && (
        <section className="editor compact">
          <h1>Delete {action.event.name}?</h1>
          <p>{action.event.eventCode} · {action.event.venue}</p>
          <div className="confirmation">
            <p>This permanently removes the event. You cannot undo this action.</p>
            {error && <p role="alert">{error}</p>}
            <div className="actions">
              <button className="outline-btn" autoFocus disabled={busy} onClick={cancel}>Keep event</button>
              <button className="danger" disabled={busy} onClick={() => remove(action.event)}>
                {busy ? "Deleting…" : "Confirm deletion"}
              </button>
            </div>
          </div>
        </section>
      )}
      {(action?.kind === "create" || action?.kind === "edit") &&
        <EventForm {...form} event={action.kind === "edit" ? action.event : undefined} save={save} />}
      <div hidden={Boolean(action)}>
        <div className="manage-heading">
          <h1>Manage events</h1>
          <button className="primary" onClick={e => open(e.currentTarget, { kind: "create" })}>
            <svg aria-hidden="true" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M10 3v14M3 10h14" />
            </svg>
            New event
          </button>
        </div>
        <Search onSearch={value => {
          setError("");
          setNotice("");
          setQuery(value);
          setRevision(revision + 1);
        }} />
        {notice && <p ref={feedback} tabIndex={-1} role="status">{notice}</p>}
        {!action && error && <p ref={feedback} tabIndex={-1} role="alert">{error}</p>}
        <Results<UpcomingEvent> key={revision} api={api} path={query ? "/events/search?" + query : "/events"}
          empty={query ? "No matching events. Try a different search." : "No upcoming events."}>
          {event => <AdminRow key={event.id} event={event} open={open} />}
        </Results>
      </div>
    </>
  );
}
