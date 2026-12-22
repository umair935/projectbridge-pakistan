"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { CATEGORIES, formatPKR } from "@/lib/constants";
import { Avatar, Container, EmptyState, PageHeader, Stars } from "@/components/ui";

export default function MarketplacePage() {
  const { db, getTeam, getUser } = useStore();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [offer, setOffer] = useState<"" | "sale" | "license" | "sponsor" | "hire">("");

  const listings = useMemo(() => {
    const term = q.trim().toLowerCase();
    return db.projects
      .filter((p) => p.status === "completed" && p.listing?.published)
      .filter((p) => {
        const team = db.teams.find((t) => t.id === p.teamId);
        const l = p.listing!;
        if (category && team?.category !== category) return false;
        if (offer === "sale" && !l.salePrice) return false;
        if (offer === "license" && !l.licensePrice) return false;
        if (offer === "sponsor" && !l.openToSponsorship) return false;
        if (offer === "hire" && !l.openToHire) return false;
        if (!term) return true;
        return [p.title, p.summary, l.tagline, team?.name ?? ""].join(" ").toLowerCase().includes(term);
      })
      .sort((a, b) => (b.listing?.publishedAt ?? "").localeCompare(a.listing?.publishedAt ?? ""));
  }, [db, q, category, offer]);

  return (
    <Container className="py-12">
      <PageHeader
        title="Project marketplace"
        subtitle="Completed, evaluated FYPs ready to be bought, licensed, sponsored, or hired. Every listing has been graded by a faculty supervisor."
      />
      <div className="card p-4 mb-6 grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_auto] items-center">
        <input className="input" placeholder="Search solutions…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="select md:w-44" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="select md:w-48" value={offer} onChange={(e) => setOffer(e.target.value as typeof offer)} aria-label="Availability">
          <option value="">Any availability</option>
          <option value="sale">For sale</option>
          <option value="license">Available to license</option>
          <option value="sponsor">Open to sponsorship</option>
          <option value="hire">Team open to hire</option>
        </select>
      </div>
      <h2 className="sr-only">Listings</h2>
      {listings.length === 0 ? (
        <EmptyState title="No listings match" text="Completed projects appear here once their team publishes them." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {listings.map((p) => {
            const team = getTeam(p.teamId);
            const l = p.listing!;
            const unis = Array.from(new Set(team?.members.map((m) => getUser(m.userId)?.university).filter(Boolean)));
            return (
              <Link key={p.id} href={`/marketplace/${p.id}`} className="card overflow-hidden hover:border-brand-500 transition flex flex-col">
                <div className="h-28 bg-gradient-to-br from-brand-700 to-brand-900 p-5 flex items-end justify-between">
                  <h3 className="font-display text-2xl font-bold text-white">{p.title}</h3>
                  {p.evaluation.academic && <span className="chip !bg-white/15 !text-white">Grade {p.evaluation.academic.grade}</span>}
                </div>
                <div className="p-5 flex flex-col gap-3 flex-1">
                  <p className="font-medium">{l.tagline}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="chip">{team?.category}</span>
                    {l.salePrice > 0 && <span className="chip chip-brand">Buy {formatPKR(l.salePrice)}</span>}
                    {l.licensePrice > 0 && <span className="chip chip-blue">License {formatPKR(l.licensePrice)}/yr</span>}
                    {l.openToSponsorship && <span className="chip chip-saffron">Sponsor</span>}
                    {l.openToHire && <span className="chip">Team hireable</span>}
                  </div>
                  {p.evaluation.industry && <p className="text-sm"><Stars value={p.evaluation.industry.rating} /> <span className="text-[#5f6a63] text-xs">industry rating</span></p>}
                  <div className="mt-auto pt-3 border-t border-[#efebe0] flex items-center gap-2 text-xs text-[#5d6a62]">
                    <div className="flex -space-x-2">
                      {team?.members.map((m) => <span key={m.userId} className="ring-2 ring-white rounded-full"><Avatar user={getUser(m.userId)} size={24} /></span>)}
                    </div>
                    <span className="truncate">{team?.name} · {unis.join(", ")}</span>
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
