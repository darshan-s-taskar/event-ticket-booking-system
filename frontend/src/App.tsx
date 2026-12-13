import { useState } from "react";
import { customerApi, type CustomerApi, type Session } from "./api";
import { Events } from "./Events";
import { Auth } from "./Auth";

export function App() {
  const [api, setApi] = useState<CustomerApi | null>(null);
  const [expired, setExpired] = useState(false);

  function login({ token }: Session) {
    const client = customerApi(token, () => {
      setApi(current => current === client ? null : current);
      setExpired(true);
    });
    setApi(() => client);
  }

  if (!api) return <Auth onLogin={login} expired={expired} />;
  return (
    <>
      <nav>Events · My bookings</nav>
      <button onClick={() => { setExpired(false); setApi(null); }}>Log out</button>
      <main><Events api={api} /></main>
    </>
  );
}
