"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import PeopleTabs from "@/components/PeopleTabs";
import { Avatar, Container, EmptyState, PageHeader } from "@/components/ui";

export default function SupervisorsPage() {
  const { db } = useStore();
  const [q, setQ] = useState("");
  const [acceptingOnly, setAcceptingOnly] = useState(false);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return db.users.filter((u) => {
      if (u.role !== "faculty") return false;
      if (acceptingOnly && !u.acceptingSupervision) return false;
      if (!term) return true;
      return [u.name, u.university ?? "", u.department ?? "", ...(u.researchInterests ?? [])].join(" ").toLowerCase().includes(term);
    });
  }, [db.users, q, acceptingOnly]);

  return (
    <Container className="py-12">
      <PageHeader title="Supervisors" subtitle="Find faculty whose research matches your project. Team leads can request supervision from a profile or team page." action={<PeopleTabs current="supervisors" />} />
      <div className="card p-4 mb-6 flex flex-col md:flex-row gap-3 md:items-center">
        <input className="input" placeholder="Search by name, university or research area…" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="flex items-center gap-2 text-sm whitespace-nowrap">
          <input type="checkbox" className="h-4 w-4 accent-[#157049]" checked={acceptingOnly} onChange={(e) => setAcceptingOnly(e.target.checked)} />
          Accepting new teams
        </label>
      </div>
      {list.length === 0 ? (
        <EmptyState title="No supervisors match" />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {list.map((u) => {
            const load = db.teams.filter((t) => t.supervisorId === u.id).length;
            const cap = u.maxTeams ?? 3;
            return (
              <Link key={u.id} href={`/u/${u.id}`} className="card p-5 hover:border-brand-500 transition flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <Avatar user={u} size={46} />
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{u.name}</p>
                    <p className="text-xs text-[#5f6a63] truncate">{u.designation} · {u.university}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(u.researchInterests ?? []).map((r) => <span key={r} className="chip chip-brand">{r}</span>)}
                </div>
                <div className="mt-auto pt-3 border-t border-[#efebe0]">
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className={u.acceptingSupervision ? "text-brand-700 font-semibold" : "text-[#5f6a63]"}>
                      {u.acceptingSupervision ? "Accepting teams" : "Not accepting"}
                    </span>
                    <span className="text-[#5d6a62]">{load}/{cap} teams</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#ece8dc] overflow-hidden">
                    <div className="h-full bg-saffron-500" style={{ width: `${Math.min(100, (load / cap) * 100)}%` }} />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </Container>
  );
}
