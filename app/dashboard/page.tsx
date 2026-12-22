"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";
import type { User } from "@/lib/types";
import { formatPKR, matchScore, timeAgo } from "@/lib/constants";
import { INQUIRY_LABELS } from "@/lib/store";
import type { Project } from "@/lib/types";
import ChallengeCard from "@/components/ChallengeCard";
import { Avatar, Container, EmptyState, RequireAuth, RoleChip, StatusChip, VerifiedBadge } from "@/components/ui";

function profileCompleteness(u: User): { pct: number; missing: string[] } {
  const checks: [string, boolean][] =
    u.role === "student"
      ? [["bio", !!u.bio], ["university", !!u.university], ["program", !!u.program], ["semester", !!u.semester], ["skills", u.skills.length >= 3], ["interests", u.interests.length > 0], ["GitHub", !!u.github]]
      : u.role === "faculty"
        ? [["bio", !!u.bio], ["designation", !!u.designation], ["qualification", !!u.qualifications], ["research interests", (u.researchInterests ?? []).length > 0]]
        : u.role === "company"
          ? [["about", !!u.bio], ["industry", !!u.industry], ["city", !!u.city], ["company size", !!u.companySize], ["website", !!u.website]]
          : u.role === "university"
            ? [["about", !!u.bio], ["city", !!u.city], ["website", !!u.website], ["departments", (u.departments ?? []).length > 0]]
            : [["name", !!u.name]];
  const done = checks.filter(([, ok]) => ok).length;
  return { pct: Math.round((done / checks.length) * 100), missing: checks.filter(([, ok]) => !ok).map(([k]) => k) };
}

function Stat({ label, value, href }: { label: string; value: number | string; href?: string }) {
  const body = (
    <>
      <p className="font-display text-3xl font-bold text-brand-700">{value}</p>
      <p className="text-sm text-[#5d6a62]">{label}</p>
    </>
  );
  return href ? (
    <Link href={href} className="card p-5 hover:border-brand-500">{body}</Link>
  ) : (
    <div className="card p-5">{body}</div>
  );
}

function WorkspaceList({ projects, title, empty }: { projects: Project[]; title: string; empty?: string }) {
  const { getTeam } = useStore();
  if (!projects.length && !empty) return null;
  return (
    <section className="mt-8">
      <h2 className="text-xl font-bold mb-3">{title}</h2>
      {projects.length === 0 ? (
        <EmptyState title={empty ?? ""} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((p) => {
            const approved = p.milestones.filter((m) => m.status === "approved").reduce((s, m) => s + m.weight, 0);
            const total = p.milestones.reduce((s, m) => s + m.weight, 0) || 1;
            const pct = Math.round((approved / total) * 100);
            const review = p.milestones.filter((m) => m.status === "submitted").length;
            return (
              <Link key={p.id} href={`/workspace/${p.id}`} className="card p-5 hover:border-brand-500">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-lg truncate">{p.title}</p>
                  <StatusChip status={p.status} />
                </div>
                <p className="text-sm text-[#5d6a62]">{getTeam(p.teamId)?.name}</p>
                <div className="mt-3 h-2 rounded-full bg-[#ece8dc] overflow-hidden"><div className="h-full bg-brand-500" style={{ width: `${pct}%` }} /></div>
                <p className="mt-1.5 text-xs text-[#5f6a63]">{pct}% complete{review ? ` · ${review} milestone(s) awaiting review` : ""}</p>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

function StudentDashboard({ u }: { u: User }) {
  const { db, teamsOf, getTeam, getUser, getChallenge, respondJoin, projectsOf } = useStore();
  const teams = teamsOf(u.id);
  const myProjectIds = new Set(projectsOf(u.id).map((p) => p.id));
  const offers = db.inquiries.filter((q) => q.targetUserId === u.id || (!q.targetUserId && myProjectIds.has(q.projectId)));
  const invites = db.joinRequests.filter((r) => r.userId === u.id && r.kind === "invite" && r.status === "pending");
  const proposals = db.proposals.filter((p) => teams.some((t) => t.id === p.teamId));
  const recommended = db.challenges
    .filter((c) => c.status === "open")
    .map((c) => ({ c, m: matchScore(u, c) }))
    .sort((a, b) => b.m - a.m)
    .slice(0, 3);

  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="My teams" value={teams.length} href="/teams" />
        <Stat label="Proposals submitted" value={proposals.length} />
        <Stat label="Pending invites" value={invites.length} />
        <Stat label="Open challenges" value={db.challenges.filter((c) => c.status === "open").length} href="/challenges" />
      </div>

      {invites.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-bold mb-3">Team invitations</h2>
          <div className="space-y-3">
            {invites.map((r) => {
              const t = getTeam(r.teamId);
              const lead = getUser(t?.leaderId);
              return (
                <div key={r.id} className="card p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                  <Avatar user={lead} size={38} />
                  <div className="flex-1 text-sm">
                    <p>
                      <b>{lead?.name}</b> invited you to <Link href={`/teams/${t?.id}`} className="font-semibold text-brand-700">{t?.name}</Link> as <b>{r.role}</b>
                    </p>
                    {r.message && <p className="text-[#5d6a62] mt-0.5">“{r.message}”</p>}
                  </div>
                  <div className="flex gap-2">
                    <button className="btn btn-primary btn-sm" onClick={() => respondJoin(r.id, "accepted")}>Accept</button>
                    <button className="btn btn-danger btn-sm" onClick={() => respondJoin(r.id, "declined")}>Decline</button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <WorkspaceList projects={projectsOf(u.id)} title="My FYP workspaces" />

      {offers.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-bold mb-3">Offers & requests from companies</h2>
          <div className="card divide-y divide-[#efebe0]">
            {offers.map((q) => (
              <Link key={q.id} href={`/marketplace/${q.projectId}`} className="flex items-center justify-between gap-3 p-4 hover:bg-[#faf9f5]">
                <div className="min-w-0">
                  <p className="font-medium">{getUser(q.companyId)?.name} · {INQUIRY_LABELS[q.kind]}</p>
                  <p className="text-xs text-[#5f6a63] truncate">{q.message}</p>
                </div>
                <StatusChip status={q.agreement?.signedAt ? "signed" : q.status} />
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-8">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl font-bold">My teams</h2>
          <Link href="/teams/new" className="btn btn-secondary btn-sm">+ New team</Link>
        </div>
        {teams.length === 0 ? (
          <EmptyState
            title="You're not in a team yet"
            text="Create one, or browse teams that are recruiting."
            action={
              <div className="flex gap-2 justify-center">
                <Link href="/teams/new" className="btn btn-primary">Create a team</Link>
                <Link href="/teams" className="btn btn-secondary">Browse teams</Link>
              </div>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {teams.map((t) => {
              const sup = getUser(t.supervisorId);
              const ch = getChallenge(t.challengeId);
              const pending = db.joinRequests.filter((r) => r.teamId === t.id && r.status === "pending" && r.kind === "request").length;
              return (
                <Link key={t.id} href={`/teams/${t.id}`} className="card p-5 hover:border-brand-500">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-lg">{t.name}</p>
                    {t.leaderId === u.id && <span className="chip chip-saffron">Lead</span>}
                  </div>
                  <p className="text-sm text-[#5d6a62]">{t.projectTitle}</p>
                  <div className="mt-3 space-y-1 text-sm">
                    <p><span className="text-[#5f6a63]">Supervisor:</span> {sup ? sup.name : <span className="text-saffron-700 font-medium">Not assigned</span>}</p>
                    <p><span className="text-[#5f6a63]">Industry:</span> {ch ? ch.title : "—"}</p>
                    <p><span className="text-[#5f6a63]">Members:</span> {t.members.length}/{t.maxSize}</p>
                  </div>
                  {t.leaderId === u.id && pending > 0 && <p className="mt-3 text-xs font-semibold text-brand-700">{pending} join request{pending > 1 ? "s" : ""} waiting</p>}
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {proposals.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-bold mb-3">Proposals</h2>
          <div className="card divide-y divide-[#efebe0]">
            {proposals.map((p) => {
              const c = getChallenge(p.challengeId);
              return (
                <Link key={p.id} href={`/challenges/${p.challengeId}`} className="flex items-center justify-between gap-3 p-4 hover:bg-[#faf9f5]">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{c?.title}</p>
                    <p className="text-xs text-[#5f6a63]">{getTeam(p.teamId)?.name} · {getUser(c?.companyId)?.name} · {timeAgo(p.createdAt)}</p>
                  </div>
                  <StatusChip status={p.status} />
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="mt-8">
        <h2 className="text-xl font-bold mb-1">Recommended for you</h2>
        <p className="text-sm text-[#5f6a63] mb-3">Ranked by how well your skills and interests match each challenge.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {recommended.map(({ c }) => <ChallengeCard key={c.id} c={c} />)}
        </div>
      </section>
    </>
  );
}

function FacultyDashboard({ u }: { u: User }) {
  const { db, getTeam, getUser, getChallenge, respondSupervision } = useStore();
  const requests = db.supervisionRequests.filter((s) => s.facultyId === u.id && s.status === "pending");
  const teams = db.teams.filter((t) => t.supervisorId === u.id);
  const cap = u.maxTeams ?? 3;
  const atCap = teams.length >= cap;

  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Teams supervised" value={`${teams.length}/${cap}`} />
        <Stat label="Pending requests" value={requests.length} />
        <Stat label="Industry-linked teams" value={teams.filter((t) => t.challengeId).length} />
        <Stat label="Status" value={u.acceptingSupervision ? "Open" : "Closed"} href="/profile" />
      </div>

      <section className="mt-8">
        <h2 className="text-xl font-bold mb-3">Supervision requests</h2>
        {atCap && requests.length > 0 && <p className="text-sm text-saffron-700 mb-3">You&apos;ve reached your capacity of {cap} teams. Increase it in your profile to accept more.</p>}
        {requests.length === 0 ? (
          <EmptyState title="No pending requests" text="Team leads can request you from your profile or their team page." />
        ) : (
          <div className="space-y-3">
            {requests.map((s) => {
              const t = getTeam(s.teamId);
              if (!t) return null;
              const ch = getChallenge(t.challengeId);
              const unis = Array.from(new Set(t.members.map((m) => getUser(m.userId)?.university).filter(Boolean)));
              return (
                <div key={s.id} className="card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link href={`/teams/${t.id}`} className="font-semibold text-lg hover:text-brand-700">{t.name}</Link>
                    <span className="text-xs text-[#5f6a63]">{timeAgo(s.createdAt)}</span>
                  </div>
                  <p className="text-sm text-[#5d6a62]">{t.projectTitle} · {t.members.length} members · {unis.join(", ")}</p>
                  {ch && <p className="text-sm mt-1"><span className="chip chip-saffron">Industry</span> {ch.title}</p>}
                  {s.message && <p className="mt-3 text-sm text-[#36443c]">“{s.message}”</p>}
                  <div className="mt-4 flex gap-2">
                    <button className="btn btn-primary btn-sm" disabled={atCap} onClick={() => respondSupervision(s.id, "accepted")}>Accept team</button>
                    <button className="btn btn-danger btn-sm" onClick={() => respondSupervision(s.id, "declined")}>Decline</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <WorkspaceList projects={db.projects.filter((p) => teams.some((t) => t.id === p.teamId))} title="FYP workspaces" empty="No active workspaces yet" />

      <section className="mt-8">
        <h2 className="text-xl font-bold mb-3">Teams I supervise</h2>
        {teams.length === 0 ? (
          <EmptyState title="No teams yet" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {teams.map((t) => (
              <Link key={t.id} href={`/teams/${t.id}`} className="card p-5 hover:border-brand-500">
                <p className="font-semibold text-lg">{t.name}</p>
                <p className="text-sm text-[#5d6a62]">{t.projectTitle}</p>
                <div className="mt-3 flex -space-x-2">
                  {t.members.map((m) => (
                    <span key={m.userId} className="ring-2 ring-white rounded-full"><Avatar user={getUser(m.userId)} size={28} /></span>
                  ))}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function CompanyDashboard({ u }: { u: User }) {
  const { db, getTeam, getChallenge } = useStore();
  const mine = db.challenges.filter((c) => c.companyId === u.id);
  const getTeamChallenge = (teamId: string) => getTeam(teamId)?.challengeId;
  const myRequests = db.inquiries.filter((q) => q.companyId === u.id);
  const proposals = db.proposals.filter((p) => mine.some((c) => c.id === p.challengeId));
  const toReview = proposals.filter((p) => p.status === "submitted");

  return (
    <>
      {!u.verified && (
        <div className="card p-4 mb-6 border-[#f0dcb4] bg-saffron-100/50 text-sm">
          Your company account is <b>pending verification</b>. In the full platform, an admin verifies company documents before challenges go public.
        </div>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Challenges posted" value={mine.length} />
        <Stat label="Open challenges" value={mine.filter((c) => c.status === "open").length} />
        <Stat label="Proposals received" value={proposals.length} />
        <Stat label="Awaiting review" value={toReview.length} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/marketplace" className="btn btn-secondary btn-sm">Browse completed solutions</Link>
        <Link href="/students?talent=1" className="btn btn-secondary btn-sm">Search talent</Link>
      </div>

      <section className="mt-8">
        <h2 className="text-xl font-bold mb-3">Proposals awaiting review</h2>
        {toReview.length === 0 ? (
          <EmptyState title="Nothing to review" text="New proposals will appear here." />
        ) : (
          <div className="card divide-y divide-[#efebe0]">
            {toReview.map((p) => (
              <Link key={p.id} href={`/challenges/${p.challengeId}`} className="flex items-center justify-between gap-3 p-4 hover:bg-[#faf9f5]">
                <div className="min-w-0">
                  <p className="font-medium">{getTeam(p.teamId)?.name}</p>
                  <p className="text-xs text-[#5f6a63] truncate">for “{getChallenge(p.challengeId)?.title}” · {timeAgo(p.createdAt)}</p>
                </div>
                <span className="btn btn-secondary btn-sm">Review</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <WorkspaceList projects={db.projects.filter((p) => mine.some((c) => c.id === getTeamChallenge(p.teamId)))} title="Industry projects I mentor" />

      {myRequests.length > 0 && (
        <section className="mt-8">
          <h2 className="text-xl font-bold mb-3">My marketplace requests</h2>
          <div className="card divide-y divide-[#efebe0]">
            {myRequests.map((q) => (
              <Link key={q.id} href={`/marketplace/${q.projectId}`} className="flex items-center justify-between gap-3 p-4 hover:bg-[#faf9f5]">
                <div className="min-w-0">
                  <p className="font-medium">{db.projects.find((p) => p.id === q.projectId)?.title} · {INQUIRY_LABELS[q.kind]}</p>
                  <p className="text-xs text-[#5f6a63]">{timeAgo(q.createdAt)}{q.agreement && !q.agreement.signedAt ? " · agreement in progress" : ""}</p>
                </div>
                <StatusChip status={q.agreement?.signedAt ? "signed" : q.status} />
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-8">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl font-bold">My challenges</h2>
          <Link href="/challenges/new" className="btn btn-primary btn-sm">+ Post a challenge</Link>
        </div>
        {mine.length === 0 ? (
          <EmptyState title="You haven't posted a challenge yet" action={<Link href="/challenges/new" className="btn btn-primary">Post your first challenge</Link>} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {mine.map((c) => <ChallengeCard key={c.id} c={c} />)}
          </div>
        )}
      </section>
    </>
  );
}

function UniversityDashboard({ u }: { u: User }) {
  const { db, getUser, setUserVerified } = useStore();
  const people = db.users.filter((x) => (x.role === "student" || x.role === "faculty") && x.university === u.university);
  const students = people.filter((x) => x.role === "student");
  const faculty = people.filter((x) => x.role === "faculty");
  const ids = new Set(students.map((x) => x.id));
  const teams = db.teams.filter((t) => t.members.some((m) => ids.has(m.userId)));
  const teamIds = new Set(teams.map((t) => t.id));
  const projects = db.projects.filter((p) => teamIds.has(p.teamId));
  const industry = teams.filter((t) => t.challengeId);
  const crossUni = teams.filter((t) => new Set(t.members.map((m) => getUser(m.userId)?.university)).size > 1);
  const pending = people.filter((x) => !x.verified);
  const deals = db.inquiries.filter((q) => q.agreement?.signedAt && projects.some((p) => p.id === q.projectId));

  return (
    <>
      {!u.verified && <div className="card p-4 mb-6 bg-saffron-100/50 border-[#f0dcb4] text-sm">Your institution is pending verification by the ProjectBridge team. You can verify your students and faculty once approved.</div>}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Students" value={students.length} />
        <Stat label="Faculty" value={faculty.length} />
        <Stat label="Industry-sponsored teams" value={industry.length} />
        <Stat label="Cross-university teams" value={crossUni.length} />
        <Stat label="Active workspaces" value={projects.filter((p) => p.status === "active").length} />
        <Stat label="Completed projects" value={projects.filter((p) => p.status === "completed").length} />
        <Stat label="Commercial deals signed" value={deals.length} />
        <Stat label="Deal value" value={formatPKR(deals.reduce((s, q) => s + (q.agreement?.amount ?? 0), 0))} />
      </div>

      <section className="mt-8">
        <h2 className="text-xl font-bold mb-3">Verification queue</h2>
        {pending.length === 0 ? (
          <EmptyState title="No one waiting" text="Students and faculty who sign up without a .edu.pk email appear here." />
        ) : (
          <div className="card divide-y divide-[#efebe0]">
            {pending.map((x) => (
              <div key={x.id} className="p-4 flex items-center gap-3">
                <Avatar user={x} size={34} />
                <div className="flex-1 min-w-0">
                  <p className="font-medium">{x.name} <RoleChip role={x.role} /></p>
                  <p className="text-xs text-[#5f6a63]">{x.email}</p>
                </div>
                <button className="btn btn-primary btn-sm" disabled={!u.verified} onClick={() => setUserVerified(x.id, true)}>Verify</button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-bold mb-3">Student projects</h2>
        {teams.length === 0 ? (
          <EmptyState title="No teams yet" />
        ) : (
          <div className="card divide-y divide-[#efebe0]">
            {teams.map((t) => {
              const p = projects.find((x) => x.teamId === t.id);
              return (
                <Link key={t.id} href={p ? `/workspace/${p.id}` : `/teams/${t.id}`} className="flex items-center justify-between gap-3 p-4 hover:bg-[#faf9f5]">
                  <div className="min-w-0">
                    <p className="font-medium">{t.name} — {t.projectTitle}</p>
                    <p className="text-xs text-[#5f6a63]">Supervisor: {getUser(t.supervisorId)?.name ?? "none"}{t.challengeId ? ` · Industry: ${getUser(db.challenges.find((c) => c.id === t.challengeId)?.companyId)?.name}` : ""}</p>
                  </div>
                  {p ? <StatusChip status={p.status} /> : <span className="chip">Forming</span>}
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}

function AdminDashboard() {
  const { db } = useStore();
  const unverified = db.users.filter((u) => !u.verified && u.role !== "admin").length;
  const reports = db.reports.filter((r) => r.status === "open").length;
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Users" value={db.users.length} href="/admin?tab=users" />
        <Stat label="Awaiting verification" value={unverified} href="/admin?tab=verification" />
        <Stat label="Open reports" value={reports} href="/admin?tab=reports" />
        <Stat label="Projects" value={db.projects.length} href="/admin" />
      </div>
      <Link href="/admin" className="btn btn-primary mt-6">Open admin console</Link>
    </>
  );
}

type UpcomingItem = { id: string; date: string; title: string; sub: string; href: string; kind: "Milestone" | "Meeting" | "Deadline" };

function relDay(iso: string) {
  const day = 24 * 60 * 60 * 1000;
  const start = new Date(new Date().toDateString()).getTime();
  const d = Math.round((new Date(new Date(iso).toDateString()).getTime() - start) / day);
  if (d < 0) return { text: `${-d}d overdue`, tone: "text-[#b42318]" };
  if (d === 0) return { text: "Today", tone: "text-saffron-700" };
  if (d === 1) return { text: "Tomorrow", tone: "text-saffron-700" };
  if (d < 7) return { text: `In ${d} days`, tone: "text-brand-700" };
  return { text: new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }), tone: "text-[#5d6a62]" };
}

function Upcoming({ u }: { u: User }) {
  const store = useStore();
  const { db } = store;
  const items: UpcomingItem[] = [];
  const nowIso = new Date().toISOString();
  db.projects
    .filter((p) => p.status === "active" && store.projectAccess(p) && store.projectAccess(p) !== "admin" && store.projectAccess(p) !== "university")
    .forEach((p) => {
      p.milestones
        .filter((m) => m.status !== "approved")
        .forEach((m) =>
          items.push({
            id: `${p.id}-${m.id}`,
            date: m.due,
            title: m.title,
            sub: `${p.title}${m.status === "submitted" ? " · awaiting review" : m.status === "changes" ? " · changes requested" : ""}`,
            href: `/workspace/${p.id}?tab=milestones`,
            kind: "Milestone",
          }),
        );
      p.meetings
        .filter((m) => m.at >= nowIso)
        .forEach((m) => items.push({ id: `${p.id}-${m.id}`, date: m.at, title: m.title, sub: `${p.title} · ${new Date(m.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`, href: `/workspace/${p.id}?tab=meetings`, kind: "Meeting" }));
    });
  const savedIds = new Set(db.bookmarks.filter((b) => b.userId === u.id && b.kind === "challenge").map((b) => b.targetId));
  db.challenges
    .filter((c) => c.status === "open" && !c.hidden && (c.companyId === u.id || savedIds.has(c.id)) && c.deadline >= nowIso.slice(0, 10))
    .forEach((c) => items.push({ id: c.id, date: c.deadline, title: c.companyId === u.id ? "Applications close" : "Apply by", sub: c.title, href: `/challenges/${c.id}`, kind: "Deadline" }));

  const next = items.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
  if (!next.length) return null;
  const kindCls = { Milestone: "chip-brand", Meeting: "chip-blue", Deadline: "chip-saffron" } as const;
  return (
    <section className="card p-5 sm:p-6 mb-8">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="text-lg font-bold">Coming up</h2>
        <span className="text-xs text-[#636e67]">Milestones, meetings and deadlines</span>
      </div>
      <ul className="divide-y divide-[#f1eee5]">
        {next.map((i) => {
          const r = relDay(i.date);
          return (
            <li key={i.id}>
              <Link href={i.href} className="flex items-center gap-3 py-2.5 group">
                <span className={`w-24 shrink-0 text-xs font-semibold ${r.tone}`}>{r.text}</span>
                <span className={`chip ${kindCls[i.kind]} shrink-0 hidden sm:inline-flex`}>{i.kind}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium truncate group-hover:text-brand-700">{i.title}</span>
                  <span className="block text-xs text-[#5f6a63] truncate">{i.sub}</span>
                </span>
                <span className="text-[#636e67] group-hover:text-brand-700" aria-hidden>→</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Dashboard() {
  const { user } = useStore();
  if (!user) return null;
  const { pct, missing } = profileCompleteness(user);
  const first = user.name.replace(/^(Dr\.|Mr\.|Ms\.)\s*/, "").split(" ")[0];

  return (
    <Container className="py-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
        <div className="flex items-center gap-4">
          <Avatar user={user} size={60} />
          <div>
            <h1 className="text-3xl font-bold">
              {user.role === "student" || user.role === "faculty" ? `Salaam, ${first}` : user.name}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-[#5d6a62]">
              <span>{user.role === "company" ? user.industry : user.role === "admin" ? "Platform administrator" : user.university}</span>
              <VerifiedBadge verified={user.verified} />
            </div>
          </div>
        </div>
        {pct < 100 && (
          <Link href="/profile" className="card p-4 md:w-80 hover:border-brand-500">
            <div className="flex justify-between text-sm">
              <span className="font-semibold">Profile {pct}% complete</span>
              <span className="text-brand-700 font-semibold">Finish →</span>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-[#ece8dc] overflow-hidden">
              <div className="h-full bg-brand-500" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-xs text-[#5f6a63] truncate">Add: {missing.join(", ")}</p>
          </Link>
        )}
      </div>
      {(user.role === "student" || user.role === "faculty" || user.role === "company") && <Upcoming u={user} />}
      {user.role === "student" && <StudentDashboard u={user} />}
      {user.role === "faculty" && <FacultyDashboard u={user} />}
      {user.role === "company" && <CompanyDashboard u={user} />}
      {user.role === "university" && <UniversityDashboard u={user} />}
      {user.role === "admin" && <AdminDashboard />}
    </Container>
  );
}

export default function DashboardPage() {
  return (
    <RequireAuth>
      <Dashboard />
    </RequireAuth>
  );
}
