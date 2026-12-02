"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import type { User } from "@/lib/types";
import { CATEGORIES, UNIVERSITIES } from "@/lib/constants";
import { Alert, Container, Field, PageHeader, RequireAuth, TagInput, VerifiedBadge } from "@/components/ui";

const SKILL_SUGGESTIONS = ["Python", "React", "Flutter", "Node.js", "TensorFlow", "PyTorch", "OpenCV", "SQL", "Figma", "Docker", "ESP32", "AWS"];

function ProfileForm() {
  const { user, updateProfile } = useStore();
  const [form, setForm] = useState<User | null>(user);
  const [saved, setSaved] = useState(false);
  const [welcome, setWelcome] = useState(false);

  useEffect(() => {
    setWelcome(new URLSearchParams(window.location.search).has("welcome"));
  }, []);

  if (!user || !form) return null;
  const set = <K extends keyof User>(k: K, v: User[K]) => {
    setForm({ ...form, [k]: v });
    setSaved(false);
  };
  const text = (k: keyof User) => ({
    value: (form[k] as string | undefined) ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(k, e.target.value as never),
  });

  return (
    <Container className="py-12 max-w-3xl">
      <PageHeader
        title="Edit profile"
        subtitle="A complete profile helps teams, supervisors and companies find you."
        action={
          <Link href={`/u/${user.id}`} className="btn btn-secondary">
            View public profile
          </Link>
        }
      />
      {welcome && (
        <div className="mb-6">
          <Alert kind="success">Account created! Fill in your details below to get started.</Alert>
        </div>
      )}
      <form
        className="card p-6 space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          updateProfile(form);
          setSaved(true);
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-[#5d6a62]">{user.email}</p>
          <VerifiedBadge verified={user.verified} />
        </div>

        <Field label={user.role === "company" ? "Company name" : "Full name"}>
          <input className="input" {...text("name")} required />
        </Field>
        <Field label={user.role === "company" ? "About the company" : "Short bio"}>
          <textarea className="textarea" {...text("bio")} placeholder="A couple of lines about you or your work" />
        </Field>

        {user.role === "student" && (
          <>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="University">
                <select className="select" {...text("university")}>
                  <option value="">Select…</option>
                  {UNIVERSITIES.map((u) => (
                    <option key={u}>{u}</option>
                  ))}
                </select>
              </Field>
              <Field label="Department">
                <input className="input" {...text("department")} />
              </Field>
              <Field label="Degree program">
                <input className="input" {...text("program")} placeholder="e.g. BS Computer Science" />
              </Field>
              <Field label="Semester">
                <input className="input" type="number" min={1} max={10} value={form.semester ?? ""} onChange={(e) => set("semester", e.target.value ? Number(e.target.value) : undefined)} />
              </Field>
            </div>
            <Field label="Skills" hint="Press Enter after each skill. Used to match you with challenges.">
              <TagInput value={form.skills} onChange={(v) => set("skills", v)} placeholder="e.g. Python, Flutter" suggestions={SKILL_SUGGESTIONS} />
            </Field>
            <Field label="Interests">
              <TagInput value={form.interests} onChange={(v) => set("interests", v)} placeholder="e.g. AI/ML" suggestions={CATEGORIES} />
            </Field>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="GitHub">
                <input className="input" {...text("github")} placeholder="https://github.com/username" />
              </Field>
              <Field label="LinkedIn">
                <input className="input" {...text("linkedin")} placeholder="https://linkedin.com/in/username" />
              </Field>
            </div>
          </>
        )}

        {user.role === "faculty" && (
          <>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="University">
                <select className="select" {...text("university")}>
                  <option value="">Select…</option>
                  {UNIVERSITIES.map((u) => (
                    <option key={u}>{u}</option>
                  ))}
                </select>
              </Field>
              <Field label="Department">
                <input className="input" {...text("department")} />
              </Field>
              <Field label="Designation">
                <input className="input" {...text("designation")} placeholder="e.g. Assistant Professor" />
              </Field>
              <Field label="Highest qualification">
                <input className="input" {...text("qualifications")} placeholder="e.g. PhD Computer Science" />
              </Field>
            </div>
            <Field label="Research interests">
              <TagInput value={form.researchInterests ?? []} onChange={(v) => set("researchInterests", v)} suggestions={CATEGORIES} />
            </Field>
            <div className="grid sm:grid-cols-2 gap-4 items-end">
              <Field label="Max teams I can supervise">
                <input className="input" type="number" min={1} max={15} value={form.maxTeams ?? 3} onChange={(e) => set("maxTeams", Number(e.target.value))} />
              </Field>
              <label className="flex items-center gap-2 text-sm font-medium pb-2.5">
                <input type="checkbox" className="h-4 w-4 accent-[#157049]" checked={!!form.acceptingSupervision} onChange={(e) => set("acceptingSupervision", e.target.checked)} />
                Accepting new teams
              </label>
            </div>
          </>
        )}

        {user.role === "company" && (
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Industry">
              <input className="input" {...text("industry")} />
            </Field>
            <Field label="City">
              <input className="input" {...text("city")} />
            </Field>
            <Field label="Company size">
              <select className="select" {...text("companySize")}>
                <option value="">Select…</option>
                {["1–50 employees", "50–200 employees", "200–1,000 employees", "1,000+ employees"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field label="Website">
              <input className="input" {...text("website")} placeholder="https://" />
            </Field>
          </div>
        )}

        {user.role !== "company" && (
          <Field label="City">
            <input className="input" {...text("city")} />
          </Field>
        )}

        <div className="flex items-center gap-3 pt-2">
          <button className="btn btn-primary">Save changes</button>
          {saved && <span className="text-sm text-brand-700 font-semibold">✓ Saved</span>}
        </div>
      </form>
    </Container>
  );
}

export default function ProfilePage() {
  return (
    <RequireAuth>
      <ProfileForm />
    </RequireAuth>
  );
}
