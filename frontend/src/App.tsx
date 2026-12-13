import { useState } from "react";
import type { Session } from "./api";
import { Auth } from "./Auth";

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  if (!session) return <Auth onLogin={setSession} />;
  return (
    <>
      <nav>Events · My bookings</nav>
      <button onClick={() => setSession(null)}>Log out</button>
      <main><h1>Upcoming events</h1></main>
    </>
  );
}
