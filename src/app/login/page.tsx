"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import styles from "../page.module.css";

const DEMO_USERS = [
  { email: "ops@datastraw.in",  password: "demo1234", name: "Ops Manager", role: "Operations Manager" },
  { email: "lead@datastraw.in", password: "demo1234", name: "Pod Lead",    role: "Pod Lead"           },
  { email: "demo@datastraw.in", password: "demo1234", name: "Reviewer",    role: "Reviewer"           },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [error, setError]       = useState("");
  const [loading, setLoading]   = useState(false);

  function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setTimeout(() => {
      const user = DEMO_USERS.find(
        (u) => u.email === email.trim().toLowerCase() && u.password === password,
      );
      if (user) {
        sessionStorage.setItem("duty-board-user", JSON.stringify(user));
        router.push("/");
      } else {
        setError("Invalid email or password. Use a demo account below.");
        setLoading(false);
      }
    }, 400);
  }

  function loginAs(user: (typeof DEMO_USERS)[0]) {
    sessionStorage.setItem("duty-board-user", JSON.stringify(user));
    router.push("/");
  }

  return (
    <div
      className={styles.appShell}
      style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}
    >
      <div style={{ width: "100%", maxWidth: 420, padding: "0 16px" }}>
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div
            style={{
              fontFamily: "var(--font-display),'Trebuchet MS',sans-serif",
              fontSize: 28, fontWeight: 750, color: "var(--rail)",
              letterSpacing: "-0.03em", marginBottom: 6,
            }}
          >
            Duty Board
          </div>
          <p style={{ margin: 0, color: "#52666a", fontSize: 13 }}>
            Smart Roster Management System
          </p>
        </div>

        <div style={{ border: "1px solid #aebbb7", background: "var(--tile)", padding: 28 }}>
          <p style={{ margin: "0 0 20px", fontSize: 12, fontWeight: 700, color: "#52666a", letterSpacing: "0.04em" }}>
            SIGN IN
          </p>
          <form onSubmit={handleLogin} style={{ display: "grid", gap: 14 }}>
            <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 700 }}>
              Email
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="ops@datastraw.in"
                style={{ height: 38, border: "1px solid #9fada9", padding: "0 10px", background: "#fff", color: "var(--ink)", font: "inherit", fontSize: 13 }}
              />
            </label>
            <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 700 }}>
              Password
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                style={{ height: 38, border: "1px solid #9fada9", padding: "0 10px", background: "#fff", color: "var(--ink)", font: "inherit", fontSize: 13 }}
              />
            </label>
            {error && (
              <p style={{ margin: 0, color: "var(--gap)", fontSize: 12, borderLeft: "3px solid var(--gap)", paddingLeft: 8 }}>
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              style={{
                height: 40, background: "var(--rail)", color: "#fff", border: 0,
                font: "700 13px var(--font-interface),'Segoe UI',sans-serif",
                cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1,
              }}
            >
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </div>

        <div style={{ border: "1px solid #aebbb7", borderTop: 0, background: "var(--board)", padding: 20 }}>
          <p style={{ margin: "0 0 12px", fontSize: 11, fontWeight: 700, color: "#52666a", letterSpacing: "0.04em" }}>
            DEMO ACCOUNTS — click to sign in instantly
          </p>
          <div style={{ display: "grid", gap: 8 }}>
            {DEMO_USERS.map((user) => (
              <button
                key={user.email}
                type="button"
                onClick={() => loginAs(user)}
                style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  padding: "10px 12px", border: "1px solid #c3cecb", background: "var(--tile)",
                  cursor: "pointer", textAlign: "left",
                }}
              >
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "var(--ink)" }}>{user.name}</div>
                  <div style={{ fontSize: 11, color: "#52666a" }}>{user.email}</div>
                </div>
                <span style={{ fontSize: 11, fontWeight: 700, color: "var(--rail)", border: "1px solid var(--rail)", padding: "2px 8px" }}>
                  {user.role}
                </span>
              </button>
            ))}
          </div>
          <p style={{ margin: "12px 0 0", fontSize: 11, color: "#52666a" }}>
            All demo accounts use password: <strong>demo1234</strong>
          </p>
        </div>

        <p style={{ textAlign: "center", fontSize: 11, color: "#7a8f93", marginTop: 16 }}>
          Datastraw Tech Internship Assignment · Urmila Kshirsagar
        </p>
      </div>
    </div>
  );
}
