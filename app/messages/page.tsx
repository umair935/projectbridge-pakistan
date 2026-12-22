"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { timeAgo } from "@/lib/constants";
import { Alert, Avatar, Container, RequireAuth, RoleChip } from "@/components/ui";

function Inbox() {
  const store = useStore();
  const { user, getUser, db } = store;
  const router = useRouter();
  const [selected, setSelected] = useState<string | null>(null);
  const [draftTo, setDraftTo] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const conversations = user ? store.conversationsOf(user.id) : [];

  // ?c=<conversation> or ?to=<user>
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const c = params.get("c");
    const to = params.get("to");
    if (c) setSelected(c);
    else if (to && user && to !== user.id) {
      const existing = db.conversations.find((x) => x.participantIds.includes(user.id) && x.participantIds.includes(to));
      if (existing) setSelected(existing.id);
      else setDraftTo(to);
    } else if (window.innerWidth >= 768 && conversations[0]) {
      setSelected(conversations[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const convo = conversations.find((c) => c.id === selected);
  const otherId = convo ? convo.participantIds.find((p) => p !== user?.id) : draftTo;
  const other = getUser(otherId ?? undefined);

  useEffect(() => {
    if (convo) store.markConversationRead(convo.id);
    endRef.current?.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [convo?.id, convo?.messages.length]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return conversations.filter((c) => {
      if (!term) return true;
      const o = getUser(c.participantIds.find((p) => p !== user?.id));
      return `${o?.name ?? ""} ${c.messages.map((m) => m.text).join(" ")}`.toLowerCase().includes(term);
    });
  }, [conversations, q, getUser, user]);

  if (!user) return null;
  const showThread = !!(convo || draftTo);

  return (
    <Container className="py-8 sm:py-10">
      <div className="card overflow-hidden grid grid-cols-1 md:grid-cols-[320px_1fr] h-[calc(100vh-9rem)] min-h-[520px]">
        {/* list */}
        <aside className={`border-r border-[#ece8dc] flex flex-col min-h-0 ${showThread ? "hidden md:flex" : "flex"}`}>
          <div className="p-4 border-b border-[#ece8dc]">
            <h1 className="text-xl font-bold">Messages</h1>
            <input className="input mt-3 !py-2" placeholder="Search conversations" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <ul className="flex-1 overflow-y-auto">
            {filtered.length === 0 && (
              <li className="p-6 text-sm text-[#5f6a63]">
                No conversations yet. Open someone&apos;s profile and press <b>Message</b> to start one.
              </li>
            )}
            {filtered.map((c) => {
              const o = getUser(c.participantIds.find((p) => p !== user.id));
              const last = c.messages[c.messages.length - 1];
              const unread = !!last && last.authorId !== user.id && last.createdAt > (c.lastReadAt[user.id] ?? "");
              return (
                <li key={c.id}>
                  <button
                    onClick={() => {
                      setSelected(c.id);
                      setDraftTo(null);
                      router.replace(`/messages?c=${c.id}`);
                    }}
                    className={`w-full text-left px-4 py-3 flex gap-3 border-b border-[#f1eee5] ${selected === c.id ? "bg-brand-50" : "hover:bg-[#faf9f5]"}`}
                  >
                    <Avatar user={o} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className={`truncate text-sm ${unread ? "font-bold" : "font-semibold"}`}>{o?.name}</span>
                        <span className="text-[11px] text-[#636e67] shrink-0">{last ? timeAgo(last.createdAt) : ""}</span>
                      </span>
                      <span className={`block truncate text-xs ${unread ? "text-ink font-medium" : "text-[#5f6a63]"}`}>
                        {last ? `${last.authorId === user.id ? "You: " : ""}${last.text}` : "No messages yet"}
                      </span>
                    </span>
                    {unread && <span className="mt-1.5 h-2 w-2 rounded-full bg-brand-600 shrink-0" aria-label="Unread" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* thread */}
        <section className={`flex-col min-h-0 ${showThread ? "flex" : "hidden md:flex"}`}>
          {other ? (
            <>
              <header className="flex items-center gap-3 px-4 sm:px-5 h-16 border-b border-[#ece8dc]">
                <button className="md:hidden btn btn-ghost btn-sm !px-2" onClick={() => { setSelected(null); setDraftTo(null); }} aria-label="Back to conversations">←</button>
                <Avatar user={other} size={36} />
                <div className="min-w-0 flex-1">
                  <Link href={`/u/${other.id}`} className="font-semibold hover:text-brand-700 truncate block">{other.name}</Link>
                  <p className="text-xs text-[#5f6a63] truncate">{other.university ?? other.industry ?? ""}</p>
                </div>
                <RoleChip role={other.role} />
              </header>
              <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-3 bg-[#fcfbf8]">
                {!convo && <p className="text-center text-sm text-[#5f6a63] py-8">Say hello to {other.name}. Keep it short and specific.</p>}
                {convo?.messages.map((m, i) => {
                  const mine = m.authorId === user.id;
                  const prev = convo.messages[i - 1];
                  const showTime = !prev || new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() > 60 * 60 * 1000;
                  return (
                    <div key={m.id}>
                      {showTime && <p className="text-center text-[11px] text-[#636e67] my-3">{new Date(m.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</p>}
                      <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                        <p className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${mine ? "bg-brand-600 text-white rounded-br-md" : "bg-white border border-[#ece8dc] rounded-bl-md"}`}>{m.text}</p>
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>
              <form
                className="p-3 border-t border-[#ece8dc] flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const r = store.sendDirectMessage(other.id, text);
                  if (!r.ok) return setError(r.error);
                  setError("");
                  setText("");
                  if (r.id) {
                    setSelected(r.id);
                    setDraftTo(null);
                    router.replace(`/messages?c=${r.id}`);
                  }
                }}
              >
                <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder={`Message ${other.name}`} aria-label="Message" />
                <button className="btn btn-primary" disabled={!text.trim()}>Send</button>
              </form>
              {error && <div className="px-3 pb-3"><Alert>{error}</Alert></div>}
            </>
          ) : (
            <div className="flex-1 grid place-items-center text-center p-8">
              <div>
                <p className="font-display text-lg font-semibold">Select a conversation</p>
                <p className="text-sm text-[#5f6a63] mt-1">Or open a profile and press Message.</p>
              </div>
            </div>
          )}
        </section>
      </div>
    </Container>
  );
}

export default function MessagesPage() {
  return (
    <RequireAuth>
      <Inbox />
    </RequireAuth>
  );
}
