"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type {
  Agreement,
  Challenge,
  DB,
  FileItem,
  Idea,
  Inquiry,
  InquiryKind,
  Listing,
  Meeting,
  Milestone,
  Project,
  Proposal,
  ProposalStatus,
  Report,
  RequestStatus,
  Role,
  Task,
  TaskStatus,
  Team,
  User,
  BookmarkKind,
} from "./types";
import { seedDB } from "./seed";
import { isAcademicEmail } from "./constants";
import { COLLECTIONS, type DocRow, dbFromRows, docId, normalize, rowKey } from "./acl";
import { REMOTE_ENABLED, diff, fetchAll, push, remember, sb, subscribe, type Synced } from "./remote";

const DB_KEY = "projectbridge:db";
const SESSION_KEY = "projectbridge:session";
const SANDBOX_KEY = "projectbridge:sandbox";

/** local: no backend configured, everything in this browser.
 *  remote: shared Supabase backend with real accounts.
 *  sandbox: backend configured, but the visitor is trying a demo account locally. */
export type Mode = "local" | "remote" | "sandbox";

const uid = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
const now = () => new Date().toISOString();
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

export type Result = { ok: true; id?: string; pending?: boolean } | { ok: false; error: string };
const fail = (error: string): Result => ({ ok: false, error });

export interface SignupInput {
  role: Role;
  name: string;
  email: string;
  password: string;
  university?: string;
  department?: string;
  industry?: string;
  city?: string;
}

export type ProjectAccess = "member" | "supervisor" | "industry" | "admin" | "university" | null;

export const INQUIRY_LABELS: Record<InquiryKind, string> = {
  demo: "Demo request",
  purchase: "Purchase offer",
  license: "Licensing request",
  sponsor: "Sponsorship offer",
  hire: "Job offer",
  internship: "Internship offer",
};

function defaultMilestones(months: number, start: Date): Milestone[] {
  const plan: [string, string, number, number][] = [
    ["Proposal & requirements", "Approved proposal and signed-off requirement spec.", 0.12, 10],
    ["Research & design", "Literature review, architecture and UI design.", 0.3, 20],
    ["Core implementation", "Working end-to-end prototype of the main features.", 0.6, 30],
    ["Testing & integration", "Testing with real users or data; integration with partner systems.", 0.85, 25],
    ["Final report & demo", "Thesis, final presentation and demo.", 1, 15],
  ];
  return plan.map(([title, description, frac, weight], i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + Math.round(months * 30 * frac));
    return { id: `m${i + 1}`, title, description, due: d.toISOString().slice(0, 10), weight, status: "pending" as const };
  });
}

interface Store {
  ready: boolean;
  mode: Mode;
  /** Email of the signed-in account (remote mode keeps emails out of public profiles). */
  authEmail: string | null;
  db: DB;
  user: User | null;
  getUser: (id?: string) => User | undefined;
  getTeam: (id?: string) => Team | undefined;
  getChallenge: (id?: string) => Challenge | undefined;
  getProject: (id?: string) => Project | undefined;
  projectOfTeam: (teamId?: string) => Project | undefined;
  projectAccess: (p: Project) => ProjectAccess;
  teamsOf: (userId: string) => Team[];
  projectsOf: (userId: string) => Project[];
  // auth
  login: (email: string, password: string) => Promise<Result>;
  loginAs: (id: string) => void;
  logout: () => Promise<void>;
  signup: (input: SignupInput) => Promise<Result>;
  requestPasswordReset: (email: string) => Promise<Result>;
  updatePassword: (password: string) => Promise<Result>;
  updateProfile: (patch: Partial<User>) => void;
  // challenges & proposals
  createChallenge: (c: Omit<Challenge, "id" | "companyId" | "status" | "createdAt">) => Result;
  setChallengeStatus: (id: string, status: Challenge["status"]) => void;
  submitProposal: (p: Pick<Proposal, "challengeId" | "teamId" | "summary" | "approach" | "timeline">) => Result;
  setProposalStatus: (id: string, status: ProposalStatus) => void;
  // teams
  createTeam: (t: Pick<Team, "name" | "projectTitle" | "description" | "category" | "openRoles" | "maxSize"> & { ideaId?: string }, myRole: string) => Result;
  updateTeam: (id: string, patch: Partial<Team>) => void;
  requestToJoin: (teamId: string, role: string, message: string) => Result;
  inviteToTeam: (teamId: string, userId: string, role: string, message: string) => Result;
  respondJoin: (id: string, status: Exclude<RequestStatus, "pending">) => void;
  leaveTeam: (teamId: string) => void;
  requestSupervision: (teamId: string, facultyId: string, message: string) => Result;
  respondSupervision: (id: string, status: Exclude<RequestStatus, "pending">, response?: string) => void;
  // workspace
  activateProject: (teamId: string) => Result;
  addMilestone: (pid: string, m: Pick<Milestone, "title" | "description" | "due" | "weight">) => Result;
  submitMilestone: (pid: string, mid: string, note: string) => Result;
  reviewMilestone: (pid: string, mid: string, status: "approved" | "changes", note: string) => Result;
  addTask: (pid: string, t: Pick<Task, "title" | "assigneeId" | "milestoneId" | "due">) => Result;
  setTaskStatus: (pid: string, tid: string, status: TaskStatus) => void;
  deleteTask: (pid: string, tid: string) => void;
  addFile: (pid: string, f: Pick<FileItem, "name" | "url" | "kind" | "size">) => Result;
  removeFile: (pid: string, fid: string) => void;
  postMessage: (pid: string, text: string) => Result;
  addMeeting: (pid: string, m: Pick<Meeting, "title" | "at" | "link" | "agenda">) => Result;
  saveMeetingNotes: (pid: string, mid: string, notes: string) => void;
  addFeedback: (pid: string, text: string) => Result;
  evaluateIndustry: (pid: string, rating: number, comment: string) => Result;
  evaluateAcademic: (pid: string, grade: string, marks: number, comment: string) => Result;
  saveListing: (pid: string, listing: Omit<Listing, "publishedAt">) => Result;
  // ideas
  createIdea: (i: Omit<Idea, "id" | "authorId" | "upvotes" | "createdAt" | "forSupervision"> & { forSupervision?: boolean }) => Result;
  toggleUpvote: (ideaId: string) => void;
  addComment: (ideaId: string, text: string) => Result;
  // marketplace
  createInquiry: (projectId: string, kind: InquiryKind, message: string, targetUserId?: string) => Result;
  respondInquiry: (id: string, status: "accepted" | "declined" | "closed") => void;
  proposeAgreement: (id: string, a: Pick<Agreement, "ownership" | "licensing" | "revenueShare" | "amount">) => Result;
  acceptAgreement: (id: string) => Result;
  // moderation
  report: (targetType: Report["targetType"], targetId: string, reason: string) => Result;
  resolveReport: (id: string, status: "resolved" | "dismissed", resolution: string) => void;
  setUserVerified: (userId: string, verified: boolean) => void;
  setUserSuspended: (userId: string, suspended: boolean) => void;
  setChallengeHidden: (id: string, hidden: boolean) => void;
  setIdeaHidden: (id: string, hidden: boolean) => void;
  // messaging & saved
  conversationsOf: (userId: string) => DB["conversations"];
  unreadConversations: number;
  sendDirectMessage: (toUserId: string, text: string) => Result;
  markConversationRead: (conversationId: string) => void;
  isBookmarked: (kind: BookmarkKind, targetId: string) => boolean;
  toggleBookmark: (kind: BookmarkKind, targetId: string) => void;
  // misc
  markAllRead: () => void;
  resetDemo: () => void;
}

function buildUser(id: string, input: Omit<SignupInput, "password" | "email"> & { password?: string }, email: string): User {
  const academic = isAcademicEmail(email);
  return {
    id,
    role: input.role,
    name: input.name.trim(),
    email,
    password: input.password ?? "",
    verified: input.role === "student" || input.role === "faculty" ? academic : false,
    createdAt: now(),
    skills: [],
    interests: [],
    researchInterests: input.role === "faculty" ? [] : undefined,
    acceptingSupervision: input.role === "faculty" ? true : undefined,
    maxTeams: input.role === "faculty" ? 3 : undefined,
    university: input.role === "university" ? input.name.trim() : input.university,
    department: input.department,
    industry: input.industry,
    city: input.city,
    departments: input.role === "university" ? [] : undefined,
  };
}

function addWelcome(d: DB, u: User) {
  d.notifications.unshift({
    id: uid("n"),
    userId: u.id,
    text: u.verified
      ? "Welcome to ProjectBridge! Your academic email is verified. Complete your profile next."
      : u.role === "company" || u.role === "university"
        ? "Welcome! Your account is pending verification by the ProjectBridge team."
        : "Welcome! Use your university (.edu.pk) email, or ask your university to verify you.",
    href: "/profile",
    read: false,
    createdAt: now(),
  });
  const admin = d.users.find((x) => x.role === "admin" && x.id !== u.id);
  if (admin && !u.verified)
    d.notifications.unshift({ id: uid("n"), userId: admin.id, text: `New ${u.role} account awaiting verification: ${u.name}.`, href: "/admin?tab=verification", read: false, createdAt: now() });
}

function applyRow(prev: DB, row: DocRow | null, key: { collection: string; id: string }, haveFullProject: boolean): DB {
  const coll = key.collection === "showcase" ? "projects" : key.collection;
  if (!(COLLECTIONS as readonly string[]).includes(coll)) return prev;
  if (key.collection === "showcase" && (haveFullProject || row === null)) return prev;
  const list = prev[coll as keyof DB] as unknown as Record<string, unknown>[];
  const idOf = (x: Record<string, unknown>) => docId(coll, x);
  let next: Record<string, unknown>[];
  const data = row && normalize(key.collection, row.data);
  if (row === null || !data) next = list.filter((x) => idOf(x) !== key.id);
  else {
    const i = list.findIndex((x) => idOf(x) === key.id);
    next = i >= 0 ? list.map((x, j) => (j === i ? data : x)) : [data, ...list];
  }
  return { ...prev, [coll]: next };
}

function authErrorText(message: string): string {
  if (/invalid login credentials/i.test(message)) return "Email or password is incorrect.";
  if (/email not confirmed/i.test(message)) return "Please confirm your email first. Check your inbox for the link we sent.";
  if (/already registered|already exists/i.test(message)) return "An account with this email already exists.";
  if (/rate limit/i.test(message)) return "Too many attempts. Please wait a minute and try again.";
  return message;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  // The seed is never mutated in place (every change goes through a cloned draft), so it can be used directly.
  const [db, setDb] = useState<DB>(seedDB);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<Mode>(REMOTE_ENABLED ? "remote" : "local");
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const loaded = useRef(false);
  const synced = useRef<Synced>(new Map());
  const pushing = useRef<Promise<void>>(Promise.resolve());
  const remoteActive = mode === "remote";

  /* ---------- local & sandbox: this browser's storage ---------- */
  const loadLocal = useCallback(() => {
    try {
      const raw = localStorage.getItem(DB_KEY);
      const parsed = raw ? (JSON.parse(raw) as DB) : null;
      setDb(parsed && parsed.version === seedDB.version ? parsed : seedDB);
      setSessionId(localStorage.getItem(SESSION_KEY));
    } catch {
      setDb(seedDB);
    }
  }, []);

  /* ---------- remote: shared Supabase backend ---------- */
  const loadRemote = useCallback(async () => {
    const client = sb();
    const { data: sess } = await client.auth.getSession();
    const authUser = sess.session?.user ?? null;
    let rows: DocRow[] = [];
    try {
      rows = await fetchAll();
    } catch (e) {
      console.error("Could not load data", e);
    }
    const map: Synced = new Map();
    rows.forEach((r) => remember(map, r));
    synced.current = map;
    let next = dbFromRows(rows, seedDB.version);
    if (authUser && !next.users.some((u) => u.id === authUser.id)) {
      // First sign-in after confirming the email: create the profile from the signup details.
      const meta = (authUser.user_metadata ?? {}) as Partial<SignupInput>;
      const profile = buildUser(authUser.id, { role: (meta.role as Role) ?? "student", name: meta.name ?? authUser.email ?? "New user", university: meta.university, department: meta.department, industry: meta.industry, city: meta.city }, "");
      profile.verified = profile.verified || ((profile.role === "student" || profile.role === "faculty") && isAcademicEmail(authUser.email ?? ""));
      next = clone(next);
      next.users.push(profile);
      addWelcome(next, profile);
    }
    setDb(next);
    setAuthEmail(authUser?.email ?? null);
    setSessionId(authUser?.id ?? null);
    client.rpc("ping").then(() => {}, () => {});
  }, []);

  const modeRef = useRef(mode);
  modeRef.current = mode;

  useEffect(() => {
    let cleanup = () => {};
    const sandbox = REMOTE_ENABLED && (() => { try { return localStorage.getItem(SANDBOX_KEY) === "1"; } catch { return false; } })();
    if (!REMOTE_ENABLED || sandbox) {
      if (sandbox) {
        setMode("sandbox");
        modeRef.current = "sandbox";
      }
      loadLocal();
      loaded.current = true;
      setReady(true);
    } else {
      loadRemote().finally(() => {
        loaded.current = true;
        setReady(true);
      });
    }
    if (REMOTE_ENABLED) {
      const { data: authSub } = sb().auth.onAuthStateChange((event) => {
        // Supabase advises against awaiting its own calls inside this callback, so defer the reload.
        if (modeRef.current !== "remote") return;
        if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") setTimeout(() => loadRemote(), 0);
      });
      const channel = subscribe((row, key) => {
        if (modeRef.current !== "remote") return;
        setDb((prev) => applyRow(prev, row, key, synced.current.has(`projects/${key.id}`)));
        if (row) remember(synced.current, row);
        else synced.current.delete(rowKey(key));
      });
      cleanup = () => {
        authSub.subscription.unsubscribe();
        sb().removeChannel(channel);
      };
    }

    // live sync between open tabs (local and sandbox modes)
    const onStorage = (e: StorageEvent) => {
      if (REMOTE_ENABLED && localStorage.getItem(SANDBOX_KEY) !== "1") return;
      if (e.key === DB_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as DB;
          if (parsed.version === seedDB.version) setDb(parsed);
        } catch {
          /* ignore */
        }
      }
      if (e.key === SESSION_KEY) setSessionId(e.newValue);
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      cleanup();
    };
  }, [loadLocal, loadRemote]);

  // Persist local and sandbox data only after the stored state has been loaded. Writing earlier
  // would briefly replace saved data with the seed, and other open tabs would pick that up.
  useEffect(() => {
    if (!ready || remoteActive) return;
    try {
      if (localStorage.getItem(DB_KEY) !== JSON.stringify(db)) localStorage.setItem(DB_KEY, JSON.stringify(db));
    } catch {
      /* quota exceeded or unavailable */
    }
  }, [db, ready, remoteActive]);

  useEffect(() => {
    if (!ready || remoteActive) return;
    try {
      const stored = localStorage.getItem(SESSION_KEY);
      if (sessionId && stored !== sessionId) localStorage.setItem(SESSION_KEY, sessionId);
      else if (!sessionId && stored !== null) localStorage.removeItem(SESSION_KEY);
    } catch {
      /* ignore */
    }
  }, [sessionId, ready, remoteActive]);

  // Remote: send every local change the signed-in user is allowed to make.
  useEffect(() => {
    if (!ready || !remoteActive || !sessionId) return;
    const me = db.users.find((u) => u.id === sessionId);
    const ctx = {
      me: sessionId,
      isAdmin: me?.role === "admin" && !me.suspended,
      canVerify: (target: string) => {
        const t = db.users.find((u) => u.id === target);
        return !!me && me.role === "university" && me.verified && !!t && (t.role === "student" || t.role === "faculty") && t.university === me.university;
      },
    };
    const { upserts, deletes } = diff(db, synced.current, ctx);
    if (!upserts.length && !deletes.length) return;
    const existed = new Set(upserts.filter((r) => synced.current.has(rowKey(r))).map(rowKey));
    upserts.forEach((r) => remember(synced.current, r));
    deletes.forEach((d) => synced.current.delete(rowKey(d)));
    pushing.current = pushing.current
      .then(() => push(upserts, deletes, sessionId, (r) => existed.has(rowKey(r))))
      .catch((err: { message?: string }) => {
        console.error("Save failed", err);
        if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("pb-toast", { detail: `Couldn't save: ${err?.message ?? "network error"}` }));
        loadRemote();
      });
  }, [db, ready, remoteActive, sessionId, loadRemote]);

  /** Switch from a demo sandbox back to the shared backend without leaking sandbox data into it. */
  const leaveSandbox = useCallback(() => {
    try {
      localStorage.removeItem(SANDBOX_KEY);
      localStorage.removeItem(SESSION_KEY);
    } catch {
      /* ignore */
    }
    synced.current = new Map();
    modeRef.current = "remote";
    setSessionId(null);
    setDb(seedDB);
    setMode("remote");
  }, []);

  const user = useMemo(() => {
    const u = db.users.find((x) => x.id === sessionId && !x.suspended) ?? null;
    // Shared profiles never store email addresses; show the signed-in account's own email.
    return u && mode === "remote" && authEmail ? { ...u, email: authEmail } : u;
  }, [db.users, sessionId, mode, authEmail]);

  const mutate = useCallback((fn: (draft: DB) => void) => {
    setDb((prev) => {
      const draft = clone(prev);
      fn(draft);
      return draft;
    });
  }, []);

  const store: Store = useMemo(() => {
    const notify = (draft: DB, userId: string | undefined, text: string, href: string) => {
      if (!userId || userId === user?.id) return;
      draft.notifications.unshift({ id: uid("n"), userId, text, href, read: false, createdAt: now() });
    };

    const getUser = (id?: string) => db.users.find((u) => u.id === id);
    const getTeam = (id?: string) => db.teams.find((t) => t.id === id);
    const getChallenge = (id?: string) => db.challenges.find((c) => c.id === id);
    const getProject = (id?: string) => db.projects.find((p) => p.id === id);
    const projectOfTeam = (teamId?: string) => db.projects.find((p) => p.teamId === teamId);
    const teamsOf = (userId: string) => db.teams.filter((t) => t.members.some((m) => m.userId === userId));
    const projectsOf = (userId: string) => {
      const ids = new Set(teamsOf(userId).map((t) => t.id));
      return db.projects.filter((p) => ids.has(p.teamId));
    };

    const accessFor = (d: DB, p: Project): ProjectAccess => {
      if (!user) return null;
      const team = d.teams.find((t) => t.id === p.teamId);
      if (!team) return null;
      if (team.members.some((m) => m.userId === user.id)) return "member";
      if (team.supervisorId === user.id) return "supervisor";
      const ch = d.challenges.find((c) => c.id === team.challengeId);
      if (ch && ch.companyId === user.id) return "industry";
      if (user.role === "admin") return "admin";
      if (user.role === "university") {
        const lead = d.users.find((u) => u.id === team.leaderId);
        if (lead?.university === user.university) return "university";
      }
      return null;
    };

    /** Notify everyone involved in a project except the actor. */
    const notifyProject = (d: DB, p: Project, text: string, tab = "") => {
      const team = d.teams.find((t) => t.id === p.teamId);
      if (!team) return;
      const ch = d.challenges.find((c) => c.id === team.challengeId);
      const ids = new Set([...team.members.map((m) => m.userId), team.supervisorId, ch?.companyId]);
      ids.forEach((id) => notify(d, id, text, `/workspace/${p.id}${tab ? `?tab=${tab}` : ""}`));
    };

    /** Run a mutation on a project if the current user has one of the given access levels. */
    const withProject = (pid: string, allowed: ProjectAccess[], fn: (d: DB, p: Project) => void): Result => {
      const p = getProject(pid);
      if (!p) return fail("Project not found.");
      const access = accessFor(db, p);
      if (!allowed.includes(access)) return fail("You don't have permission to do that.");
      mutate((d) => {
        const dp = d.projects.find((x) => x.id === pid);
        if (dp) fn(d, dp);
      });
      return { ok: true };
    };

    const isLeadOf = (projectId: string) => {
      const p = getProject(projectId);
      const t = getTeam(p?.teamId);
      return !!user && t?.leaderId === user.id;
    };

    return {
      ready,
      mode,
      authEmail,
      db,
      user,
      getUser,
      getTeam,
      getChallenge,
      getProject,
      projectOfTeam,
      projectAccess: (p) => accessFor(db, p),
      teamsOf,
      projectsOf,

      /* ---------- auth ---------- */
      login: async (email, password) => {
        if (REMOTE_ENABLED) {
          if (mode === "sandbox") leaveSandbox();
          const { data, error } = await sb().auth.signInWithPassword({ email: email.trim(), password });
          if (error) return fail(authErrorText(error.message));
          const { data: prof } = await sb().from("docs").select("data").eq("collection", "users").eq("id", data.user.id).maybeSingle();
          const profile = prof?.data as User | undefined;
          if (profile?.suspended) {
            await sb().auth.signOut();
            return fail("This account has been suspended. Contact the ProjectBridge team.");
          }
          await loadRemote();
          return { ok: true, id: data.user.id };
        }
        const u = db.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
        if (!u || u.password !== password) return fail("Email or password is incorrect.");
        if (u.suspended) return fail("This account has been suspended. Contact the ProjectBridge team.");
        setSessionId(u.id);
        return { ok: true, id: u.id };
      },
      loginAs(id) {
        if (REMOTE_ENABLED && mode !== "sandbox") {
          // Demo accounts run in a private sandbox in this browser, separate from the shared data.
          try {
            localStorage.setItem(SANDBOX_KEY, "1");
            localStorage.setItem(SESSION_KEY, id);
          } catch {
            /* ignore */
          }
          modeRef.current = "sandbox";
          synced.current = new Map();
          if (mode === "remote" && user) sb().auth.signOut({ scope: "local" });
          loadLocal();
          setMode("sandbox");
        }
        setSessionId(id);
      },
      logout: async () => {
        if (mode === "sandbox") {
          leaveSandbox();
          await loadRemote();
          return;
        }
        if (mode === "remote") {
          await sb().auth.signOut();
          setSessionId(null);
          return;
        }
        setSessionId(null);
      },
      signup: async (input) => {
        const email = input.email.trim().toLowerCase();
        if (!input.name.trim()) return fail("Please enter a name.");
        if (!/^\S+@\S+\.\S+$/.test(email)) return fail("Please enter a valid email.");
        if (input.password.length < 6) return fail("Password must be at least 6 characters.");
        if ((input.role === "student" || input.role === "faculty") && !input.university) return fail("Please select your university.");
        if (input.role === "admin") return fail("Admin accounts can't be created here.");
        if (REMOTE_ENABLED) {
          if (mode === "sandbox") leaveSandbox();
          const { data, error } = await sb().auth.signUp({
            email,
            password: input.password,
            options: {
              emailRedirectTo: `${window.location.origin}/login?confirmed=1`,
              data: { name: input.name.trim(), role: input.role, university: input.university, department: input.department, industry: input.industry, city: input.city },
            },
          });
          if (error) return fail(authErrorText(error.message));
          if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) return fail("An account with this email already exists.");
          if (!data.session) return { ok: true, pending: true };
          await loadRemote();
          return { ok: true, id: data.user?.id };
        }
        if (db.users.some((u) => u.email.toLowerCase() === email)) return fail("An account with this email already exists.");
        const prefix = { student: "u", faculty: "f", company: "c", university: "uni", admin: "a" }[input.role];
        const id = uid(prefix);
        const u = buildUser(id, input, email);
        mutate((d) => {
          d.users.push(u);
          addWelcome(d, u);
        });
        setSessionId(id);
        return { ok: true, id };
      },
      requestPasswordReset: async (email) => {
        if (!REMOTE_ENABLED) return fail("Password reset works once the site is connected to its database. Demo accounts use the password demo1234.");
        const { error } = await sb().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
        return error ? fail(authErrorText(error.message)) : { ok: true };
      },
      updatePassword: async (password) => {
        if (!REMOTE_ENABLED) return fail("Not available in demo mode.");
        if (password.length < 6) return fail("Password must be at least 6 characters.");
        const { error } = await sb().auth.updateUser({ password });
        return error ? fail(authErrorText(error.message)) : { ok: true };
      },
      updateProfile(patch) {
        if (!user) return;
        mutate((d) => {
          const u = d.users.find((x) => x.id === user.id);
          if (u) Object.assign(u, patch, { id: u.id, role: u.role, email: u.email, verified: u.verified, suspended: u.suspended });
        });
      },

      /* ---------- challenges & proposals ---------- */
      createChallenge(c) {
        if (!user || user.role !== "company") return fail("Only companies can post challenges.");
        const id = uid("ch");
        mutate((d) => {
          d.challenges.unshift({ ...c, id, companyId: user.id, status: "open", createdAt: now() });
        });
        return { ok: true, id };
      },
      setChallengeStatus(id, status) {
        mutate((d) => {
          const c = d.challenges.find((x) => x.id === id);
          if (c && user && c.companyId === user.id) c.status = status;
        });
      },
      submitProposal(p) {
        if (!user) return fail("Please log in.");
        const team = getTeam(p.teamId);
        const ch = getChallenge(p.challengeId);
        if (!team || !ch) return fail("Team or challenge not found.");
        if (team.leaderId !== user.id) return fail("Only the team lead can submit a proposal.");
        if (ch.status !== "open") return fail("This challenge is closed.");
        if (team.challengeId) return fail("This team is already working on an industry challenge.");
        if (db.proposals.some((x) => x.challengeId === p.challengeId && x.teamId === p.teamId)) return fail("This team has already applied to this challenge.");
        if (!p.summary.trim() || !p.approach.trim()) return fail("Summary and approach are required.");
        const id = uid("p");
        mutate((d) => {
          d.proposals.unshift({ ...p, id, submittedBy: user.id, status: "submitted", createdAt: now() });
          notify(d, ch.companyId, `${team.name} submitted a proposal for “${ch.title}”.`, `/challenges/${ch.id}`);
        });
        return { ok: true, id };
      },
      setProposalStatus(id, status) {
        mutate((d) => {
          const p = d.proposals.find((x) => x.id === id);
          if (!p) return;
          const ch = d.challenges.find((x) => x.id === p.challengeId);
          const team = d.teams.find((x) => x.id === p.teamId);
          if (!ch || !team || !user || ch.companyId !== user.id) return;
          p.status = status;
          if (status === "accepted") team.challengeId = ch.id;
          const verb = { submitted: "reopened", shortlisted: "shortlisted", accepted: "accepted", rejected: "declined" }[status];
          for (const m of team.members) notify(d, m.userId, `${user.name} ${verb} ${team.name}'s proposal for “${ch.title}”.`, `/challenges/${ch.id}`);
        });
      },

      /* ---------- teams ---------- */
      createTeam(t, myRole) {
        if (!user || user.role !== "student") return fail("Only students can create teams.");
        if (!t.name.trim() || !t.projectTitle.trim()) return fail("Team name and project title are required.");
        const id = uid("t");
        mutate((d) => {
          d.teams.unshift({ ...t, id, leaderId: user.id, members: [{ userId: user.id, role: myRole || "Team Lead" }], recruiting: true, createdAt: now() });
          if (t.ideaId) {
            const idea = d.ideas.find((i) => i.id === t.ideaId);
            if (idea) notify(d, idea.authorId, `${user.name} started a team (${t.name}) based on your idea “${idea.title}”.`, `/teams/${id}`);
          }
        });
        return { ok: true, id };
      },
      updateTeam(id, patch) {
        mutate((d) => {
          const t = d.teams.find((x) => x.id === id);
          if (t && user && t.leaderId === user.id) Object.assign(t, patch, { id: t.id, leaderId: t.leaderId, members: t.members });
        });
      },
      requestToJoin(teamId, role, message) {
        if (!user || user.role !== "student") return fail("Only students can join teams.");
        const team = getTeam(teamId);
        if (!team) return fail("Team not found.");
        if (team.members.some((m) => m.userId === user.id)) return fail("You're already in this team.");
        if (team.members.length >= team.maxSize) return fail("This team is full.");
        if (db.joinRequests.some((r) => r.teamId === teamId && r.userId === user.id && r.status === "pending")) return fail("You already have a pending request for this team.");
        mutate((d) => {
          d.joinRequests.unshift({ id: uid("j"), teamId, userId: user.id, kind: "request", role, message, status: "pending", createdAt: now() });
          notify(d, team.leaderId, `${user.name} asked to join ${team.name} as ${role}.`, `/teams/${teamId}`);
        });
        return { ok: true };
      },
      inviteToTeam(teamId, userId, role, message) {
        const team = getTeam(teamId);
        const target = getUser(userId);
        if (!user || !team || !target) return fail("Not found.");
        if (team.leaderId !== user.id) return fail("Only the team lead can invite.");
        if (team.members.some((m) => m.userId === userId)) return fail(`${target.name} is already in the team.`);
        if (team.members.length >= team.maxSize) return fail("Your team is full.");
        if (db.joinRequests.some((r) => r.teamId === teamId && r.userId === userId && r.status === "pending")) return fail("There's already a pending invite or request.");
        mutate((d) => {
          d.joinRequests.unshift({ id: uid("j"), teamId, userId, kind: "invite", role, message, status: "pending", createdAt: now() });
          notify(d, userId, `${user.name} invited you to join ${team.name} as ${role}.`, `/dashboard`);
        });
        return { ok: true };
      },
      respondJoin(id, status) {
        mutate((d) => {
          const r = d.joinRequests.find((x) => x.id === id);
          if (!r || r.status !== "pending" || !user) return;
          const team = d.teams.find((x) => x.id === r.teamId);
          if (!team) return;
          const allowed = r.kind === "request" ? team.leaderId === user.id : r.userId === user.id;
          if (!allowed) return;
          r.status = status;
          if (status === "accepted" && team.members.length < team.maxSize && !team.members.some((m) => m.userId === r.userId)) {
            team.members.push({ userId: r.userId, role: r.role });
            const idx = team.openRoles.indexOf(r.role);
            if (idx >= 0) team.openRoles.splice(idx, 1);
            if (team.members.length >= team.maxSize) team.recruiting = false;
          }
          const joiner = d.users.find((u) => u.id === r.userId);
          if (r.kind === "request") notify(d, r.userId, `Your request to join ${team.name} was ${status}.`, `/teams/${team.id}`);
          else notify(d, team.leaderId, `${joiner?.name ?? "A student"} ${status} your invite to ${team.name}.`, `/teams/${team.id}`);
        });
      },
      leaveTeam(teamId) {
        mutate((d) => {
          const t = d.teams.find((x) => x.id === teamId);
          if (!t || !user || t.leaderId === user.id) return;
          t.members = t.members.filter((m) => m.userId !== user.id);
          notify(d, t.leaderId, `${user.name} left ${t.name}.`, `/teams/${t.id}`);
        });
      },
      requestSupervision(teamId, facultyId, message) {
        const team = getTeam(teamId);
        const fac = getUser(facultyId);
        if (!user || !team || !fac) return fail("Not found.");
        if (team.leaderId !== user.id) return fail("Only the team lead can request a supervisor.");
        if (team.supervisorId) return fail("This team already has a supervisor.");
        if (!fac.acceptingSupervision) return fail(`${fac.name} isn't accepting new teams right now.`);
        if (db.supervisionRequests.some((s) => s.teamId === teamId && s.facultyId === facultyId && s.status === "pending")) return fail("You already sent this supervisor a request.");
        mutate((d) => {
          d.supervisionRequests.unshift({ id: uid("s"), teamId, facultyId, message, status: "pending", createdAt: now() });
          notify(d, facultyId, `${team.name} requested your supervision.`, `/dashboard`);
        });
        return { ok: true };
      },
      respondSupervision(id, status, response) {
        mutate((d) => {
          const s = d.supervisionRequests.find((x) => x.id === id);
          if (!s || !user || s.facultyId !== user.id || s.status !== "pending") return;
          const team = d.teams.find((x) => x.id === s.teamId);
          if (!team) return;
          s.status = status;
          s.response = response;
          if (status === "accepted") {
            team.supervisorId = user.id;
            for (const other of d.supervisionRequests) if (other.teamId === team.id && other.status === "pending" && other.id !== s.id) other.status = "declined";
          }
          for (const m of team.members) notify(d, m.userId, `${user.name} ${status} supervision of ${team.name}.`, `/teams/${team.id}`);
        });
      },

      /* ---------- workspace ---------- */
      activateProject(teamId) {
        const team = getTeam(teamId);
        if (!user || !team) return fail("Team not found.");
        if (team.leaderId !== user.id) return fail("Only the team lead can activate the workspace.");
        if (!team.supervisorId) return fail("A faculty supervisor must approve the team first.");
        if (projectOfTeam(teamId)) return fail("This team already has a workspace.");
        const ch = getChallenge(team.challengeId);
        const id = uid("pr");
        mutate((d) => {
          const p: Project = {
            id,
            teamId,
            title: team.projectTitle,
            summary: team.description,
            status: "active",
            milestones: defaultMilestones(ch?.durationMonths ?? 8, new Date()),
            tasks: [],
            files: [],
            messages: [],
            meetings: [],
            feedback: [],
            evaluation: {},
            createdAt: now(),
          };
          d.projects.unshift(p);
          d.teams.forEach((t) => {
            if (t.id === teamId) t.recruiting = false;
          });
          notifyProject(d, p, `The project workspace for ${team.name} is now active.`);
        });
        return { ok: true, id };
      },
      addMilestone(pid, m) {
        if (!m.title.trim() || !m.due) return fail("Title and due date are required.");
        return withProject(pid, ["member", "supervisor"], (d, p) => {
          p.milestones.push({ ...m, id: uid("m"), status: "pending" });
          p.milestones.sort((a, b) => a.due.localeCompare(b.due));
        });
      },
      submitMilestone(pid, mid, note) {
        return withProject(pid, ["member"], (d, p) => {
          const m = p.milestones.find((x) => x.id === mid);
          if (!m || m.status === "approved") return;
          m.status = "submitted";
          m.submissionNote = note;
          m.submittedAt = now();
          const team = d.teams.find((t) => t.id === p.teamId);
          notify(d, team?.supervisorId, `${team?.name} submitted milestone “${m.title}” for review.`, `/workspace/${p.id}?tab=milestones`);
        });
      },
      reviewMilestone(pid, mid, status, note) {
        return withProject(pid, ["supervisor"], (d, p) => {
          const m = p.milestones.find((x) => x.id === mid);
          if (!m) return;
          m.status = status;
          m.reviewNote = note;
          m.reviewedBy = user?.id;
          notifyProject(d, p, `Milestone “${m.title}” was ${status === "approved" ? "approved" : "sent back for changes"}.`, "milestones");
        });
      },
      addTask(pid, t) {
        if (!t.title.trim()) return fail("Task title is required.");
        return withProject(pid, ["member", "supervisor"], (d, p) => {
          p.tasks.unshift({ ...t, id: uid("tk"), status: "todo", createdAt: now() });
          if (t.assigneeId) notify(d, t.assigneeId, `New task assigned to you: “${t.title}”.`, `/workspace/${p.id}?tab=tasks`);
        });
      },
      setTaskStatus(pid, tid, status) {
        withProject(pid, ["member", "supervisor"], (d, p) => {
          const t = p.tasks.find((x) => x.id === tid);
          if (t) t.status = status;
        });
      },
      deleteTask(pid, tid) {
        withProject(pid, ["member", "supervisor"], (d, p) => {
          p.tasks = p.tasks.filter((x) => x.id !== tid);
        });
      },
      addFile(pid, f) {
        if (!f.name.trim() || !f.url.trim()) return fail("File name and link are required.");
        return withProject(pid, ["member", "supervisor", "industry"], (d, p) => {
          p.files.unshift({ ...f, id: uid("fl"), uploadedBy: user?.id ?? "", createdAt: now() });
          notifyProject(d, p, `${user?.name} shared “${f.name}”.`, "files");
        });
      },
      removeFile(pid, fid) {
        withProject(pid, ["member", "supervisor", "industry"], (d, p) => {
          p.files = p.files.filter((x) => !(x.id === fid && (x.uploadedBy === user?.id || isLeadOf(pid))));
        });
      },
      postMessage(pid, text) {
        if (!text.trim()) return fail("Message is empty.");
        return withProject(pid, ["member", "supervisor", "industry"], (d, p) => {
          p.messages.push({ id: uid("ms"), authorId: user?.id ?? "", text: text.trim(), createdAt: now() });
          notifyProject(d, p, `${user?.name}: ${text.trim().slice(0, 80)}`, "discussion");
        });
      },
      addMeeting(pid, m) {
        if (!m.title.trim() || !m.at) return fail("Title and time are required.");
        return withProject(pid, ["member", "supervisor", "industry"], (d, p) => {
          p.meetings.push({ ...m, id: uid("mt"), createdBy: user?.id ?? "" });
          p.meetings.sort((a, b) => a.at.localeCompare(b.at));
          notifyProject(d, p, `Meeting scheduled: “${m.title}” on ${new Date(m.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}.`, "meetings");
        });
      },
      saveMeetingNotes(pid, mid, notes) {
        withProject(pid, ["member", "supervisor", "industry"], (d, p) => {
          const m = p.meetings.find((x) => x.id === mid);
          if (m) m.notes = notes;
        });
      },
      addFeedback(pid, text) {
        if (!text.trim()) return fail("Feedback is empty.");
        const p = getProject(pid);
        const access = p ? accessFor(db, p) : null;
        return withProject(pid, ["supervisor", "industry"], (d, dp) => {
          dp.feedback.unshift({ id: uid("fb"), authorId: user?.id ?? "", kind: access === "industry" ? "industry" : "supervisor", text: text.trim(), createdAt: now() });
          notifyProject(d, dp, `New ${access === "industry" ? "industry" : "supervisor"} feedback from ${user?.name}.`, "feedback");
        });
      },
      evaluateIndustry(pid, rating, comment) {
        if (rating < 1 || rating > 5) return fail("Rating must be 1–5.");
        return withProject(pid, ["industry"], (d, p) => {
          p.evaluation.industry = { rating, comment, by: user?.id ?? "", at: now() };
          notifyProject(d, p, `${user?.name} submitted the industry evaluation (${rating}/5).`, "evaluation");
        });
      },
      evaluateAcademic(pid, grade, marks, comment) {
        const p = getProject(pid);
        if (!p) return fail("Project not found.");
        const team = getTeam(p.teamId);
        if (p.milestones.some((m) => m.status !== "approved")) return fail("All milestones must be approved before the final evaluation.");
        if (team?.challengeId && !p.evaluation.industry) return fail("The industry partner must evaluate the solution first.");
        if (!grade || marks < 0 || marks > 100) return fail("Enter a grade and marks between 0 and 100.");
        return withProject(pid, ["supervisor"], (d, dp) => {
          dp.evaluation.academic = { grade, marks, comment, by: user?.id ?? "", at: now() };
          dp.status = "completed";
          dp.completedAt = now();
          notifyProject(d, dp, `${dp.title} is complete (grade ${grade}). It can now be listed on the marketplace.`, "evaluation");
        });
      },
      saveListing(pid, listing) {
        const p = getProject(pid);
        if (!p) return fail("Project not found.");
        if (p.status !== "completed") return fail("Only completed projects can be listed.");
        if (!isLeadOf(pid)) return fail("Only the team lead can edit the listing.");
        if (!listing.tagline.trim()) return fail("Add a one-line tagline.");
        mutate((d) => {
          const dp = d.projects.find((x) => x.id === pid);
          if (!dp) return;
          const wasPublished = !!dp.listing?.published;
          dp.listing = { ...listing, publishedAt: listing.published ? dp.listing?.publishedAt ?? now() : undefined };
          if (listing.published && !wasPublished) {
            const team = d.teams.find((t) => t.id === dp.teamId);
            const ch = d.challenges.find((c) => c.id === team?.challengeId);
            notify(d, ch?.companyId, `${dp.title} is now on the ProjectBridge marketplace.`, `/marketplace/${dp.id}`);
          }
        });
        return { ok: true };
      },

      /* ---------- ideas ---------- */
      createIdea(i) {
        if (!user || (user.role !== "student" && user.role !== "faculty")) return fail("Only students and faculty can publish ideas.");
        if (!i.title.trim() || !i.description.trim()) return fail("Title and description are required.");
        const id = uid("i");
        mutate((d) => {
          d.ideas.unshift({ ...i, forSupervision: user.role === "faculty" ? !!i.forSupervision : false, id, authorId: user.id, upvotes: [], createdAt: now() });
        });
        return { ok: true, id };
      },
      toggleUpvote(ideaId) {
        if (!user) return;
        mutate((d) => {
          const i = d.ideas.find((x) => x.id === ideaId);
          if (!i) return;
          i.upvotes = i.upvotes.includes(user.id) ? i.upvotes.filter((x) => x !== user.id) : [...i.upvotes, user.id];
        });
      },
      addComment(ideaId, text) {
        if (!user) return fail("Please log in to comment.");
        if (!text.trim()) return fail("Comment is empty.");
        mutate((d) => {
          d.comments.push({ id: uid("cm"), ideaId, authorId: user.id, text: text.trim(), createdAt: now() });
          const idea = d.ideas.find((x) => x.id === ideaId);
          notify(d, idea?.authorId, `${user.name} commented on “${idea?.title}”.`, `/ideas/${ideaId}`);
        });
        return { ok: true };
      },

      /* ---------- marketplace ---------- */
      createInquiry(projectId, kind, message, targetUserId) {
        if (!user || user.role !== "company") return fail("Only company accounts can contact teams.");
        const p = getProject(projectId);
        if (!p?.listing?.published) return fail("This project isn't on the marketplace.");
        if (!message.trim()) return fail("Please add a message.");
        if (db.inquiries.some((q) => q.projectId === projectId && q.companyId === user.id && q.kind === kind && q.status === "pending"))
          return fail("You already have a pending request of this type.");
        const id = uid("q");
        mutate((d) => {
          d.inquiries.unshift({ id, projectId, companyId: user.id, kind, message: message.trim(), targetUserId, status: "pending", createdAt: now() });
          const team = d.teams.find((t) => t.id === p.teamId);
          const recipients = targetUserId ? [targetUserId] : team?.members.map((m) => m.userId) ?? [];
          recipients.forEach((r) => notify(d, r, `${user.name} sent a ${INQUIRY_LABELS[kind].toLowerCase()} for ${p.title}.`, `/marketplace/${p.id}`));
        });
        return { ok: true, id };
      },
      respondInquiry(id, status) {
        mutate((d) => {
          const q = d.inquiries.find((x) => x.id === id);
          if (!q || !user) return;
          const p = d.projects.find((x) => x.id === q.projectId);
          const team = d.teams.find((t) => t.id === p?.teamId);
          const canRespond = q.targetUserId ? q.targetUserId === user.id : team?.leaderId === user.id;
          const canClose = q.companyId === user.id && status === "closed";
          if (!canRespond && !canClose) return;
          q.status = status;
          if (canClose) team?.members.forEach((m) => notify(d, m.userId, `${user.name} closed their ${INQUIRY_LABELS[q.kind].toLowerCase()} for ${p?.title}.`, `/marketplace/${q.projectId}`));
          else notify(d, q.companyId, `${user.name} ${status} your ${INQUIRY_LABELS[q.kind].toLowerCase()} for ${p?.title}.`, `/marketplace/${q.projectId}`);
        });
      },
      proposeAgreement(id, a) {
        const q = db.inquiries.find((x) => x.id === id);
        if (!q || !user) return fail("Not found.");
        const p = getProject(q.projectId);
        const team = getTeam(p?.teamId);
        const isCompany = q.companyId === user.id;
        const isLead = team?.leaderId === user.id;
        if (!isCompany && !isLead) return fail("Only the company or the team lead can propose terms.");
        if (q.status !== "accepted") return fail("The team must accept the request before terms are discussed.");
        if (q.agreement?.signedAt) return fail("This agreement is already signed.");
        if (!a.ownership.trim() || !a.licensing.trim()) return fail("Ownership and licensing terms are required.");
        mutate((d) => {
          const dq = d.inquiries.find((x) => x.id === id);
          if (!dq) return;
          dq.agreement = { ...a, proposedBy: user.id, teamAccepted: isLead, companyAccepted: isCompany };
          const other = isCompany ? team?.leaderId : q.companyId;
          notify(d, other, `${user.name} proposed agreement terms for ${p?.title}. Review and accept to sign.`, `/marketplace/${q.projectId}`);
        });
        return { ok: true };
      },
      acceptAgreement(id) {
        const q = db.inquiries.find((x) => x.id === id);
        if (!q?.agreement || !user) return fail("No agreement to accept.");
        const p = getProject(q.projectId);
        const team = getTeam(p?.teamId);
        const isCompany = q.companyId === user.id;
        const isLead = team?.leaderId === user.id;
        if (!isCompany && !isLead) return fail("Not allowed.");
        mutate((d) => {
          const dq = d.inquiries.find((x) => x.id === id);
          if (!dq?.agreement) return;
          if (isCompany) dq.agreement.companyAccepted = true;
          if (isLead) dq.agreement.teamAccepted = true;
          if (dq.agreement.companyAccepted && dq.agreement.teamAccepted && !dq.agreement.signedAt) {
            dq.agreement.signedAt = now();
            notify(d, isCompany ? team?.leaderId : dq.companyId, `Agreement for ${p?.title} is signed by both parties.`, `/marketplace/${dq.projectId}`);
          }
        });
        return { ok: true };
      },

      /* ---------- moderation ---------- */
      report(targetType, targetId, reason) {
        if (!user) return fail("Please log in to report.");
        if (!reason.trim()) return fail("Please describe the problem.");
        mutate((d) => {
          d.reports.unshift({ id: uid("r"), reporterId: user.id, targetType, targetId, reason: reason.trim(), status: "open", createdAt: now() });
          d.users.filter((u) => u.role === "admin").forEach((a) => notify(d, a.id, `New report on a ${targetType}: “${reason.trim().slice(0, 60)}”.`, "/admin?tab=reports"));
        });
        return { ok: true };
      },
      resolveReport(id, status, resolution) {
        if (user?.role !== "admin") return;
        mutate((d) => {
          const r = d.reports.find((x) => x.id === id);
          if (!r) return;
          r.status = status;
          r.resolution = resolution;
          notify(d, r.reporterId, `Your report was ${status}${resolution ? `: ${resolution}` : "."}`, "/notifications");
        });
      },
      setUserVerified(userId, verified) {
        mutate((d) => {
          const u = d.users.find((x) => x.id === userId);
          if (!u || !user) return;
          const byAdmin = user.role === "admin";
          const byUniversity = user.role === "university" && user.verified && (u.role === "student" || u.role === "faculty") && u.university === user.university;
          if (!byAdmin && !byUniversity) return;
          u.verified = verified;
          notify(d, u.id, verified ? `Your account was verified by ${user.name}.` : `Your verification was removed by ${user.name}.`, "/profile");
        });
      },
      setUserSuspended(userId, suspended) {
        if (user?.role !== "admin" || userId === user.id) return;
        mutate((d) => {
          const u = d.users.find((x) => x.id === userId);
          if (u) u.suspended = suspended;
        });
      },
      setChallengeHidden(id, hidden) {
        if (user?.role !== "admin") return;
        mutate((d) => {
          const c = d.challenges.find((x) => x.id === id);
          if (!c) return;
          c.hidden = hidden;
          notify(d, c.companyId, hidden ? `Your challenge “${c.title}” was hidden by a moderator.` : `Your challenge “${c.title}” is visible again.`, `/challenges/${c.id}`);
        });
      },
      setIdeaHidden(id, hidden) {
        if (user?.role !== "admin") return;
        mutate((d) => {
          const i = d.ideas.find((x) => x.id === id);
          if (i) i.hidden = hidden;
        });
      },

      /* ---------- misc ---------- */
      /* ---------- messaging & saved ---------- */
      conversationsOf(userId) {
        return db.conversations
          .filter((c) => c.participantIds.includes(userId))
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      },
      unreadConversations: user
        ? db.conversations.filter((c) => {
            if (!c.participantIds.includes(user.id)) return false;
            const last = c.messages[c.messages.length - 1];
            return !!last && last.authorId !== user.id && last.createdAt > (c.lastReadAt[user.id] ?? "");
          }).length
        : 0,
      sendDirectMessage(toUserId, text) {
        if (!user) return fail("Please log in to send messages.");
        if (toUserId === user.id) return fail("You can't message yourself.");
        const to = getUser(toUserId);
        if (!to) return fail("User not found.");
        if (!text.trim()) return fail("Message is empty.");
        const existing = db.conversations.find((c) => c.participantIds.includes(user.id) && c.participantIds.includes(toUserId));
        const id = existing?.id ?? uid("dm");
        mutate((d) => {
          let c = d.conversations.find((x) => x.id === id);
          if (!c) {
            c = { id, participantIds: [user.id, toUserId], messages: [], lastReadAt: {}, updatedAt: now() };
            d.conversations.unshift(c);
          }
          const at = now();
          c.messages.push({ id: uid("d"), authorId: user.id, text: text.trim(), createdAt: at });
          c.updatedAt = at;
          c.lastReadAt[user.id] = at;
          notify(d, toUserId, `New message from ${user.name}: ${text.trim().slice(0, 70)}`, `/messages?c=${id}`);
        });
        return { ok: true, id };
      },
      markConversationRead(conversationId) {
        if (!user) return;
        const c = db.conversations.find((x) => x.id === conversationId);
        const last = c?.messages[c.messages.length - 1];
        if (!c || !last || (c.lastReadAt[user.id] ?? "") >= last.createdAt) return;
        mutate((d) => {
          const dc = d.conversations.find((x) => x.id === conversationId);
          if (dc) dc.lastReadAt[user.id] = now();
        });
      },
      isBookmarked(kind, targetId) {
        return !!user && db.bookmarks.some((b) => b.userId === user.id && b.kind === kind && b.targetId === targetId);
      },
      toggleBookmark(kind, targetId) {
        if (!user) return;
        mutate((d) => {
          const i = d.bookmarks.findIndex((b) => b.userId === user.id && b.kind === kind && b.targetId === targetId);
          if (i >= 0) d.bookmarks.splice(i, 1);
          else d.bookmarks.unshift({ userId: user.id, kind, targetId, createdAt: now() });
        });
      },

      markAllRead() {
        if (!user) return;
        mutate((d) => {
          for (const n of d.notifications) if (n.userId === user.id) n.read = true;
        });
      },
      resetDemo() {
        if (mode === "remote") return;
        if (mode === "sandbox") {
          leaveSandbox();
          loadRemote();
          return;
        }
        setDb(clone(seedDB));
        setSessionId(null);
      },
    };
  }, [db, user, ready, mutate, mode, authEmail, loadLocal, loadRemote, leaveSandbox]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside StoreProvider");
  return s;
}

export type { Inquiry };
