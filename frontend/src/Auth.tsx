import { Brand, Icon } from "./Brand";
import { useState, type FormEvent } from "react";
import { messageFor, request, type Session, type User } from "./api";

export function Auth({ onLogin, expired }: { onLogin: (session: Session) => void; expired: boolean }) {
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(expired ? "Your session expired. Please sign in again." : "");
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const password = String(new FormData(form).get("password"));
    setNotice("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (!password.trim() || password.length < 8 || password.length > 128) {
      setError("Use a password of 8 to 128 characters.");
      return;
    }
    setError("");
    setBusy(true);
    const options = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), password }),
    };
    try {
      if (register) {
        const user = await request<User>("/auth/register", options);
        setEmail(user.email);
        setRegister(false);
        setNotice("Account created. Sign in to continue.");
      } else {
        onLogin(await request<Session>("/auth/login", options));
      }
    } catch (err) {
      setError(messageFor(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <div className="cover">
        <Brand />
        <p aria-hidden="true">See you in<br /><em>the crowd.</em></p>
      </div>
      <div className="auth-panel">
        <div className="w-full max-w-[390px]">
          <h1>{register ? "Create your account" : "Welcome back"}</h1>
          <p className="subtitle">{register ? "Sign up to find events and book tickets."
            : "Sign in to book events and manage your tickets."}</p>
          <form onSubmit={submit} noValidate>
            <label htmlFor="email">Email address</label>
            <div className="with-icon mb-5">
              <Icon name="mail" />
              <input id="email" type="email" autoComplete="email" required value={email}
                placeholder="you@example.com" onChange={e => setEmail(e.target.value)} disabled={busy} />
            </div>
            <label htmlFor="password">Password</label>
            <div className="with-icon">
              <Icon name="lock" />
              <input key={String(register)} id="password" name="password" type="password"
                placeholder={register ? "8 to 128 characters" : "Enter your password"}
                autoComplete={register ? "new-password" : "current-password"} required disabled={busy} />
            </div>
            {error && <p role="alert">{error}</p>}
            {notice && <p role="status">{notice}</p>}
            <button className="primary mt-7 w-full" disabled={busy}>
              {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
              <Icon name="arrow" />
            </button>
          </form>
          <p className="switch">
            {register ? "Already have an account?" : "New to Frontrow?"}{" "}
            <button className="link" disabled={busy} onClick={() => {
              setRegister(!register);
              setError("");
              setNotice("");
            }}>{register ? "Sign in" : "Create account"}</button>
          </p>
        </div>
      </div>
    </main>
  );
}
