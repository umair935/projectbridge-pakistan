"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "@/lib/store";

type Result = { id: string; group: string; title: string; sub: string; href: string };

const QUICK_LINKS: Result[] = [
  { id: "q-challenges", group: "Go to", title: "Industry challenges", sub: "Real problems from companies", href: "/challenges" },
  { id: "q-ideas", group: "Go to", title: "Idea Hub", sub: "Project ideas from faculty and students", href: "/ideas" },
  { id: "q-teams", group: "Go to", title: "Teams", sub: "Find or start a project team", href: "/teams" },
  { id: "q-market", group: "Go to", title: "Marketplace", sub: "Completed projects to license or buy", href: "/marketplace" },
  { id: "q-insights", group: "Go to", title: "Insights", sub: "University rankings and platform stats", href: "/insights" },
];

/** Opens a global search with Ctrl/⌘+K or the "pb-open-search" event. */
export default function CommandPalette() {
  const { db, user } = useStore();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "/" && !open && !(e.target as HTMLElement)?.closest?.("input, textarea, select, [contenteditable]")) {
        e.preventDefault();
        setOpen(true);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pb-open-search", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pb-open-search", onOpen);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setQ("");
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 10);
      document.documentElement.style.overflow = "hidden";
    } else {
      document.documentElement.style.overflow = "";
    }
  }, [open]);

  const results = useMemo<Result[]>(() => {
    const term = q.trim().toLowerCase();
    if (!term) {
      const mine: Result[] = user
        ? [
            { id: "m-dash", group: "You", title: "Dashboard", sub: "Your teams, requests and deadlines", href: "/dashboard" },
            { id: "m-msg", group: "You", title: "Messages", sub: "Direct conversations", href: "/messages" },
            { id: "m-saved", group: "You", title: "Saved", sub: "Challenges, ideas and projects you saved", href: "/saved" },
          ]
        : [];
      return [...mine, ...QUICK_LINKS];
    }
    const has = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(" ").toLowerCase().includes(term);
    const out: Result[] = [];
    db.challenges
      .filter((c) => !c.hidden && has(c.title, c.category, ...c.technologies))
      .slice(0, 5)
      .forEach((c) => out.push({ id: c.id, group: "Challenges", title: c.title, sub: `${db.users.find((u) => u.id === c.companyId)?.name ?? ""} · ${c.category}`, href: `/challenges/${c.id}` }));
    db.ideas
      .filter((i) => !i.hidden && has(i.title, i.category, ...i.skills))
      .slice(0, 4)
      .forEach((i) => out.push({ id: i.id, group: "Ideas", title: i.title, sub: `${i.category} · ${i.complexity}`, href: `/ideas/${i.id}` }));
    db.projects
      .filter((p) => p.listing?.published && has(p.title, p.summary, p.listing.tagline))
      .slice(0, 4)
      .forEach((p) => out.push({ id: p.id, group: "Marketplace", title: p.title, sub: p.listing?.tagline ?? "", href: `/marketplace/${p.id}` }));
    db.teams
      .filter((t) => has(t.name, t.projectTitle, t.category))
      .slice(0, 4)
      .forEach((t) => out.push({ id: t.id, group: "Teams", title: t.name, sub: t.projectTitle, href: `/teams/${t.id}` }));
    db.users
      .filter((u) => u.role !== "admin" && !u.suspended && has(u.name, u.university, u.industry, ...u.skills, ...(u.researchInterests ?? [])))
      .slice(0, 6)
      .forEach((u) =>
        out.push({
          id: u.id,
          group: "People",
          title: u.name,
          sub: { student: "Student", faculty: "Supervisor", company: "Company", university: "University", admin: "Admin" }[u.role] + (u.university && u.role !== "university" ? ` · ${u.university}` : u.industry ? ` · ${u.industry}` : ""),
          href: `/u/${u.id}`,
        }),
      );
    QUICK_LINKS.filter((l) => has(l.title, l.sub)).forEach((l) => out.push(l));
    return out;
  }, [q, db, user]);

  useEffect(() => setActive(0), [q]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!open) return null;

  const go = (r?: Result) => {
    if (!r) return;
    setOpen(false);
    router.push(r.href);
  };

  let lastGroup = "";
  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Search">
      <div className="absolute inset-0 bg-black/35 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
      <div className="relative w-full max-w-xl card shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 border-b border-[#ece8dc]">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#636e67" strokeWidth="2" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
              else if (e.key === "Enter") { e.preventDefault(); go(results[active]); }
              else if (e.key === "Escape") setOpen(false);
            }}
            placeholder="Search challenges, ideas, teams, people…"
            className="flex-1 h-14 bg-transparent outline-none text-[15px]"
            aria-label="Search"
            aria-controls="palette-results"
            aria-activedescendant={results[active] ? `pr-${results[active].id}` : undefined}
          />
          <span className="kbd">Esc</span>
        </div>
        <ul ref={listRef} id="palette-results" role="listbox" className="max-h-[52vh] overflow-y-auto py-2">
          {results.length === 0 && <li className="px-4 py-10 text-center text-sm text-[#5f6a63]">No results for “{q}”.</li>}
          {results.map((r, i) => {
            const header = r.group !== lastGroup ? r.group : null;
            lastGroup = r.group;
            return (
              <li key={`${r.group}-${r.id}`}>
                {header && <p className="px-4 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#636e67]">{header}</p>}
                <button
                  id={`pr-${r.id}`}
                  role="option"
                  aria-selected={i === active}
                  data-index={i}
                  onMouseMove={() => setActive(i)}
                  onClick={() => go(r)}
                  className={`w-full text-left px-4 py-2.5 flex items-center gap-3 ${i === active ? "bg-brand-50" : ""}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm font-medium truncate ${i === active ? "text-brand-800" : ""}`}>{r.title}</span>
                    <span className="block text-xs text-[#5f6a63] truncate">{r.sub}</span>
                  </span>
                  {i === active && <span className="kbd">↵</span>}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center gap-4 px-4 py-2.5 border-t border-[#ece8dc] text-[11px] text-[#636e67]">
          <span><span className="kbd">↑</span> <span className="kbd">↓</span> to move</span>
          <span><span className="kbd">↵</span> to open</span>
          <span className="ml-auto"><span className="kbd">Ctrl</span> <span className="kbd">K</span> anytime</span>
        </div>
      </div>
    </div>
  );
}

export function openSearch() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("pb-open-search"));
}
