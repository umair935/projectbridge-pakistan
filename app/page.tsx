"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { CATEGORIES } from "@/lib/constants";
import { DEMO_ACCOUNTS } from "@/lib/seed";
import ChallengeCard from "@/components/ChallengeCard";
import { Container } from "@/components/ui";

const STEPS = [
  { n: "01", title: "Companies post real problems", text: "Pakistani companies publish technical challenges with budgets, deliverables and clear IP terms." },
  { n: "02", title: "Students form teams", text: "Verified students team up across universities, matching skills to roles like AI, Flutter or backend." },
  { n: "03", title: "Supervisors approve", text: "Faculty review and take on teams, so every project still counts as an academic FYP." },
  { n: "04", title: "Solutions get adopted", text: "Companies shortlist proposals, work with the team, and can license or buy the finished product." },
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
  const open = db.challenges.filter((c) => c.status === "open");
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
        <Container className="py-16 sm:py-24 grid lg:grid-cols-[1.2fr_1fr] gap-12 items-center">
          <div>
            <span className="chip chip-saffron mb-5">Phase 1 · Live demo</span>
            <h1 className="text-4xl sm:text-6xl font-bold leading-[1.02]">
              Final Year Projects that solve <span className="text-brand-600">real Pakistani</span> industry problems.
            </h1>
            <p className="mt-6 text-lg text-[#4d5a52] max-w-xl">
              ProjectBridge connects students, supervisors and companies across Pakistan. Companies post challenges, students
              build the solutions under academic supervision, and the best work becomes a product.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/challenges" className="btn btn-primary !px-5 !py-3">
                Explore challenges →
              </Link>
              <Link href={user ? "/dashboard" : "/signup"} className="btn btn-secondary !px-5 !py-3">
                {user ? "Go to dashboard" : "Create an account"}
              </Link>
            </div>
          </div>

          <div className="card p-6 shadow-[0_20px_60px_-30px_rgba(15,90,58,0.45)]">
            <p className="font-display font-semibold text-lg">Try it in one click</p>
            <p className="text-sm text-[#66726b] mt-1">Log in as a demo account and explore each role.</p>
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
                    <span className="block text-xs text-[#7a857e]">{a.hint}</span>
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
        <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {STEPS.map((s) => (
            <div key={s.n} className="card p-6">
              <p className="font-display text-saffron-500 font-bold">{s.n}</p>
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
            <Link href="/challenges" className="hidden sm:inline-flex btn btn-secondary">
              View all
            </Link>
          </div>
          <div className="mt-8 grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {open.slice(0, 3).map((c) => (
              <ChallengeCard key={c.id} c={c} />
            ))}
          </div>
        </Container>
      </section>

      {/* Categories */}
      <Container className="py-20">
        <h2 className="text-3xl font-bold">Browse by field</h2>
        <div className="mt-6 flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <Link key={c} href={`/challenges?category=${encodeURIComponent(c)}`} className="btn btn-secondary">
              {c}
            </Link>
          ))}
        </div>
      </Container>

      {/* Roles */}
      <Container className="pb-8">
        <div className="grid md:grid-cols-3 gap-4">
          {ROLES.map((r) => (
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
