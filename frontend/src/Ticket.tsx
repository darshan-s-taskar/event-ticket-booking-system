import { Icon } from "./Brand";
import { useEffect, useState } from "react";
import type { EventInfo } from "./api";

export function inr(price: string) {
  const [whole, fraction] = price.split(".");
  return "₹" + BigInt(whole).toLocaleString("en-IN") + "." + fraction;
}

export function useStarted(startsAt: string) {
  const deadline = Date.parse(startsAt);
  const [started, setStarted] = useState(() => deadline <= Date.now());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function check() {
      clearTimeout(timer);
      const remaining = deadline - Date.now();
      setStarted(remaining <= 0);
      // Browsers limit a single timeout to a signed 32-bit delay.
      if (remaining > 0) timer = setTimeout(check, Math.min(remaining, 2_147_483_647));
    }
    check();
    window.addEventListener("focus", check);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", check);
    };
  }, [deadline]);
  return started;
}

export function EventDetails({ event }: { event: EventInfo }) {
  const date = new Date(event.startsAt);
  return (
    <>
      <div className="date-stub" aria-hidden="true">
        <span>{date.toLocaleString("en-IN", { month: "short" })}</span>
        <strong>{String(date.getDate()).padStart(2, "0")}</strong>
        <span>{date.toLocaleString("en-IN", { weekday: "short" })}</span>
      </div>
      <div className="details">
        <div className="category"><span>{event.category}</span><span>{event.eventCode}</span></div>
        <h2>{event.name}</h2>
        <div className="meta">
          <span><Icon name="time" /><time dateTime={event.startsAt}>{date.toLocaleString("en-IN", {
            day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short",
          })}</time></span>
          <span><Icon name="venue" />{event.venue}</span>
        </div>
      </div>
    </>
  );
}
