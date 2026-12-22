"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { CATEGORIES, TEAM_ROLES } from "@/lib/constants";
import { Alert, Container, Field, PageHeader, RequireAuth, TagInput } from "@/components/ui";

function NewTeamForm() {
  const { createTeam, getChallenge, db } = useStore();
  const router = useRouter();
  const [error, setError] = useState("");
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [ideaId, setIdeaId] = useState<string | undefined>(undefined);
  const [f, setF] = useState({
    name: "",
    projectTitle: "",
    description: "",
    category: CATEGORIES[0],
    openRoles: [] as string[],
    maxSize: 4,
    myRole: "Team Lead",
  });

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const id = q.get("challenge");
    const ch = id ? getChallenge(id) : undefined;
    if (ch) {
      setChallengeId(ch.id);
      setF((prev) => ({ ...prev, projectTitle: ch.title, category: ch.category, maxSize: Math.max(2, ch.studentsRequired) }));
    }
    const idea = db.ideas.find((i) => i.id === q.get("idea"));
    if (idea) {
      setIdeaId(idea.id);
      setF((prev) => ({ ...prev, projectTitle: idea.title, description: idea.description, category: idea.category, maxSize: Math.max(2, idea.teamSize) }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ch = challengeId ? getChallenge(challengeId) : undefined;

  return (
    <Container className="py-12 max-w-2xl">
      <PageHeader title="Create a team" subtitle="You'll be the team lead. Invite students from any university and request a supervisor." />
      {ch && (
        <div className="mb-4">
          <Alert kind="info">After creating the team, go back to “{ch.title}” to submit your proposal.</Alert>
        </div>
      )}
      <form
        className="card p-6 space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          const { myRole, ...team } = f;
          const r = createTeam({ ...team, ideaId }, myRole);
          if (r.ok) router.push(ch ? `/challenges/${ch.id}` : `/teams/${r.id}`);
          else setError(r.error);
        }}
      >
        {error && <Alert>{error}</Alert>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Team name">
            <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required placeholder="e.g. Team VisionLoom" />
          </Field>
          <Field label="Category">
            <select className="select" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Project title">
          <input className="input" value={f.projectTitle} onChange={(e) => setF({ ...f, projectTitle: e.target.value })} required />
        </Field>
        <Field label="Description">
          <textarea className="textarea" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="What are you building and who should join?" />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Your role">
            <select className="select" value={f.myRole} onChange={(e) => setF({ ...f, myRole: e.target.value })}>
              {TEAM_ROLES.map((r) => <option key={r}>{r}</option>)}
            </select>
          </Field>
          <Field label="Maximum team size">
            <input className="input" type="number" min={2} max={6} value={f.maxSize} onChange={(e) => setF({ ...f, maxSize: Number(e.target.value) })} />
          </Field>
        </div>
        <Field label="Open roles" hint="Roles you're recruiting for.">
          <TagInput value={f.openRoles} onChange={(v) => setF({ ...f, openRoles: v })} suggestions={TEAM_ROLES.filter((r) => r !== "Team Lead")} />
        </Field>
        <button className="btn btn-primary">Create team</button>
      </form>
    </Container>
  );
}

export default function NewTeamPage() {
  return (
    <RequireAuth roles={["student"]}>
      <NewTeamForm />
    </RequireAuth>
  );
}
