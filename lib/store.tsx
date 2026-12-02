"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type {
  Challenge,
  DB,
  JoinRequest,
  Proposal,
  ProposalStatus,
  RequestStatus,
  Role,
  Team,
  User,
} from "./types";
import { seedDB } from "./seed";
import { isAcademicEmail } from "./constants";

const DB_KEY = "projectbridge:db:v1";
const SESSION_KEY = "projectbridge:session";

const uid = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
const now = () => new Date().toISOString();
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

type Result = { ok: true; id?: string } | { ok: false; error: string };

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

interface Store {
  ready: boolean;
  db: DB;
  user: User | null;
  getUser: (id?: string) => User | undefined;
  getTeam: (id?: string) => Team | undefined;
  getChallenge: (id?: string) => Challenge | undefined;
  teamsOf: (userId: string) => Team[];
  login: (email: string, password: string) => Result;
  loginAs: (id: string) => void;
  logout: () => void;
  signup: (input: SignupInput) => Result;
  updateProfile: (patch: Partial<User>) => void;
  createChallenge: (c: Omit<Challenge, "id" | "companyId" | "status" | "createdAt">) => Result;
  setChallengeStatus: (id: string, status: Challenge["status"]) => void;
  submitProposal: (p: Pick<Proposal, "challengeId" | "teamId" | "summary" | "approach" | "timeline">) => Result;
  setProposalStatus: (id: string, status: ProposalStatus) => void;
  createTeam: (t: Pick<Team, "name" | "projectTitle" | "description" | "category" | "openRoles" | "maxSize">, myRole: string) => Result;
  updateTeam: (id: string, patch: Partial<Team>) => void;
  requestToJoin: (teamId: string, role: string, message: string) => Result;
  inviteToTeam: (teamId: string, userId: string, role: string, message: string) => Result;
  respondJoin: (id: string, status: Exclude<RequestStatus, "pending">) => void;
  leaveTeam: (teamId: string) => void;
  requestSupervision: (teamId: string, facultyId: string, message: string) => Result;
  respondSupervision: (id: string, status: Exclude<RequestStatus, "pending">, response?: string) => void;
  markAllRead: () => void;
  resetDemo: () => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<DB>(() => clone(seedDB));
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DB;
        if (parsed.version === seedDB.version) setDb(parsed);
      }
      setSessionId(localStorage.getItem(SESSION_KEY));
    } catch {
      /* storage unavailable: run on seed data */
    }
    loaded.current = true;
    setReady(true);
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
    } catch {
      /* ignore */
    }
  }, [db]);

  useEffect(() => {
    if (!loaded.current) return;
    try {
      if (sessionId) localStorage.setItem(SESSION_KEY, sessionId);
      else localStorage.removeItem(SESSION_KEY);
    } catch {
      /* ignore */
    }
  }, [sessionId]);

  const user = useMemo(() => db.users.find((u) => u.id === sessionId) ?? null, [db.users, sessionId]);

  const mutate = useCallback((fn: (draft: DB) => void) => {
    setDb((prev) => {
      const draft = clone(prev);
      fn(draft);
      return draft;
    });
  }, []);

  const notify = (draft: DB, userId: string, text: string, href: string) => {
    draft.notifications.unshift({ id: uid("n"), userId, text, href, read: false, createdAt: now() });
  };

  const store: Store = useMemo(() => {
    const getUser = (id?: string) => db.users.find((u) => u.id === id);
    const getTeam = (id?: string) => db.teams.find((t) => t.id === id);
    const getChallenge = (id?: string) => db.challenges.find((c) => c.id === id);
    const teamsOf = (userId: string) => db.teams.filter((t) => t.members.some((m) => m.userId === userId));

    return {
      ready,
      db,
      user,
      getUser,
      getTeam,
      getChallenge,
      teamsOf,

      login(email, password) {
        const u = db.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
        if (!u || u.password !== password) return { ok: false, error: "Email or password is incorrect." };
        setSessionId(u.id);
        return { ok: true, id: u.id };
      },

      loginAs(id) {
        setSessionId(id);
      },

      logout() {
        setSessionId(null);
      },

      signup(input) {
        const email = input.email.trim().toLowerCase();
        if (!input.name.trim()) return { ok: false, error: "Please enter your name." };
        if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, error: "Please enter a valid email." };
        if (input.password.length < 6) return { ok: false, error: "Password must be at least 6 characters." };
        if (db.users.some((u) => u.email.toLowerCase() === email))
          return { ok: false, error: "An account with this email already exists." };
        if (input.role !== "company" && !input.university)
          return { ok: false, error: "Please select your university." };
        const id = uid(input.role === "student" ? "u" : input.role === "faculty" ? "f" : "c");
        const academic = isAcademicEmail(email);
        const u: User = {
          id,
          role: input.role,
          name: input.name.trim(),
          email,
          password: input.password,
          verified: input.role === "company" ? false : academic,
          createdAt: now(),
          skills: [],
          interests: [],
          researchInterests: input.role === "faculty" ? [] : undefined,
          acceptingSupervision: input.role === "faculty" ? true : undefined,
          maxTeams: input.role === "faculty" ? 3 : undefined,
          university: input.university,
          department: input.department,
          industry: input.industry,
          city: input.city,
        };
        mutate((d) => {
          d.users.push(u);
          notify(
            d,
            id,
            u.verified
              ? "Welcome to ProjectBridge! Your academic email is verified. Complete your profile next."
              : input.role === "company"
                ? "Welcome! Your company account is pending verification by the ProjectBridge team."
                : "Welcome! Use your university (.edu.pk) email to get a verified badge.",
            "/profile",
          );
        });
        setSessionId(id);
        return { ok: true, id };
      },

      updateProfile(patch) {
        if (!user) return;
        mutate((d) => {
          const u = d.users.find((x) => x.id === user.id);
          if (u) Object.assign(u, patch, { id: u.id, role: u.role, email: u.email, verified: u.verified });
        });
      },

      createChallenge(c) {
        if (!user || user.role !== "company") return { ok: false, error: "Only companies can post challenges." };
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
        if (!user) return { ok: false, error: "Please log in." };
        const team = getTeam(p.teamId);
        const ch = getChallenge(p.challengeId);
        if (!team || !ch) return { ok: false, error: "Team or challenge not found." };
        if (team.leaderId !== user.id) return { ok: false, error: "Only the team lead can submit a proposal." };
        if (ch.status !== "open") return { ok: false, error: "This challenge is closed." };
        if (db.proposals.some((x) => x.challengeId === p.challengeId && x.teamId === p.teamId))
          return { ok: false, error: "This team has already applied to this challenge." };
        if (!p.summary.trim() || !p.approach.trim()) return { ok: false, error: "Summary and approach are required." };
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
          for (const m of team.members) {
            notify(d, m.userId, `${user.name} ${verb} ${team.name}'s proposal for “${ch.title}”.`, `/challenges/${ch.id}`);
          }
        });
      },

      createTeam(t, myRole) {
        if (!user || user.role !== "student") return { ok: false, error: "Only students can create teams." };
        if (!t.name.trim() || !t.projectTitle.trim()) return { ok: false, error: "Team name and project title are required." };
        const id = uid("t");
        mutate((d) => {
          d.teams.unshift({
            ...t,
            id,
            leaderId: user.id,
            members: [{ userId: user.id, role: myRole || "Team Lead" }],
            recruiting: true,
            createdAt: now(),
          });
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
        if (!user || user.role !== "student") return { ok: false, error: "Only students can join teams." };
        const team = getTeam(teamId);
        if (!team) return { ok: false, error: "Team not found." };
        if (team.members.some((m) => m.userId === user.id)) return { ok: false, error: "You're already in this team." };
        if (team.members.length >= team.maxSize) return { ok: false, error: "This team is full." };
        if (db.joinRequests.some((r) => r.teamId === teamId && r.userId === user.id && r.status === "pending"))
          return { ok: false, error: "You already have a pending request for this team." };
        mutate((d) => {
          d.joinRequests.unshift({ id: uid("j"), teamId, userId: user.id, kind: "request", role, message, status: "pending", createdAt: now() });
          notify(d, team.leaderId, `${user.name} asked to join ${team.name} as ${role}.`, `/teams/${teamId}`);
        });
        return { ok: true };
      },

      inviteToTeam(teamId, userId, role, message) {
        const team = getTeam(teamId);
        const target = getUser(userId);
        if (!user || !team || !target) return { ok: false, error: "Not found." };
        if (team.leaderId !== user.id) return { ok: false, error: "Only the team lead can invite." };
        if (team.members.some((m) => m.userId === userId)) return { ok: false, error: `${target.name} is already in the team.` };
        if (team.members.length >= team.maxSize) return { ok: false, error: "Your team is full." };
        if (db.joinRequests.some((r) => r.teamId === teamId && r.userId === userId && r.status === "pending"))
          return { ok: false, error: "There's already a pending invite or request." };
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
          // requests are answered by the leader; invites by the invitee
          const allowed = r.kind === "request" ? team.leaderId === user.id : r.userId === user.id;
          if (!allowed) return;
          r.status = status;
          if (status === "accepted" && team.members.length < team.maxSize && !team.members.some((m) => m.userId === r.userId)) {
            team.members.push({ userId: r.userId, role: r.role });
            team.openRoles = team.openRoles.filter((x, i, arr) => !(x === r.role && arr.indexOf(x) === i));
            if (team.members.length >= team.maxSize) team.recruiting = false;
          }
          const joiner = d.users.find((u) => u.id === r.userId);
          if (r.kind === "request") {
            notify(d, r.userId, `Your request to join ${team.name} was ${status}.`, `/teams/${team.id}`);
          } else {
            notify(d, team.leaderId, `${joiner?.name ?? "A student"} ${status} your invite to ${team.name}.`, `/teams/${team.id}`);
          }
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
        if (!user || !team || !fac) return { ok: false, error: "Not found." };
        if (team.leaderId !== user.id) return { ok: false, error: "Only the team lead can request a supervisor." };
        if (team.supervisorId) return { ok: false, error: "This team already has a supervisor." };
        if (!fac.acceptingSupervision) return { ok: false, error: `${fac.name} isn't accepting new teams right now.` };
        if (db.supervisionRequests.some((s) => s.teamId === teamId && s.facultyId === facultyId && s.status === "pending"))
          return { ok: false, error: "You already sent this supervisor a request." };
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
            for (const other of d.supervisionRequests) {
              if (other.teamId === team.id && other.status === "pending" && other.id !== s.id) other.status = "declined";
            }
          }
          for (const m of team.members) {
            notify(d, m.userId, `${user.name} ${status} supervision of ${team.name}.`, `/teams/${team.id}`);
          }
        });
      },

      markAllRead() {
        if (!user) return;
        mutate((d) => {
          for (const n of d.notifications) if (n.userId === user.id) n.read = true;
        });
      },

      resetDemo() {
        setDb(clone(seedDB));
        setSessionId(null);
      },
    };
  }, [db, user, ready, mutate]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside StoreProvider");
  return s;
}

export type { JoinRequest };
