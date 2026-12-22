"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { CATEGORIES } from "@/lib/constants";
import { Avatar, Container, EmptyState, PageHeader } from "@/components/ui";

export default function TeamsPage() {
  const { db, user, getUser, getChallenge } = useStore();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [recruitingOnly, setRecruitingOnly] = useState(true);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return db.teams.filter((t) => {
      if (recruitingOnly && (!t.recruiting || t.members.length >= t.maxSize)) return false;
      if (category && t.category !== category) return false;
      if (!term) return true;
      return [t.name, t.projectTitle, t.description, ...t.openRoles].join(" ").toLowerCase().includes(term);
    });
  }, [db.teams, q, category, recruitingOnly]);

  return (
    <Container className="py-12">
      <PageHeader
        title="Project teams"
        subtitle="Find a team that needs your skills, or start your own and recruit from any university in Pakistan."
        action={user?.role === "student" ? <Link href="/teams/new" className="btn btn-primary">+ Create a team</Link> : undefined}
      />

      <div className="card p-4 mb-6 grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_auto] items-center">
        <input className="input" placeholder="Search teams, projects or roles…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="select md:w-48" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm whitespace-nowrap">
          <input type="checkbox" className="h-4 w-4 accent-[#157049]" checked={recruitingOnly} onChange={(e) => setRecruitingOnly(e.target.checked)} />
          Recruiting only
        </label>
      </div>

      <h2 className="sr-only">Teams</h2>
      {list.length === 0 ? (
        <EmptyState title="No teams found" text="Try different filters, or create your own team." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {list.map((t) => {
            const members = t.members.map((m) => getUser(m.userId)).filter((u): u is NonNullable<typeof u> => !!u);
            const unis = new Set(members.map((m) => m.university));
            const ch = getChallenge(t.challengeId);
            const sup = getUser(t.supervisorId);
            return (
              <Link key={t.id} href={`/teams/${t.id}`} className="card p-5 flex flex-col gap-3 hover:border-brand-500 transition">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold">{t.name}</h3>
                    <p className="text-sm text-[#5d6a62]">{t.projectTitle}</p>
                  </div>
                  <span className="chip">{t.category}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {unis.size > 1 && <span className="chip chip-blue">Cross-university</span>}
                  {ch && <span className="chip chip-saffron">Industry: {getUser(ch.companyId)?.name}</span>}
                  {sup && <span className="chip chip-brand">Supervised</span>}
                </div>
                {t.openRoles.length > 0 && t.recruiting && (
                  <p className="text-sm">
                    <span className="text-[#5f6a63]">Looking for: </span>
                    <span className="font-medium">{t.openRoles.join(", ")}</span>
                  </p>
                )}
                <div className="mt-auto pt-3 border-t border-[#efebe0] flex items-center justify-between">
                  <div className="flex -space-x-2">
                    {members.map((m) => (
                      <span key={m.id} className="ring-2 ring-white rounded-full">
                        <Avatar user={m} size={30} />
                      </span>
                    ))}
                  </div>
                  <span className="text-xs text-[#5d6a62]">
                    {t.members.length}/{t.maxSize} members
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </Container>
  );
}
