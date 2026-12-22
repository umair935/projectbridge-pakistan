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
    if (r.collection === "showcase") showcases.push(r.data as Project);
    else if ((COLLECTIONS as readonly string[]).includes(r.collection)) (db[r.collection as keyof DB] as unknown as unknown[]).push(r.data);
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
