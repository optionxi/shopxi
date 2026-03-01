// app/dashboard/page.tsx
// No manual redirect needed here — middleware handles unauthenticated access.
"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import ThemeToggle from "@/components/ThemeToggle";

interface Note {
  id: string;
  content: string;
  created_at: string;
}

export default function Dashboard() {
  const { user, supabase, signOut, loading } = useAuth();
  const [notes, setNotes] = useState<Note[]>([]);
  const [noteText, setNoteText] = useState("");
  const [dbStatus, setDbStatus] = useState<"idle" | "loading" | "ok" | "error">("idle");
  const [tab, setTab] = useState<"overview" | "notes" | "debug">("overview");

  useEffect(() => {
    if (!supabase || !user) return;
    upsertProfile();
    fetchNotes();
  }, [supabase, user]);

  const upsertProfile = async () => {
    if (!supabase || !user) return;
    setDbStatus("loading");
    try {
      const { error } = await supabase.from("profiles").upsert({
        id: user.uid,
        display_name: user.displayName,
        email: user.email,
        avatar_url: user.photoURL,
      });
      if (error) throw error;
      setDbStatus("ok");
    } catch (e) {
      // console.error(e);
      console.error(JSON.stringify(e), (e as any)?.message, (e as any)?.code, (e as any)?.details, (e as any)?.hint);
      setDbStatus("error");
    }
  };

  const fetchNotes = async () => {
    if (!supabase) return;
    const { data } = await supabase.from("notes").select("*").order("created_at", { ascending: false });
    if (data) setNotes(data);
  };

  const addNote = async () => {
    if (!supabase || !noteText.trim() || !user) return;
    const { data } = await supabase.from("notes").insert({ content: noteText, user_id: user.uid }).select().single();
    if (data) { setNotes([data, ...notes]); setNoteText(""); }
  };

  const deleteNote = async (id: string) => {
    if (!supabase) return;
    await supabase.from("notes").delete().eq("id", id);
    setNotes(notes.filter((n) => n.id !== id));
  };

  // Middleware handles the real guard. This just prevents a flash.
  if (loading || !user) return <FullScreenLoader />;

  const stats = [
    { label: "Notes", value: notes.length, icon: "📝" },
    { label: "Provider", value: "Google", icon: "🔐" },
    { label: "RLS", value: dbStatus === "ok" ? "Active" : dbStatus === "error" ? "Error" : "…", icon: "🛡️" },
    { label: "Auth", value: "Firebase", icon: "🔥" },
  ];

  return (
    <div className="min-h-screen" style={{ background: "rgb(var(--bg))" }}>
      {/* Sidebar */}
      <aside
        className="fixed left-0 top-0 h-full w-56 flex flex-col py-5 px-3 z-20"
        style={{ background: "rgb(var(--surface))", borderRight: "1px solid rgb(var(--border))" }}
      >
        <div className="flex items-center gap-2.5 px-2 mb-8">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: "rgb(var(--accent))" }}>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M7 1L13 4V10L7 13L1 10V4L7 1Z" fill="white" /></svg>
          </div>
          <span className="font-semibold text-sm" style={{ color: "rgb(var(--text))" }}>Acme</span>
        </div>

        <nav className="flex-1 space-y-0.5">
          {[
            { id: "overview", label: "Overview", icon: "⊞" },
            { id: "notes",    label: "Notes",    icon: "≡" },
            { id: "debug",    label: "Auth Debug", icon: "◎" },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id as any)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors text-left"
              style={{
                background: tab === item.id ? "rgb(var(--accent-subtle))" : "transparent",
                color: tab === item.id ? "rgb(var(--accent))" : "rgb(var(--text-muted))",
                fontWeight: tab === item.id ? 500 : 400,
              }}
            >
              <span className="text-base leading-none">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2.5 px-2 pt-4" style={{ borderTop: "1px solid rgb(var(--border))" }}>
          {user.photoURL && (
            <img src={user.photoURL} alt={user.displayName || "User"} className="w-7 h-7 rounded-full shrink-0" />
          )}
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium truncate" style={{ color: "rgb(var(--text))" }}>{user.displayName}</p>
            <p className="text-xs truncate" style={{ color: "rgb(var(--text-muted))" }}>{user.email}</p>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="ml-56">
        <header
          className="flex items-center justify-between px-6 py-4 sticky top-0 z-10"
          style={{
            background: "rgb(var(--bg) / 0.8)",
            backdropFilter: "blur(12px)",
            borderBottom: "1px solid rgb(var(--border))",
          }}
        >
          <h1 className="text-sm font-semibold capitalize" style={{ color: "rgb(var(--text))" }}>
            {tab === "debug" ? "Auth Debug" : tab}
          </h1>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              onClick={signOut}
              className="text-xs px-3 py-1.5 rounded-lg transition-colors"
              style={{ background: "rgb(var(--surface-2))", border: "1px solid rgb(var(--border))", color: "rgb(var(--text-muted))" }}
            >
              Sign out
            </button>
          </div>
        </header>

        <main className="p-6 max-w-4xl">
          {tab === "overview" && (
            <div className="space-y-6 animate-fade-up">
              {/* Profile card */}
              <div
                className="rounded-2xl p-6 flex items-center gap-4"
                style={{ background: "rgb(var(--surface))", border: "1px solid rgb(var(--border))" }}
              >
                {user.photoURL && (
                  <img src={user.photoURL} alt="Profile" className="w-14 h-14 rounded-2xl" />
                )}
                <div>
                  <p className="text-xs mb-0.5" style={{ color: "rgb(var(--text-muted))" }}>Welcome back</p>
                  <h2 className="text-lg font-semibold" style={{ color: "rgb(var(--text))" }}>{user.displayName}</h2>
                  <p className="text-sm" style={{ color: "rgb(var(--text-muted))" }}>{user.email}</p>
                </div>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-4 gap-3">
                {stats.map((s) => (
                  <div key={s.label} className="rounded-xl p-4" style={{ background: "rgb(var(--surface))", border: "1px solid rgb(var(--border))" }}>
                    <div className="text-xl mb-2">{s.icon}</div>
                    <div className="text-lg font-semibold" style={{ color: "rgb(var(--text))" }}>{s.value}</div>
                    <div className="text-xs" style={{ color: "rgb(var(--text-muted))" }}>{s.label}</div>
                  </div>
                ))}
              </div>

              {/* RLS status */}
              <div
                className="rounded-xl p-4 flex items-center gap-3"
                style={{
                  background: dbStatus === "ok" ? "rgb(var(--accent-subtle))" : "rgb(var(--surface))",
                  border: `1px solid ${dbStatus === "ok" ? "rgb(var(--accent))" : "rgb(var(--border))"}`,
                }}
              >
                <div className="w-2 h-2 rounded-full" style={{ background: dbStatus === "ok" ? "#22c55e" : dbStatus === "error" ? "#ef4444" : "#f59e0b" }} />
                <div>
                  <p className="text-sm font-medium" style={{ color: "rgb(var(--text))" }}>
                    Supabase RLS {dbStatus === "ok" ? "Active & Verified" : dbStatus === "error" ? "Error — check SQL schema" : "Connecting…"}
                  </p>
                  <p className="text-xs" style={{ color: "rgb(var(--text-muted))" }}>
                    {dbStatus === "ok" ? `Profile synced · uid: ${user.uid.slice(0, 16)}…` : "Run supabase-migration.sql first"}
                  </p>
                </div>
              </div>

              {/* Middleware badge */}
              <div
                className="rounded-xl p-4 flex items-center gap-3"
                style={{ background: "rgb(var(--surface))", border: "1px solid rgb(var(--border))" }}
              >
                <div className="w-2 h-2 rounded-full" style={{ background: "#22c55e" }} />
                <div>
                  <p className="text-sm font-medium" style={{ color: "rgb(var(--text))" }}>Middleware guard active</p>
                  <p className="text-xs" style={{ color: "rgb(var(--text-muted))" }}>
                    Route protected server-side via httpOnly cookie + Edge JWT verification
                  </p>
                </div>
              </div>
            </div>
          )}

          {tab === "notes" && (
            <div className="space-y-4 animate-fade-up">
              <div
                className="rounded-xl p-4 flex gap-3"
                style={{ background: "rgb(var(--surface))", border: "1px solid rgb(var(--border))" }}
              >
                <input
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addNote()}
                  placeholder="Add a note… (Enter to save)"
                  className="flex-1 bg-transparent text-sm outline-none"
                  style={{ color: "rgb(var(--text))" }}
                />
                <button
                  onClick={addNote}
                  className="text-xs px-3 py-1.5 rounded-lg font-medium"
                  style={{ background: "rgb(var(--accent))", color: "white" }}
                >
                  Add
                </button>
              </div>

              {notes.length === 0 && (
                <p className="text-sm text-center py-8" style={{ color: "rgb(var(--text-muted))" }}>
                  No notes yet. RLS ensures only you can see yours.
                </p>
              )}

              {notes.map((note) => (
                <div
                  key={note.id}
                  className="rounded-xl p-4 flex items-start justify-between gap-3"
                  style={{ background: "rgb(var(--surface))", border: "1px solid rgb(var(--border))" }}
                >
                  <p className="text-sm flex-1" style={{ color: "rgb(var(--text))" }}>{note.content}</p>
                  <button
                    onClick={() => deleteNote(note.id)}
                    className="text-xs px-2 py-1 rounded-lg"
                    style={{ color: "rgb(var(--text-muted))", background: "rgb(var(--surface-2))" }}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          {tab === "debug" && <TokenDebug user={user} />}
        </main>
      </div>
    </div>
  );
}

function TokenDebug({ user }: { user: any }) {
  const [token, setToken] = useState("");
  useEffect(() => { user.getIdToken().then(setToken); }, [user]);

  const rows = [
    { key: "Firebase UID", val: user.uid },
    { key: "Email", val: user.email },
    { key: "Display Name", val: user.displayName },
    { key: "Provider", val: user.providerData?.[0]?.providerId },
    { key: "Created", val: new Date(parseInt(user.metadata.createdAt)).toLocaleDateString() },
    { key: "Cookie", val: "sb-token (httpOnly — not visible to JS)" },
    { key: "Middleware", val: "Verifies sb-token on every request (Edge)" },
  ];

  return (
    <div className="rounded-xl overflow-hidden animate-fade-up" style={{ border: "1px solid rgb(var(--border))" }}>
      <div className="px-4 py-3" style={{ background: "rgb(var(--surface-2))", borderBottom: "1px solid rgb(var(--border))" }}>
        <p className="text-xs font-medium font-mono" style={{ color: "rgb(var(--text-muted))" }}>Firebase Auth State + Session</p>
      </div>
      <div style={{ background: "rgb(var(--surface))" }}>
        {rows.map((r) => (
          <div key={r.key} className="flex px-4 py-2.5 text-xs gap-4" style={{ borderBottom: "1px solid rgb(var(--border))" }}>
            <span className="w-36 shrink-0 font-mono" style={{ color: "rgb(var(--text-muted))" }}>{r.key}</span>
            <span className="font-mono" style={{ color: "rgb(var(--text))" }}>{r.val}</span>
          </div>
        ))}
        <div className="px-4 py-3">
          <p className="text-xs font-mono mb-1.5" style={{ color: "rgb(var(--text-muted))" }}>Firebase ID Token (first 80 chars)</p>
          <p className="text-xs font-mono break-all" style={{ color: "rgb(var(--accent))" }}>{token.slice(0, 80)}…</p>
        </div>
      </div>
    </div>
  );
}

function FullScreenLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "rgb(var(--bg))" }}>
      <svg className="animate-spin" width="20" height="20" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" stroke="rgb(var(--accent))" strokeWidth="3" strokeLinecap="round" strokeDasharray="31.4 31.4" />
      </svg>
    </div>
  );
}