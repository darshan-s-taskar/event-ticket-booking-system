import { Icon } from "./Brand";
import { useState, type FormEvent } from "react";

function parsePrice(value: string) {
  if (!/^\d{1,14}(\.\d{1,2})?$/.test(value)) return NaN;
  const [whole, fraction = ""] = value.split(".");
  return Number(whole + fraction.padEnd(2, "0"));
}

function searchQuery(form: HTMLFormElement) {
  const params = new URLSearchParams();
  for (const [key, value] of new FormData(form)) {
    const text = String(value).trim();
    if (text) params.set(key, text);
  }
  const from = params.get("dateFrom");
  const to = params.get("dateTo");
  if (from && to && from > to) return { error: "From date must be on or before the to date." };
  if (from) params.set("dateFrom", new Date(from + "T00:00:00").toISOString());
  if (to) params.set("dateTo", new Date(to + "T23:59:59.999").toISOString());
  const min = parsePrice(params.get("minPrice") ?? "0");
  const max = parsePrice(params.get("maxPrice") ?? "90071992547409.91");
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max)) {
    return { error: "Use nonnegative prices up to ₹90,071,992,547,409.91 with at most two decimal places." };
  }
  if (min > max) return { error: "Minimum price cannot exceed maximum price." };
  return { query: params.toString() };
}

export function Search({ onSearch }: { onSearch: (query: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState("");
  const [filtered, setFiltered] = useState(false);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = searchQuery(event.currentTarget);
    if (result.query === undefined) {
      setExpanded(true);
      setError(result.error);
      return;
    }
    setError("");
    setFiltered(Boolean(result.query));
    onSearch(result.query);
  }

  return (
    <form className="search" role="search" onSubmit={search} onReset={() => {
      setFiltered(false);
      setError("");
      onSearch("");
    }}>
      <div className="search-bar">
        <label className="sr-only" htmlFor="name">Event name</label>
        <div className="with-icon">
          <Icon name="search" />
          <input type="search" name="name" id="name" placeholder="Search by event name" />
        </div>
        <button className="outline-btn" type="button" aria-expanded={expanded} aria-controls="filters"
          onClick={() => setExpanded(!expanded)}><Icon name="filter" /> Filters</button>
        <button className="primary">Search</button>
        {(filtered || expanded) && <button className="link" type="reset">Reset</button>}
      </div>
      <div id="filters" hidden={!expanded}>
        <label>Venue<input name="venue" /></label>
        <label>Category<input name="category" placeholder="Exact category" /></label>
        <label>From date<input name="dateFrom" type="date" /></label>
        <label>To date<input name="dateTo" type="date" /></label>
        <label>Min price (₹)<input name="minPrice" inputMode="decimal" /></label>
        <label>Max price (₹)<input name="maxPrice" inputMode="decimal" /></label>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
