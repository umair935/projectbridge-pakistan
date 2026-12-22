"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useStore } from "@/lib/store";
import { Alert, Avatar, Container, EmptyState, Field, Modal, ReportButton, RoleChip, Spinner, StatusChip, VerifiedBadge } from "@/components/ui";
import ChallengeCard from "@/components/ChallengeCard";

export default function PublicProfile() {
  const { id } = useParams<{ id: string }>();
  const { ready, getUser, user: me, teamsOf, projectsOf, db, inviteToTeam, requestSupervision } = useStore();
  const u = getUser(id);
  const [modal, setModal] = useState<"invite" | "supervise" | null>(null);
  const [teamId, setTeamId] = useState("");
  const [role, setRole] = useState("");
  const [message, setMessage] = useState("");
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  if (!ready) return <Spinner />;
  if (!u)
    return (
      <Container className="py-16">
        <EmptyState title="Profile not found" action={<Link href="/students" className="btn btn-primary">Browse students</Link>} />
      </Container>
    );

  const teams = teamsOf(u.id);
  const myLedTeams = me ? db.teams.filter((t) => t.leaderId === me.id) : [];
  const supervising = db.teams.filter((t) => t.supervisorId === u.id);
  const challenges = db.challenges.filter((c) => c.companyId === u.id && !c.hidden);
  const completed = projectsOf(u.id).filter((p) => p.status === "completed");
  const canInvite = me?.role === "student" && u.role === "student" && me.id !== u.id && myLedTeams.length > 0;
  const canAskSupervision = me?.role === "student" && u.role === "faculty" && myLedTeams.some((t) => !t.supervisorId);

  const open = (m: "invite" | "supervise") => {
    const candidates = m === "invite" ? myLedTeams : myLedTeams.filter((t) => !t.supervisorId);
    setTeamId(candidates[0]?.id ?? "");
    setRole(candidates[0]?.openRoles[0] ?? "Backend Developer");
    setMessage("");
    setMsg(null);
    setModal(m);
  };

  return (
    <Container className="py-12">
      <div className="card p-6 sm:p-8 flex flex-col sm:flex-row gap-6">
        <Avatar user={u} size={88} />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-bold">{u.name}</h1>
            <RoleChip role={u.role} />
            <VerifiedBadge verified={u.verified} />
          </div>
          <p className="mt-1 text-[#5d6a62]">
            {u.role === "student" && [u.program, u.university, u.semester ? `Semester ${u.semester}` : null].filter(Boolean).join(" · ")}
            {u.role === "faculty" && [u.designation, u.department, u.university].filter(Boolean).join(" · ")}
            {u.role === "company" && [u.industry, u.city, u.companySize].filter(Boolean).join(" · ")}
            {u.role === "university" && [u.city, u.hecCode].filter(Boolean).join(" · ")}
          </p>
          {u.bio && <p className="mt-4 max-w-2xl">{u.bio}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {u.openToWork && <span className="chip chip-brand !py-1.5 !px-3">Open to work</span>}
            {u.portfolioUrl && <a className="btn btn-secondary btn-sm" href={u.portfolioUrl} target="_blank" rel="noreferrer">Portfolio</a>}
            {u.github && <a className="btn btn-secondary btn-sm" href={u.github} target="_blank" rel="noreferrer">GitHub</a>}
            {u.linkedin && <a className="btn btn-secondary btn-sm" href={u.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>}
            {u.website && <a className="btn btn-secondary btn-sm" href={u.website} target="_blank" rel="noreferrer">Website</a>}
            {canInvite && <button className="btn btn-primary btn-sm" onClick={() => open("invite")}>Invite to my team</button>}
            {canAskSupervision && (
              <button className="btn btn-primary btn-sm" onClick={() => open("supervise")} disabled={!u.acceptingSupervision}>
                {u.acceptingSupervision ? "Request supervision" : "Not accepting teams"}
              </button>
            )}
            {me && me.id !== u.id && u.role !== "admin" && (
              <Link href={`/messages?to=${u.id}`} className="btn btn-secondary btn-sm">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M4 5h16v11H8l-4 4V5Z" strokeLinejoin="round" /></svg>
                Message
              </Link>
            )}
            {me?.id === u.id && <Link href="/profile" className="btn btn-secondary btn-sm">Edit profile</Link>}
          </div>
          {me && me.id !== u.id && <div className="mt-3"><ReportButton targetType="user" targetId={u.id} /></div>}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-6">
          {u.role === "student" && (
            <>
              <section className="card p-5">
                <h2 className="font-semibold">Skills</h2>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {u.skills.length ? u.skills.map((s) => <span key={s} className="chip chip-brand">{s}</span>) : <p className="text-sm text-[#5f6a63]">No skills added yet.</p>}
                </div>
              </section>
              {(u.certifications ?? []).length > 0 && (
                <section className="card p-5">
                  <h2 className="font-semibold">Certifications</h2>
                  <ul className="mt-3 space-y-2 text-sm">
                    {(u.certifications ?? []).map((c, i) => (
                      <li key={i}><p className="font-medium">{c.name}</p><p className="text-xs text-[#5f6a63]">{c.issuer} · {c.year}</p></li>
                    ))}
                  </ul>
                </section>
              )}
              {(u.achievements ?? []).length > 0 && (
                <section className="card p-5">
                  <h2 className="font-semibold">Achievements</h2>
                  <ul className="mt-3 space-y-1.5 text-sm">
                    {(u.achievements ?? []).map((a) => <li key={a} className="flex gap-2"><span className="text-saffron-500">★</span>{a}</li>)}
                  </ul>
                </section>
              )}
              <section className="card p-5">
                <h2 className="font-semibold">Interests</h2>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {u.interests.length ? u.interests.map((s) => <span key={s} className="chip">{s}</span>) : <p className="text-sm text-[#5f6a63]">—</p>}
                </div>
              </section>
            </>
          )}
          {u.role === "faculty" && (
            <section className="card p-5 space-y-3 text-sm">
              <div>
                <p className="text-[#5f6a63]">Qualification</p>
                <p className="font-medium">{u.qualifications || "—"}</p>
              </div>
              <div>
                <p className="text-[#5f6a63]">Research interests</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {(u.researchInterests ?? []).map((r) => <span key={r} className="chip chip-brand">{r}</span>)}
                </div>
              </div>
              <div>
                <p className="text-[#5f6a63]">Supervision capacity</p>
                <p className="font-medium">
                  {supervising.length} / {u.maxTeams ?? 3} teams · {u.acceptingSupervision ? "Accepting" : "Not accepting"}
                </p>
              </div>
            </section>
          )}
        </div>

        <div className="lg:col-span-2 space-y-4">
          {u.role === "student" && completed.length > 0 && (
            <>
              <h2 className="text-xl font-bold">Completed projects</h2>
              {completed.map((p) => {
                const t = db.teams.find((x) => x.id === p.teamId);
                const role = t?.members.find((m) => m.userId === u.id)?.role;
                const ch = db.challenges.find((c) => c.id === t?.challengeId);
                return (
                  <div key={p.id} className="card p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-lg">{p.title}</p>
                      {p.evaluation.academic && <span className="chip chip-brand">Grade {p.evaluation.academic.grade}</span>}
                    </div>
                    <p className="text-sm text-[#5d6a62] mt-1">{p.listing?.tagline || p.summary}</p>
                    <p className="text-xs mt-2 text-[#5f6a63]">
                      {role && <>Contribution: <b className="text-brand-700">{role}</b> · </>}
                      {ch ? `Industry partner: ${getUser(ch.companyId)?.name}` : "Academic project"}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {p.listing?.published && <Link href={`/marketplace/${p.id}`} className="btn btn-secondary btn-sm">View on marketplace</Link>}
                      <Link href={`/certificate/${p.id}?u=${u.id}`} className="btn btn-ghost btn-sm">Certificate →</Link>
                    </div>
                  </div>
                );
              })}
            </>
          )}
          {u.role === "university" && (
            <>
              <h2 className="text-xl font-bold">At a glance</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {[
                  ["Students", db.users.filter((x) => x.role === "student" && x.university === u.university).length],
                  ["Faculty", db.users.filter((x) => x.role === "faculty" && x.university === u.university).length],
                  ["Departments", (u.departments ?? []).length],
                ].map(([k, v]) => (
                  <div key={String(k)} className="card p-5"><p className="font-display text-2xl font-bold text-brand-700">{v}</p><p className="text-sm text-[#5d6a62]">{k}</p></div>
                ))}
              </div>
              {(u.departments ?? []).length > 0 && <div className="flex flex-wrap gap-1.5">{(u.departments ?? []).map((d) => <span key={d} className="chip">{d}</span>)}</div>}
            </>
          )}
          {(u.role === "student" || u.role === "faculty") && (
            <>
              <h2 className="text-xl font-bold">{u.role === "faculty" ? "Teams supervised" : "Teams & projects"}</h2>
              {(u.role === "faculty" ? supervising : teams).length === 0 ? (
                <EmptyState title="No teams yet" />
              ) : (
                (u.role === "faculty" ? supervising : teams).map((t) => {
                  const myRole = t.members.find((m) => m.userId === u.id)?.role;
                  return (
                    <Link key={t.id} href={`/teams/${t.id}`} className="card p-5 block hover:border-brand-500">
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-semibold">{t.name}</p>
                        <span className="chip">{t.category}</span>
                      </div>
                      <p className="text-sm text-[#5d6a62] mt-1">{t.projectTitle}</p>
                      {myRole && <p className="text-xs mt-2 text-brand-700 font-semibold">Role: {myRole}</p>}
                      {db.projects.find((p) => p.teamId === t.id) && <div className="mt-2"><StatusChip status={db.projects.find((p) => p.teamId === t.id)!.status} /></div>}
                    </Link>
                  );
                })
              )}
            </>
          )}
          {u.role === "company" && (
            <>
              <h2 className="text-xl font-bold">Challenges posted</h2>
              {challenges.length === 0 ? (
                <EmptyState title="No challenges posted yet" />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {challenges.map((c) => <ChallengeCard key={c.id} c={c} />)}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <Modal open={modal !== null} onClose={() => setModal(null)} title={modal === "invite" ? `Invite ${u.name}` : `Request supervision from ${u.name}`}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const r = modal === "invite" ? inviteToTeam(teamId, u.id, role, message) : requestSupervision(teamId, u.id, message);
            setMsg(r.ok ? { kind: "success", text: modal === "invite" ? "Invite sent!" : "Request sent!" } : { kind: "error", text: r.error });
          }}
        >
          {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
          <Field label="Team">
            <select className="select" value={teamId} onChange={(e) => setTeamId(e.target.value)}>
              {(modal === "invite" ? myLedTeams : myLedTeams.filter((t) => !t.supervisorId)).map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </Field>
          {modal === "invite" && (
            <Field label="Role in the team">
              <input className="input" value={role} onChange={(e) => setRole(e.target.value)} required />
            </Field>
          )}
          <Field label="Message">
            <textarea className="textarea" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Why are you reaching out?" />
          </Field>
          <button className="btn btn-primary w-full" disabled={msg?.kind === "success"}>Send</button>
        </form>
      </Modal>
    </Container>
  );
}
