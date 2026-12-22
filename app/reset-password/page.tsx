"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useStore } from "@/lib/store";
import { Alert, Field } from "@/components/ui";

export default function ResetPasswordPage() {
  const { updatePassword, logout } = useStore();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-3xl font-bold">Choose a new password</h1>
      <p className="mt-2 text-[#5d6a62]">Open this page from the link in your reset email.</p>
      <form
        className="card p-6 mt-8 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (password !== confirm) return setError("The two passwords don't match.");
          setBusy(true);
          setError("");
          const r = await updatePassword(password);
          setBusy(false);
          if (!r.ok) return setError(r.error.includes("session") ? "This reset link has expired. Request a new one." : r.error);
          await logout();
          router.push("/login?reset=1");
        }}
      >
        {error && <Alert>{error}</Alert>}
        <Field label="New password" hint="At least 6 characters.">
          <input className="input" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
        </Field>
        <Field label="Confirm new password">
          <input className="input" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={6} />
        </Field>
        <button className="btn btn-primary w-full !py-3" disabled={busy}>
          {busy ? "Saving…" : "Save new password"}
        </button>
      </form>
    </div>
  );
}
