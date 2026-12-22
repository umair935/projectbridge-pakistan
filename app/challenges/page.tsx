"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { CATEGORIES, skillMatch } from "@/lib/constants";
import ChallengeCard from "@/components/ChallengeCard";
import { Container, EmptyState, PageHeader } from "@/components/ui";

export default function ChallengesPage() {
  const { db, user } = useStore();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState<"open" | "closed" | "all">("open");
  const [paidOnly, setPaidOnly] = useState(false);
  const [sort, setSort] = useState<"newest" | "budget" | "deadline" | "match">("newest");

  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get("category");
    if (c) setCategory(c);
  }, []);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    const companies = new Map(db.users.map((u) => [u.id, u.name]));
    const out = db.challenges.filter((c) => {
      if (c.hidden && user?.role !== "admin") return false;
      if (status !== "all" && c.status !== status) return false;
      if (category && c.category !== category) return false;
      if (paidOnly && !c.budget) return false;
      if (!term) return true;
      return [c.title, c.description, companies.get(c.companyId) ?? "", ...c.technologies].join(" ").toLowerCase().includes(term);
    });
    return out.sort((a, b) => {
      if (sort === "budget") return b.budget - a.budget;
      if (sort === "deadline") return a.deadline.localeCompare(b.deadline);
      if (sort === "match" && user) return skillMatch(user.skills, b.technologies) - skillMatch(user.skills, a.technologies);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [db, q, category, status, paidOnly, sort, user]);

  return (
    <Container className="py-12">
      <PageHeader
        title="Industry challenges"
        subtitle="Real technical problems posted by Pakistani companies. Form a team, get a supervisor, and submit a proposal."
        action={
          user?.role === "company" ? (
            <Link href="/challenges/new" className="btn btn-primary">+ Post a challenge</Link>
          ) : undefined
        }
      />

      <div className="card p-4 mb-6 grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_auto_auto] items-center">
        <input className="input" placeholder="Search by title, company or technology…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="select md:w-44" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="select md:w-32" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Status">
          <option value="open">Open</option>
          <option value="closed">Closed</option>
          <option value="all">All</option>
        </select>
        <select className="select md:w-44" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort">
          <option value="newest">Newest first</option>
          <option value="budget">Highest budget</option>
          <option value="deadline">Deadline soonest</option>
          {user?.role === "student" && <option value="match">Best skill match</option>}
        </select>
        <label className="flex items-center gap-2 text-sm md:col-span-4">
          <input type="checkbox" className="h-4 w-4 accent-[#157049]" checked={paidOnly} onChange={(e) => setPaidOnly(e.target.checked)} />
          Only sponsored (paid) challenges
        </label>
      </div>

      <h2 className="sr-only">Results</h2>
      <p className="text-sm text-[#5f6a63] mb-4">{list.length} challenge{list.length === 1 ? "" : "s"}</p>
      {list.length === 0 ? (
        <EmptyState title="No challenges match your filters" text="Try clearing the search or picking another category." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {list.map((c) => <ChallengeCard key={c.id} c={c} />)}
        </div>
      )}
    </Container>
  );
}
