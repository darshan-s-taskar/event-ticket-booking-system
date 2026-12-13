import { useState } from "react";
import { customerApi, type CustomerApi, type Session } from "./api";
import { Events } from "./Events";
import { Auth } from "./Auth";
import { History } from "./History";

export function App() {
  const [{ api, expired }, setSession] = useState<{ api?: CustomerApi; expired?: boolean }>({});
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState(false);

  function login({ token }: Session) {
    setHistory(false);
    const client = customerApi(token, () => {
      setSession(current => current.api === client ? { expired: true } : current);
    });
    setSession({ api: client });
  }

  if (!api) return <Auth onLogin={login} expired={Boolean(expired)} />;
  return (
    <>
      <nav>
        <button disabled={busy} aria-current={!history ? "page" : undefined} onClick={() => setHistory(false)}>Events</button>
        <button disabled={busy} aria-current={history ? "page" : undefined} onClick={() => setHistory(true)}>My bookings</button>
      </nav>
      <button disabled={busy} onClick={() => setSession({})}>Log out</button>
      <main>{history ? <History api={api} busy={busy} setBusy={setBusy} />
        : <Events api={api} busy={busy} setBusy={setBusy} />}</main>
    </>
  );
}
