"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Children, cloneElement, isValidElement, useEffect, useId, useState, type ReactElement } from "react";
import type { Role, User } from "@/lib/types";
import { useStore } from "@/lib/store";
import { UNIVERSITIES, UNIVERSITY_GROUPS } from "@/lib/universities";

const AVATAR_COLORS = ["#157049", "#a8661a", "#1a4fb4", "#7a3e9d", "#b42318", "#0f6e7a", "#5b6b12"];

export function initials(name: string) {
  return name
    .replace(/^(Dr\.|Mr\.|Ms\.|Prof\.)\s*/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function Avatar({ user, size = 40 }: { user?: Pick<User, "id" | "name" | "role">; size?: number }) {
  if (!user) return null;
  let h = 0;
  for (const ch of user.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const bg = AVATAR_COLORS[h % AVATAR_COLORS.length];
  return (
    <span
      className="inline-flex items-center justify-center font-semibold text-white shrink-0"
      style={{
        width: size,
        height: size,
        background: bg,
        fontSize: size * 0.38,
        borderRadius: user.role === "company" || user.role === "university" || user.role === "admin" ? size * 0.25 : 999,
      }}
      aria-hidden
    >
      {initials(user.name)}
    </span>
  );
}

export function VerifiedBadge({ verified }: { verified: boolean }) {
  return verified ? (
    <span className="chip chip-brand" title="Verified account">
      <svg width="12" height="12" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
        <path d="M10 1.5l2.2 1.6 2.7-.2.9 2.6 2.3 1.4-.8 2.6.8 2.6-2.3 1.4-.9 2.6-2.7-.2L10 18.5l-2.2-1.6-2.7.2-.9-2.6-2.3-1.4.8-2.6-.8-2.6 2.3-1.4.9-2.6 2.7.2L10 1.5zm-1.1 11.3l5-5-1.2-1.2-3.8 3.8-1.9-1.9-1.2 1.2 3.1 3.1z" />
      </svg>
      Verified
    </span>
  ) : (
    <span className="chip chip-saffron">Unverified</span>
  );
}

export function RoleChip({ role }: { role: Role }) {
  const map: Record<Role, [string, string]> = {
    student: ["Student", "chip-blue"],
    faculty: ["Supervisor", "chip-brand"],
    company: ["Company", "chip-saffron"],
    university: ["University", "chip-brand"],
    admin: ["Admin", "chip-red"],
  };
  const [label, cls] = map[role];
  return <span className={`chip ${cls}`}>{label}</span>;
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
      <div>
        <h1 className="text-3xl sm:text-4xl font-bold">{title}</h1>
        {subtitle && <p className="mt-2 text-[#55625a] max-w-2xl">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Container({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-6xl px-4 sm:px-6 ${className}`}>{children}</div>;
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="card p-10 text-center border-dashed">
      <p className="font-display text-lg font-semibold">{title}</p>
      {text && <p className="mt-1 text-sm text-[#5f6a63]">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Spinner() {
  return (
    <div className="flex justify-center pt-24 min-h-screen">
      <span className="h-7 w-7 rounded-full border-2 border-brand-200 border-t-brand-600 animate-spin" />
    </div>
  );
}

/** Renders children only for a logged-in user (optionally of given roles). */
export function RequireAuth({ roles, children }: { roles?: Role[]; children: React.ReactNode }) {
  const { ready, user } = useStore();
  const router = useRouter();
  useEffect(() => {
    if (ready && !user) router.replace("/login");
  }, [ready, user, router]);
  if (!ready || !user) return <Spinner />;
  if (roles && !roles.includes(user.role)) {
    return (
      <Container className="py-16">
        <EmptyState
          title="This page isn't available for your account type"
          text={`It's for ${roles.join(" / ")} accounts.`}
          action={
            <Link href="/dashboard" className="btn btn-primary">
              Go to dashboard
            </Link>
          }
        />
      </Container>
    );
  }
  return <>{children}</>;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  const autoId = useId();
  // Link the label to the first native form control among the children, for screen readers (and tests).
  const isControl = (c: React.ReactNode): c is ReactElement<{ id?: string }> =>
    isValidElement(c) &&
    ((typeof c.type === "string" && ["input", "select", "textarea"].includes(c.type)) ||
      (typeof c.type === "function" && (c.type as { formControl?: boolean }).formControl === true));
  const first = Children.toArray(children).find(isControl);
  const id = first ? first.props.id ?? autoId : undefined;
  let linked = false;
  const content = first
    ? Children.map(children, (c) => {
        if (!linked && isControl(c)) {
          linked = true;
          return cloneElement(c, { id });
        }
        return c;
      })
    : children;
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      {content}
      {hint && <p className="mt-1 text-xs text-[#5f6a63]">{hint}</p>}
    </div>
  );
}

export function TagInput({
  value,
  onChange,
  placeholder,
  suggestions = [],
}: {
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  suggestions?: string[];
}) {
  const [text, setText] = useState("");
  const add = (raw: string) => {
    const t = raw.trim().replace(/,$/, "");
    if (t && !value.some((v) => v.toLowerCase() === t.toLowerCase())) onChange([...value, t]);
    setText("");
  };
  const remaining = suggestions.filter((s) => !value.includes(s)).slice(0, 8);
  return (
    <div>
      <div className="input flex flex-wrap gap-1.5 items-center !py-1.5 min-h-[42px]">
        {value.map((v) => (
          <span key={v} className="chip chip-brand">
            {v}
            <button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(value.filter((x) => x !== v))} className="ml-0.5 opacity-60 hover:opacity-100">
              ×
            </button>
          </span>
        ))}
        <input
          className="flex-1 min-w-[120px] outline-none text-sm py-1 bg-transparent"
          value={text}
          placeholder={value.length ? "" : placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add(text);
            } else if (e.key === "Backspace" && !text && value.length) {
              onChange(value.slice(0, -1));
            }
          }}
          onBlur={() => text && add(text)}
        />
      </div>
      {remaining.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {remaining.map((s) => (
            <button key={s} type="button" className="chip hover:bg-brand-50 hover:text-brand-700" onClick={() => add(s)}>
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative card w-full sm:max-w-lg max-h-[90vh] overflow-y-auto p-6 rounded-b-none sm:rounded-b-[14px]">
        <div className="flex items-start justify-between gap-4 mb-4">
          <h2 className="text-xl font-bold">{title}</h2>
          <button onClick={onClose} className="btn btn-ghost btn-sm" aria-label="Close">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Alert({ kind = "error", children }: { kind?: "error" | "success" | "info"; children: React.ReactNode }) {
  const cls =
    kind === "error"
      ? "bg-[#fef3f2] text-[#b42318] border-[#f6cfca]"
      : kind === "success"
        ? "bg-brand-50 text-brand-800 border-brand-200"
        : "bg-[#f3f1ea] text-[#3f4b44] border-[#e3dfd2]";
  return <div className={`rounded-[10px] border px-3 py-2 text-sm ${cls}`}>{children}</div>;
}

export function StatusChip({ status }: { status: string }) {
  const cls: Record<string, string> = {
    open: "chip-brand",
    closed: "",
    submitted: "chip-blue",
    shortlisted: "chip-saffron",
    accepted: "chip-brand",
    rejected: "chip-red",
    declined: "chip-red",
    pending: "chip-saffron",
    approved: "chip-brand",
    changes: "chip-red",
    active: "chip-blue",
    completed: "chip-brand",
    resolved: "chip-brand",
    dismissed: "",
    signed: "chip-brand",
  };
  return <span className={`chip ${cls[status] ?? ""} capitalize`}>{status}</span>;
}

export function ReportButton({ targetType, targetId }: { targetType: "challenge" | "idea" | "user" | "project" | "inquiry"; targetId: string }) {
  const { user, report } = useStore();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  if (!user || user.role === "admin") return null;
  return (
    <>
      <button
        type="button"
        className="text-xs text-[#5f6a63] hover:text-[#b42318] underline underline-offset-2"
        onClick={() => {
          setReason("");
          setMsg(null);
          setOpen(true);
        }}
      >
        Report
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Report this ${targetType}`}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const r = report(targetType, targetId, reason);
            setMsg(r.ok ? { kind: "success", text: "Thanks — a moderator will review it." } : { kind: "error", text: r.error });
          }}
        >
          {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
          <Field label="What's wrong?">
            <textarea className="textarea" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Spam, misleading terms, inappropriate content, a dispute…" />
          </Field>
          <button className="btn btn-primary w-full" disabled={msg?.kind === "success"}>Send report</button>
        </form>
      </Modal>
    </>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-[#e6e2d6] mb-6 -mx-1 px-1">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          className={`px-3 py-2.5 text-sm font-semibold whitespace-nowrap border-b-2 -mb-px transition-colors ${value === t.id ? "border-brand-600 text-brand-700" : "border-transparent text-[#5d6a62] hover:text-ink"}`}
        >
          {t.label}
          {t.count !== undefined && t.count > 0 && <span className="ml-1.5 chip !py-0 !px-1.5 !text-[10px]">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Stars({ value }: { value: number }) {
  return (
    <span className="text-saffron-500 tracking-tight" aria-label={`${value} out of 5`}>
      {"★★★★★".slice(0, value)}
      <span className="text-[#d9d4c4]">{"★★★★★".slice(value)}</span>
    </span>
  );
}

/* ---------------- Toasts ---------------- */
type ToastItem = { id: number; text: string };

/** Show a short confirmation message at the bottom of the screen. */
export function toast(text: string) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("pb-toast", { detail: text }));
}

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => {
    const onToast = (e: Event) => {
      const id = Date.now() + Math.random();
      setItems((prev) => [...prev.slice(-2), { id, text: String((e as CustomEvent).detail) }]);
      setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 2600);
    };
    window.addEventListener("pb-toast", onToast);
    return () => window.removeEventListener("pb-toast", onToast);
  }, []);
  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] flex flex-col items-center gap-2 pointer-events-none" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className="toast pointer-events-auto rounded-full bg-ink text-white text-sm font-medium px-4 py-2.5 shadow-lg">
          {t.text}
        </div>
      ))}
    </div>
  );
}

/* ---------------- Save (bookmark) button ---------------- */
export function SaveButton({ kind, targetId, compact = false }: { kind: "challenge" | "idea" | "project"; targetId: string; compact?: boolean }) {
  const { user, isBookmarked, toggleBookmark } = useStore();
  if (!user) return null;
  const saved = isBookmarked(kind, targetId);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? "Remove from saved" : "Save for later"}
      title={saved ? "Saved" : "Save for later"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleBookmark(kind, targetId);
        toast(saved ? "Removed from saved" : "Saved — find it under Saved in your menu");
      }}
      className={compact ? `save-icon ${saved ? "is-saved" : ""}` : `btn btn-secondary btn-sm ${saved ? "!border-brand-500 !text-brand-700" : ""}`}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1Z" strokeLinejoin="round" />
      </svg>
      {!compact && (saved ? "Saved" : "Save")}
    </button>
  );
}

/* ---------------- Tiny bar chart ---------------- */
export function BarList({ items, max, suffix = "" }: { items: { label: string; value: number; href?: string }[]; max?: number; suffix?: string }) {
  const top = max ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i.label} className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3 text-sm">
          {i.href ? (
            <Link href={i.href} className="truncate hover:text-brand-700">{i.label}</Link>
          ) : (
            <span className="truncate text-[#36443c]">{i.label}</span>
          )}
          <span className="h-2.5 rounded-full bg-[#ece8dc] overflow-hidden">
            <span className="block h-full rounded-full bg-brand-500 bar-grow" style={{ width: `${(i.value / top) * 100}%` }} />
          </span>
          <span className="font-semibold tabular-nums text-ink">{i.value}{suffix}</span>
        </li>
      ))}
    </ul>
  );
}


/** Password box with a show/hide button. */
export function PasswordInput({ id, value, onChange, autoComplete = "current-password", minLength, required }: {
  id?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  autoComplete?: string;
  minLength?: number;
  required?: boolean;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        className="input !pr-11"
        type={shown ? "text" : "password"}
        autoComplete={autoComplete}
        value={value}
        onChange={onChange}
        minLength={minLength}
        required={required}
      />
      <button
        type="button"
        onClick={() => setShown((v) => !v)}
        className="absolute inset-y-0 right-0 w-11 grid place-items-center text-[#5f6a63] hover:text-ink"
        aria-label={shown ? "Hide characters" : "Show characters"}
        aria-pressed={shown}
        title={shown ? "Hide" : "Show"}
      >
        {shown ? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
            <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
            <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
            <line x1="1" y1="1" x2="23" y2="23" />
          </svg>
        ) : (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  );
}
PasswordInput.formControl = true;

const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Searchable university picker: type any part of the name or its short form (e.g. "TUF", "uaf", "Faisalabad").
 *  A name that isn't in the list is kept exactly as typed. */
export function UniversitySelect({ id, value, onChange, required }: { id?: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  const autoId = useId();
  const listId = `${id ?? autoId}-list`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const q = norm(value);
  const words = q.split(" ").filter(Boolean);
  const groups = UNIVERSITY_GROUPS.map((g) => ({
    region: g.region,
    names: words.length ? g.names.filter((n) => { const h = norm(`${n} ${g.region}`); return words.every((w) => h.includes(w)); }) : g.names,
  })).filter((g) => g.names.length);
  const flat = groups.flatMap((g) => g.names);
  const listed = UNIVERSITIES.includes(value);
  const pick = (n: string) => {
    onChange(n);
    setOpen(false);
  };
  let i = -1;
  return (
    <div className="relative">
      <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5f6a63] pointer-events-none" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
      <input
        id={id}
        className="input !pl-9"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        placeholder="Search your university, e.g. TUF or Faisalabad"
        value={value}
        required={required}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, flat.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          else if (e.key === "Enter" && open && flat[active]) { e.preventDefault(); pick(flat[active]); }
          else if (e.key === "Escape") setOpen(false);
        }}
      />
      {open && (
        <div id={listId} role="listbox" className="absolute z-30 mt-1 w-full max-h-72 overflow-auto card shadow-lg py-1 text-sm">
          {groups.map((g) => (
            <div key={g.region} role="group" aria-label={g.region}>
              <p className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-[#5f6a63]">{g.region}</p>
              {g.names.map((n) => {
                i += 1;
                const idx = i;
                return (
                  <div
                    key={n}
                    role="option"
                    aria-selected={idx === active}
                    onMouseDown={(e) => { e.preventDefault(); pick(n); }}
                    onMouseEnter={() => setActive(idx)}
                    className={`px-3 py-2 cursor-pointer ${idx === active ? "bg-brand-50 text-brand-800" : ""}`}
                  >
                    {n}
                  </div>
                );
              })}
            </div>
          ))}
          {!flat.length && (
            <p className="px-3 py-3 text-[#5f6a63]">Not in the list. We&apos;ll save “{value.trim()}” as you typed it.</p>
          )}
        </div>
      )}
      {!open && value.trim() && !listed && (
        <p className="mt-1 text-xs text-[#5f6a63]">Not in our list. It will be saved as you typed it.</p>
      )}
    </div>
  );
}
UniversitySelect.formControl = true;
