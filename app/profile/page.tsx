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

        <Field label={user.role === "company" ? "Company name" : user.role === "university" ? "Institution name" : "Full name"}>
          <input className="input" {...text("name")} required />
        </Field>
        <Field label={user.role === "company" ? "About the company" : user.role === "university" ? "About the institution" : "Short bio"}>
          <textarea className="textarea" {...text("bio")} placeholder="A couple of lines about you or your work" />
        </Field>

        {user.role === "student" && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field label="Portfolio website">
                <input className="input" {...text("portfolioUrl")} placeholder="https://" />
              </Field>
              <Field label="GitHub">
                <input className="input" {...text("github")} placeholder="https://github.com/username" />
              </Field>
              <Field label="LinkedIn">
                <input className="input" {...text("linkedin")} placeholder="https://linkedin.com/in/username" />
              </Field>
            </div>
            <Field label="Certifications">
              <div className="space-y-2">
                {(form.certifications ?? []).map((c, i) => (
                  <div key={i} className="grid grid-cols-[1fr_1fr_90px_auto] gap-2">
                    <input className="input" placeholder="Certificate" value={c.name} onChange={(e) => set("certifications", (form.certifications ?? []).map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                    <input className="input" placeholder="Issuer" value={c.issuer} onChange={(e) => set("certifications", (form.certifications ?? []).map((x, j) => (j === i ? { ...x, issuer: e.target.value } : x)))} />
                    <input className="input" placeholder="Year" value={c.year} onChange={(e) => set("certifications", (form.certifications ?? []).map((x, j) => (j === i ? { ...x, year: e.target.value } : x)))} />
                    <button type="button" className="btn btn-ghost btn-sm" aria-label="Remove certification" onClick={() => set("certifications", (form.certifications ?? []).filter((_, j) => j !== i))}>✕</button>
                  </div>
                ))}
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => set("certifications", [...(form.certifications ?? []), { name: "", issuer: "", year: "" }])}>+ Add certification</button>
              </div>
            </Field>
            <Field label="Achievements" hint="Awards, competitions, scholarships. Press Enter after each.">
              <TagInput value={form.achievements ?? []} onChange={(v) => set("achievements", v)} />
            </Field>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" className="h-4 w-4 accent-[#157049]" checked={!!form.openToWork} onChange={(e) => set("openToWork", e.target.checked)} />
              Open to internships and jobs (companies can find you in talent search)
            </label>
          </>
        )}

        {user.role === "faculty" && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

        {user.role === "university" && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Website"><input className="input" {...text("website")} placeholder="https://" /></Field>
              <Field label="HEC recognition code"><input className="input" {...text("hecCode")} placeholder="Optional" /></Field>
            </div>
            <Field label="Departments"><TagInput value={form.departments ?? []} onChange={(v) => set("departments", v)} placeholder="e.g. Computer Science" /></Field>
          </>
        )}

        {user.role !== "company" && user.role !== "admin" && (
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
