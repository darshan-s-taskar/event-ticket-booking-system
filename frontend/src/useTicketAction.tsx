import { useEffect, useRef, useState } from "react";
import { ApiError, messageFor, type CustomerApi } from "./api";

export type PageProps = { api: CustomerApi; busy: boolean; setBusy: (value: boolean) => void };

export function useTicketAction(busy: boolean, setBusy: PageProps["setBusy"]) {
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState("");
  const message = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    message.current?.focus();
  }, [problem, notice]);

  function reset() {
    setNotice("");
    setProblem("");
    setRevision(value => value + 1);
  }

  async function submit(startsAt: string, send: () => Promise<string>) {
    if (busy || Date.now() >= Date.parse(startsAt)) return;
    setBusy(true);
    setNotice("");
    setProblem("");
    try {
      setNotice(await send());
    } catch (err) {
      setProblem(err instanceof ApiError && err.status >= 400 && err.status < 500
        ? messageFor(err) : "Unable to confirm the outcome. Check My bookings before trying again.");
    } finally {
      setBusy(false);
      // Remount the list to discard stale forms and reload even after conflicts.
      setRevision(value => value + 1);
    }
  }

  const feedback = (problem || notice) && (
    <p ref={message} tabIndex={-1} role={problem ? "alert" : "status"}>{problem || notice}</p>
  );
  return { submit, revision, reset, feedback };
}
