import { useState } from "react";
import { messageFor, type CustomerApi } from "./api";

export type PageProps = { api: CustomerApi; busy: boolean; setBusy: (value: boolean) => void };

export function useTicketAction(busy: boolean, setBusy: PageProps["setBusy"]) {
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState("");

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
      setProblem(messageFor(err));
    } finally {
      setBusy(false);
      // Remount the list to discard stale forms and reload even after conflicts.
      setRevision(value => value + 1);
    }
  }

  const feedback = problem ? <p role="alert">{problem}</p> : notice && <p role="status">{notice}</p>;
  return { submit, revision, reset, feedback };
}
