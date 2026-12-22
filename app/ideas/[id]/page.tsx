"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useStore } from "@/lib/store";
import { matchScore, overlap, timeAgo } from "@/lib/constants";
import { Avatar, Container, EmptyState, ReportButton, RoleChip, SaveButton, Spinner } from "@/components/ui";

export default function IdeaDetail() {
  const { id } = useParams<{ id: string }>();
  const { ready, db, user, getUser, toggleUpvote, addComment, requestSupervision } = useStore();
  const [text, setText] = useState("");
  const [supMsg, setSupMsg] = useState("");

  if (!ready) return <Spinner />;
  const idea = db.ideas.find((i) => i.id === id);
  if (!idea || (idea.hidden && user?.role !== "admin"))
    return (
      <Container className="py-16">
        <EmptyState title="Idea not found" action={<Link href="/ideas" className="btn btn-primary">All ideas</Link>} />
      </Container>
    );

  const author = getUser(idea.authorId);
  const comments = db.comments.filter((c) => c.ideaId === idea.id);
  const voted = !!user && idea.upvotes.includes(user.id);
  const teams = db.teams.filter((t) => t.ideaId === idea.id);
  const match = user?.role === "student" ? matchScore(user, { technologies: idea.skills, category: idea.category }) : null;

  // similar ideas and completed projects
  const similarIdeas = db.ideas
    .filter((i) => i.id !== idea.id && !i.hidden)
    .map((i) => ({ i, s: (i.category === idea.category ? 0.5 : 0) + overlap(i.stack, idea.stack) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 3);
  const similarProjects = db.projects
    .filter((p) => p.listing?.published)
    .filter((p) => db.teams.find((t) => t.id === p.teamId)?.category === idea.category)
    .slice(0, 2);

  const myLedTeams = user ? db.teams.filter((t) => t.leaderId === user.id && !t.supervisorId) : [];
  const canAskAuthor = author?.role === "faculty" && idea.forSupervision && myLedTeams.length > 0;

  return (
    <Container className="py-12">
      <Link href="/ideas" className="text-sm text-[#5d6a62] hover:text-ink">← All ideas</Link>
      <div className="mt-4 grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
        <div className="space-y-6">
          <div className="card p-6 sm:p-8">
            <div className="flex flex-wrap gap-1.5 mb-3">
              <span className="chip chip-brand">{idea.category}</span>
              <span className="chip">{idea.complexity}</span>
              {idea.forSupervision && <span className="chip chip-saffron">Supervisor available</span>}
              <span className="ml-auto"><SaveButton kind="idea" targetId={idea.id} /></span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold leading-tight">{idea.title}</h1>
            <Link href={`/u/${author?.id}`} className="mt-4 flex items-center gap-2 w-fit group">
              <Avatar user={author} size={32} />
              <span className="text-sm font-semibold group-hover:text-brand-700">{author?.name}</span>
              {author && <RoleChip role={author.role} />}
              <span className="text-xs text-[#5f6a63]">· {timeAgo(idea.createdAt)}</span>
            </Link>
            <p className="mt-6 whitespace-pre-line text-[#36443c]">{idea.description}</p>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-[#636e67] text-xs mb-1">Skills required</p>
                <div className="flex flex-wrap gap-1">{idea.skills.map((s) => <span key={s} className="chip">{s}</span>)}</div>
              </div>
              <div>
                <p className="text-[#636e67] text-xs mb-1">Suggested stack</p>
                <div className="flex flex-wrap gap-1">{idea.stack.map((s) => <span key={s} className="chip chip-blue">{s}</span>)}</div>
              </div>
            </div>
            <div className="mt-6 pt-4 border-t border-[#efebe0] flex justify-end"><ReportButton targetType="idea" targetId={idea.id} /></div>
          </div>

          <section className="card p-6">
            <h2 className="text-lg font-bold">Discussion ({comments.length})</h2>
            <ul className="mt-4 space-y-4">
              {comments.map((c) => {
                const a = getUser(c.authorId);
                return (
                  <li key={c.id} className="flex gap-3">
                    <Avatar user={a} size={32} />
                    <div>
                      <p className="text-sm"><b>{a?.name}</b> <span className="text-xs text-[#5f6a63]">{timeAgo(c.createdAt)}</span></p>
                      <p className="text-sm text-[#36443c]">{c.text}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
            {user ? (
              <form
                className="mt-4 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (addComment(idea.id, text).ok) setText("");
                }}
              >
                <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask a question or suggest an improvement…" />
                <button className="btn btn-primary">Post</button>
              </form>
            ) : (
              <p className="mt-4 text-sm text-[#5f6a63]"><Link href="/login" className="text-brand-700 font-semibold">Log in</Link> to join the discussion.</p>
            )}
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <div className="card p-5 space-y-4">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-xs text-[#636e67]">Timeline</dt><dd className="font-semibold">{idea.timelineMonths} months</dd></div>
              <div><dt className="text-xs text-[#636e67]">Team size</dt><dd className="font-semibold">{idea.teamSize} students</dd></div>
              <div><dt className="text-xs text-[#636e67]">Upvotes</dt><dd className="font-semibold">{idea.upvotes.length}</dd></div>
              <div><dt className="text-xs text-[#636e67]">Teams</dt><dd className="font-semibold">{teams.length}</dd></div>
            </dl>
            {match !== null && (
              <div>
                <div className="flex justify-between text-sm"><span>Your match</span><b className="text-brand-700">{match}%</b></div>
                <div className="mt-1.5 h-2 rounded-full bg-[#ece8dc] overflow-hidden"><div className="h-full bg-brand-500" style={{ width: `${match}%` }} /></div>
              </div>
            )}
            {user && (
              <button className={`btn w-full ${voted ? "btn-primary" : "btn-secondary"}`} onClick={() => toggleUpvote(idea.id)}>
                ▲ {voted ? "Upvoted" : "Upvote"}
              </button>
            )}
            {user?.role === "student" && (
              <Link
                href={`/teams/new?idea=${idea.id}`}
                className="btn btn-primary w-full"
              >
                Start a team on this idea
              </Link>
            )}
            {canAskAuthor && (
              <div className="pt-3 border-t border-[#efebe0] space-y-2">
                <p className="text-sm font-semibold">Ask {author?.name} to supervise</p>
                <input className="input" value={supMsg} onChange={(e) => setSupMsg(e.target.value)} placeholder="Short message" />
                {myLedTeams.map((t) => (
                  <button
                    key={t.id}
                    className="btn btn-secondary btn-sm w-full"
                    onClick={() => {
                      const r = requestSupervision(t.id, idea.authorId, supMsg || `We'd like to work on “${idea.title}”.`);
                      alertResult(r.ok ? "Request sent!" : r.error);
                    }}
                  >
                    Request for {t.name}
                  </button>
                ))}
              </div>
            )}
            {teams.length > 0 && (
              <div className="pt-3 border-t border-[#efebe0]">
                <p className="text-xs text-[#636e67] mb-1">Teams working on this</p>
                {teams.map((t) => <Link key={t.id} href={`/teams/${t.id}`} className="block text-sm font-medium hover:text-brand-700">{t.name}</Link>)}
              </div>
            )}
          </div>

          {(similarIdeas.length > 0 || similarProjects.length > 0) && (
            <div className="card p-5">
              <h3 className="font-semibold">Similar work</h3>
              <ul className="mt-2 space-y-2 text-sm">
                {similarProjects.map((p) => (
                  <li key={p.id}>
                    <Link href={`/marketplace/${p.id}`} className="hover:text-brand-700"><span className="chip chip-saffron mr-1">Completed</span>{p.title}</Link>
                  </li>
                ))}
                {similarIdeas.map(({ i }) => (
                  <li key={i.id}><Link href={`/ideas/${i.id}`} className="hover:text-brand-700">{i.title}</Link></li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </Container>
  );
}

function alertResult(text: string) {
  if (typeof window !== "undefined") window.alert(text);
}
