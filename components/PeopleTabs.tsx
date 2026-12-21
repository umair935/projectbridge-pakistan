import Link from "next/link";

/** Switch between the two people directories. */
export default function PeopleTabs({ current }: { current: "students" | "supervisors" }) {
  const tab = (href: string, label: string, on: boolean) => (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={`px-3.5 h-8 inline-flex items-center rounded-[8px] text-sm font-medium transition-colors ${on ? "bg-white shadow-sm text-ink" : "text-[#5d6a62] hover:text-ink"}`}
    >
      {label}
    </Link>
  );
  return (
    <div className="inline-flex p-1 rounded-[11px] bg-[#ece8dc]">
      {tab("/students", "Students", current === "students")}
      {tab("/supervisors", "Supervisors", current === "supervisors")}
    </div>
  );
}
