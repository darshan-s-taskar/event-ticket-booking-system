import { useState } from "react";
import type { UpcomingEvent } from "./api";
import { inr } from "./Ticket";

type Props = { event: UpcomingEvent; busy: boolean; onBook: (tickets: number) => void };

export function OrderForm({ event, busy, onBook }: Props) {
  const [value, setValue] = useState("1");
  const tickets = Number(value);
  const valid = /^\d+$/.test(value) && tickets >= 1 && tickets <= event.availableSeats;
  const paise = valid ? BigInt(event.ticketPrice.replace(".", "")) * BigInt(tickets) : 0n;
  const total = String(paise).padStart(3, "0");
  const error = !valid ? "Enter a whole number from 1 to " + event.availableSeats + "."
    : paise > Number.MAX_SAFE_INTEGER ? "Total exceeds the booking limit." : "";

  return (
    <form className="review" aria-label={"Book " + event.name} onSubmit={e => {
      e.preventDefault();
      if (!busy && !error) onBook(tickets);
    }}>
      <label>Tickets<input autoFocus inputMode="numeric" disabled={busy} value={value}
        onChange={e => setValue(e.target.value)} aria-invalid={Boolean(error)} /></label>
      {error ? <p role="alert">{error}</p> : <div aria-live="polite">
        Estimated total <strong>{inr(total.slice(0, -2) + "." + total.slice(-2))}</strong>
      </div>}
      <button className="primary" disabled={busy || Boolean(error)}>{busy ? "Booking…" : "Confirm booking"}</button>
    </form>
  );
}
