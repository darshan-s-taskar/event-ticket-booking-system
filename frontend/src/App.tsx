import { Brand, Icon } from "./Brand";
import { useState } from "react";
import { customerApi, type CustomerApi, type Session } from "./api";
import { Events } from "./Events";
import { Auth } from "./Auth";
import { History } from "./History";
import { AdminEvents } from "./AdminEvents";

type Page = "Events" | "My bookings" | "Manage events";
type LoginState = { api?: CustomerApi; expired?: boolean; admin?: boolean; denied?: boolean };

function focusMessage(node: HTMLParagraphElement | null) {
  node?.focus();
}

export function App() {
  const [{ api, expired, admin, denied }, setSession] = useState<LoginState>({});
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState<Page>("Events");

  function login({ token, user }: Session) {
    setPage("Events");
    const client = customerApi(token, () => {
      setSession(current => current.api === client ? { expired: true } : current);
    });
    setSession({ api: client, admin: user.role === "admin" });
  }

  if (!api) return <Auth onLogin={login} expired={Boolean(expired)} />;
  const pages: Page[] = ["Events", "My bookings"];
  if (admin) pages.push("Manage events");
  const props = { api, busy, setBusy };
  return (
    <>
      <header>
        <div className="wrap">
          <Brand />
          <nav aria-label="Customer">
            {pages.map(item => (
              <button key={item} disabled={busy} aria-current={page === item ? "page" : undefined}
                onClick={() => {
                  if (denied) setSession({ api });
                  setPage(item);
                }}>{item}</button>
            ))}
          </nav>
          <button className="logout" disabled={busy} onClick={() => setSession({})}>
            <Icon name="logout" /> Log out
          </button>
        </div>
      </header>
      <main className="wrap dashboard">
        {denied && <p role="alert" tabIndex={-1} ref={focusMessage}>
          You no longer have administrator access. You can still book tickets.
        </p>}
        {page === "My bookings" && <History {...props} />}
        {page === "Events" && <Events {...props} />}
        {page === "Manage events" && admin && <AdminEvents {...props} onDenied={() => {
          setSession({ api, denied: true });
          setPage("Events");
        }} />}
      </main>
    </>
  );
}
