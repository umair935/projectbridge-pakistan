"use client";

import Link from "next/link";
import type { Challenge } from "@/lib/types";
import { useStore } from "@/lib/store";
import { formatDate, formatPKR, skillMatch } from "@/lib/constants";
import { Avatar, SaveButton, StatusChip } from "./ui";

export default function ChallengeCard({ c }: { c: Challenge }) {
  const { getUser, user, db } = useStore();
  const company = getUser(c.companyId);
  const proposals = db.proposals.filter((p) => p.challengeId === c.id).length;
  const match = user?.role === "student" ? skillMatch(user.skills, c.technologies) : null;

  return (
    <Link prefetch={false} href={`/challenges/${c.id}`} className="card card-hover p-5 flex flex-col gap-3 group">
      <div className="flex items-center gap-3">
        <Avatar user={company} size={36} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold truncate">{company?.name}</p>
          <p className="text-xs text-[#5f6a63]">
            {company?.industry} · {company?.city}
          </p>
        </div>
        <StatusChip status={c.status} />
        <SaveButton kind="challenge" targetId={c.id} compact />
      </div>
      <h3 className="text-lg font-semibold leading-snug group-hover:text-brand-700">{c.title}</h3>
      <p className="text-sm text-[#55625a] line-clamp-2">{c.description}</p>
      <div className="flex flex-wrap gap-1.5">
        <span className="chip chip-brand">{c.category}</span>
        {c.technologies.slice(0, 4).map((t) => (
          <span key={t} className="chip">
            {t}
          </span>
        ))}
      </div>
      <div className="mt-auto pt-3 border-t border-[#efebe0] grid grid-cols-3 gap-2 text-xs text-[#5d6a62]">
        <div>
          <p className="text-[#636e67]">Budget</p>
          <p className="font-semibold text-ink">{formatPKR(c.budget)}</p>
        </div>
        <div>
          <p className="text-[#636e67]">Duration</p>
          <p className="font-semibold text-ink">{c.durationMonths} months</p>
        </div>
        <div>
          <p className="text-[#636e67]">{c.status === "open" ? "Apply by" : "Proposals"}</p>
          <p className="font-semibold text-ink">{c.status === "open" ? formatDate(c.deadline) : proposals}</p>
        </div>
      </div>
      {match !== null && (
        <div className="flex items-center gap-2 text-xs">
          <div className="h-1.5 flex-1 rounded-full bg-[#ece8dc] overflow-hidden">
            <div className="h-full bg-brand-500" style={{ width: `${match}%` }} />
          </div>
          <span className="font-semibold text-brand-700">{match}% skill match</span>
        </div>
      )}
    </Link>
  );
}
