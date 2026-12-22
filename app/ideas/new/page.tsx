"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import type { Complexity } from "@/lib/types";
import { CATEGORIES, COMPLEXITIES } from "@/lib/constants";
import { Alert, Container, Field, PageHeader, RequireAuth, TagInput } from "@/components/ui";

const TECH = ["Python", "PyTorch", "TensorFlow", "Flutter", "React", "Next.js", "Node.js", "PostgreSQL", "ESP32", "MQTT", "Docker", "AWS"];

function NewIdeaForm() {
  const { createIdea, user } = useStore();
  const router = useRouter();
  const [error, setError] = useState("");
  const [f, setF] = useState({
    title: "",
    description: "",
    category: CATEGORIES[0],
    complexity: "Intermediate" as Complexity,
    skills: [] as string[],
    stack: [] as string[],
    timelineMonths: 8,
    teamSize: 3,
    forSupervision: true,
  });

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (!q.get("title")) return;
    setF((prev) => ({
      ...prev,
      title: q.get("title") ?? "",
      description: q.get("description") ?? "",
      category: q.get("category") ?? prev.category,
      complexity: (q.get("complexity") ?? prev.complexity) as Complexity,
      stack: (q.get("stack") ?? "").split(",").filter(Boolean),
      skills: (q.get("stack") ?? "").split(",").filter(Boolean).slice(0, 3),
      timelineMonths: Number(q.get("months")) || prev.timelineMonths,
      teamSize: Number(q.get("size")) || prev.teamSize,
    }));
  }, []);

  return (
    <Container className="py-12 max-w-3xl">
      <PageHeader title="Publish a project idea" subtitle="Share an idea others can pick up as their FYP. Faculty can offer to supervise it." />
      <form
        className="card p-6 space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          const r = createIdea(f);
          if (r.ok) router.push(`/ideas/${r.id}`);
          else setError(r.error);
        }}
      >
        {error && <Alert>{error}</Alert>}
        <Field label="Title"><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required /></Field>
        <Field label="Description" hint="What problem does it solve, for whom, and what would the final result look like?">
          <textarea className="textarea !min-h-[130px]" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} required />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Category">
            <select className="select" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Complexity">
            <select className="select" value={f.complexity} onChange={(e) => setF({ ...f, complexity: e.target.value as Complexity })}>
              {COMPLEXITIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Estimated timeline (months)"><input className="input" type="number" min={1} max={12} value={f.timelineMonths} onChange={(e) => setF({ ...f, timelineMonths: Number(e.target.value) })} /></Field>
          <Field label="Recommended team size"><input className="input" type="number" min={1} max={6} value={f.teamSize} onChange={(e) => setF({ ...f, teamSize: Number(e.target.value) })} /></Field>
        </div>
        <Field label="Skills required"><TagInput value={f.skills} onChange={(v) => setF({ ...f, skills: v })} suggestions={TECH} /></Field>
        <Field label="Suggested technology stack"><TagInput value={f.stack} onChange={(v) => setF({ ...f, stack: v })} suggestions={TECH} /></Field>
        {user?.role === "faculty" && (
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" className="h-4 w-4 accent-[#157049]" checked={f.forSupervision} onChange={(e) => setF({ ...f, forSupervision: e.target.checked })} />
            I&apos;m willing to supervise a team on this idea
          </label>
        )}
        <button className="btn btn-primary">Publish idea</button>
      </form>
    </Container>
  );
}

export default function NewIdeaPage() {
  return (
    <RequireAuth roles={["student", "faculty"]}>
      <NewIdeaForm />
    </RequireAuth>
  );
}
