"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";

export default function Footer() {
  const { resetDemo, mode } = useStore();
  return (
    <footer className="border-t border-[#e6e2d6] mt-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 flex flex-col md:flex-row gap-6 md:items-center justify-between text-sm text-[#5d6a62]">
        <div>
          <p className="font-display font-semibold text-ink">ProjectBridge Pakistan</p>
          <p className="mt-1 max-w-md">
            Turning Final Year Projects into real industry solutions.{" "}
            {mode === "remote" ? "Accounts and data are shared live between all users." : "Demo mode — data is stored in your browser only."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link href="/challenges" className="hover:text-ink">Challenges</Link>
          <Link href="/ideas" className="hover:text-ink">Ideas</Link>
          <Link href="/marketplace" className="hover:text-ink">Marketplace</Link>
          <Link href="/insights" className="hover:text-ink">Insights</Link>
          <Link href="/supervisors" className="hover:text-ink">Supervisors</Link>
          {mode !== "remote" && (
          <button
            onClick={() => {
              if (window.confirm("Reset all demo data in this browser?")) resetDemo();
            }}
            className="hover:text-ink underline underline-offset-2"
          >
            Reset demo data
          </button>
          )}
          <a href="https://github.com/umair935" target="_blank" rel="noreferrer" className="hover:text-ink">
            Built by Umair
          </a>
        </div>
      </div>
    </footer>
  );
}
