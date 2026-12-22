"use client";

import Link from "next/link";
import { useState } from "react";
import { useStore } from "@/lib/store";
import type { BookmarkKind } from "@/lib/types";
import { formatDate, formatPKR } from "@/lib/constants";
import ChallengeCard from "@/components/ChallengeCard";
import { Container, EmptyState, PageHeader, RequireAuth, SaveButton, Tabs } from "@/components/ui";

function Saved() {
  const { db, user, getUser } = useStore();
  const [tab, setTab] = useState<BookmarkKind>("challenge");
  if (!user) return null;
  const mine = db.bookmarks.filter((b) => b.userId === user.id);
  const ids = (k: BookmarkKind) => mine.filter((b) => b.kind === k).map((b) => b.targetId);
  const challenges = db.challenges.filter((c) => ids("challenge").includes(c.id) && !c.hidden);
  const ideas = db.ideas.filter((i) => ids("idea").includes(i.id) && !i.hidden);
  const projects = db.projects.filter((p) => ids("project").includes(p.id) && p.listing?.published);

  return (
    <Container className="py-12">
      <PageHeader title="Saved" subtitle="Challenges, ideas and marketplace projects you bookmarked to come back to." />
      <h2 className="sr-only">Saved items</h2>
      <Tabs
        tabs={[
          { id: "challenge", label: "Challenges", count: challenges.length },
          { id: "idea", label: "Ideas", count: ideas.length },
          { id: "project", label: "Marketplace", count: projects.length },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "challenge" &&
        (challenges.length ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{challenges.map((c) => <ChallengeCard key={c.id} c={c} />)}</div>
        ) : (
          <EmptyState title="No saved challenges" text="Press the bookmark icon on any challenge to save it here." action={<Link href="/challenges" className="btn btn-primary">Browse challenges</Link>} />
        ))}
      {tab === "idea" &&
        (ideas.length ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ideas.map((i) => (
              <Link key={i.id} href={`/ideas/${i.id}`} className="card card-hover p-5 flex gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap gap-1.5 mb-1"><span className="chip chip-brand">{i.category}</span><span className="chip">{i.complexity}</span></div>
                  <p className="font-semibold text-lg leading-snug">{i.title}</p>
                  <p className="text-sm text-[#5d6a62] line-clamp-2 mt-1">{i.description}</p>
                  <p className="text-xs text-[#5f6a63] mt-2">by {getUser(i.authorId)?.name}</p>
                </div>
                <SaveButton kind="idea" targetId={i.id} compact />
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState title="No saved ideas" action={<Link href="/ideas" className="btn btn-primary">Explore the Idea Hub</Link>} />
        ))}
      {tab === "project" &&
        (projects.length ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {projects.map((p) => (
              <Link key={p.id} href={`/marketplace/${p.id}`} className="card card-hover p-5 flex gap-3">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-lg">{p.title}</p>
                  <p className="text-sm text-[#5d6a62] mt-1">{p.listing?.tagline}</p>
                  <p className="text-xs text-[#5f6a63] mt-2">
                    {p.listing?.licensePrice ? `License ${formatPKR(p.listing.licensePrice)}/yr · ` : ""}
                    Completed {p.completedAt ? formatDate(p.completedAt) : ""}
                  </p>
                </div>
                <SaveButton kind="project" targetId={p.id} compact />
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState title="No saved projects" action={<Link href="/marketplace" className="btn btn-primary">Open the marketplace</Link>} />
        ))}
    </Container>
  );
}

export default function SavedPage() {
  return (
    <RequireAuth>
      <Saved />
    </RequireAuth>
  );
}
