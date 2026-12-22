"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { INQUIRY_LABELS, useStore, type Inquiry } from "@/lib/store";
import type { InquiryKind } from "@/lib/types";
import { AGREEMENT_TEMPLATES, formatDate, formatPKR, timeAgo } from "@/lib/constants";
import { Alert, Avatar, Container, EmptyState, Field, Modal, ReportButton, SaveButton, Spinner, Stars, StatusChip } from "@/components/ui";

function AgreementPanel({ q }: { q: Inquiry }) {
  const store = useStore();
  const p = store.getProject(q.projectId);
  const team = store.getTeam(p?.teamId);
  const isCompany = store.user?.id === q.companyId;
  const isLead = store.user?.id === team?.leaderId;
  const tpl = AGREEMENT_TEMPLATES[q.kind === "purchase" ? "purchase" : q.kind === "sponsor" ? "sponsor" : "license"];
  const a = q.agreement;
  const [editing, setEditing] = useState(false);
  const [f, setF] = useState({
    ownership: a?.ownership ?? tpl.ownership,
    licensing: a?.licensing ?? tpl.licensing,
    revenueShare: a?.revenueShare ?? tpl.revenueShare,
    amount: a?.amount ?? (q.kind === "purchase" ? p?.listing?.salePrice ?? 0 : p?.listing?.licensePrice ?? 0),
  });
  const [err, setErr] = useState("");
  const commercial = q.kind === "purchase" || q.kind === "license" || q.kind === "sponsor";
  if (!commercial || q.status !== "accepted") return null;

  const myAccepted = a ? (isCompany ? a.companyAccepted : isLead ? a.teamAccepted : true) : true;

  return (
    <div className="mt-4 rounded-[12px] border border-[#e3dfd2] bg-[#faf9f5] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">Commercial agreement</p>
        {a?.signedAt ? <span className="chip chip-brand">✓ Signed {formatDate(a.signedAt)}</span> : a ? <span className="chip chip-saffron">Awaiting signatures</span> : <span className="chip">Not drafted</span>}
      </div>
      {a && !editing && (
        <dl className="mt-3 space-y-2 text-sm">
          <div><dt className="text-xs text-[#636e67]">Ownership</dt><dd>{a.ownership}</dd></div>
          <div><dt className="text-xs text-[#636e67]">Licensing</dt><dd>{a.licensing}</dd></div>
          <div><dt className="text-xs text-[#636e67]">Revenue share</dt><dd>{a.revenueShare}</dd></div>
          <div><dt className="text-xs text-[#636e67]">Amount</dt><dd className="font-semibold">{formatPKR(a.amount)}</dd></div>
          <div className="flex gap-4 text-xs pt-1">
            <span>{a.companyAccepted ? "✓" : "○"} Company</span>
            <span>{a.teamAccepted ? "✓" : "○"} Team</span>
          </div>
        </dl>
      )}
      {err && <div className="mt-2"><Alert>{err}</Alert></div>}
      {editing ? (
        <form
          className="mt-3 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const r = store.proposeAgreement(q.id, f);
            if (r.ok) {
              setEditing(false);
              setErr("");
            } else setErr(r.error);
          }}
        >
          <Field label="Ownership of IP"><textarea className="textarea !min-h-[60px]" value={f.ownership} onChange={(e) => setF({ ...f, ownership: e.target.value })} /></Field>
          <Field label="Licensing terms"><textarea className="textarea !min-h-[60px]" value={f.licensing} onChange={(e) => setF({ ...f, licensing: e.target.value })} /></Field>
          <Field label="Revenue sharing"><textarea className="textarea !min-h-[60px]" value={f.revenueShare} onChange={(e) => setF({ ...f, revenueShare: e.target.value })} /></Field>
          <Field label="Amount (PKR)"><input className="input" type="number" min={0} step={10000} value={f.amount} onChange={(e) => setF({ ...f, amount: Number(e.target.value) })} /></Field>
          <p className="text-xs text-[#5f6a63]">Proposing new terms resets the other party&apos;s acceptance. This is a demo record, not a legal contract.</p>
          <div className="flex gap-2">
            <button className="btn btn-primary btn-sm">Propose terms</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        !a?.signedAt &&
        (isCompany || isLead) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {a && !myAccepted && (
              <button className="btn btn-primary btn-sm" onClick={() => { const r = store.acceptAgreement(q.id); if (!r.ok) setErr(r.error); }}>
                Accept & sign
              </button>
            )}
            <button className="btn btn-secondary btn-sm" onClick={() => setEditing(true)}>{a ? "Propose changes" : "Draft agreement"}</button>
          </div>
        )
      )}
    </div>
  );
}

export default function ListingDetail() {
  const { id } = useParams<{ id: string }>();
  const store = useStore();
  const { ready, user, db, getUser, getTeam, getChallenge } = store;
  const [modal, setModal] = useState<{ kind: InquiryKind; target?: string } | null>(null);
  const [message, setMessage] = useState("");
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  if (!ready) return <Spinner />;
  const p = store.getProject(id);
  const team = getTeam(p?.teamId);
  const isMember = !!user && !!team?.members.some((m) => m.userId === user.id);
  if (!p || !team || (!p.listing?.published && !isMember))
    return (
      <Container className="py-16">
        <EmptyState title="Listing not found" action={<Link href="/marketplace" className="btn btn-primary">Marketplace</Link>} />
      </Container>
    );

  const l = p.listing!;
  const sup = getUser(team.supervisorId);
  const ch = getChallenge(team.challengeId);
  const isCompany = user?.role === "company";
  const isLead = user?.id === team.leaderId;
  const inquiries = db.inquiries.filter((q) => q.projectId === p.id && (isMember || q.companyId === user?.id || user?.role === "admin"));
  const signed = db.inquiries.filter((q) => q.projectId === p.id && q.agreement?.signedAt);

  const open = (kind: InquiryKind, target?: string) => {
    const name = target ? getUser(target)?.name : team.name;
    const defaults: Record<InquiryKind, string> = {
      demo: `We'd like to see a demo of ${p.title}.`,
      purchase: `We're interested in purchasing ${p.title}.`,
      license: `We'd like to license ${p.title} for our operations.`,
      sponsor: `We'd like to sponsor further development of ${p.title}.`,
      hire: `Hi ${name}, we'd like to offer you a full-time role.`,
      internship: `Hi ${name}, we'd like to offer you an internship.`,
    };
    setMessage(defaults[kind]);
    setMsg(null);
    setModal({ kind, target });
  };

  const actions: { kind: InquiryKind; label: string; show: boolean }[] = [
    { kind: "demo", label: "Request a demo", show: true },
    { kind: "purchase", label: `Buy · ${formatPKR(l.salePrice)}`, show: l.salePrice > 0 },
    { kind: "license", label: `License · ${formatPKR(l.licensePrice)}/yr`, show: l.licensePrice > 0 },
    { kind: "sponsor", label: "Sponsor development", show: l.openToSponsorship },
  ];

  return (
    <Container className="py-12">
      <Link href="/marketplace" className="text-sm text-[#5d6a62] hover:text-ink">← Marketplace</Link>
      <div className="mt-4 card overflow-hidden">
        <div className="bg-gradient-to-br from-brand-700 to-brand-900 p-8 sm:p-10 text-white">
          <div className="flex flex-wrap gap-1.5 mb-3">
            <span className="chip !bg-white/15 !text-white">{team.category}</span>
            {ch && <span className="chip !bg-saffron-500 !text-white">Industry project · {getUser(ch.companyId)?.name}</span>}
            {!l.published && <span className="chip chip-red">Hidden</span>}
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold">{p.title}</h1>
          <p className="mt-3 text-lg text-brand-100 max-w-2xl">{l.tagline}</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[#efebe0]">
          <div className="p-5"><p className="text-xs text-[#636e67]">Academic grade</p><p className="font-display text-2xl font-bold text-brand-700">{p.evaluation.academic?.grade ?? "—"}</p></div>
          <div className="p-5"><p className="text-xs text-[#636e67]">Industry rating</p><p className="mt-1">{p.evaluation.industry ? <Stars value={p.evaluation.industry.rating} /> : <span className="text-[#5f6a63] text-sm">Academic project</span>}</p></div>
          <div className="p-5"><p className="text-xs text-[#636e67]">Completed</p><p className="font-semibold">{p.completedAt ? formatDate(p.completedAt) : "—"}</p></div>
          <div className="p-5"><p className="text-xs text-[#636e67]">Agreements signed</p><p className="font-semibold">{signed.length}</p></div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="text-lg font-bold">About the solution</h2>
            <p className="mt-2 text-[#36443c]">{p.summary}</p>
            {p.evaluation.academic?.comment && <p className="mt-4 text-sm rounded-[10px] bg-brand-50 text-brand-800 p-3"><b>Supervisor:</b> “{p.evaluation.academic.comment}” — {sup?.name}</p>}
            {p.evaluation.industry?.comment && <p className="mt-2 text-sm rounded-[10px] bg-saffron-100/60 p-3"><b>Industry:</b> “{p.evaluation.industry.comment}”</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {l.demoUrl && <a href={l.demoUrl} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">Watch demo</a>}
              {l.repoUrl && <a href={l.repoUrl} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">Code repository</a>}
            </div>
          </section>

          <section className="card p-6">
            <h2 className="text-lg font-bold">The team</h2>
            <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {team.members.map((m) => {
                const u = getUser(m.userId);
                if (!u) return null;
                return (
                  <li key={m.userId} className="rounded-[12px] border border-[#efebe0] p-4 flex gap-3">
                    <Avatar user={u} size={42} />
                    <div className="flex-1 min-w-0">
                      <Link href={`/u/${u.id}`} className="font-semibold hover:text-brand-700">{u.name}</Link>
                      <p className="text-xs text-[#5f6a63]">{m.role} · {u.university}</p>
                      {u.openToWork && <span className="chip chip-brand mt-1">Open to work</span>}
                      {isCompany && l.openToHire && (
                        <div className="mt-2 flex gap-1.5">
                          <button className="btn btn-secondary btn-sm" onClick={() => open("hire", u.id)}>Offer job</button>
                          <button className="btn btn-ghost btn-sm" onClick={() => open("internship", u.id)}>Internship</button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            {sup && <p className="mt-4 text-sm text-[#5d6a62]">Supervised by <Link href={`/u/${sup.id}`} className="font-semibold text-ink hover:text-brand-700">{sup.name}</Link>, {sup.university}</p>}
          </section>

          {(isMember || inquiries.length > 0) && (
            <section className="space-y-3">
              <h2 className="text-xl font-bold">{isMember ? "Requests from companies" : "Your requests"}</h2>
              {inquiries.length === 0 && <EmptyState title="No requests yet" />}
              {inquiries.map((q) => {
                const company = getUser(q.companyId);
                const target = getUser(q.targetUserId);
                const canRespond = q.status === "pending" && (q.targetUserId ? q.targetUserId === user?.id : isLead);
                return (
                  <div key={q.id} className="card p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Avatar user={company} size={30} />
                        <span className="font-semibold">{company?.name}</span>
                        <span className="chip">{INQUIRY_LABELS[q.kind]}{target ? ` → ${target.name}` : ""}</span>
                      </div>
                      <StatusChip status={q.agreement?.signedAt ? "signed" : q.status} />
                    </div>
                    <p className="mt-2 text-sm text-[#36443c]">{q.message}</p>
                    <p className="text-xs text-[#5f6a63] mt-1">{timeAgo(q.createdAt)}</p>
                    {canRespond && (
                      <div className="mt-3 flex gap-2">
                        <button className="btn btn-primary btn-sm" onClick={() => store.respondInquiry(q.id, "accepted")}>Accept</button>
                        <button className="btn btn-danger btn-sm" onClick={() => store.respondInquiry(q.id, "declined")}>Decline</button>
                      </div>
                    )}
                    {q.companyId === user?.id && q.status === "pending" && (
                      <button className="btn btn-ghost btn-sm mt-2" onClick={() => store.respondInquiry(q.id, "closed")}>Withdraw</button>
                    )}
                    <AgreementPanel q={q} />
                  </div>
                );
              })}
            </section>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <div className="card p-5">
            <h3 className="font-semibold">Work with this team</h3>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-[#5f6a63]">Purchase</dt><dd className="font-semibold">{l.salePrice ? formatPKR(l.salePrice) : "Not for sale"}</dd></div>
              <div className="flex justify-between"><dt className="text-[#5f6a63]">Licence / year</dt><dd className="font-semibold">{l.licensePrice ? formatPKR(l.licensePrice) : "Not offered"}</dd></div>
              <div className="flex justify-between"><dt className="text-[#5f6a63]">Sponsorship</dt><dd className="font-semibold">{l.openToSponsorship ? "Open" : "Closed"}</dd></div>
              <div className="flex justify-between"><dt className="text-[#5f6a63]">Hiring</dt><dd className="font-semibold">{l.openToHire ? "Team open" : "Not open"}</dd></div>
            </dl>
            <div className="mt-4 space-y-2">
              {isCompany ? (
                actions.filter((a) => a.show).map((a) => (
                  <button key={a.kind} className={`btn w-full ${a.kind === "demo" ? "btn-secondary" : "btn-primary"}`} onClick={() => open(a.kind)}>{a.label}</button>
                ))
              ) : !user ? (
                <Link href="/login" className="btn btn-primary w-full">Log in as a company to contact the team</Link>
              ) : isMember ? (
                <Link href={`/workspace/${p.id}?tab=listing`} className="btn btn-secondary w-full">{isLead ? "Edit listing" : "Open workspace"}</Link>
              ) : (
                <p className="text-sm text-[#5f6a63]">Only company accounts can send commercial requests.</p>
              )}
            </div>
            <p className="mt-4 text-xs text-[#5f6a63]">Ownership, licensing and revenue-sharing terms are agreed in writing on the platform before any commercial work begins.</p>
          </div>
          <div className="card p-5">
            <h3 className="font-semibold">Completion certificates</h3>
            <p className="text-xs text-[#5f6a63] mt-1">Public, verifiable certificates for each team member.</p>
            <ul className="mt-3 space-y-1.5 text-sm">
              {team.members.map((m) => (
                <li key={m.userId}>
                  <Link href={`/certificate/${p.id}?u=${m.userId}`} className="hover:text-brand-700">{getUser(m.userId)?.name} →</Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex items-center justify-between"><SaveButton kind="project" targetId={p.id} /><ReportButton targetType="project" targetId={p.id} /></div>
        </aside>
      </div>

      <Modal open={modal !== null} onClose={() => setModal(null)} title={modal ? INQUIRY_LABELS[modal.kind] : ""}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!modal) return;
            const r = store.createInquiry(p.id, modal.kind, message, modal.target);
            setMsg(r.ok ? { kind: "success", text: "Sent! The team has been notified." } : { kind: "error", text: r.error });
          }}
        >
          {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
          <Field label="Message"><textarea className="textarea" value={message} onChange={(e) => setMessage(e.target.value)} /></Field>
          <button className="btn btn-primary w-full" disabled={msg?.kind === "success"}>Send</button>
        </form>
      </Modal>
    </Container>
  );
}
