// Who may read and write each record when the app runs on the shared Supabase backend.
// The database enforces these lists with row-level security (see supabase/setup.sql).
import type { DB, Project } from "./types";

export const COLLECTIONS = [
  "users",
  "challenges",
  "proposals",
  "teams",
  "joinRequests",
  "supervisionRequests",
  "notifications",
  "projects",
  "ideas",
  "comments",
  "inquiries",
  "reports",
  "conversations",
  "bookmarks",
] as const;

export type Collection = (typeof COLLECTIONS)[number] | "showcase";

export interface DocRow {
  collection: string;
  id: string;
  data: unknown;
  readers: string[];
  writers: string[];
  is_public: boolean;
}

type AnyItem = Record<string, unknown> & { id?: string };

const uniq = (xs: (string | undefined | null)[]) => Array.from(new Set(xs.filter((x): x is string => !!x))).sort();

export function docId(collection: string, item: AnyItem): string {
  if (collection === "bookmarks") return `${item.userId}:${item.kind}:${item.targetId}`;
  return String(item.id);
}

/** Public fields of a completed, listed project. Private workspace content stays out. */
export function showcaseOf(p: Project): Project {
  return {
    id: p.id,
    teamId: p.teamId,
    title: p.title,
    summary: p.summary,
    status: p.status,
    milestones: p.milestones.map((m) => ({ ...m, submissionNote: undefined, reviewNote: undefined })),
    tasks: [],
    files: [],
    messages: [],
    meetings: [],
    feedback: [],
    evaluation: p.evaluation,
    listing: p.listing,
    createdAt: p.createdAt,
    completedAt: p.completedAt,
  };
}

export function aclFor(collection: Collection, item: AnyItem, db: DB): { readers: string[]; writers: string[]; isPublic: boolean } {
  const team = (id: unknown) => db.teams.find((t) => t.id === id);
  const memberIds = (teamId: unknown) => {
    const t = team(teamId);
    return t ? [t.leaderId, ...t.members.map((m) => m.userId)] : [];
  };
  const companyOfTeam = (teamId: unknown) => db.challenges.find((c) => c.id === team(teamId)?.challengeId)?.companyId;

  switch (collection) {
    case "users":
      return { readers: [], writers: [String(item.id)], isPublic: true };
    case "challenges":
      return { readers: [], writers: uniq([item.companyId as string]), isPublic: true };
    case "ideas":
      return { readers: [], writers: uniq([item.authorId as string]), isPublic: true };
    case "comments":
      return { readers: [], writers: uniq([item.authorId as string]), isPublic: true };
    case "teams": {
      const t = item as unknown as DB["teams"][number];
      const pendingFaculty = db.supervisionRequests.filter((s) => s.teamId === t.id && s.status === "pending").map((s) => s.facultyId);
      const invitees = db.joinRequests.filter((r) => r.teamId === t.id && r.kind === "invite" && r.status === "pending").map((r) => r.userId);
      const companies = db.proposals
        .filter((p) => p.teamId === t.id)
        .map((p) => db.challenges.find((c) => c.id === p.challengeId)?.companyId);
      return { readers: [], writers: uniq([t.leaderId, ...t.members.map((m) => m.userId), t.supervisorId, ...pendingFaculty, ...invitees, ...companies]), isPublic: true };
    }
    case "proposals": {
      const company = db.challenges.find((c) => c.id === item.challengeId)?.companyId;
      const people = uniq([...memberIds(item.teamId), item.submittedBy as string, company]);
      return { readers: people, writers: people, isPublic: false };
    }
    case "joinRequests": {
      const people = uniq([item.userId as string, team(item.teamId)?.leaderId]);
      return { readers: people, writers: people, isPublic: false };
    }
    case "supervisionRequests": {
      const t = team(item.teamId);
      return { readers: uniq([...memberIds(item.teamId), item.facultyId as string]), writers: uniq([t?.leaderId, item.facultyId as string]), isPublic: false };
    }
    case "notifications":
      return { readers: uniq([item.userId as string]), writers: uniq([item.userId as string]), isPublic: false };
    case "projects":
    case "showcase": {
      const t = team(item.teamId);
      const people = uniq([...memberIds(item.teamId), t?.supervisorId, companyOfTeam(item.teamId)]);
      return { readers: collection === "showcase" ? [] : people, writers: people, isPublic: collection === "showcase" };
    }
    case "inquiries": {
      const p = db.projects.find((x) => x.id === item.projectId);
      const t = team(p?.teamId);
      return {
        readers: uniq([item.companyId as string, ...memberIds(p?.teamId), item.targetUserId as string]),
        writers: uniq([item.companyId as string, t?.leaderId, item.targetUserId as string]),
        isPublic: false,
      };
    }
    case "reports":
      return { readers: uniq([item.reporterId as string]), writers: uniq([item.reporterId as string]), isPublic: false };
    case "conversations": {
      const people = uniq((item.participantIds as string[]) ?? []);
      return { readers: people, writers: people, isPublic: false };
    }
    case "bookmarks":
      return { readers: uniq([item.userId as string]), writers: uniq([item.userId as string]), isPublic: false };
  }
}

/** Every record in the local database as a row for the shared backend, plus public showcase rows. */
export function rowsOf(db: DB): DocRow[] {
  const rows: DocRow[] = [];
  for (const c of COLLECTIONS) {
    for (const item of db[c] as unknown as AnyItem[]) {
      const acl = aclFor(c, item, db);
      rows.push({ collection: c, id: docId(c, item), data: item, readers: acl.readers, writers: acl.writers, is_public: acl.isPublic });
    }
  }
  for (const p of db.projects) {
    if (!p.listing?.published) continue;
    const acl = aclFor("showcase", p as unknown as AnyItem, db);
    rows.push({ collection: "showcase", id: p.id, data: showcaseOf(p), readers: acl.readers, writers: acl.writers, is_public: true });
  }
  return rows;
}

/** JSON with sorted keys and no undefined values, so local and database copies compare equal. */
export function stable(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map((x) => (x === undefined ? "null" : stable(x))).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o)
    .filter((k) => o[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${stable(o[k])}`)
    .join(",")}}`;
}

export const rowKey = (r: { collection: string; id: string }) => `${r.collection}/${r.id}`;
export const rowSig = (r: DocRow) => stable({ d: r.data, r: [...r.readers].sort(), w: [...r.writers].sort(), p: r.is_public });

// Shared rows come from other people's browsers, so every record is checked for the fields the
// pages rely on. A malformed record gets safe defaults instead of breaking the page for everyone.
const SHAPES: Record<string, { s?: string[]; a?: string[]; n?: string[]; d?: Record<string, unknown> }> = {
  users: { s: ["id", "name", "email", "createdAt"], a: ["skills", "interests"], d: { role: "student" } },
  challenges: {
    s: ["id", "companyId", "title", "category", "description", "businessRequirements", "deliverables", "preferredDisciplines", "ipNotes", "deadline", "createdAt"],
    a: ["technologies"],
    n: ["durationMonths", "budget", "studentsRequired"],
    d: { ipTerms: "company", status: "open" },
  },
  proposals: { s: ["id", "challengeId", "teamId", "submittedBy", "summary", "approach", "timeline", "createdAt"], d: { status: "submitted" } },
  teams: { s: ["id", "name", "leaderId", "projectTitle", "description", "category", "createdAt"], a: ["members", "openRoles"], n: ["maxSize"] },
  joinRequests: { s: ["id", "teamId", "userId", "role", "message", "createdAt"], d: { status: "pending" } },
  supervisionRequests: { s: ["id", "teamId", "facultyId", "message", "createdAt"], d: { status: "pending" } },
  notifications: { s: ["id", "userId", "text", "href", "createdAt"] },
  projects: { s: ["id", "teamId", "title", "summary", "createdAt"], a: ["milestones", "tasks", "files", "messages", "meetings", "feedback"] },
  ideas: { s: ["id", "authorId", "title", "description", "category", "createdAt"], a: ["skills", "stack", "upvotes"], n: ["timelineMonths", "teamSize"], d: { complexity: "Intermediate" } },
  comments: { s: ["id", "ideaId", "authorId", "text", "createdAt"] },
  inquiries: { s: ["id", "projectId", "companyId", "message", "createdAt"], d: { kind: "question", status: "pending" } },
  reports: { s: ["id", "reporterId", "targetId", "reason", "createdAt"], d: { status: "open" } },
  conversations: { s: ["id", "updatedAt"], a: ["messages", "participantIds"] },
  bookmarks: { s: ["userId", "targetId", "createdAt"] },
};

export function normalize(collection: string, data: unknown): Record<string, unknown> | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const shape = SHAPES[collection === "showcase" ? "projects" : collection];
  if (!shape) return null;
  const out: Record<string, unknown> = { ...(shape.d ?? {}), ...(data as Record<string, unknown>) };
  for (const k of shape.s ?? []) if (typeof out[k] !== "string") out[k] = out[k] == null ? "" : String(out[k]);
  for (const k of shape.a ?? []) if (!Array.isArray(out[k])) out[k] = [];
  for (const k of shape.n ?? []) if (typeof out[k] !== "number" || !Number.isFinite(out[k])) out[k] = Number(out[k]) || 0;
  for (const [k, v] of Object.entries(shape.d ?? {})) if (typeof out[k] !== typeof v) out[k] = v;
  return out;
}

/** Build the local database from rows the current user is allowed to read. */
export function dbFromRows(rows: DocRow[], version: number): DB {
  const db = {
    version,
    users: [],
    challenges: [],
    proposals: [],
    teams: [],
    joinRequests: [],
    supervisionRequests: [],
    notifications: [],
    projects: [],
    ideas: [],
    comments: [],
    inquiries: [],
    reports: [],
    conversations: [],
    bookmarks: [],
  } as unknown as DB;
  const showcases: Project[] = [];
  for (const r of rows) {
    const data = normalize(r.collection, r.data);
    if (!data) continue;
    if (r.collection === "showcase") showcases.push(data as unknown as Project);
    else if ((COLLECTIONS as readonly string[]).includes(r.collection)) (db[r.collection as keyof DB] as unknown as unknown[]).push(data);
  }
  for (const s of showcases) if (!db.projects.some((p) => p.id === s.id)) db.projects.push(s);
  const byDate = (a: { createdAt?: string }, b: { createdAt?: string }) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
  db.notifications.sort(byDate);
  db.challenges.sort(byDate);
  db.ideas.sort(byDate);
  db.teams.sort(byDate);
  db.proposals.sort(byDate);
  db.joinRequests.sort(byDate);
  db.supervisionRequests.sort(byDate);
  db.inquiries.sort(byDate);
  db.reports.sort(byDate);
  db.comments.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return db;
}
