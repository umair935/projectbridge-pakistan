"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { CATEGORIES } from "@/lib/constants";
import { DEMO_ACCOUNTS } from "@/lib/seed";
import ChallengeCard from "@/components/ChallengeCard";
import { BarList, Container } from "@/components/ui";
import { openSearch } from "@/components/CommandPalette";

const STEPS = [
  { n: "01", title: "Find a real problem", text: "Companies post technical challenges with budgets and IP terms; faculty and students share ideas in the Idea Hub." },
  { n: "02", title: "Form a team", text: "Verified students team up across universities, matching skills to roles like AI, Flutter or backend." },
  { n: "03", title: "Get approved", text: "A faculty supervisor approves the team, and the company accepts the proposal for industry projects." },
  { n: "04", title: "Build in a workspace", text: "Milestones, tasks, files, meetings and feedback from both the supervisor and the industry mentor." },
  { n: "05", title: "Evaluate", text: "The company rates the solution, then the university completes the academic evaluation." },
  { n: "06", title: "Commercialise", text: "Finished projects go to the marketplace to be bought, licensed, sponsored — or the team gets hired." },
];

const ROLES_EXTRA = [
  {
    title: "For universities",
    points: ["Verify your students and faculty", "Track industry collaborations", "See project outcomes and deals", "Measure industry relevance"],
  },
];

const ROLES = [
  {
    title: "For students",
    points: ["Verified profile with your university email", "Apply to paid industry FYPs", "Build cross-university teams", "Get a portfolio companies can see"],
  },
  {
    title: "For supervisors",
    points: ["Receive supervision requests from teams", "Accept teams up to your capacity", "Guide projects tied to real industry needs", "See every team you supervise in one place"],
  },
  {
    title: "For companies",
    points: ["Post challenges with budget and IP terms", "Review, shortlist and accept proposals", "Access affordable innovation", "Spot talent before they graduate"],
  },
];

export default function Home() {
  const { db, loginAs, user } = useStore();
  const router = useRouter();
  const open = db.challenges.filter((c) => c.status === "open" && !c.hidden);
  const universities = new Set(db.users.filter((u) => u.university).map((u) => u.university));
  const totalBudget = open.reduce((s, c) => s + c.budget, 0);

  const stats = [
    { value: open.length, label: "Open industry challenges" },
    { value: universities.size, label: "Universities on board" },
    { value: db.teams.length, label: "Active project teams" },
    { value: `${(totalBudget / 100000).toFixed(1)}L`, label: "PKR in sponsorships" },
  ];

  return (
    <>
      {/* Hero */}
      <section className="hero-grid border-b border-[#e6e2d6]">
        <Container className="py-16 sm:py-24 grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-12 items-center">
          <div>
            <span className="chip chip-saffron mb-5">Live demo · all modules</span>
            <h1 className="text-4xl sm:text-6xl font-bold leading-[1.02]">
              Final Year Projects that solve <span className="text-brand-600">real Pakistani</span> industry problems.
            </h1>
            <p className="mt-6 text-lg text-[#4d5a52] max-w-xl">
              ProjectBridge connects students, supervisors and companies across Pakistan. Companies post challenges, students
              build the solutions under academic supervision, and the best work becomes a product.
            </p>
            <button
              type="button"
              onClick={openSearch}
              className="mt-8 w-full max-w-xl flex items-center gap-3 h-14 px-4 rounded-[14px] border border-[#ddd8c8] bg-white text-left text-[#5f6a63] shadow-[0_10px_30px_-20px_rgba(15,90,58,.5)] hover:border-brand-500 transition-colors"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" strokeLinecap="round" />
              </svg>
              <span className="flex-1 truncate">Search challenges, ideas, teams, people…</span>
              <span className="kbd hidden sm:inline-flex">Ctrl K</span>
            </button>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link prefetch={false} href="/challenges" className="btn btn-primary !px-5 !py-3">
                Explore challenges →
              </Link>
              <Link prefetch={false} href={user ? "/dashboard" : "/signup"} className="btn btn-secondary !px-5 !py-3">
                {user ? "Go to dashboard" : "Create an account"}
              </Link>
            </div>
          </div>

          <div className="card p-6 shadow-[0_20px_60px_-30px_rgba(15,90,58,0.45)]">
            <p className="font-display font-semibold text-lg">Try it in one click</p>
            <p className="text-sm text-[#5f6a63] mt-1">Log in as a demo account and explore each role.</p>
            <div className="mt-5 flex flex-col gap-2">
              {DEMO_ACCOUNTS.map((a) => (
                <button
                  key={a.id}
                  onClick={() => {
                    loginAs(a.id);
                    router.push("/dashboard");
                  }}
                  className="flex items-center justify-between rounded-[10px] border border-[#e3dfd2] px-4 py-3 text-left hover:border-brand-500 hover:bg-brand-50 transition"
                >
                  <span>
                    <span className="block text-sm font-semibold">{a.label}</span>
                    <span className="block text-xs text-[#5f6a63]">{a.hint}</span>
                  </span>
                  <span className="text-brand-600 font-semibold text-sm">Enter →</span>
                </button>
              ))}
            </div>
          </div>
        </Container>
      </section>

      {/* Stats */}
      <Container className="-mt-px">
        <div className="grid grid-cols-2 md:grid-cols-4 border-x border-b border-[#e6e2d6] bg-white rounded-b-[14px]">
          {stats.map((s, i) => (
            <div key={s.label} className={`p-6 ${i > 0 ? "md:border-l" : ""} ${i % 2 ? "border-l" : ""} ${i > 1 ? "border-t md:border-t-0" : ""} border-[#efebe0]`}>
              <p className="font-display text-3xl font-bold text-brand-700">{s.value}</p>
              <p className="text-sm text-[#5d6a62] mt-1">{s.label}</p>
            </div>
          ))}
        </div>
      </Container>

      {/* How it works */}
      <Container className="py-20">
        <h2 className="text-3xl font-bold">How it works</h2>
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {STEPS.map((s) => (
            <div key={s.n} className="card p-6">
              <p className="font-display text-saffron-700 font-bold">{s.n}</p>
              <h3 className="mt-3 font-semibold text-lg">{s.title}</h3>
              <p className="mt-2 text-sm text-[#5d6a62]">{s.text}</p>
            </div>
          ))}
        </div>
      </Container>

      {/* Featured challenges */}
      <section className="bg-white border-y border-[#e6e2d6]">
        <Container className="py-20">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-bold">Open industry challenges</h2>
              <p className="mt-2 text-[#5d6a62]">Real problems from Pakistani companies, ready for an FYP team.</p>
            </div>
            <Link prefetch={false} href="/challenges" className="hidden sm:inline-flex btn btn-secondary">
              View all
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {open.slice(0, 3).map((c) => (
              <ChallengeCard key={c.id} c={c} />
            ))}
          </div>
        </Container>
      </section>

      {/* Marketplace */}
      <Container className="pt-20">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold">From FYP to product</h2>
            <p className="mt-2 text-[#5d6a62]">Completed projects on the marketplace, ready to license, buy or sponsor.</p>
          </div>
          <Link prefetch={false} href="/marketplace" className="hidden sm:inline-flex btn btn-secondary">Marketplace</Link>
        </div>
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4">
          {db.projects
            .filter((p) => p.listing?.published)
            .slice(0, 2)
            .map((p) => (
              <Link prefetch={false} key={p.id} href={`/marketplace/${p.id}`} className="card overflow-hidden hover:border-brand-500">
                <div className="bg-gradient-to-br from-brand-700 to-brand-900 px-6 py-5 text-white flex justify-between items-end">
                  <span className="font-display text-2xl font-bold">{p.title}</span>
                  {p.evaluation.academic && <span className="chip !bg-white/15 !text-white">Grade {p.evaluation.academic.grade}</span>}
                </div>
                <p className="p-6 text-[#36443c]">{p.listing?.tagline}</p>
              </Link>
            ))}
        </div>
      </Container>

      {/* Insights teaser */}
      <Container className="pt-20">
        <div className="card p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-[1fr_1.1fr] gap-8 items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-saffron-700">Insights</p>
            <h2 className="mt-2 text-3xl font-bold">What Pakistani industry is asking for</h2>
            <p className="mt-3 text-[#5d6a62]">See which skills companies request most, which fields need help, and which universities lead on industry projects.</p>
            <Link prefetch={false} href="/insights" className="btn btn-secondary mt-5">Open insights →</Link>
          </div>
          <BarList
            items={(() => {
              const m = new Map<string, number>();
              db.challenges.filter((c) => !c.hidden).forEach((c) => c.technologies.forEach((t) => m.set(t, (m.get(t) ?? 0) + 1)));
              return Array.from(m.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([label, value]) => ({ label, value }));
            })()}
          />
        </div>
      </Container>

      {/* Categories */}
      <Container className="py-20">
        <h2 className="text-3xl font-bold">Browse by field</h2>
        <div className="mt-6 flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <Link prefetch={false} key={c} href={`/challenges?category=${encodeURIComponent(c)}`} className="btn btn-secondary">
              {c}
            </Link>
          ))}
        </div>
      </Container>

      {/* Roles */}
      <Container className="pb-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...ROLES, ...ROLES_EXTRA].map((r) => (
            <div key={r.title} className="card p-6">
              <h3 className="text-xl font-bold">{r.title}</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#4d5a52]">
                {r.points.map((p) => (
                  <li key={p} className="flex gap-2">
                    <span className="text-brand-600 font-bold">✓</span>
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Container>
    </>
  );
}
