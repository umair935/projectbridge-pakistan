"use client";

import Link from "next/link";
import { useState } from "react";
import { useStore } from "@/lib/store";
import { Alert, Field } from "@/components/ui";

export default function ForgotPage() {
  const { requestPasswordReset } = useStore();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-3xl font-bold">Reset your password</h1>
      <p className="mt-2 text-[#5d6a62]">Enter your account email and we&apos;ll send you a reset link.</p>
      <form
        className="card p-6 mt-8 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          const r = await requestPasswordReset(email);
          setBusy(false);
          if (r.ok) setSent(true);
          else setError(r.error);
        }}
      >
        {sent && <Alert kind="success">If an account exists for {email}, a reset link is on its way. Check your inbox and spam folder.</Alert>}
        {error && <Alert>{error}</Alert>}
        <Field label="Email">
          <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <button className="btn btn-primary w-full !py-3" disabled={busy}>
          {busy ? "Sending…" : "Send reset link"}
        </button>
        <p className="text-sm text-center">
          <Link href="/login" className="text-brand-700 font-semibold">
            Back to log in
          </Link>
        </p>
      </form>
    </div>
  );
}
