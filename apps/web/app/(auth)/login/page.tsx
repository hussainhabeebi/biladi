"use client";
import { useState, useRef, useEffect, type FormEvent } from "react";
import { PasswordInput } from "../PasswordInput";
import SignInLanding from "./SignInLanding";
import { CUSTOMER_SIGN_IN_REQUIRED } from "../../lib/features";

type ChatMsg = {
  id: number;
  from: "bot" | "user";
  text: string;
  time: string;
};

type Step = "email" | "password" | "loading" | "done";

// Where to go after signing in: the page that sent the customer here (?next=/trips), else their account.
function afterLoginPath() {
  const next = new URLSearchParams(window.location.search).get("next");
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/account";
}

function now() {
  return new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
}

// Sign-in first (CUSTOMER_SIGN_IN_REQUIRED): the colourful mobile-number sign-in page. While that is off,
// the classic page below stays; /login?new=1 previews the new one.
export default function LoginPage() {
  const [landing, setLanding] = useState(CUSTOMER_SIGN_IN_REQUIRED);
  useEffect(() => { if (new URLSearchParams(window.location.search).get("new") === "1") setLanding(true); }, []);
  return landing ? <SignInLanding emailForm={<DesktopLoginForm />} /> : <ClassicLogin />;
}

function ClassicLogin() {

  const [messages, setMessages] = useState<ChatMsg[]>([
    { id: 1, from: "bot", text: "Hi! 👋 Welcome to BILADI BOOKING.", time: now() },
    { id: 2, from: "bot", text: "Please enter your email address to sign in.", time: now() },
  ]);
  const [step, setStep] = useState<Step>("email");
  const [input, setInput] = useState("");
  const [emailVal, setEmailVal] = useState("");
  const [showPwd, setShowPwd] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (step !== "loading" && step !== "done") {
      setTimeout(() => {
        if (inputRef.current?.getClientRects().length) inputRef.current.focus();
      }, 100);
    }
  }, [step]);

  function push(msg: Omit<ChatMsg, "id">) {
    setMessages((prev: ChatMsg[]) => [...prev, { ...msg, id: Date.now() + Math.random() }]);
  }

  function botSay(text: string, delay = 700): Promise<void> {
    return new Promise((res) =>
      setTimeout(() => {
        push({ from: "bot", text, time: now() });
        res();
      }, delay)
    );
  }

  async function send() {
    const val = input.trim();
    if (!val || step === "loading" || step === "done") return;
    setInput("");

    if (step === "email") {
      push({ from: "user", text: val, time: now() });
      setEmailVal(val);
      setStep("loading");
      await botSay("Got it ✅", 500);
      await botSay("Now enter your password 🔒", 400);
      setStep("password");
    } else if (step === "password") {
      push({ from: "user", text: "••••••••", time: now() });
      setStep("loading");
      await botSay("One moment…", 400);

      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/auth/login`,
          {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: emailVal, password: val }),
          }
        );

        if (res.ok) {
          const { token } = (await res.json()) as { token: string };
          document.cookie = `biladi_token=${token}; Path=/; SameSite=Lax; Secure; Max-Age=86400`;
          setStep("done");
          await botSay("Welcome back! ✈️ You're all set.", 300);
          await botSay(afterLoginPath() === "/account" ? "Opening your account…" : "Taking you back…", 400);
          setTimeout(() => window.location.assign(afterLoginPath()), 900);
        } else {
          const data = (await res.json()) as { error?: string };
          setStep("email");
          await botSay(
            `Hmm, that didn't work. ${data.error ?? "Please try again."} 😕`,
            300
          );
          await botSay("Forgot your password? Use “Forgot password?” in the form below to get a reset link by email.", 400);
          await botSay("What's your email address?", 500);
          setEmailVal("");
        }
      } catch {
        setStep("email");
        await botSay("Connection error. Please try again. 🌐", 300);
        await botSay("What's your email address?", 500);
        setEmailVal("");
      }
    }
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  const isDisabled = step === "loading" || step === "done";

  return (
    <>
      {/* Mobile full-screen WhatsApp layout */}
      <div className="wa-screen">
        {/* Header */}
        <div className="wa-header">
          <a href="/" className="wa-back" aria-label="Back">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path
                d="M15 18l-6-6 6-6"
                stroke="white"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </a>
          <div className="wa-avatar">✈️</div>
          <div className="wa-header-info">
            <div className="wa-contact-name">BILADI BOOKING</div>
            <div className="wa-contact-status">Online</div>
          </div>
          <div className="wa-header-icons">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="5" r="1.5" fill="white" />
              <circle cx="12" cy="12" r="1.5" fill="white" />
              <circle cx="12" cy="19" r="1.5" fill="white" />
            </svg>
          </div>
        </div>

        {/* Encrypted label */}
        <div className="wa-encrypted-label">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
            <rect x="3" y="11" width="18" height="11" rx="2" stroke="#8e8e8e" strokeWidth="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" stroke="#8e8e8e" strokeWidth="2" strokeLinecap="round" />
          </svg>
          Messages are end-to-end encrypted
        </div>
        <a href="/signup" style={{ display: "block", textAlign: "center", fontSize: 13, fontWeight: 600, color: "#075E54", padding: "6px 0", background: "#fff" }}>
          New here? Create an account to manage all your trips in one place →
        </a>

        {/* Messages */}
        <div className="wa-messages">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`wa-msg-row ${msg.from === "user" ? "wa-msg-row--out" : ""}`}
            >
              <div
                className={`wa-bubble ${
                  msg.from === "user" ? "wa-bubble--out" : "wa-bubble--in"
                }`}
              >
                <span className="wa-bubble-text">{msg.text}</span>
                <span className="wa-bubble-meta">
                  <span className="wa-bubble-time">{msg.time}</span>
                  {msg.from === "user" && (
                    <span className="wa-ticks">
                      <svg width="16" height="11" viewBox="0 0 16 11" fill="none">
                        <path d="M1 5.5L4.5 9L10 3" stroke="#101D35" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                        <path d="M5 5.5L8.5 9L14 3" stroke="#101D35" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                  )}
                </span>
              </div>
            </div>
          ))}

          {step === "loading" && (
            <div className="wa-msg-row">
              <div className="wa-bubble wa-bubble--in">
                <div className="wa-typing">
                  <span className="wa-dot" />
                  <span className="wa-dot" />
                  <span className="wa-dot" />
                </div>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input bar */}
        <div className="wa-input-bar">
          <div className="wa-input-pill">
            <input
              ref={inputRef}
              className="wa-input"
              type={step === "password" && !showPwd ? "password" : step === "email" ? "email" : "text"}
              placeholder={
                isDisabled
                  ? ""
                  : step === "password"
                  ? "Enter your password…"
                  : "Enter your email…"
              }
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKey}
              disabled={isDisabled}
              autoComplete={step === "password" ? "current-password" : "email"}
            />
            {step === "password" && (
              <button
                className="wa-eye"
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                aria-label={showPwd ? "Hide password" : "Show password"}
              >
                {showPwd ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" stroke="#8e8e8e" strokeWidth="2" strokeLinecap="round"/>
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" stroke="#8e8e8e" strokeWidth="2" strokeLinecap="round"/>
                    <line x1="1" y1="1" x2="23" y2="23" stroke="#8e8e8e" strokeWidth="2" strokeLinecap="round"/>
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke="#8e8e8e" strokeWidth="2"/>
                    <circle cx="12" cy="12" r="3" stroke="#8e8e8e" strokeWidth="2"/>
                  </svg>
                )}
              </button>
            )}
          </div>
          <button
            className="wa-send"
            type="button"
            onClick={send}
            disabled={isDisabled || !input.trim()}
            aria-label="Send"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path
                d="M22 2L11 13M22 2L15 22L11 13M22 2L2 9L11 13"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Conventional login form at every viewport */}
      <div className="wa-desktop-fallback">
        <div className="wa-desktop-card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="BILADI BOOKING" className="login-brand-logo" width="68" height="68" />
          <h1 className="login-title">Sign in</h1>
          <p className="login-intro">Welcome back to BILADI BOOKING.</p>
          <DesktopLoginForm />
          <p className="login-signup-prompt">
            New to BILADI BOOKING? <a href="/signup">Create an account</a>
          </p>
        </div>
      </div>
    </>
  );
}

/* Desktop form reused independently */
function DesktopLoginForm() {
  const [mode, setMode] = useState<"password" | "code">("password");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [needName, setNeedName] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const api = process.env.NEXT_PUBLIC_API_URL;

  function signedIn(token: string, expiresIn?: number) {
    document.cookie = `biladi_token=${token}; Path=/; SameSite=Lax; Secure; Max-Age=${expiresIn && expiresIn > 0 ? expiresIn : 86400}`;
    window.location.assign(afterLoginPath());
  }

  async function call(path: string, body: unknown) {
    const res = await fetch(`${api}${path}`, {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { res, data };
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      if (mode === "password") {
        const { res, data } = await call("/api/auth/login", { email, password: pass });
        if (res.ok) return signedIn(String(data.token), Number(data.expiresIn));
        setError(String(data.error ?? "Login failed"));
      } else if (!codeSent) {
        await sendCode();
      } else {
        const { res, data } = await call("/api/auth/customer/email-otp/verify", { email, code: code.trim(), ...(name.trim() ? { name } : {}) });
        if (res.ok) return signedIn(String(data.token), Number(data.expiresIn));
        if (data.needName) setNeedName(true);
        setError(String(data.error ?? "Sign-in failed"));
      }
    } catch {
      setError("Connection error. Please try again.");
    }
    setLoading(false);
  }

  async function sendCode() {
    setError("");
    setNotice("");
    const { res, data } = await call("/api/auth/customer/email-otp/request", { email });
    if (res.ok) {
      setCodeSent(true);
      setNeedName(Boolean(data.needName));
      setNotice(`We emailed a 6-digit code to ${email.trim()}. It is valid for 10 minutes.`);
    } else {
      setError(String(data.error ?? "We couldn't send the code."));
    }
  }

  function switchMode(next: "password" | "code") {
    setMode(next);
    setError("");
    setNotice("");
    setCodeSent(false);
    setCode("");
  }

  return (
    <form onSubmit={submit} className="login-form">
      {error && (
        <div style={{ background: "#FEE2E2", color: "#991B1B", padding: "10px 14px", borderRadius: 6, fontSize: 13 }}>
          {error}
        </div>
      )}
      {notice && !error && (
        <div style={{ background: "#ECFDF5", color: "#065F46", padding: "10px 14px", borderRadius: 6, fontSize: 13 }}>
          {notice}
        </div>
      )}
      <label className="login-field">Email address
        <input type="email" name="email" autoComplete="email" value={email} readOnly={mode === "code" && codeSent}
          onChange={(e) => setEmail(e.target.value)} required />
      </label>
      {mode === "password" ? (
        <>
          <label className="login-field">Password
            <PasswordInput value={pass} onChange={setPass} autoComplete="current-password" />
          </label>
      <a href={`/forgot-password${email ? `?email=${encodeURIComponent(email.trim())}` : ""}`} style={{ alignSelf: "flex-end", marginTop: -6, fontSize: 13, color: "#101D35", fontWeight: 600 }}>Forgot password?</a>
        </>
      ) : codeSent ? (
        <>
          <label className="login-field">6-digit code
            <input type="text" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6}
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} required autoFocus />
          </label>
          {needName && (
            <label className="login-field">Your name
              <input type="text" name="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
            </label>
          )}
          <button type="button" onClick={() => { setLoading(true); sendCode().catch(() => setError("Connection error. Please try again.")).finally(() => setLoading(false)); }}
            disabled={loading} style={{ alignSelf: "flex-end", marginTop: -6, fontSize: 13, color: "#101D35", fontWeight: 600, background: "none", border: 0, cursor: "pointer", padding: 0 }}>
            Send a new code
          </button>
        </>
      ) : null}
      <button type="submit" disabled={loading} className="login-submit">
        {loading ? "Please wait…" : mode === "password" ? "Sign In" : codeSent ? "Verify and sign in" : "Email me a code"}
      </button>
      <button type="button" onClick={() => switchMode(mode === "password" ? "code" : "password")}
        style={{ background: "none", border: 0, color: "#101D35", fontWeight: 600, fontSize: 14, cursor: "pointer", textDecoration: "underline" }}>
        {mode === "password" ? "Sign in with a code sent to my email" : "Sign in with my password instead"}
      </button>
    </form>
  );
}
