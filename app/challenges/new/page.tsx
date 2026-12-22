"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useStore } from "@/lib/store";
import type { IpTerms } from "@/lib/types";
import { CATEGORIES, IP_LABELS } from "@/lib/constants";
import { Alert, Container, Field, PageHeader, RequireAuth, TagInput } from "@/components/ui";

const TECH = ["Python", "PyTorch", "TensorFlow", "OpenCV", "Flutter", "React", "Node.js", "PostgreSQL", "ESP32", "MQTT", "Docker", "AWS"];

function NewChallengeForm() {
  const { createChallenge } = useStore();
  const router = useRouter();
  const [error, setError] = useState("");
  const [f, setF] = useState({
    title: "",
    category: CATEGORIES[0],
    description: "",
    businessRequirements: "",
    technologies: [] as string[],
    deliverables: "",
    durationMonths: 8,
    budget: 0,
    studentsRequired: 3,
    preferredDisciplines: "",
    ipTerms: "license" as IpTerms,
    ipNotes: "",
    deadline: "",
  });
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF({ ...f, [k]: v });

  return (
    <Container className="py-12 max-w-3xl">
      <PageHeader title="Post an industry challenge" subtitle="Describe a real problem your company wants solved. Student teams will send proposals." />
      <form
        className="card p-6 space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!f.technologies.length) return setError("Add at least one required technology.");
          if (!f.deadline) return setError("Please set an application deadline.");
          const r = createChallenge(f);
          if (r.ok) router.push(`/challenges/${r.id}`);
          else setError(r.error);
        }}
      >
        {error && <Alert>{error}</Alert>}
        <Field label="Challenge title">
          <input className="input" value={f.title} onChange={(e) => set("title", e.target.value)} required placeholder="e.g. AI-based fabric defect detection" />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Category">
            <select className="select" value={f.category} onChange={(e) => set("category", e.target.value)}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Application deadline">
            <input className="input" type="date" value={f.deadline} onChange={(e) => set("deadline", e.target.value)} required />
          </Field>
        </div>
        <Field label="Problem description">
          <textarea className="textarea" value={f.description} onChange={(e) => set("description", e.target.value)} required placeholder="What problem are you facing today?" />
        </Field>
        <Field label="Business requirements">
          <textarea className="textarea" value={f.businessRequirements} onChange={(e) => set("businessRequirements", e.target.value)} required placeholder="Constraints, scale, success criteria…" />
        </Field>
        <Field label="Required technologies" hint="Press Enter after each one.">
          <TagInput value={f.technologies} onChange={(v) => set("technologies", v)} suggestions={TECH} />
        </Field>
        <Field label="Expected solution & deliverables">
          <textarea className="textarea" value={f.deliverables} onChange={(e) => set("deliverables", e.target.value)} required />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Field label="Duration (months)">
            <input className="input" type="number" min={1} max={12} value={f.durationMonths} onChange={(e) => set("durationMonths", Number(e.target.value))} />
          </Field>
          <Field label="Budget (PKR)" hint="0 = mentorship only">
            <input className="input" type="number" min={0} step={10000} value={f.budget} onChange={(e) => set("budget", Number(e.target.value))} />
          </Field>
          <Field label="Students required">
            <input className="input" type="number" min={1} max={8} value={f.studentsRequired} onChange={(e) => set("studentsRequired", Number(e.target.value))} />
          </Field>
        </div>
        <Field label="Preferred universities or disciplines (optional)">
          <input className="input" value={f.preferredDisciplines} onChange={(e) => set("preferredDisciplines", e.target.value)} placeholder="e.g. CS, Electrical" />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Intellectual property terms">
            <select className="select" value={f.ipTerms} onChange={(e) => set("ipTerms", e.target.value as IpTerms)}>
              {(Object.keys(IP_LABELS) as IpTerms[]).map((k) => <option key={k} value={k}>{IP_LABELS[k]}</option>)}
            </select>
          </Field>
          <Field label="IP / commercialisation notes">
            <input className="input" value={f.ipNotes} onChange={(e) => set("ipNotes", e.target.value)} placeholder="e.g. revenue split, licence scope" />
          </Field>
        </div>
        <button className="btn btn-primary">Publish challenge</button>
      </form>
    </Container>
  );
}

export default function NewChallengePage() {
  return (
    <RequireAuth roles={["company"]}>
      <NewChallengeForm />
    </RequireAuth>
  );
}
