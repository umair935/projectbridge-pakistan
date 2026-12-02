import type { IpTerms } from "./types";

export const UNIVERSITIES = [
  "NUST Islamabad",
  "FAST-NUCES Lahore",
  "FAST-NUCES Karachi",
  "LUMS",
  "COMSATS Islamabad",
  "UET Lahore",
  "University of the Punjab",
  "GIKI",
  "IBA Karachi",
  "NED University",
  "Air University",
  "Bahria University",
  "UMT Lahore",
  "University of Peshawar",
];

export const CATEGORIES = [
  "AI/ML",
  "Cloud Computing",
  "Cybersecurity",
  "Mobile Development",
  "Web Development",
  "IoT",
  "Robotics",
  "Data Science",
  "Blockchain",
  "Embedded Systems",
];

export const TEAM_ROLES = [
  "Team Lead",
  "Flutter Developer",
  "Frontend Developer",
  "Backend Developer",
  "AI Engineer",
  "Data Scientist",
  "IoT / Embedded Engineer",
  "UI/UX Designer",
  "DevOps Engineer",
  "Researcher",
];

export const IP_LABELS: Record<IpTerms, string> = {
  "company-owns": "Company owns IP",
  shared: "Shared ownership",
  "team-owns": "Team owns IP",
  license: "Team owns, company gets license",
};

export const DEMO_PASSWORD = "demo1234";

export function formatPKR(n: number): string {
  if (!n) return "Mentorship only";
  if (n >= 100000) return `PKR ${(n / 100000).toFixed(n % 100000 === 0 ? 0 : 1)} lakh`;
  return `PKR ${n.toLocaleString("en-PK")}`;
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return formatDate(iso);
}

export function isAcademicEmail(email: string): boolean {
  return /\.edu\.pk$/i.test(email.trim());
}

/** Share of a challenge's technologies that the user already lists as skills (0–100). */
export function skillMatch(skills: string[], technologies: string[]): number {
  if (!technologies.length) return 0;
  const s = new Set(skills.map((x) => x.toLowerCase().trim()));
  const hit = technologies.filter((t) => s.has(t.toLowerCase().trim())).length;
  return Math.round((hit / technologies.length) * 100);
}
