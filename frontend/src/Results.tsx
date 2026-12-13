import { useEffect, useState, type ReactNode } from "react";
import { messageFor, type CustomerApi } from "./api";

type Props<T> = {
  api: CustomerApi;
  path: string;
  empty: string;
  children: (item: T) => ReactNode;
};

export function Results<T>({ api, path, empty, children }: Props<T>) {
  const [items, setItems] = useState<T[]>();
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setError("");
    api<T[]>(path, { signal })
      .then(rows => { if (!signal.aborted) setItems(rows); })
      .catch(err => { if (!signal.aborted) setError(messageFor(err)); });
    return () => controller.abort();
  }, [api, path, retry]);

  if (error) return <div role="alert">{error} <button className="link" onClick={() => setRetry(retry + 1)}>Try again</button></div>;
  if (!items) return <p className="empty" role="status">Loading…</p>;
  if (!items.length) return <p className="empty" role="status">{empty}</p>;
  return <div className="grid gap-4">{items.map(children)}</div>;
}
