"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useStore } from "@/lib/store";
import { Alert, Avatar, Container, EmptyState, Field, Modal, RoleChip, Spinner, VerifiedBadge } from "@/components/ui";
import ChallengeCard from "@/components/ChallengeCard";

export default function PublicProfile() {
  const { id } = useParams<{ id: string }>();
  const { ready, getUser, user: me, teamsOf, db, inviteToTeam, requestSupervision } = useStore();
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
  const challenges = db.challenges.filter((c) => c.companyId === u.id);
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
          </p>
          {u.bio && <p className="mt-4 max-w-2xl">{u.bio}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {u.github && <a className="btn btn-secondary btn-sm" href={u.github} target="_blank" rel="noreferrer">GitHub</a>}
            {u.linkedin && <a className="btn btn-secondary btn-sm" href={u.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>}
            {u.website && <a className="btn btn-secondary btn-sm" href={u.website} target="_blank" rel="noreferrer">Website</a>}
            {canInvite && <button className="btn btn-primary btn-sm" onClick={() => open("invite")}>Invite to my team</button>}
            {canAskSupervision && (
              <button className="btn btn-primary btn-sm" onClick={() => open("supervise")} disabled={!u.acceptingSupervision}>
                {u.acceptingSupervision ? "Request supervision" : "Not accepting teams"}
              </button>
            )}
            {me?.id === u.id && <Link href="/profile" className="btn btn-secondary btn-sm">Edit profile</Link>}
          </div>
        </div>
      </div>

      <div className="mt-6 grid lg:grid-cols-3 gap-6">
        <div className="space-y-6">
          {u.role === "student" && (
            <>
              <section className="card p-5">
                <h2 className="font-semibold">Skills</h2>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {u.skills.length ? u.skills.map((s) => <span key={s} className="chip chip-brand">{s}</span>) : <p className="text-sm text-[#7a857e]">No skills added yet.</p>}
                </div>
              </section>
              <section className="card p-5">
                <h2 className="font-semibold">Interests</h2>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {u.interests.length ? u.interests.map((s) => <span key={s} className="chip">{s}</span>) : <p className="text-sm text-[#7a857e]">—</p>}
                </div>
              </section>
            </>
          )}
          {u.role === "faculty" && (
            <section className="card p-5 space-y-3 text-sm">
              <div>
                <p className="text-[#7a857e]">Qualification</p>
                <p className="font-medium">{u.qualifications || "—"}</p>
              </div>
              <div>
                <p className="text-[#7a857e]">Research interests</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {(u.researchInterests ?? []).map((r) => <span key={r} className="chip chip-brand">{r}</span>)}
                </div>
              </div>
              <div>
                <p className="text-[#7a857e]">Supervision capacity</p>
                <p className="font-medium">
                  {supervising.length} / {u.maxTeams ?? 3} teams · {u.acceptingSupervision ? "Accepting" : "Not accepting"}
                </p>
              </div>
            </section>
          )}
        </div>

        <div className="lg:col-span-2 space-y-4">
          {u.role !== "company" && (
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
                <div className="grid md:grid-cols-2 gap-4">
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
