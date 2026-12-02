"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";
import type { User } from "@/lib/types";
import { skillMatch, timeAgo } from "@/lib/constants";
import ChallengeCard from "@/components/ChallengeCard";
import { Avatar, Container, EmptyState, RequireAuth, StatusChip, VerifiedBadge } from "@/components/ui";

function profileCompleteness(u: User): { pct: number; missing: string[] } {
  const checks: [string, boolean][] =
    u.role === "student"
      ? [["bio", !!u.bio], ["university", !!u.university], ["program", !!u.program], ["semester", !!u.semester], ["skills", u.skills.length >= 3], ["interests", u.interests.length > 0], ["GitHub", !!u.github]]
      : u.role === "faculty"
        ? [["bio", !!u.bio], ["designation", !!u.designation], ["qualification", !!u.qualifications], ["research interests", (u.researchInterests ?? []).length > 0]]
        : [["about", !!u.bio], ["industry", !!u.industry], ["city", !!u.city], ["company size", !!u.companySize], ["website", !!u.website]];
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

function StudentDashboard({ u }: { u: User }) {
  const { db, teamsOf, getTeam, getUser, getChallenge, respondJoin } = useStore();
  const teams = teamsOf(u.id);
  const invites = db.joinRequests.filter((r) => r.userId === u.id && r.kind === "invite" && r.status === "pending");
  const proposals = db.proposals.filter((p) => teams.some((t) => t.id === p.teamId));
  const recommended = db.challenges
    .filter((c) => c.status === "open")
    .map((c) => ({ c, m: skillMatch(u.skills, c.technologies) }))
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
          <div className="grid md:grid-cols-2 gap-4">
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
                    <p><span className="text-[#7a857e]">Supervisor:</span> {sup ? sup.name : <span className="text-saffron-700 font-medium">Not assigned</span>}</p>
                    <p><span className="text-[#7a857e]">Industry:</span> {ch ? ch.title : "—"}</p>
                    <p><span className="text-[#7a857e]">Members:</span> {t.members.length}/{t.maxSize}</p>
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
                    <p className="text-xs text-[#7a857e]">{getTeam(p.teamId)?.name} · {getUser(c?.companyId)?.name} · {timeAgo(p.createdAt)}</p>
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
        <p className="text-sm text-[#66726b] mb-3">Ranked by how well your skills match each challenge&apos;s required technologies.</p>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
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
                    <span className="text-xs text-[#7a857e]">{timeAgo(s.createdAt)}</span>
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

      <section className="mt-8">
        <h2 className="text-xl font-bold mb-3">Teams I supervise</h2>
        {teams.length === 0 ? (
          <EmptyState title="No teams yet" />
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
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
                  <p className="text-xs text-[#7a857e] truncate">for “{getChallenge(p.challengeId)?.title}” · {timeAgo(p.createdAt)}</p>
                </div>
                <span className="btn btn-secondary btn-sm">Review</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="mt-8">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl font-bold">My challenges</h2>
          <Link href="/challenges/new" className="btn btn-primary btn-sm">+ Post a challenge</Link>
        </div>
        {mine.length === 0 ? (
          <EmptyState title="You haven't posted a challenge yet" action={<Link href="/challenges/new" className="btn btn-primary">Post your first challenge</Link>} />
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {mine.map((c) => <ChallengeCard key={c.id} c={c} />)}
          </div>
        )}
      </section>
    </>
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
              {user.role === "company" ? user.name : `Salaam, ${first}`}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-[#5d6a62]">
              <span>{user.role === "company" ? user.industry : user.university}</span>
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
            <p className="mt-2 text-xs text-[#7a857e] truncate">Add: {missing.join(", ")}</p>
          </Link>
        )}
      </div>
      {user.role === "student" && <StudentDashboard u={user} />}
      {user.role === "faculty" && <FacultyDashboard u={user} />}
      {user.role === "company" && <CompanyDashboard u={user} />}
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
