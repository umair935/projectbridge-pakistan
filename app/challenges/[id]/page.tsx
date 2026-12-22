"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useStore } from "@/lib/store";
import { IP_LABELS, formatDate, formatPKR, skillMatch, timeAgo } from "@/lib/constants";
import { Alert, Avatar, Container, EmptyState, Field, Modal, ReportButton, SaveButton, Spinner, StatusChip, VerifiedBadge } from "@/components/ui";

export default function ChallengeDetail() {
  const { id } = useParams<{ id: string }>();
  const { ready, getChallenge, getUser, getTeam, user, db, submitProposal, setProposalStatus, setChallengeStatus } = useStore();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ teamId: "", summary: "", approach: "", timeline: "" });
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  if (!ready) return <Spinner />;
  const c = getChallenge(id);
  if (!c || (c.hidden && user?.role !== "admin" && user?.id !== c.companyId))
    return (
      <Container className="py-16">
        <EmptyState title="Challenge not found" action={<Link href="/challenges" className="btn btn-primary">All challenges</Link>} />
      </Container>
    );

  const company = getUser(c.companyId);
  const isOwner = user?.id === c.companyId;
  const proposals = db.proposals.filter((p) => p.challengeId === c.id);
  const myTeams = user ? db.teams.filter((t) => t.members.some((m) => m.userId === user.id)) : [];
  const myLedTeams = myTeams.filter((t) => t.leaderId === user?.id);
  const myProposals = proposals.filter((p) => myTeams.some((t) => t.id === p.teamId));
  const eligibleTeams = myLedTeams.filter((t) => !t.challengeId && !proposals.some((p) => p.teamId === t.id));
  const match = user?.role === "student" ? skillMatch(user.skills, c.technologies) : null;
  const mySkills = new Set((user?.skills ?? []).map((s) => s.toLowerCase()));

  const startProposal = () => {
    setForm({ teamId: eligibleTeams[0]?.id ?? "", summary: "", approach: "", timeline: "" });
    setMsg(null);
    setOpen(true);
  };

  const facts = [
    ["Budget", formatPKR(c.budget)],
    ["Duration", `${c.durationMonths} months`],
    ["Team size", `${c.studentsRequired} students`],
    ["Apply by", formatDate(c.deadline)],
    ["Disciplines", c.preferredDisciplines || "Any"],
    ["Proposals", String(proposals.length)],
  ];

  return (
    <Container className="py-12">
      <Link href="/challenges" className="text-sm text-[#5d6a62] hover:text-ink">← All challenges</Link>

      <div className="mt-4 grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
        <div className="space-y-6">
          <div className="card p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="chip chip-brand">{c.category}</span>
              <StatusChip status={c.status} />
              <span className="text-xs text-[#5f6a63]">Posted {timeAgo(c.createdAt)}</span>
              <span className="ml-auto"><SaveButton kind="challenge" targetId={c.id} /></span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold leading-tight">{c.title}</h1>
            <Link href={`/u/${company?.id}`} className="mt-5 flex items-center gap-3 group w-fit">
              <Avatar user={company} size={40} />
              <span>
                <span className="flex items-center gap-2 font-semibold group-hover:text-brand-700">
                  {company?.name} {company && <VerifiedBadge verified={company.verified} />}
                </span>
                <span className="block text-xs text-[#5f6a63]">{company?.industry} · {company?.city}</span>
              </span>
            </Link>
          </div>

          <section className="card p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="text-lg font-bold">Problem</h2>
              <p className="mt-2 text-[#36443c] whitespace-pre-line">{c.description}</p>
            </div>
            <div>
              <h2 className="text-lg font-bold">Business requirements</h2>
              <p className="mt-2 text-[#36443c] whitespace-pre-line">{c.businessRequirements}</p>
            </div>
            <div>
              <h2 className="text-lg font-bold">Expected deliverables</h2>
              <p className="mt-2 text-[#36443c] whitespace-pre-line">{c.deliverables}</p>
            </div>
            <div>
              <h2 className="text-lg font-bold">Required technologies</h2>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {c.technologies.map((t) => (
                  <span key={t} className={`chip ${mySkills.has(t.toLowerCase()) ? "chip-brand" : ""}`}>
                    {mySkills.has(t.toLowerCase()) && "✓ "}
                    {t}
                  </span>
                ))}
              </div>
            </div>
            <div className="rounded-[10px] bg-saffron-100/60 border border-[#f0dcb4] p-4">
              <h2 className="font-bold">IP & commercialisation: {IP_LABELS[c.ipTerms]}</h2>
              <p className="mt-1 text-sm text-[#5b4a2c]">{c.ipNotes || "No additional notes."}</p>
            </div>
            <div className="flex justify-end"><ReportButton targetType="challenge" targetId={c.id} /></div>
          </section>

          {/* Proposals — company view */}
          {isOwner && (
            <section className="space-y-3">
              <h2 className="text-xl font-bold">Proposals ({proposals.length})</h2>
              {proposals.length === 0 ? (
                <EmptyState title="No proposals yet" text="Teams will appear here when they apply." />
              ) : (
                proposals.map((p) => {
                  const team = getTeam(p.teamId);
                  const sup = getUser(team?.supervisorId);
                  const unis = new Set(team?.members.map((m) => getUser(m.userId)?.university));
                  return (
                    <div key={p.id} className="card p-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <Link href={`/teams/${team?.id}`} className="font-semibold text-lg hover:text-brand-700">{team?.name}</Link>
                        <StatusChip status={p.status} />
                      </div>
                      <p className="text-xs text-[#5f6a63] mt-1">
                        {team?.members.length} members · {unis.size} {unis.size === 1 ? "university" : "universities"} · Supervisor: {sup?.name ?? "not yet assigned"} · {timeAgo(p.createdAt)}
                      </p>
                      <p className="mt-3 font-medium">{p.summary}</p>
                      <p className="mt-2 text-sm text-[#4d5a52]"><b>Approach:</b> {p.approach}</p>
                      {p.timeline && <p className="mt-1 text-sm text-[#4d5a52]"><b>Timeline:</b> {p.timeline}</p>}
                      <div className="mt-4 flex flex-wrap gap-2">
                        {p.status !== "shortlisted" && p.status !== "accepted" && (
                          <button className="btn btn-secondary btn-sm" onClick={() => setProposalStatus(p.id, "shortlisted")}>Shortlist</button>
                        )}
                        {p.status !== "accepted" && (
                          <button className="btn btn-primary btn-sm" onClick={() => setProposalStatus(p.id, "accepted")}>Accept team</button>
                        )}
                        {p.status !== "rejected" && p.status !== "accepted" && (
                          <button className="btn btn-danger btn-sm" onClick={() => setProposalStatus(p.id, "rejected")}>Decline</button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </section>
          )}
        </div>

        {/* Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-24">
          <div className="card p-5">
            <dl className="grid grid-cols-2 gap-4 text-sm">
              {facts.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[#636e67] text-xs">{k}</dt>
                  <dd className="font-semibold">{v}</dd>
                </div>
              ))}
            </dl>

            {match !== null && (
              <div className="mt-5 pt-4 border-t border-[#efebe0]">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">Your skill match</span>
                  <span className="font-bold text-brand-700">{match}%</span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-[#ece8dc] overflow-hidden">
                  <div className="h-full bg-brand-500" style={{ width: `${match}%` }} />
                </div>
              </div>
            )}

            <div className="mt-5 space-y-2">
              {!user && (
                <Link href="/login" className="btn btn-primary w-full">Log in to apply</Link>
              )}
              {user?.role === "student" && c.status === "open" && (
                <>
                  {eligibleTeams.length > 0 ? (
                    <button className="btn btn-primary w-full" onClick={startProposal}>Submit a proposal</button>
                  ) : myLedTeams.length === 0 ? (
                    <>
                      <Link href={`/teams/new?challenge=${c.id}`} className="btn btn-primary w-full">Create a team to apply</Link>
                      <p className="text-xs text-[#5f6a63] text-center">Only team leads can submit proposals.</p>
                    </>
                  ) : null}
                </>
              )}
              {isOwner && (
                <button className="btn btn-secondary w-full" onClick={() => setChallengeStatus(c.id, c.status === "open" ? "closed" : "open")}>
                  {c.status === "open" ? "Close applications" : "Reopen applications"}
                </button>
              )}
              {c.status === "closed" && !isOwner && <p className="text-sm text-center text-[#5f6a63]">Applications are closed.</p>}
            </div>
          </div>

          {myProposals.length > 0 && (
            <div className="card p-5">
              <h3 className="font-semibold">Your team&apos;s application</h3>
              {myProposals.map((p) => (
                <div key={p.id} className="mt-3 flex items-center justify-between gap-2 text-sm">
                  <span>{getTeam(p.teamId)?.name}</span>
                  <StatusChip status={p.status} />
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Submit a proposal">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const r = submitProposal({ challengeId: c.id, ...form });
            setMsg(r.ok ? { kind: "success", text: "Proposal submitted! The company has been notified." } : { kind: "error", text: r.error });
          }}
        >
          {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
          <Field label="Applying as team">
            <select className="select" value={form.teamId} onChange={(e) => setForm({ ...form, teamId: e.target.value })}>
              {eligibleTeams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
          <Field label="Solution summary">
            <textarea className="textarea !min-h-[70px]" value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} required placeholder="What will you build, in 1–2 sentences?" />
          </Field>
          <Field label="Technical approach">
            <textarea className="textarea" value={form.approach} onChange={(e) => setForm({ ...form, approach: e.target.value })} required />
          </Field>
          <Field label="Timeline">
            <input className="input" value={form.timeline} onChange={(e) => setForm({ ...form, timeline: e.target.value })} placeholder="e.g. Months 1–2 research, 3–6 build, 7–8 testing" />
          </Field>
          <button className="btn btn-primary w-full" disabled={msg?.kind === "success"}>Submit proposal</button>
        </form>
      </Modal>
    </Container>
  );
}
