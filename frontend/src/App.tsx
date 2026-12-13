import { useState } from "react";
import { customerApi, type CustomerApi, type Session } from "./api";
import { Events } from "./Events";
import { Auth } from "./Auth";

export function App() {
  const [{ api, expired }, setSession] = useState<{ api?: CustomerApi; expired?: boolean }>({});
  const [busy, setBusy] = useState(false);

  function login({ token }: Session) {
    const client = customerApi(token, () => {
      setSession(current => current.api === client ? { expired: true } : current);
    });
    setSession({ api: client });
  }

  if (!api) return <Auth onLogin={login} expired={Boolean(expired)} />;
  return (
    <>
      <nav>Events · My bookings</nav>
      <button disabled={busy} onClick={() => setSession({})}>Log out</button>
      <main><Events api={api} busy={busy} setBusy={setBusy} /></main>
    </>
  );
}
