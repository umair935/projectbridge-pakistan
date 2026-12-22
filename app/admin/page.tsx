"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import type { Role } from "@/lib/types";
import { formatPKR, timeAgo } from "@/lib/constants";
import { Avatar, Container, EmptyState, PageHeader, RequireAuth, RoleChip, StatusChip, Tabs, VerifiedBadge } from "@/components/ui";

type Tab = "overview" | "verification" | "users" | "content" | "reports";

function Bar({ label, value, max }: { label: string; value: number; max: number }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-40 truncate text-[#4d5a52]">{label}</span>
      <div className="flex-1 h-2.5 rounded-full bg-[#ece8dc] overflow-hidden">
        <div className="h-full bg-brand-500" style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
      </div>
      <span className="w-8 text-right font-semibold">{value}</span>
    </div>
  );
}

function Admin() {
  const store = useStore();
  const { db, getUser } = store;
  const [tab, setTab] = useState<Tab>("overview");
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState<"" | Role>("");
  const [resolution, setResolution] = useState<Record<string, string>>({});

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab") as Tab | null;
    if (t) setTab(t);
  }, []);

  const unverified = db.users.filter((u) => !u.verified && u.role !== "admin");
  const openReports = db.reports.filter((r) => r.status === "open");

  const stats = useMemo(() => {
    const count = (r: Role) => db.users.filter((u) => u.role === r).length;
    const byUni = new Map<string, number>();
    db.users.filter((u) => u.role === "student" && u.university).forEach((u) => byUni.set(u.university!, (byUni.get(u.university!) ?? 0) + 1));
    const byCat = new Map<string, number>();
    db.challenges.forEach((c) => byCat.set(c.category, (byCat.get(c.category) ?? 0) + 1));
    const signed = db.inquiries.filter((x) => x.agreement?.signedAt);
    return {
      students: count("student"),
      faculty: count("faculty"),
      companies: count("company"),
      universities: count("university"),
      active: db.projects.filter((p) => p.status === "active").length,
      completed: db.projects.filter((p) => p.status === "completed").length,
      sponsorship: db.challenges.filter((c) => c.status === "open").reduce((s, c) => s + c.budget, 0),
      dealValue: signed.reduce((s, x) => s + (x.agreement?.amount ?? 0), 0),
      deals: signed.length,
      byUni: Array.from(byUni.entries()).sort((a, b) => b[1] - a[1]),
      byCat: Array.from(byCat.entries()).sort((a, b) => b[1] - a[1]),
    };
  }, [db]);

  const users = db.users.filter((u) => {
    if (roleFilter && u.role !== roleFilter) return false;
    const term = q.trim().toLowerCase();
    return !term || `${u.name} ${u.email} ${u.university ?? ""}`.toLowerCase().includes(term);
  });

  const describeTarget = (type: string, id: string): { label: string; href: string } => {
    if (type === "challenge") return { label: db.challenges.find((c) => c.id === id)?.title ?? id, href: `/challenges/${id}` };
    if (type === "idea") return { label: db.ideas.find((i) => i.id === id)?.title ?? id, href: `/ideas/${id}` };
    if (type === "project") return { label: db.projects.find((p) => p.id === id)?.title ?? id, href: `/marketplace/${id}` };
    if (type === "user") return { label: getUser(id)?.name ?? id, href: `/u/${id}` };
    return { label: id, href: "#" };
  };

  return (
    <Container className="py-12">
      <PageHeader title="Admin console" subtitle="Verify accounts, moderate content, resolve reports and watch platform health." />
      <Tabs
        tabs={[
          { id: "overview", label: "Analytics" },
          { id: "verification", label: "Verification", count: unverified.length },
          { id: "users", label: "Users" },
          { id: "content", label: "Content" },
          { id: "reports", label: "Reports & disputes", count: openReports.length },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              ["Students", stats.students],
              ["Faculty", stats.faculty],
              ["Companies", stats.companies],
              ["Universities", stats.universities],
              ["Active FYP workspaces", stats.active],
              ["Completed projects", stats.completed],
              ["Open sponsorship", formatPKR(stats.sponsorship)],
              [`Deals signed (${stats.deals})`, formatPKR(stats.dealValue)],
            ].map(([label, value]) => (
              <div key={String(label)} className="card p-5">
                <p className="font-display text-2xl font-bold text-brand-700">{value}</p>
                <p className="text-sm text-[#5d6a62]">{label}</p>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="card p-6 space-y-3">
              <h2 className="font-bold">Students by university</h2>
              {stats.byUni.map(([u, n]) => <Bar key={u} label={u} value={n} max={stats.byUni[0]?.[1] ?? 1} />)}
            </section>
            <section className="card p-6 space-y-3">
              <h2 className="font-bold">Challenges by category</h2>
              {stats.byCat.map(([c, n]) => <Bar key={c} label={c} value={n} max={stats.byCat[0]?.[1] ?? 1} />)}
            </section>
          </div>
        </div>
      )}

      {tab === "verification" && (
        unverified.length === 0 ? (
          <EmptyState title="Everyone is verified" />
        ) : (
          <div className="card divide-y divide-[#efebe0]">
            {unverified.map((u) => (
              <div key={u.id} className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                <Avatar user={u} size={38} />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold">{u.name} <RoleChip role={u.role} /></p>
                  <p className="text-xs text-[#5f6a63]">{u.email} · {u.university ?? u.industry ?? ""} · joined {timeAgo(u.createdAt)}</p>
                </div>
                <div className="flex gap-2">
                  <Link href={`/u/${u.id}`} className="btn btn-ghost btn-sm">View</Link>
                  <button className="btn btn-primary btn-sm" onClick={() => store.setUserVerified(u.id, true)}>Verify</button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === "users" && (
        <>
          <div className="card p-4 mb-4 grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto]">
            <input className="input" placeholder="Search name, email or university…" value={q} onChange={(e) => setQ(e.target.value)} />
            <select className="select md:w-44" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as "" | Role)}>
              <option value="">All roles</option>
              {(["student", "faculty", "company", "university", "admin"] as Role[]).map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div className="card divide-y divide-[#efebe0]">
            {users.map((u) => (
              <div key={u.id} className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                <Avatar user={u} size={34} />
                <div className="flex-1 min-w-0">
                  <p className="font-medium flex flex-wrap items-center gap-2">
                    <Link href={`/u/${u.id}`} className="hover:text-brand-700">{u.name}</Link> <RoleChip role={u.role} /> <VerifiedBadge verified={u.verified} />
                    {u.suspended && <span className="chip chip-red">Suspended</span>}
                  </p>
                  <p className="text-xs text-[#5f6a63] truncate">{u.email}</p>
                </div>
                {u.role !== "admin" && (
                  <div className="flex gap-2">
                    <button className="btn btn-ghost btn-sm" onClick={() => store.setUserVerified(u.id, !u.verified)}>{u.verified ? "Unverify" : "Verify"}</button>
                    <button className={`btn btn-sm ${u.suspended ? "btn-secondary" : "btn-danger"}`} onClick={() => store.setUserSuspended(u.id, !u.suspended)}>
                      {u.suspended ? "Reinstate" : "Suspend"}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {tab === "content" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section>
            <h2 className="font-bold mb-3">Industry challenges</h2>
            <div className="card divide-y divide-[#efebe0]">
              {db.challenges.map((c) => (
                <div key={c.id} className="p-4 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <Link href={`/challenges/${c.id}`} className="font-medium hover:text-brand-700 block truncate">{c.title}</Link>
                    <p className="text-xs text-[#5f6a63]">{getUser(c.companyId)?.name} · <StatusChip status={c.status} /> {c.hidden && <span className="chip chip-red">Hidden</span>}</p>
                  </div>
                  <button className="btn btn-ghost btn-sm" onClick={() => store.setChallengeHidden(c.id, !c.hidden)}>{c.hidden ? "Unhide" : "Hide"}</button>
                </div>
              ))}
            </div>
          </section>
          <section>
            <h2 className="font-bold mb-3">Project ideas</h2>
            <div className="card divide-y divide-[#efebe0]">
              {db.ideas.map((i) => (
                <div key={i.id} className="p-4 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <Link href={`/ideas/${i.id}`} className="font-medium hover:text-brand-700 block truncate">{i.title}</Link>
                    <p className="text-xs text-[#5f6a63]">{getUser(i.authorId)?.name} {i.hidden && <span className="chip chip-red">Hidden</span>}</p>
                  </div>
                  <button className="btn btn-ghost btn-sm" onClick={() => store.setIdeaHidden(i.id, !i.hidden)}>{i.hidden ? "Unhide" : "Hide"}</button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === "reports" && (
        db.reports.length === 0 ? (
          <EmptyState title="No reports" />
        ) : (
          <div className="space-y-3">
            {db.reports.map((r) => {
              const t = describeTarget(r.targetType, r.targetId);
              return (
                <div key={r.id} className="card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm">
                      <span className="chip mr-2">{r.targetType}</span>
                      <Link href={t.href} className="font-semibold hover:text-brand-700">{t.label}</Link>
                    </p>
                    <StatusChip status={r.status} />
                  </div>
                  <p className="mt-2 text-sm">“{r.reason}”</p>
                  <p className="text-xs text-[#5f6a63] mt-1">Reported by {getUser(r.reporterId)?.name} · {timeAgo(r.createdAt)}</p>
                  {r.resolution && <p className="mt-2 text-sm rounded-[10px] bg-[#f3f1ea] p-2"><b>Resolution:</b> {r.resolution}</p>}
                  {r.status === "open" && (
                    <div className="mt-3 flex flex-col sm:flex-row gap-2">
                      <input className="input" placeholder="Resolution note sent to the reporter" value={resolution[r.id] ?? ""} onChange={(e) => setResolution({ ...resolution, [r.id]: e.target.value })} />
                      <button className="btn btn-primary btn-sm" onClick={() => store.resolveReport(r.id, "resolved", resolution[r.id] ?? "")}>Resolve</button>
                      <button className="btn btn-secondary btn-sm" onClick={() => store.resolveReport(r.id, "dismissed", resolution[r.id] ?? "")}>Dismiss</button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}
    </Container>
  );
}

export default function AdminPage() {
  return (
    <RequireAuth roles={["admin"]}>
      <Admin />
    </RequireAuth>
  );
}
