"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useStore } from "@/lib/store";
import { DEMO_ACCOUNTS } from "@/lib/seed";
import { DEMO_PASSWORD } from "@/lib/constants";
import { Alert, Avatar, Field } from "@/components/ui";

export default function LoginPage() {
  const { login, loginAs, getUser } = useStore();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-3xl font-bold">Welcome back</h1>
      <p className="mt-2 text-[#5d6a62]">Log in to your ProjectBridge account.</p>

      <form
        className="card p-6 mt-8 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const r = login(email, password);
          if (r.ok) router.push("/dashboard");
          else setError(r.error);
        }}
      >
        {error && <Alert>{error}</Alert>}
        <Field label="Email">
          <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Password">
          <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        <button className="btn btn-primary w-full !py-3">Log in</button>
        <p className="text-sm text-center text-[#5d6a62]">
          New here?{" "}
          <Link href="/signup" className="text-brand-700 font-semibold">
            Create an account
          </Link>
        </p>
      </form>

      <div className="mt-8">
        <p className="text-sm font-semibold text-[#36443c]">Or use a demo account</p>
        <p className="text-xs text-[#7a857e] mt-0.5">All demo accounts use the password “{DEMO_PASSWORD}”.</p>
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
                  <span className="block text-xs text-[#7a857e] truncate">{u.email}</span>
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
