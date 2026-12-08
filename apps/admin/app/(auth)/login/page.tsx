"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail]   = useState("");
  const [pass, setPass]     = useState("");
  const [useCode, setUseCode] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode]     = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError]   = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("ready")) setReady(true);
  }, []);

  async function requestCode() {
    setError("");
    setNotice("");
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/auth/email-otp/request`, {
      method: "POST", credentials: "include",
      headers: { "Content-Type": "application/json", "x-tenant-slug": "biladi" },
      body: JSON.stringify({ email }),
    });
    const data = await res.json().catch(() => ({})) as { error?: string; message?: string };
    if (!res.ok) { setError(data.message ?? data.error ?? "Couldn't send the code"); return; }
    setCodeSent(true);
    setNotice(`If ${email.trim()} has admin access, a 6-digit code is on its way. It is valid for 10 minutes.`);
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      if (useCode && !codeSent) { await requestCode(); return; }
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/auth/login`, {
        method:      "POST",
        credentials: "include",
        headers:     { "Content-Type": "application/json", "x-tenant-slug": "biladi" },
        body:        JSON.stringify(useCode ? { email, otp: code.trim() } : { email, password: pass }),
      });

      if (res.ok) {
        const { token, role } = await res.json() as { token: string; role?: string };
        if (!["SUPER_ADMIN", "TENANT_ADMIN", "STAFF"].includes(role ?? "")) {
          setError("This login doesn't have admin access. Agencies sign in at the agent portal.");
          return;
        }
        document.cookie = `biladi_admin_token=${token}; Path=/; SameSite=Lax; Secure`;
        router.push("/dashboard");
      } else {
        const data = await res.json().catch(() => ({})) as { error?: string; message?: string };
        setError(data.message ?? data.error ?? "Login failed");
      }
    } catch (err) {
      setError("Network error — check API URL and CORS settings");
      console.error("[login]", err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{
      minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center",
      background: "#0f172a",
    }}>
      <div style={{
        background: "#1e293b", borderRadius: 12, padding: "40px 48px",
        border: "1px solid #334155", width: "100%", maxWidth: 420,
      }}>
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="BILADI LINKS Company" height={36} style={{ display: "inline-block" }} />
          <div style={{ fontSize: 13, color: "#64748b", marginTop: 8 }}>Admin panel</div>
        </div>

        {ready && !error && (
          <div style={{ background: "rgba(34,197,94,.12)", color: "#86efac", padding: "10px 14px", borderRadius: 6, marginBottom: 20, fontSize: 14 }}>
            Password saved — sign in with your email and new password.
          </div>
        )}
        {notice && !error && (
          <div style={{ background: "rgba(34,197,94,.12)", color: "#86efac", padding: "10px 14px", borderRadius: 6, marginBottom: 20, fontSize: 14 }}>
            {notice}
          </div>
        )}
        {error && (
          <div style={{
            background: "#450a0a", color: "#fca5a5", padding: "10px 14px",
            borderRadius: 6, marginBottom: 20, fontSize: 14,
          }}>
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <input
            type="email" placeholder="Admin email" value={email} readOnly={useCode && codeSent}
            onChange={(e) => setEmail(e.target.value)} required
            style={inputStyle}
          />
          {!useCode ? (
            <input
              type="password" placeholder="Password" value={pass}
              onChange={(e) => setPass(e.target.value)} required
              style={inputStyle}
            />
          ) : codeSent ? (
            <input
              type="text" placeholder="6-digit code" value={code} inputMode="numeric" autoComplete="one-time-code"
              maxLength={6} pattern="[0-9]{6}" autoFocus required
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              style={inputStyle}
            />
          ) : null}
          <button
            type="submit" disabled={loading}
            style={{
              background: "#101D35", color: "white",
              border: "none", borderRadius: 8, padding: "13px",
              fontWeight: 700, fontSize: 15, cursor: "pointer",
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? "Please wait…" : !useCode ? "Sign In" : codeSent ? "Verify and sign in" : "Email me a code"}
          </button>
          {useCode && codeSent && (
            <button type="button" disabled={loading} onClick={() => { setLoading(true); requestCode().catch(() => setError("Network error")).finally(() => setLoading(false)); }}
              style={{ background: "none", border: 0, color: "#93c5fd", fontSize: 13, cursor: "pointer" }}>
              Send a new code
            </button>
          )}
          <button type="button" onClick={() => { setUseCode(!useCode); setCodeSent(false); setCode(""); setError(""); setNotice(""); }}
            style={{ background: "none", border: 0, color: "#93c5fd", fontSize: 13, cursor: "pointer", textDecoration: "underline" }}>
            {useCode ? "Sign in with password instead" : "Sign in with a code sent to my email"}
          </button>
          <a href={`/forgot-password${email ? `?email=${encodeURIComponent(email.trim())}` : ""}`} style={{ color: "#93c5fd", fontSize: 13, textAlign: "center" }}>Forgot password?</a>
        </form>
      </div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  padding: "12px 14px",
  border: "1.5px solid #334155",
  borderRadius: 8, fontSize: 15,
  width: "100%", boxSizing: "border-box",
  background: "#0f172a", color: "#e2e8f0",
};
