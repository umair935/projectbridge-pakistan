"use client";

import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";

/** Shown while a visitor explores a demo account on a site that has real, shared accounts. */
export default function SandboxBanner() {
  const { mode, user, logout } = useStore();
  const router = useRouter();
  if (mode !== "sandbox") return null;
  return (
    <div className="bg-[#fdf3e2] border-b border-[#f0dcb8] text-sm text-[#5a3a0c]">
      <div className="mx-auto max-w-7xl px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        <p>
          <span className="font-semibold">Demo sandbox{user ? ` · ${user.name}` : ""}.</span> Changes stay in this browser and real users never see them.
        </p>
        <button
          className="font-semibold underline underline-offset-2"
          onClick={async () => {
            await logout();
            router.push("/");
          }}
        >
          Exit demo
        </button>
      </div>
    </div>
  );
}
