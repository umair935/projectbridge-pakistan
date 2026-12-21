"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { formatDate } from "@/lib/constants";
import { Container, EmptyState, Spinner, toast } from "@/components/ui";

/** Public, printable completion certificate: /certificate/<projectId>?u=<userId> */
export default function CertificatePage() {
  const { id } = useParams<{ id: string }>();
  const { ready, getProject, getTeam, getUser, getChallenge } = useStore();
  const [memberId, setMemberId] = useState<string | null>(null);

  useEffect(() => {
    setMemberId(new URLSearchParams(window.location.search).get("u"));
  }, []);

  if (!ready) return <Spinner />;
  const p = getProject(id);
  const team = getTeam(p?.teamId);
  if (!p || !team || p.status !== "completed")
    return (
      <Container className="py-16">
        <EmptyState title="Certificate not found" text="Certificates are issued once a project's academic evaluation is complete." action={<Link href="/marketplace" className="btn btn-primary">Marketplace</Link>} />
      </Container>
    );

  const memberIds = team.members.map((m) => m.userId);
  const selectedId = memberId && memberIds.includes(memberId) ? memberId : memberIds[0];
  const member = getUser(selectedId);
  const role = team.members.find((m) => m.userId === selectedId)?.role;
  const sup = getUser(team.supervisorId);
  const ch = getChallenge(team.challengeId);
  const company = getUser(ch?.companyId);
  const certNo = `PB-${p.id.replace(/^pr_/, "").toUpperCase()}-${(selectedId ?? "").replace(/^[a-z]+_/, "").toUpperCase()}`;

  return (
    <Container className="py-10">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 mb-6">
        <Link href={p.listing?.published ? `/marketplace/${p.id}` : `/workspace/${p.id}`} className="text-sm text-[#5d6a62] hover:text-ink">← Back to {p.title}</Link>
        <div className="flex flex-wrap items-center gap-2">
          {memberIds.length > 1 && (
            <select
              className="select !w-auto !py-2"
              value={selectedId}
              onChange={(e) => {
                setMemberId(e.target.value);
                window.history.replaceState(null, "", `/certificate/${p.id}?u=${e.target.value}`);
              }}
              aria-label="Team member"
            >
              {memberIds.map((m) => <option key={m} value={m}>{getUser(m)?.name}</option>)}
            </select>
          )}
          <button
            className="btn btn-secondary"
            onClick={() => {
              navigator.clipboard?.writeText(window.location.href).then(() => toast("Verification link copied"));
            }}
          >
            Copy verification link
          </button>
          <button className="btn btn-primary" onClick={() => window.print()}>Print / save as PDF</button>
        </div>
      </div>

      <article className="print-page relative mx-auto max-w-4xl bg-white border border-[#e6e2d6] rounded-[18px] shadow-[0_30px_80px_-50px_rgba(15,90,58,.6)] overflow-hidden">
        <div className="absolute inset-3 rounded-[12px] border-2 border-brand-100 pointer-events-none" aria-hidden />
        <div className="absolute inset-x-0 top-0 h-2 bg-brand-600" aria-hidden />
        <div className="relative px-8 sm:px-16 py-12 sm:py-16 text-center">
          <div className="flex items-center justify-center gap-2">
            <svg width="34" height="34" viewBox="0 0 32 32" aria-hidden>
              <rect width="32" height="32" rx="8" fill="#157049" />
              <path d="M5 21c3.5-7 18.5-7 22 0" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" />
              <path d="M9 21v-3.5M16 21v-6M23 21v-3.5" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
              <path d="M4 21h24" stroke="#e29a2d" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
            <span className="font-display font-bold text-lg">ProjectBridge Pakistan</span>
          </div>
          <p className="mt-8 text-xs font-semibold uppercase tracking-[0.3em] text-saffron-700">Certificate of completion</p>
          <p className="mt-6 text-sm text-[#5d6a62]">This certifies that</p>
          <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold text-ink">{member?.name}</h1>
          <p className="mt-2 text-sm text-[#5d6a62]">{member?.university}{member?.program ? ` · ${member.program}` : ""}</p>
          <p className="mt-6 max-w-xl mx-auto text-[#36443c] leading-relaxed">
            successfully completed the Final Year Project <b className="text-ink">“{p.title}”</b> as <b className="text-ink">{role}</b> in team {team.name}
            {company ? <>, an industry-sponsored project with <b className="text-ink">{company.name}</b></> : ""}.
          </p>
          <div className="mt-8 inline-flex flex-wrap justify-center gap-3">
            {p.evaluation.academic && <span className="chip chip-brand !text-sm !px-3 !py-1">Academic grade {p.evaluation.academic.grade}</span>}
            {p.evaluation.industry && <span className="chip chip-saffron !text-sm !px-3 !py-1">Industry rating {p.evaluation.industry.rating}/5</span>}
            {p.completedAt && <span className="chip !text-sm !px-3 !py-1">Completed {formatDate(p.completedAt)}</span>}
          </div>
          <div className={`mt-12 grid ${company ? "sm:grid-cols-2" : ""} gap-8 max-w-2xl mx-auto`}>
            <div>
              <p className="font-display text-xl italic text-ink">{sup?.name}</p>
              <div className="mt-1 border-t border-[#cfc9b6] pt-2 text-xs text-[#5d6a62]">Faculty supervisor · {sup?.university}</div>
            </div>
            {company && (
              <div>
                <p className="font-display text-xl italic text-ink">{company.name}</p>
                <div className="mt-1 border-t border-[#cfc9b6] pt-2 text-xs text-[#5d6a62]">Industry partner</div>
              </div>
            )}
          </div>
          <p className="mt-10 text-[11px] text-[#8a948d] font-mono">Certificate no. {certNo} · Verify at projectbridge-pakistan.vercel.app/certificate/{p.id}</p>
        </div>
      </article>
      <p className="no-print mt-4 text-center text-xs text-[#8a948d]">Demo certificate generated from ProjectBridge demo data.</p>
    </Container>
  );
}
