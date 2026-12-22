"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useStore } from "@/lib/store";
import { DEMO_ACCOUNTS } from "@/lib/seed";
import { DEMO_PASSWORD } from "@/lib/constants";
import { Alert, Avatar, Field } from "@/components/ui";

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const { login, loginAs, getUser, mode } = useStore();
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const live = mode !== "local";

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-3xl font-bold">Welcome back</h1>
      <p className="mt-2 text-[#5d6a62]">Log in to your ProjectBridge account.</p>

      <form
        className="card p-6 mt-8 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          const r = await login(email, password);
          setBusy(false);
          if (r.ok) router.push("/dashboard");
          else setError(r.error);
        }}
      >
        {params.get("confirmed") && !error && <Alert kind="success">Email confirmed. You can log in now.</Alert>}
        {params.get("reset") && !error && <Alert kind="success">Password updated. Log in with your new password.</Alert>}
        {error && <Alert>{error}</Alert>}
        <Field label="Email">
          <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Password">
          <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        <button className="btn btn-primary w-full !py-3" disabled={busy}>
          {busy ? "Logging in…" : "Log in"}
        </button>
        {live && (
          <p className="text-sm text-center">
            <Link href="/forgot" className="text-brand-700 font-semibold">
              Forgot password?
            </Link>
          </p>
        )}
        <p className="text-sm text-center text-[#5d6a62]">
          New here?{" "}
          <Link href="/signup" className="text-brand-700 font-semibold">
            Create an account
          </Link>
        </p>
      </form>

      <div className="mt-8">
        <p className="text-sm font-semibold text-[#36443c]">Or try a demo account</p>
        <p className="text-xs text-[#5f6a63] mt-0.5">
          {live
            ? "Demo accounts open a private sandbox in this browser. Nothing you do there reaches real users."
            : `All demo accounts use the password “${DEMO_PASSWORD}”.`}
        </p>
        <div className="mt-3 space-y-2">
          {DEMO_ACCOUNTS.map((a) => {
            const u = getUser(a.id);
            if (!u) return null;
            return (
              <button
                key={a.id}
                onClick={() => {
                  loginAs(a.id);
                  router.push("/dashboard");
                }}
                className="card w-full p-3 flex items-center gap-3 text-left hover:border-brand-500"
              >
                <Avatar user={u} size={36} />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold">{u.name}</span>
                  <span className="block text-xs text-[#5f6a63] truncate">{u.email || a.hint}</span>
                </span>
                <span className="chip">{a.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
