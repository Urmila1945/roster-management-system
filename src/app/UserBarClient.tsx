"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./page.module.css";

export default function UserBarClient() {
  const router = useRouter();
  const [user, setUser] = useState<{ name: string; role: string } | null>(null);

  useEffect(() => {
    const raw = sessionStorage.getItem("duty-board-user");
    if (raw) setUser(JSON.parse(raw));
  }, []);

  function signOut() {
    sessionStorage.removeItem("duty-board-user");
    router.push("/login");
  }

  if (!user) return null;
  return (
    <div className={styles.railStatus} style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <span>{user.name} · {user.role}</span>
      <button
        type="button"
        onClick={signOut}
        style={{
          height: 28, padding: "0 10px", border: "1px solid rgba(255,255,255,0.3)",
          background: "transparent", color: "#fff",
          font: "700 11px var(--font-interface),'Segoe UI',sans-serif", cursor: "pointer",
        }}
      >
        Sign out
      </button>
    </div>
  );
}
