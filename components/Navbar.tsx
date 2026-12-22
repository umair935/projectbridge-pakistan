"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { Avatar } from "./ui";
import { openSearch } from "./CommandPalette";

const LINKS = [
  { href: "/challenges", label: "Challenges" },
  { href: "/ideas", label: "Ideas" },
  { href: "/teams", label: "Teams" },
  { href: "/marketplace", label: "Marketplace" },
  { href: "/students", label: "People" },
  { href: "/insights", label: "Insights" },
];

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 shrink-0">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="8" fill="#157049" />
        <path d="M5 21c3.5-7 18.5-7 22 0" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <path d="M9 21v-3.5M16 21v-6M23 21v-3.5" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        <path d="M4 21h24" stroke="#e29a2d" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <span className="font-display font-bold text-lg leading-none">
        ProjectBridge<span className="text-brand-600"> PK</span>
      </span>
    </Link>
  );
}

export default function Navbar() {
  const { user, ready, db, logout, unreadConversations } = useStore();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const unread = user ? db.notifications.filter((n) => n.userId === user.id && !n.read).length : 0;
  const active = (href: string) =>
    pathname === href || pathname.startsWith(href + "/") || (href === "/students" && pathname.startsWith("/supervisors"));

  return (
    <header className="sticky top-0 z-40 bg-paper/90 backdrop-blur border-b border-[#e6e2d6]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center gap-6">
        <Logo />
        <nav className="hidden lg:flex items-center gap-0.5 text-sm">
          {[...(ready && user ? [{ href: "/dashboard", label: "Dashboard" }] : []), ...LINKS].map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`px-2.5 py-2 rounded-lg font-medium transition-colors ${active(l.href) ? "text-brand-700 bg-brand-50" : "text-[#46534b] hover:text-ink hover:bg-[#ece8dc]"}`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={openSearch}
            className="hidden xl:inline-flex items-center gap-2 h-9 pl-3 pr-1.5 rounded-[10px] border border-[#e0dbcc] bg-white text-sm text-[#5f6a63] hover:border-[#cfc9b6] transition-colors"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" strokeLinecap="round" />
            </svg>
            <span className="pr-6">Search…</span>
            <span className="kbd">Ctrl K</span>
          </button>
          <button type="button" onClick={openSearch} className="xl:hidden btn btn-ghost btn-sm !px-2" aria-label="Search">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" strokeLinecap="round" />
            </svg>
          </button>
          {ready && user ? (
            <>
              <Link href="/messages" className="relative btn btn-ghost btn-sm !px-2 hidden sm:inline-flex" aria-label={`Messages (${unreadConversations} unread)`}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                  <path d="M4 5h16v11H8l-4 4V5Z" strokeLinejoin="round" />
                </svg>
                {unreadConversations > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-brand-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadConversations}
                  </span>
                )}
              </Link>
              <Link href="/notifications" className="relative btn btn-ghost btn-sm !px-2 hidden sm:inline-flex" aria-label={`Notifications (${unread} unread)`}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                  <path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {unread > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-saffron-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {unread}
                  </span>
                )}
              </Link>
              <div className="relative" ref={menuRef}>
                <button onClick={() => setMenuOpen((v) => !v)} className="flex items-center rounded-full ring-offset-2 focus:ring-2 ring-brand-500" aria-label="Account menu">
                  <Avatar user={user} size={34} />
                </button>
                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-56 card shadow-lg py-2 text-sm">
                    <div className="px-4 py-2 border-b border-[#eee9dc] mb-1">
                      <p className="font-semibold truncate">{user.name}</p>
                      <p className="text-xs text-[#5f6a63] truncate">{user.email}</p>
                    </div>
                    <Link href="/dashboard" className="block px-4 py-2 hover:bg-[#f3f1ea]">Dashboard</Link>
                    <Link href="/messages" className="block px-4 py-2 hover:bg-[#f3f1ea]">Messages</Link>
                    <Link href="/saved" className="block px-4 py-2 hover:bg-[#f3f1ea]">Saved</Link>
                    {user.role === "admin" && <Link href="/admin" className="block px-4 py-2 hover:bg-[#f3f1ea]">Admin console</Link>}
                    <Link href={`/u/${user.id}`} className="block px-4 py-2 hover:bg-[#f3f1ea]">View public profile</Link>
                    <Link href="/profile" className="block px-4 py-2 hover:bg-[#f3f1ea]">Edit profile</Link>
                    <button
                      onClick={async () => {
                        await logout();
                        router.push("/");
                      }}
                      className="w-full text-left px-4 py-2 hover:bg-[#f3f1ea] text-[#b42318]"
                    >
                      Log out
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link href="/login" className="btn btn-ghost btn-sm hidden sm:inline-flex">Log in</Link>
              <Link href="/signup" className="btn btn-primary btn-sm hidden min-[420px]:inline-flex">Get started</Link>
            </>
          )}
          <button className="lg:hidden btn btn-ghost btn-sm !px-2" onClick={() => setMobileOpen((v) => !v)} aria-label="Menu">
            <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d={mobileOpen ? "M6 6l12 12M6 18L18 6" : "M4 7h16M4 12h16M4 17h16"} strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>
      {mobileOpen && (
        <nav className="lg:hidden border-t border-[#e6e2d6] px-4 py-3 flex flex-col gap-1 bg-paper">
          {[
            ...(user
              ? [
                  { href: "/dashboard", label: "Dashboard" },
                  { href: "/messages", label: unreadConversations ? `Messages (${unreadConversations})` : "Messages" },
                  { href: "/notifications", label: unread ? `Notifications (${unread})` : "Notifications" },
                  { href: "/saved", label: "Saved" },
                ]
              : [
                  { href: "/login", label: "Log in" },
                  { href: "/signup", label: "Get started" },
                ]),
            ...LINKS,
          ].map((l) => (
            <Link key={l.href} href={l.href} className={`px-3 py-2 rounded-lg font-medium ${active(l.href) ? "bg-brand-50 text-brand-700" : ""}`}>
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
