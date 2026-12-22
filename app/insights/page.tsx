"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useStore } from "@/lib/store";
import { formatPKR } from "@/lib/constants";
import { BarList, Container, PageHeader } from "@/components/ui";

export default function InsightsPage() {
  const { db } = useStore();

  const data = useMemo(() => {
    const userById = new Map(db.users.map((u) => [u.id, u]));
    const uniOfTeam = (teamId: string) => {
      const t = db.teams.find((x) => x.id === teamId);
      return Array.from(new Set((t?.members ?? []).map((m) => userById.get(m.userId)?.university).filter((x): x is string => !!x)));
    };

    // University leaderboard
    const unis = new Map<string, { students: number; teams: number; industry: number; completed: number; score: number }>();
    const bump = (name: string) => {
      if (!unis.has(name)) unis.set(name, { students: 0, teams: 0, industry: 0, completed: 0, score: 0 });
      return unis.get(name)!;
    };
    db.users.filter((u) => u.role === "student" && u.university).forEach((u) => bump(u.university!).students++);
    db.teams.forEach((t) => {
      uniOfTeam(t.id).forEach((u) => {
        const row = bump(u);
        row.teams++;
        if (t.challengeId) row.industry++;
        if (db.projects.some((p) => p.teamId === t.id && p.status === "completed")) row.completed++;
      });
    });
    unis.forEach((r) => (r.score = r.teams * 1 + r.industry * 3 + r.completed * 5));
    const leaderboard = Array.from(unis.entries()).sort((a, b) => b[1].score - a[1].score || b[1].students - a[1].students);

    // Demand by category (challenges) vs supply (student interests)
    const demand = new Map<string, number>();
    db.challenges.filter((c) => !c.hidden).forEach((c) => demand.set(c.category, (demand.get(c.category) ?? 0) + 1));

    // Most requested skills across challenges
    const skills = new Map<string, number>();
    db.challenges.filter((c) => !c.hidden).forEach((c) => c.technologies.forEach((t) => skills.set(t, (skills.get(t) ?? 0) + 1)));

    // Industries posting challenges
    const industries = new Map<string, number>();
    db.challenges.forEach((c) => {
      const ind = userById.get(c.companyId)?.industry ?? "Other";
      industries.set(ind, (industries.get(ind) ?? 0) + 1);
    });

    const signed = db.inquiries.filter((q) => q.agreement?.signedAt);
    const crossUni = db.teams.filter((t) => uniOfTeam(t.id).length > 1).length;
    const sorted = (m: Map<string, number>, n = 8) => Array.from(m.entries()).sort((a, b) => b[1] - a[1]).slice(0, n).map(([label, value]) => ({ label, value }));

    return {
      leaderboard,
      demand: sorted(demand),
      skills: sorted(skills, 10),
      industries: sorted(industries),
      stats: [
        { label: "Open challenges", value: String(db.challenges.filter((c) => c.status === "open" && !c.hidden).length) },
        { label: "Sponsorship on offer", value: formatPKR(db.challenges.filter((c) => c.status === "open").reduce((s, c) => s + c.budget, 0)) },
        { label: "Cross-university teams", value: String(crossUni) },
        { label: "Commercial deals signed", value: String(signed.length) },
      ],
    };
  }, [db]);

  return (
    <Container className="py-12">
      <PageHeader
        title="Insights"
        subtitle="How universities and industry are using ProjectBridge: which campuses lead on industry projects, which fields companies need, and the skills they ask for most."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {data.stats.map((s) => (
          <div key={s.label} className="card p-5">
            <p className="font-display text-3xl font-bold text-brand-700">{s.value}</p>
            <p className="text-sm text-[#5d6a62] mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      <section className="mt-8 card overflow-hidden">
        <div className="px-6 pt-6 pb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold">University leaderboard</h2>
            <p className="text-sm text-[#5f6a63] mt-1">Score = teams × 1 + industry-sponsored teams × 3 + completed projects × 5.</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-[#636e67] bg-[#faf9f5] border-y border-[#ece8dc]">
                <th className="py-2.5 pl-6 pr-3 font-semibold w-12">#</th>
                <th className="py-2.5 px-3 font-semibold">University</th>
                <th className="py-2.5 px-3 font-semibold text-right">Students</th>
                <th className="py-2.5 px-3 font-semibold text-right">Teams</th>
                <th className="py-2.5 px-3 font-semibold text-right">Industry</th>
                <th className="py-2.5 px-3 font-semibold text-right">Completed</th>
                <th className="py-2.5 pl-3 pr-6 font-semibold text-right">Score</th>
              </tr>
            </thead>
            <tbody>
              {data.leaderboard.map(([name, r], i) => {
                const uniAccount = db.users.find((u) => u.role === "university" && u.university === name);
                return (
                  <tr key={name} className="border-b border-[#f1eee5] last:border-0 hover:bg-[#faf9f5]">
                    <td className="py-3 pl-6 pr-3">
                      <span className={`inline-grid place-items-center w-7 h-7 rounded-full text-xs font-bold ${i === 0 ? "bg-saffron-500 text-white" : i < 3 ? "bg-brand-50 text-brand-700" : "text-[#5f6a63]"}`}>{i + 1}</span>
                    </td>
                    <td className="py-3 px-3 font-medium">
                      {uniAccount ? <Link href={`/u/${uniAccount.id}`} className="hover:text-brand-700">{name}</Link> : name}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">{r.students}</td>
                    <td className="py-3 px-3 text-right tabular-nums">{r.teams}</td>
                    <td className="py-3 px-3 text-right tabular-nums">{r.industry}</td>
                    <td className="py-3 px-3 text-right tabular-nums">{r.completed}</td>
                    <td className="py-3 pl-3 pr-6 text-right font-bold tabular-nums text-brand-700">{r.score}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="card p-6">
          <h2 className="font-bold">Challenges by field</h2>
          <p className="text-xs text-[#5f6a63] mb-4">Where companies need help</p>
          <BarList items={data.demand.map((d) => ({ ...d, href: `/challenges?category=${encodeURIComponent(d.label)}` }))} />
        </section>
        <section className="card p-6">
          <h2 className="font-bold">Most requested skills</h2>
          <p className="text-xs text-[#5f6a63] mb-4">Across all industry challenges</p>
          <BarList items={data.skills} />
        </section>
        <section className="card p-6">
          <h2 className="font-bold">Industries posting challenges</h2>
          <p className="text-xs text-[#5f6a63] mb-4">By number of challenges</p>
          <BarList items={data.industries} />
        </section>
      </div>
    </Container>
  );
}
