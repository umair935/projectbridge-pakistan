"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useStore } from "@/lib/store";
import type { Role } from "@/lib/types";
import { UNIVERSITIES, isAcademicEmail } from "@/lib/constants";
import { Alert, Field } from "@/components/ui";

const ROLE_OPTIONS: { role: Role; title: string; text: string }[] = [
  { role: "student", title: "Student", text: "Find industry FYPs, form teams and request supervisors." },
  { role: "faculty", title: "Faculty / Supervisor", text: "Supervise teams and connect them with industry." },
  { role: "company", title: "Company", text: "Post real problems and work with student teams." },
  { role: "university", title: "University", text: "Register your institution, verify students and track outcomes." },
];

export default function SignupPage() {
  const { signup, mode } = useStore();
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const router = useRouter();
  const [role, setRole] = useState<Role>("student");
  const [form, setForm] = useState({ name: "", email: "", password: "", university: "", department: "", industry: "", city: "" });
  const [error, setError] = useState("");
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  const academic = isAcademicEmail(form.email);

  if (sentTo)
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-3xl font-bold">Check your email</h1>
        <p className="mt-3 text-[#5d6a62]">
          We sent a confirmation link to <span className="font-semibold text-[#1f2a24]">{sentTo}</span>. Open it to activate your account, then log in.
        </p>
        <p className="mt-2 text-sm text-[#5f6a63]">No email after a few minutes? Check your spam folder.</p>
        <Link href="/login" className="btn btn-primary mt-6">
          Go to log in
        </Link>
      </div>
    );

  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="text-3xl font-bold">Create your account</h1>
      <p className="mt-2 text-[#5d6a62]">Choose how you&apos;ll use ProjectBridge.</p>

      <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-3">
        {ROLE_OPTIONS.map((o) => (
          <button
            key={o.role}
            type="button"
            onClick={() => setRole(o.role)}
            className={`card p-4 text-left transition ${role === o.role ? "!border-brand-600 ring-2 ring-brand-100" : "hover:border-[#cfc9b6]"}`}
            aria-pressed={role === o.role}
          >
            <p className="font-semibold">{o.title}</p>
            <p className="text-xs text-[#5f6a63] mt-1">{o.text}</p>
          </button>
        ))}
      </div>

      <form
        className="card p-6 mt-4 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          const r = await signup({ role, ...form });
          setBusy(false);
          if (!r.ok) setError(r.error);
          else if (r.pending) setSentTo(form.email.trim());
          else router.push("/profile?welcome=1");
        }}
      >
        {error && <Alert>{error}</Alert>}
        <Field label={role === "company" ? "Company name" : role === "university" ? "University name" : "Full name"}>
          <input className="input" value={form.name} onChange={set("name")} required />
        </Field>
        <Field
          label={role === "company" ? "Work email" : role === "university" ? "Official email (e.g. ORIC office)" : "University email"}
          hint={role === "company" || role === "university" ? "Organisation accounts are verified by the ProjectBridge team." : "Use your .edu.pk email to get a verified badge."}
        >
          <input className="input" type="email" value={form.email} onChange={set("email")} required />
          {(role === "student" || role === "faculty") && form.email.includes("@") && (
            <p className={`mt-1 text-xs font-semibold ${academic ? "text-brand-700" : "text-saffron-700"}`}>
              {academic ? "✓ Academic email — you'll be verified automatically" : "Not a .edu.pk address — your account will be unverified"}
            </p>
          )}
        </Field>
        <Field label="Password" hint="At least 6 characters.">
          <input className="input" type="password" value={form.password} onChange={set("password")} required minLength={6} />
        </Field>

        {role === "university" ? (
          <Field label="City">
            <input className="input" value={form.city} onChange={set("city")} placeholder="e.g. Islamabad" />
          </Field>
        ) : role !== "company" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="University">
              <select className="select" value={form.university} onChange={set("university")} required>
                <option value="">Select…</option>
                {UNIVERSITIES.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            </Field>
            <Field label="Department">
              <input className="input" value={form.department} onChange={set("department")} placeholder="e.g. Computer Science" />
            </Field>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Industry">
              <input className="input" value={form.industry} onChange={set("industry")} placeholder="e.g. Textiles" />
            </Field>
            <Field label="City">
              <input className="input" value={form.city} onChange={set("city")} placeholder="e.g. Lahore" />
            </Field>
          </div>
        )}

        <button className="btn btn-primary w-full !py-3" disabled={busy}>
          {busy ? "Creating account…" : "Create account"}
        </button>
        <p className="text-xs text-center text-[#5f6a63]">
          {mode === "local" ? "Demo mode: your account is saved only in this browser." : "Your account is saved securely and works on any device."}
        </p>
        <p className="text-sm text-center text-[#5d6a62]">
          Already have an account?{" "}
          <Link href="/login" className="text-brand-700 font-semibold">
            Log in
          </Link>
        </p>
      </form>
    </div>
  );
}
