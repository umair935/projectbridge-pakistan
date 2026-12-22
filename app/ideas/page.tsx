"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { CATEGORIES, COMPLEXITIES, matchScore, suggestIdeas } from "@/lib/constants";
import { Avatar, Container, EmptyState, PageHeader } from "@/components/ui";

export default function IdeasPage() {
  const { db, user, getUser, toggleUpvote } = useStore();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [complexity, setComplexity] = useState("");
  const [source, setSource] = useState<"all" | "faculty" | "student">("all");
  const [sort, setSort] = useState<"popular" | "newest" | "match">("popular");

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return db.ideas
      .filter((i) => {
        if (i.hidden && user?.role !== "admin") return false;
        const author = db.users.find((u) => u.id === i.authorId);
        if (source !== "all" && author?.role !== source) return false;
        if (category && i.category !== category) return false;
        if (complexity && i.complexity !== complexity) return false;
        if (!term) return true;
        return [i.title, i.description, ...i.skills, ...i.stack].join(" ").toLowerCase().includes(term);
      })
      .sort((a, b) => {
        if (sort === "newest") return b.createdAt.localeCompare(a.createdAt);
        if (sort === "match" && user)
          return matchScore(user, { technologies: b.skills, category: b.category }) - matchScore(user, { technologies: a.skills, category: a.category });
        return b.upvotes.length - a.upvotes.length;
      });
  }, [db, q, category, complexity, source, sort, user]);

  const suggestions = user?.role === "student" ? suggestIdeas(user) : [];

  return (
    <Container className="py-12">
      <PageHeader
        title="Project Idea Hub"
        subtitle="Discover FYP ideas from faculty and students, see what they take, and start a team around one."
        action={user && (user.role === "student" || user.role === "faculty") ? <Link href="/ideas/new" className="btn btn-primary">+ Publish an idea</Link> : undefined}
      />

      {suggestions.length > 0 && (
        <section className="mb-10">
          <h2 className="text-xl font-bold">Suggested for you</h2>
          <p className="text-sm text-[#5f6a63] mb-3">Picked from our idea library by matching your skills and interests. Add more skills to your profile for better suggestions.</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {suggestions.map((s) => (
              <div key={s.title} className="card p-5 flex flex-col gap-2 border-dashed">
                <div className="flex items-center justify-between gap-2">
                  <span className="chip chip-brand">{s.category}</span>
                  <span className="text-xs font-semibold text-brand-700">{s.score}% match</span>
                </div>
                <h3 className="font-semibold leading-snug">{s.title}</h3>
                <p className="text-sm text-[#5d6a62]">{s.description}</p>
                <p className="text-xs text-[#5f6a63]">{s.complexity} · {s.timelineMonths} months · {s.teamSize} students</p>
                <div className="flex flex-wrap gap-1">{s.stack.map((t) => <span key={t} className="chip">{t}</span>)}</div>
                <Link
                  href={`/ideas/new?title=${encodeURIComponent(s.title)}&description=${encodeURIComponent(s.description)}&category=${encodeURIComponent(s.category)}&complexity=${s.complexity}&stack=${encodeURIComponent(s.stack.join(","))}&months=${s.timelineMonths}&size=${s.teamSize}`}
                  className="btn btn-secondary btn-sm mt-auto self-start"
                >
                  Adapt this idea
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="card p-4 mb-6 grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_auto_auto_auto] items-center">
        <input className="input" placeholder="Search ideas, skills or tech…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="select md:w-40" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="select md:w-36" value={complexity} onChange={(e) => setComplexity(e.target.value)} aria-label="Complexity">
          <option value="">Any level</option>
          {COMPLEXITIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="select md:w-36" value={source} onChange={(e) => setSource(e.target.value as typeof source)} aria-label="Source">
          <option value="all">All authors</option>
          <option value="faculty">From faculty</option>
          <option value="student">From students</option>
        </select>
        <select className="select md:w-40" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort">
          <option value="popular">Most upvoted</option>
          <option value="newest">Newest</option>
          {user?.role === "student" && <option value="match">Best match</option>}
        </select>
      </div>

      <h2 className="sr-only">All ideas</h2>
      {list.length === 0 ? (
        <EmptyState title="No ideas match" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {list.map((i) => {
            const author = getUser(i.authorId);
            const voted = !!user && i.upvotes.includes(user.id);
            const comments = db.comments.filter((c) => c.ideaId === i.id).length;
            return (
              <div key={i.id} className="card p-5 flex gap-4">
                <button
                  onClick={() => user && toggleUpvote(i.id)}
                  disabled={!user}
                  className={`flex flex-col items-center justify-center w-12 h-14 rounded-[10px] border shrink-0 ${voted ? "bg-brand-600 border-brand-600 text-white" : "border-[#e3dfd2] hover:border-brand-500"}`}
                  aria-label={voted ? "Remove upvote" : "Upvote"}
                  title={user ? "Upvote" : "Log in to upvote"}
                >
                  <span className="text-xs">▲</span>
                  <span className="font-bold text-sm">{i.upvotes.length}</span>
                </button>
                <Link href={`/ideas/${i.id}`} className="flex-1 min-w-0 group">
                  <div className="flex flex-wrap gap-1.5 mb-1">
                    <span className="chip chip-brand">{i.category}</span>
                    <span className="chip">{i.complexity}</span>
                    {i.forSupervision && <span className="chip chip-saffron">Supervisor available</span>}
                    {i.hidden && <span className="chip chip-red">Hidden</span>}
                  </div>
                  <h3 className="font-semibold text-lg leading-snug group-hover:text-brand-700">{i.title}</h3>
                  <p className="text-sm text-[#5d6a62] line-clamp-2 mt-1">{i.description}</p>
                  <div className="mt-3 flex items-center gap-2 text-xs text-[#5f6a63]">
                    <Avatar user={author} size={20} />
                    <span>{author?.name}</span>
                    <span>· {i.timelineMonths} mo · {i.teamSize} students · {comments} comments</span>
                  </div>
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </Container>
  );
}
