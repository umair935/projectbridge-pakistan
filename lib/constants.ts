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

export const COMPLEXITIES = ["Beginner", "Intermediate", "Advanced"] as const;

/**
 * Match score (0–100) used to rank challenges, ideas and people.
 * 75% weight on skills vs required technologies, 25% on interest in the category.
 */
export function matchScore(
  person: { skills: string[]; interests: string[]; researchInterests?: string[] },
  item: { technologies: string[]; category: string },
): number {
  const skill = skillMatch(person.skills, item.technologies);
  const interests = [...person.interests, ...(person.researchInterests ?? [])].map((s) => s.toLowerCase());
  const interest = interests.some((i) => i === item.category.toLowerCase() || item.category.toLowerCase().includes(i)) ? 100 : 0;
  return Math.round(skill * 0.75 + interest * 0.25);
}

/** Overlap between two tag lists (0–1), case-insensitive. */
export function overlap(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const s = new Set(a.map((x) => x.toLowerCase()));
  const hit = b.filter((x) => s.has(x.toLowerCase())).length;
  return hit / Math.max(a.length, b.length);
}

export interface IdeaSuggestion {
  title: string;
  description: string;
  category: string;
  complexity: (typeof COMPLEXITIES)[number];
  stack: string[];
  timelineMonths: number;
  teamSize: number;
  score: number;
}

const IDEA_LIBRARY: Omit<IdeaSuggestion, "score">[] = [
  { title: "Dengue outbreak forecasting from hospital and weather data", description: "Predict weekly dengue cases per district and alert health departments early.", category: "Data Science", complexity: "Intermediate", stack: ["Python", "Pandas", "Scikit-learn", "Streamlit"], timelineMonths: 7, teamSize: 3 },
  { title: "Roman-Urdu customer support chatbot for SMEs", description: "Retrieval-based chatbot that answers order and delivery questions in Roman Urdu on WhatsApp.", category: "AI/ML", complexity: "Intermediate", stack: ["Python", "FastAPI", "LangChain", "React"], timelineMonths: 7, teamSize: 3 },
  { title: "Load-shedding aware smart home controller", description: "Schedules heavy appliances around load-shedding and solar output to cut bills.", category: "IoT", complexity: "Intermediate", stack: ["ESP32", "MQTT", "Flutter"], timelineMonths: 8, teamSize: 3 },
  { title: "Livestock health tracker for dairy farmers", description: "Collar sensors and an app that flag sick animals early from activity and temperature.", category: "IoT", complexity: "Advanced", stack: ["ESP32", "LoRa", "Flutter", "Firebase"], timelineMonths: 9, teamSize: 4 },
  { title: "Offline-first school attendance & results app", description: "Attendance, report cards and parent SMS for low-connectivity government schools.", category: "Mobile Development", complexity: "Beginner", stack: ["Flutter", "SQLite", "Firebase"], timelineMonths: 6, teamSize: 2 },
  { title: "Medicine price comparison and availability finder", description: "Crowd-sourced medicine prices and stock across pharmacies in a city.", category: "Web Development", complexity: "Beginner", stack: ["Next.js", "Node.js", "PostgreSQL"], timelineMonths: 6, teamSize: 2 },
  { title: "Vehicle number-plate recognition for parking plazas", description: "Detect and read Pakistani plates for automated parking entry and billing.", category: "AI/ML", complexity: "Advanced", stack: ["Python", "PyTorch", "OpenCV", "FastAPI"], timelineMonths: 8, teamSize: 3 },
  { title: "Water-tanker booking and tracking platform", description: "Book, track and pay for water tankers with live location and fair pricing.", category: "Web Development", complexity: "Intermediate", stack: ["React", "Node.js", "PostgreSQL", "Maps API"], timelineMonths: 7, teamSize: 3 },
  { title: "Phishing website detector browser extension", description: "Classify bank-impersonation pages using URL and page features; warn users in real time.", category: "Cybersecurity", complexity: "Intermediate", stack: ["Python", "Scikit-learn", "JavaScript"], timelineMonths: 6, teamSize: 2 },
  { title: "Cloud cost optimiser for Pakistani startups", description: "Analyse AWS/GCP bills, recommend rightsizing and schedule idle resources off.", category: "Cloud Computing", complexity: "Intermediate", stack: ["Python", "AWS", "Docker", "React"], timelineMonths: 7, teamSize: 3 },
  { title: "Warehouse picking robot prototype", description: "Line-following robot with barcode scanning for small e-commerce warehouses.", category: "Robotics", complexity: "Advanced", stack: ["ROS", "Raspberry Pi", "OpenCV", "C++"], timelineMonths: 9, teamSize: 4 },
  { title: "Degree verification on a permissioned blockchain", description: "Universities issue tamper-proof degree records that employers can verify instantly.", category: "Blockchain", complexity: "Advanced", stack: ["Hyperledger Fabric", "Node.js", "React"], timelineMonths: 9, teamSize: 3 },
  { title: "Solar panel fault detection from drone images", description: "Detect hotspots and cracks in solar farms from thermal drone imagery.", category: "AI/ML", complexity: "Advanced", stack: ["Python", "TensorFlow", "OpenCV"], timelineMonths: 8, teamSize: 3 },
  { title: "Microfinance credit scoring for the unbanked", description: "Alternative credit scores from mobile-wallet and utility-bill data with explainability.", category: "Data Science", complexity: "Advanced", stack: ["Python", "SQL", "XGBoost", "Streamlit"], timelineMonths: 8, teamSize: 3 },
];

/** Rule-based idea suggestions ranked by the user's skills and interests. */
export function suggestIdeas(person: { skills: string[]; interests: string[] }, limit = 3): IdeaSuggestion[] {
  return IDEA_LIBRARY.map((i) => ({ ...i, score: matchScore(person, { technologies: i.stack, category: i.category }) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export const AGREEMENT_TEMPLATES: Record<string, { ownership: string; licensing: string; revenueShare: string }> = {
  license: {
    ownership: "The student team keeps full ownership of the IP.",
    licensing: "Non-exclusive licence for the company's internal use for 2 years, renewable.",
    revenueShare: "Annual licence fee paid to the team. No resale rights.",
  },
  purchase: {
    ownership: "Full IP ownership transfers to the company on payment.",
    licensing: "Team keeps a non-commercial right to show the work in portfolios.",
    revenueShare: "One-time payment, split equally among team members.",
  },
  sponsor: {
    ownership: "Team keeps IP; the sponsor gets first right of refusal to license.",
    licensing: "Sponsor gets a free internal-use licence during the sponsorship.",
    revenueShare: "Sponsorship funds milestone-based development. 10% of future licence revenue to the sponsor for 3 years.",
  },
};
