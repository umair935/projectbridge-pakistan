"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import PeopleTabs from "@/components/PeopleTabs";
import { Avatar, Container, EmptyState, PageHeader, VerifiedBadge } from "@/components/ui";

export default function StudentsPage() {
  const { db, teamsOf, projectsOf } = useStore();
  const [q, setQ] = useState("");
  const [uni, setUni] = useState("");
  const [openOnly, setOpenOnly] = useState(false);
  const [provenOnly, setProvenOnly] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("talent")) {
      setOpenOnly(true);
      setProvenOnly(true);
    }
  }, []);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return db.users.filter((u) => {
      if (u.role !== "student") return false;
      if (uni && u.university !== uni) return false;
      if (openOnly && !u.openToWork) return false;
      if (provenOnly && !projectsOf(u.id).some((p) => p.status === "completed")) return false;
      if (!term) return true;
      return [u.name, u.department ?? "", u.program ?? "", ...u.skills, ...u.interests].join(" ").toLowerCase().includes(term);
    });
  }, [db.users, q, uni, openOnly, provenOnly, projectsOf]);

  return (
    <Container className="py-12">
      <PageHeader title="Students & talent" subtitle="Discover students across Pakistan by university, skills and real project experience." action={<PeopleTabs current="students" />} />
      <div className="card p-4 mb-6 grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto]">
        <input className="input" placeholder="Search by name, skill (e.g. Flutter) or interest…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="select md:w-60" value={uni} onChange={(e) => setUni(e.target.value)} aria-label="University">
          <option value="">All universities</option>
          {Array.from(new Set(db.users.filter((u) => u.role === "student" && u.university).map((u) => u.university as string))).sort().map((u) => <option key={u}>{u}</option>)}
        </select>
        <div className="md:col-span-2 flex flex-wrap gap-5 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[#157049]" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} /> Open to work</label>
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[#157049]" checked={provenOnly} onChange={(e) => setProvenOnly(e.target.checked)} /> Has a completed project</label>
        </div>
      </div>
      {list.length === 0 ? (
        <EmptyState title="No students match" />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {list.map((u) => {
            const teams = teamsOf(u.id);
            return (
              <Link key={u.id} href={`/u/${u.id}`} className="card p-5 hover:border-brand-500 transition flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <Avatar user={u} size={46} />
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{u.name}</p>
                    <p className="text-xs text-[#5f6a63] truncate">{u.university}</p>
                  </div>
                </div>
                <p className="text-sm text-[#5d6a62]">{[u.program || u.department, u.semester ? `Semester ${u.semester}` : null].filter(Boolean).join(" · ")}</p>
                <div className="flex flex-wrap gap-1.5">
                  {u.skills.slice(0, 5).map((s) => <span key={s} className="chip chip-brand">{s}</span>)}
                </div>
                <div className="mt-auto pt-3 border-t border-[#efebe0] flex items-center justify-between text-xs">
                  <VerifiedBadge verified={u.verified} />
                  <span className="text-[#5d6a62]">
                    {projectsOf(u.id).some((p) => p.status === "completed") ? "✓ Completed FYP" : teams.length ? `In ${teams.length} team${teams.length > 1 ? "s" : ""}` : "Open to teams"}
                    {u.openToWork ? " · Open to work" : ""}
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
