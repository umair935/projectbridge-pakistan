"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useStore } from "@/lib/store";
import { TEAM_ROLES, timeAgo } from "@/lib/constants";
import { Alert, Avatar, Container, EmptyState, Field, Modal, Spinner, StatusChip, TagInput } from "@/components/ui";

export default function TeamDetail() {
  const { id } = useParams<{ id: string }>();
  const store = useStore();
  const { ready, getTeam, getUser, getChallenge, user, db } = store;
  const [modal, setModal] = useState<"join" | "supervisor" | null>(null);
  const [role, setRole] = useState("");
  const [facultyId, setFacultyId] = useState("");
  const [message, setMessage] = useState("");
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [editingRoles, setEditingRoles] = useState(false);
  const [wsError, setWsError] = useState("");

  if (!ready) return <Spinner />;
  const t = getTeam(id);
  if (!t)
    return (
      <Container className="py-16">
        <EmptyState title="Team not found" action={<Link href="/teams" className="btn btn-primary">All teams</Link>} />
      </Container>
    );

  const isLeader = user?.id === t.leaderId;
  const project = store.projectOfTeam(t.id);
  const isMember = !!user && t.members.some((m) => m.userId === user.id);
  const sup = getUser(t.supervisorId);
  const ch = getChallenge(t.challengeId);
  const members = t.members.map((m) => ({ ...m, user: getUser(m.userId) }));
  const unis = new Set(members.map((m) => m.user?.university));
  const pendingJoin = db.joinRequests.filter((r) => r.teamId === t.id && r.status === "pending");
  const pendingSup = db.supervisionRequests.filter((s) => s.teamId === t.id && s.status === "pending");
  const proposals = db.proposals.filter((p) => p.teamId === t.id);
  const myPending = user ? pendingJoin.find((r) => r.userId === user.id && r.kind === "request") : undefined;
  const full = t.members.length >= t.maxSize;
  const faculty = db.users.filter((u) => u.role === "faculty" && u.acceptingSupervision);

  const openModal = (m: "join" | "supervisor") => {
    setRole(t.openRoles[0] ?? TEAM_ROLES[1]);
    setFacultyId(faculty[0]?.id ?? "");
    setMessage("");
    setMsg(null);
    setModal(m);
  };

  return (
    <Container className="py-12">
      <Link href="/teams" className="text-sm text-[#5d6a62] hover:text-ink">← All teams</Link>

      <div className="mt-4 card p-6 sm:p-8">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap gap-1.5 mb-3">
              <span className="chip">{t.category}</span>
              {unis.size > 1 && <span className="chip chip-blue">Cross-university · {unis.size} universities</span>}
              <span className={`chip ${t.recruiting && !full ? "chip-brand" : ""}`}>{full ? "Team full" : t.recruiting ? "Recruiting" : "Not recruiting"}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold">{t.name}</h1>
            <p className="mt-1 text-lg text-[#4d5a52]">{t.projectTitle}</p>
            {t.description && <p className="mt-4 max-w-2xl text-[#36443c]">{t.description}</p>}
          </div>
          <div className="flex flex-wrap gap-2 md:justify-end">
            {user?.role === "student" && !isMember && !full && t.recruiting && (
              myPending ? (
                <span className="chip chip-saffron !py-2 !px-3">Request pending</span>
              ) : (
                <button className="btn btn-primary" onClick={() => openModal("join")}>Request to join</button>
              )
            )}
            {isLeader && !t.supervisorId && (
              <button className="btn btn-primary" onClick={() => openModal("supervisor")}>Request a supervisor</button>
            )}
            {isLeader && (
              <button className="btn btn-secondary" onClick={() => store.updateTeam(t.id, { recruiting: !t.recruiting })}>
                {t.recruiting ? "Stop recruiting" : "Start recruiting"}
              </button>
            )}
            {isMember && !isLeader && (
              <button className="btn btn-danger" onClick={() => window.confirm("Leave this team?") && store.leaveTeam(t.id)}>Leave team</button>
            )}
            {!user && <Link href="/login" className="btn btn-primary">Log in to join</Link>}
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          <section className="card p-6">
            <h2 className="text-lg font-bold">Members ({t.members.length}/{t.maxSize})</h2>
            <ul className="mt-4 divide-y divide-[#efebe0]">
              {members.map((m) =>
                m.user ? (
                  <li key={m.userId} className="py-3 flex items-center gap-3">
                    <Avatar user={m.user} size={42} />
                    <div className="flex-1 min-w-0">
                      <Link href={`/u/${m.userId}`} className="font-semibold hover:text-brand-700">
                        {m.user.name}
                      </Link>
                      {m.userId === t.leaderId && <span className="chip chip-saffron ml-2">Lead</span>}
                      <p className="text-xs text-[#5f6a63] truncate">{m.user.university} · {m.user.department}</p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {m.user.skills.slice(0, 4).map((s) => <span key={s} className="chip !text-[10px]">{s}</span>)}
                      </div>
                    </div>
                    <span className="chip chip-brand">{m.role}</span>
                  </li>
                ) : null,
              )}
            </ul>
          </section>

          <section className="card p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold">Open roles</h2>
              {isLeader && (
                <button className="btn btn-ghost btn-sm" onClick={() => setEditingRoles((v) => !v)}>{editingRoles ? "Done" : "Edit"}</button>
              )}
            </div>
            {editingRoles ? (
              <div className="mt-3">
                <TagInput value={t.openRoles} onChange={(v) => store.updateTeam(t.id, { openRoles: v })} suggestions={TEAM_ROLES.filter((r) => r !== "Team Lead")} />
              </div>
            ) : t.openRoles.length ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {t.openRoles.map((r, i) => <span key={r + i} className="chip chip-blue !py-1 !px-3">{r}</span>)}
              </div>
            ) : (
              <p className="mt-2 text-sm text-[#5f6a63]">No open roles right now.</p>
            )}
          </section>

          {isLeader && (
            <section className="card p-6">
              <h2 className="text-lg font-bold">Pending requests & invites</h2>
              {pendingJoin.length === 0 ? (
                <p className="mt-2 text-sm text-[#5f6a63]">Nothing pending.</p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {pendingJoin.map((r) => {
                    const u = getUser(r.userId);
                    return (
                      <li key={r.id} className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-[10px] border border-[#efebe0] p-3">
                        <Avatar user={u} size={36} />
                        <div className="flex-1 min-w-0 text-sm">
                          <p>
                            <Link href={`/u/${r.userId}`} className="font-semibold hover:text-brand-700">{u?.name}</Link>{" "}
                            {r.kind === "request" ? "wants to join as" : "was invited as"} <b>{r.role}</b>
                          </p>
                          <p className="text-xs text-[#5f6a63]">{u?.university} · {timeAgo(r.createdAt)}</p>
                          {r.message && <p className="mt-1 text-[#4d5a52]">“{r.message}”</p>}
                        </div>
                        {r.kind === "request" ? (
                          <div className="flex gap-2">
                            <button className="btn btn-primary btn-sm" onClick={() => store.respondJoin(r.id, "accepted")} disabled={full}>Accept</button>
                            <button className="btn btn-danger btn-sm" onClick={() => store.respondJoin(r.id, "declined")}>Decline</button>
                          </div>
                        ) : (
                          <span className="chip chip-saffron">Awaiting reply</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <div className="card p-5">
            <h3 className="font-semibold">FYP workspace</h3>
            {project ? (
              <>
                <p className="mt-1 text-sm text-[#5d6a62]">
                  <StatusChip status={project.status} /> {project.milestones.filter((m) => m.status === "approved").length}/{project.milestones.length} milestones approved
                </p>
                {store.projectAccess(project) && <Link href={`/workspace/${project.id}`} className="btn btn-primary btn-sm w-full mt-3">Open workspace</Link>}
                {project.listing?.published && <Link href={`/marketplace/${project.id}`} className="btn btn-secondary btn-sm w-full mt-2">Marketplace listing</Link>}
              </>
            ) : isLeader ? (
              <>
                <p className="mt-1 text-sm text-[#5d6a62]">
                  {t.supervisorId ? "Your supervisor has approved the team. Activate the workspace to start milestones, tasks and meetings." : "A faculty supervisor must approve your team before the workspace can be activated."}
                </p>
                {wsError && <div className="mt-2"><Alert>{wsError}</Alert></div>}
                <button
                  className="btn btn-primary btn-sm w-full mt-3"
                  disabled={!t.supervisorId}
                  onClick={() => {
                    const r = store.activateProject(t.id);
                    if (!r.ok) setWsError(r.error);
                  }}
                >
                  Activate workspace
                </button>
              </>
            ) : (
              <p className="mt-1 text-sm text-[#5f6a63]">Not active yet.</p>
            )}
          </div>
          <div className="card p-5">
            <h3 className="font-semibold">Faculty supervisor</h3>
            {sup ? (
              <Link href={`/u/${sup.id}`} className="mt-3 flex items-center gap-3 group">
                <Avatar user={sup} size={40} />
                <span>
                  <span className="block font-semibold group-hover:text-brand-700">{sup.name}</span>
                  <span className="block text-xs text-[#5f6a63]">{sup.designation} · {sup.university}</span>
                </span>
              </Link>
            ) : (
              <div className="mt-2 text-sm text-[#5f6a63]">
                Not assigned yet.
                {pendingSup.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {pendingSup.map((s) => (
                      <li key={s.id} className="flex items-center justify-between gap-2">
                        <span>{getUser(s.facultyId)?.name}</span>
                        <StatusChip status="pending" />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="card p-5">
            <h3 className="font-semibold">Industry project</h3>
            {ch ? (
              <Link href={`/challenges/${ch.id}`} className="mt-2 block group">
                <p className="font-medium group-hover:text-brand-700">{ch.title}</p>
                <p className="text-xs text-[#5f6a63]">{getUser(ch.companyId)?.name}</p>
              </Link>
            ) : (
              <p className="mt-2 text-sm text-[#5f6a63]">Not linked to an industry challenge yet.</p>
            )}
            {proposals.length > 0 && (
              <ul className="mt-4 pt-3 border-t border-[#efebe0] space-y-2 text-sm">
                {proposals.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2">
                    <Link href={`/challenges/${p.challengeId}`} className="truncate hover:text-brand-700">{getChallenge(p.challengeId)?.title}</Link>
                    <StatusChip status={p.status} />
                  </li>
                ))}
              </ul>
            )}
            {isLeader && (
              <Link href="/challenges" className="btn btn-secondary btn-sm w-full mt-4">Browse challenges</Link>
            )}
          </div>
        </aside>
      </div>

      <Modal open={modal !== null} onClose={() => setModal(null)} title={modal === "join" ? `Join ${t.name}` : "Request a supervisor"}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const r = modal === "join" ? store.requestToJoin(t.id, role, message) : store.requestSupervision(t.id, facultyId, message);
            setMsg(r.ok ? { kind: "success", text: modal === "join" ? "Request sent to the team lead." : "Request sent to the supervisor." } : { kind: "error", text: r.error });
          }}
        >
          {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
          {modal === "join" ? (
            <Field label="Role you want">
              <select className="select" value={role} onChange={(e) => setRole(e.target.value)}>
                {Array.from(new Set([...t.openRoles, ...TEAM_ROLES.filter((r) => r !== "Team Lead")])).map((r) => <option key={r}>{r}</option>)}
              </select>
            </Field>
          ) : (
            <Field label="Supervisor" hint="Only faculty currently accepting teams are listed.">
              <select className="select" value={facultyId} onChange={(e) => setFacultyId(e.target.value)}>
                {faculty.map((f) => <option key={f.id} value={f.id}>{f.name} — {f.university}</option>)}
              </select>
            </Field>
          )}
          <Field label="Message">
            <textarea className="textarea" value={message} onChange={(e) => setMessage(e.target.value)} placeholder={modal === "join" ? "What can you bring to the team?" : "Briefly describe your project and why you'd like their supervision."} />
          </Field>
          <button className="btn btn-primary w-full" disabled={msg?.kind === "success"}>Send request</button>
        </form>
      </Modal>
    </Container>
  );
}
