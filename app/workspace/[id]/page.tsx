"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useStore, type ProjectAccess, type Result } from "@/lib/store";
import type { Project, TaskStatus } from "@/lib/types";
import { formatDate, formatPKR, timeAgo } from "@/lib/constants";
import { Alert, Avatar, Container, EmptyState, Field, Modal, RequireAuth, Stars, StatusChip, Tabs } from "@/components/ui";

type Tab = "overview" | "milestones" | "tasks" | "files" | "discussion" | "meetings" | "feedback" | "evaluation" | "listing";

function useFlash() {
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const handle = (r: Result, success: string) => {
    setMsg(r.ok ? { kind: "success", text: success } : { kind: "error", text: r.error });
    return r.ok;
  };
  return { msg, setMsg, handle };
}

/* ---------------- Overview ---------------- */
function Overview({ p, go }: { p: Project; go: (t: Tab) => void }) {
  const { getTeam, getUser, getChallenge } = useStore();
  const team = getTeam(p.teamId)!;
  const sup = getUser(team.supervisorId);
  const ch = getChallenge(team.challengeId);
  const company = getUser(ch?.companyId);
  const approvedWeight = p.milestones.filter((m) => m.status === "approved").reduce((s, m) => s + m.weight, 0);
  const totalWeight = p.milestones.reduce((s, m) => s + m.weight, 0) || 1;
  const progress = Math.round((approvedWeight / totalWeight) * 100);
  const next = p.milestones.find((m) => m.status !== "approved");
  const doneTasks = p.tasks.filter((t) => t.status === "done").length;
  const upcoming = p.meetings.filter((m) => new Date(m.at).getTime() > Date.now());

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      <div className="lg:col-span-2 space-y-6">
        <section className="card p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Progress</h2>
            <span className="font-display text-2xl font-bold text-brand-700">{progress}%</span>
          </div>
          <div className="mt-3 h-2.5 rounded-full bg-[#ece8dc] overflow-hidden">
            <div className="h-full bg-brand-500 transition-all" style={{ width: `${progress}%` }} />
          </div>
          <ol className="mt-5 space-y-2">
            {p.milestones.map((m, i) => (
              <li key={m.id} className="flex items-center gap-3 text-sm">
                <span className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold ${m.status === "approved" ? "bg-brand-600 text-white" : "bg-[#ece8dc] text-[#5d6a62]"}`}>
                  {m.status === "approved" ? "✓" : i + 1}
                </span>
                <span className="flex-1">{m.title}</span>
                <span className="text-xs text-[#5f6a63]">{formatDate(m.due)}</span>
                <StatusChip status={m.status} />
              </li>
            ))}
          </ol>
        </section>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button onClick={() => go("tasks")} className="card p-5 text-left hover:border-brand-500">
            <p className="font-display text-2xl font-bold text-brand-700">{doneTasks}/{p.tasks.length}</p>
            <p className="text-sm text-[#5d6a62]">Tasks done</p>
          </button>
          <button onClick={() => go("files")} className="card p-5 text-left hover:border-brand-500">
            <p className="font-display text-2xl font-bold text-brand-700">{p.files.length}</p>
            <p className="text-sm text-[#5d6a62]">Shared files</p>
          </button>
          <button onClick={() => go("discussion")} className="card p-5 text-left hover:border-brand-500">
            <p className="font-display text-2xl font-bold text-brand-700">{p.messages.length}</p>
            <p className="text-sm text-[#5d6a62]">Messages</p>
          </button>
        </div>
        {next && (
          <section className="card p-6">
            <p className="text-xs font-semibold text-saffron-700 uppercase tracking-wide">Next milestone</p>
            <h3 className="mt-1 text-lg font-bold">{next.title}</h3>
            <p className="text-sm text-[#5d6a62]">{next.description}</p>
            <p className="mt-2 text-sm">Due <b>{formatDate(next.due)}</b> · <StatusChip status={next.status} /></p>
          </section>
        )}
      </div>
      <aside className="space-y-4">
        <div className="card p-5 space-y-4 text-sm">
          <div>
            <p className="text-xs text-[#636e67]">Team</p>
            <Link href={`/teams/${team.id}`} className="font-semibold hover:text-brand-700">{team.name}</Link>
            <div className="mt-2 flex -space-x-2">
              {team.members.map((m) => (
                <span key={m.userId} className="ring-2 ring-white rounded-full"><Avatar user={getUser(m.userId)} size={28} /></span>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs text-[#636e67]">Faculty supervisor</p>
            <p className="font-semibold">{sup?.name ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs text-[#636e67]">Industry mentor</p>
            {ch ? (
              <Link href={`/challenges/${ch.id}`} className="font-semibold hover:text-brand-700">{company?.name}</Link>
            ) : (
              <p className="text-[#5f6a63]">Academic project (no industry partner)</p>
            )}
          </div>
        </div>
        <div className="card p-5">
          <h3 className="font-semibold">Upcoming meetings</h3>
          {upcoming.length === 0 ? (
            <p className="mt-2 text-sm text-[#5f6a63]">None scheduled.</p>
          ) : (
            <ul className="mt-2 space-y-2 text-sm">
              {upcoming.slice(0, 3).map((m) => (
                <li key={m.id}>
                  <p className="font-medium">{m.title}</p>
                  <p className="text-xs text-[#5f6a63]">{new Date(m.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}

/* ---------------- Milestones ---------------- */
function Milestones({ p, access }: { p: Project; access: ProjectAccess }) {
  const store = useStore();
  const [modal, setModal] = useState<{ kind: "submit" | "review" | "add"; mid?: string } | null>(null);
  const [note, setNote] = useState("");
  const [form, setForm] = useState({ title: "", description: "", due: "", weight: 10 });
  const { msg, setMsg, handle } = useFlash();
  const canEdit = p.status === "active";

  const open = (kind: "submit" | "review" | "add", mid?: string) => {
    setNote("");
    setForm({ title: "", description: "", due: "", weight: 10 });
    setMsg(null);
    setModal({ kind, mid });
  };

  return (
    <div className="space-y-4">
      {canEdit && (access === "member" || access === "supervisor") && (
        <div className="flex justify-end">
          <button className="btn btn-secondary btn-sm" onClick={() => open("add")}>+ Add milestone</button>
        </div>
      )}
      {p.milestones.map((m) => (
        <div key={m.id} className="card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold text-lg">{m.title}</h3>
              <p className="text-sm text-[#5d6a62]">{m.description}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="chip">{m.weight}%</span>
              <StatusChip status={m.status} />
            </div>
          </div>
          <p className="mt-2 text-xs text-[#5f6a63]">Due {formatDate(m.due)}{m.submittedAt ? ` · submitted ${timeAgo(m.submittedAt)}` : ""}</p>
          {m.submissionNote && <p className="mt-3 text-sm rounded-[10px] bg-[#f3f1ea] p-3"><b>Submission:</b> {m.submissionNote}</p>}
          {m.reviewNote && (
            <p className={`mt-2 text-sm rounded-[10px] p-3 ${m.status === "changes" ? "bg-[#fef3f2] text-[#912018]" : "bg-brand-50 text-brand-800"}`}>
              <b>{store.getUser(m.reviewedBy)?.name ?? "Supervisor"}:</b> {m.reviewNote}
            </p>
          )}
          {canEdit && (
            <div className="mt-4 flex gap-2">
              {access === "member" && (m.status === "pending" || m.status === "changes") && (
                <button className="btn btn-primary btn-sm" onClick={() => open("submit", m.id)}>Submit for review</button>
              )}
              {access === "supervisor" && m.status === "submitted" && (
                <button className="btn btn-primary btn-sm" onClick={() => open("review", m.id)}>Review submission</button>
              )}
            </div>
          )}
        </div>
      ))}

      <Modal open={modal !== null} onClose={() => setModal(null)} title={modal?.kind === "add" ? "Add milestone" : modal?.kind === "submit" ? "Submit milestone" : "Review milestone"}>
        {msg && <div className="mb-4"><Alert kind={msg.kind}>{msg.text}</Alert></div>}
        {modal?.kind === "add" ? (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (handle(store.addMilestone(p.id, form), "Milestone added.")) setModal(null);
            }}
          >
            <Field label="Title"><input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></Field>
            <Field label="Description"><textarea className="textarea !min-h-[70px]" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Due date"><input className="input" type="date" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} required /></Field>
              <Field label="Weight (%)"><input className="input" type="number" min={0} max={100} value={form.weight} onChange={(e) => setForm({ ...form, weight: Number(e.target.value) })} /></Field>
            </div>
            <button className="btn btn-primary w-full">Add</button>
          </form>
        ) : modal?.kind === "submit" ? (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (handle(store.submitMilestone(p.id, modal.mid!, note), "Submitted for review.")) setModal(null);
            }}
          >
            <Field label="What did you deliver?" hint="Mention the files or links you shared in the Files tab.">
              <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} required />
            </Field>
            <button className="btn btn-primary w-full">Submit</button>
          </form>
        ) : (
          <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
            <Field label="Feedback for the team">
              <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
            <div className="flex gap-2">
              <button type="button" className="btn btn-primary flex-1" onClick={() => handle(store.reviewMilestone(p.id, modal!.mid!, "approved", note), "Approved.") && setModal(null)}>
                Approve
              </button>
              <button type="button" className="btn btn-danger flex-1" onClick={() => handle(store.reviewMilestone(p.id, modal!.mid!, "changes", note), "Sent back.") && setModal(null)}>
                Request changes
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

/* ---------------- Tasks ---------------- */
const COLUMNS: { id: TaskStatus; label: string }[] = [
  { id: "todo", label: "To do" },
  { id: "doing", label: "In progress" },
  { id: "done", label: "Done" },
];

function Tasks({ p, access }: { p: Project; access: ProjectAccess }) {
  const store = useStore();
  const team = store.getTeam(p.teamId)!;
  const [form, setForm] = useState({ title: "", assigneeId: "", milestoneId: "", due: "" });
  const { msg, handle } = useFlash();
  const canEdit = p.status === "active" && (access === "member" || access === "supervisor");

  return (
    <div>
      {canEdit && (
        <form
          className="card p-4 mb-6 grid grid-cols-1 gap-3 md:grid-cols-[1fr_180px_200px_150px_auto] items-end"
          onSubmit={(e) => {
            e.preventDefault();
            if (handle(store.addTask(p.id, { title: form.title, assigneeId: form.assigneeId || undefined, milestoneId: form.milestoneId || undefined, due: form.due || undefined }), "Task added."))
              setForm({ title: "", assigneeId: "", milestoneId: "", due: "" });
          }}
        >
          <Field label="New task"><input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="What needs doing?" /></Field>
          <Field label="Assignee">
            <select className="select" value={form.assigneeId} onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}>
              <option value="">Unassigned</option>
              {team.members.map((m) => <option key={m.userId} value={m.userId}>{store.getUser(m.userId)?.name}</option>)}
            </select>
          </Field>
          <Field label="Milestone">
            <select className="select" value={form.milestoneId} onChange={(e) => setForm({ ...form, milestoneId: e.target.value })}>
              <option value="">None</option>
              {p.milestones.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
            </select>
          </Field>
          <Field label="Due"><input className="input" type="date" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} /></Field>
          <button className="btn btn-primary">Add</button>
        </form>
      )}
      {msg?.kind === "error" && <div className="mb-4"><Alert>{msg.text}</Alert></div>}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {COLUMNS.map((col) => {
          const tasks = p.tasks.filter((t) => t.status === col.id);
          return (
            <div key={col.id} className="rounded-[14px] bg-[#efece2]/60 p-3">
              <p className="px-1 pb-2 text-sm font-semibold flex justify-between">
                {col.label} <span className="text-[#5f6a63]">{tasks.length}</span>
              </p>
              <div className="space-y-2">
                {tasks.map((t) => {
                  const a = store.getUser(t.assigneeId);
                  const ms = p.milestones.find((m) => m.id === t.milestoneId);
                  return (
                    <div key={t.id} className="card p-3">
                      <p className={`text-sm font-medium ${t.status === "done" ? "line-through text-[#5f6a63]" : ""}`}>{t.title}</p>
                      {ms && <p className="text-[11px] text-[#5f6a63] mt-0.5">{ms.title}</p>}
                      <div className="mt-2 flex items-center gap-2">
                        {a ? <Avatar user={a} size={22} /> : <span className="text-[11px] text-[#636e67]">Unassigned</span>}
                        {t.due && <span className="text-[11px] text-[#5f6a63]">{formatDate(t.due)}</span>}
                        {canEdit && (
                          <span className="ml-auto flex gap-1">
                            {col.id !== "todo" && (
                              <button className="btn btn-ghost btn-sm !px-1.5 !py-0.5" aria-label="Move left" onClick={() => store.setTaskStatus(p.id, t.id, col.id === "done" ? "doing" : "todo")}>←</button>
                            )}
                            {col.id !== "done" && (
                              <button className="btn btn-ghost btn-sm !px-1.5 !py-0.5" aria-label="Move right" onClick={() => store.setTaskStatus(p.id, t.id, col.id === "todo" ? "doing" : "done")}>→</button>
                            )}
                            <button className="btn btn-ghost btn-sm !px-1.5 !py-0.5 text-[#b42318]" aria-label="Delete task" onClick={() => store.deleteTask(p.id, t.id)}>✕</button>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
                {tasks.length === 0 && <p className="text-xs text-[#636e67] px-1 py-3">No tasks</p>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- Files ---------------- */
const MAX_UPLOAD = 400 * 1024;

function Files({ p, access }: { p: Project; access: ProjectAccess }) {
  const store = useStore();
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const { msg, setMsg, handle } = useFlash();
  const canAdd = access === "member" || access === "supervisor" || access === "industry";
  const fileInput = useRef<HTMLInputElement>(null);

  const upload = (f: File) => {
    if (f.size > MAX_UPLOAD) {
      setMsg({ kind: "error", text: "In demo mode, uploads are limited to 400 KB. Share a Google Drive or GitHub link for larger files." });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => handle(store.addFile(p.id, { name: f.name, url: String(reader.result), kind: "upload", size: f.size }), `Uploaded ${f.name}.`);
    reader.readAsDataURL(f);
  };

  return (
    <div className="space-y-4">
      {canAdd && (
        <div className="card p-4 space-y-3">
          {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
          <form
            className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_1.4fr_auto] items-end"
            onSubmit={(e) => {
              e.preventDefault();
              if (handle(store.addFile(p.id, { name, url, kind: "link" }), "Link shared.")) {
                setName("");
                setUrl("");
              }
            }}
          >
            <Field label="Name"><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Dataset v2" /></Field>
            <Field label="Link"><input className="input" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://drive.google.com/…" /></Field>
            <button className="btn btn-primary">Share link</button>
          </form>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-[#5f6a63]">or</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => fileInput.current?.click()}>Upload a small file (≤ 400 KB)</button>
            <input ref={fileInput} type="file" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          </div>
        </div>
      )}
      {p.files.length === 0 ? (
        <EmptyState title="No files yet" text="Share documents, datasets and reports with your supervisor and mentor." />
      ) : (
        <ul className="card divide-y divide-[#efebe0]">
          {p.files.map((f) => {
            const by = store.getUser(f.uploadedBy);
            return (
              <li key={f.id} className="flex items-center gap-3 p-4">
                <span className="h-9 w-9 rounded-lg bg-brand-50 text-brand-700 flex items-center justify-center text-xs font-bold shrink-0">
                  {f.kind === "upload" ? (f.name.split(".").pop() ?? "file").slice(0, 4).toUpperCase() : "URL"}
                </span>
                <div className="flex-1 min-w-0">
                  <a href={f.url} target="_blank" rel="noreferrer" download={f.kind === "upload" ? f.name : undefined} className="font-medium hover:text-brand-700 truncate block">
                    {f.name}
                  </a>
                  <p className="text-xs text-[#5f6a63]">
                    {by?.name} · {timeAgo(f.createdAt)}
                    {f.size ? ` · ${Math.round(f.size / 1024)} KB` : ""}
                  </p>
                </div>
                {f.uploadedBy === store.user?.id && (
                  <button className="btn btn-ghost btn-sm text-[#b42318]" onClick={() => store.removeFile(p.id, f.id)}>Remove</button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ---------------- Discussion ---------------- */
function Discussion({ p, access }: { p: Project; access: ProjectAccess }) {
  const store = useStore();
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const canPost = access === "member" || access === "supervisor" || access === "industry";
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [p.messages.length]);

  return (
    <div className="card flex flex-col h-[60vh] min-h-[420px]">
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {p.messages.length === 0 && <p className="text-sm text-center text-[#5f6a63] py-10">Start the conversation with your team, supervisor and mentor.</p>}
        {p.messages.map((m) => {
          const a = store.getUser(m.authorId);
          const mine = m.authorId === store.user?.id;
          return (
            <div key={m.id} className={`flex gap-3 ${mine ? "flex-row-reverse" : ""}`}>
              <Avatar user={a} size={32} />
              <div className={`max-w-[75%] ${mine ? "text-right" : ""}`}>
                <p className="text-xs text-[#5f6a63]">{a?.name} · {timeAgo(m.createdAt)}</p>
                <p className={`mt-1 inline-block text-left rounded-[12px] px-3 py-2 text-sm ${mine ? "bg-brand-600 text-white" : "bg-[#f3f1ea]"}`}>{m.text}</p>
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>
      {canPost && (
        <form
          className="border-t border-[#efebe0] p-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (store.postMessage(p.id, text).ok) setText("");
          }}
        >
          <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a message…" />
          <button className="btn btn-primary">Send</button>
        </form>
      )}
    </div>
  );
}

/* ---------------- Meetings ---------------- */
function Meetings({ p, access }: { p: Project; access: ProjectAccess }) {
  const store = useStore();
  const [form, setForm] = useState({ title: "", at: "", link: "", agenda: "" });
  const [notes, setNotes] = useState<Record<string, string>>({});
  const { msg, handle } = useFlash();
  const canEdit = access === "member" || access === "supervisor" || access === "industry";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
      <div className="space-y-3">
        {p.meetings.length === 0 && <EmptyState title="No meetings yet" />}
        {p.meetings.map((m) => {
          const past = new Date(m.at).getTime() < Date.now();
          return (
            <div key={m.id} className="card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">{m.title}</h3>
                <span className={`chip ${past ? "" : "chip-blue"}`}>{past ? "Past" : "Upcoming"}</span>
              </div>
              <p className="text-sm text-[#5d6a62]">
                {new Date(m.at).toLocaleString("en-GB", { dateStyle: "full", timeStyle: "short" })} · by {store.getUser(m.createdBy)?.name}
              </p>
              {m.agenda && <p className="mt-2 text-sm"><b>Agenda:</b> {m.agenda}</p>}
              {m.link && <a href={m.link} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-brand-700 font-semibold">Join meeting link →</a>}
              <div className="mt-3">
                {canEdit ? (
                  <div className="flex gap-2 items-start">
                    <textarea
                      className="textarea !min-h-[60px] text-sm"
                      placeholder="Meeting notes / minutes"
                      value={notes[m.id] ?? m.notes ?? ""}
                      onChange={(e) => setNotes({ ...notes, [m.id]: e.target.value })}
                    />
                    <button className="btn btn-secondary btn-sm" onClick={() => store.saveMeetingNotes(p.id, m.id, notes[m.id] ?? m.notes ?? "")}>Save</button>
                  </div>
                ) : (
                  m.notes && <p className="text-sm rounded-[10px] bg-[#f3f1ea] p-3">{m.notes}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {canEdit && p.status === "active" && (
        <form
          className="card p-5 space-y-3 lg:sticky lg:top-24"
          onSubmit={(e) => {
            e.preventDefault();
            if (handle(store.addMeeting(p.id, { ...form, at: form.at ? new Date(form.at).toISOString() : "" }), "Meeting scheduled; everyone was notified."))
              setForm({ title: "", at: "", link: "", agenda: "" });
          }}
        >
          <h3 className="font-semibold">Schedule a meeting</h3>
          {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
          <Field label="Title"><input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
          <Field label="Date & time"><input className="input" type="datetime-local" value={form.at} onChange={(e) => setForm({ ...form, at: e.target.value })} /></Field>
          <Field label="Meeting link"><input className="input" value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} placeholder="Google Meet / Zoom / Teams" /></Field>
          <Field label="Agenda"><textarea className="textarea !min-h-[70px]" value={form.agenda} onChange={(e) => setForm({ ...form, agenda: e.target.value })} /></Field>
          <button className="btn btn-primary w-full">Schedule</button>
        </form>
      )}
    </div>
  );
}

/* ---------------- Feedback ---------------- */
function FeedbackTab({ p, access }: { p: Project; access: ProjectAccess }) {
  const store = useStore();
  const [text, setText] = useState("");
  const canGive = access === "supervisor" || access === "industry";
  return (
    <div className="space-y-4">
      {canGive && (
        <form
          className="card p-4 flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (store.addFeedback(p.id, text).ok) setText("");
          }}
        >
          <Field label={access === "industry" ? "Industry feedback" : "Supervisor feedback"}>
            <textarea className="textarea" value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
          <button className="btn btn-primary self-start">Post feedback</button>
        </form>
      )}
      {p.feedback.length === 0 ? (
        <EmptyState title="No feedback yet" />
      ) : (
        p.feedback.map((f) => {
          const a = store.getUser(f.authorId);
          return (
            <div key={f.id} className="card p-5 flex gap-3">
              <Avatar user={a} size={38} />
              <div>
                <p className="text-sm">
                  <b>{a?.name}</b> <span className={`chip ${f.kind === "industry" ? "chip-saffron" : "chip-brand"}`}>{f.kind === "industry" ? "Industry" : "Supervisor"}</span>
                  <span className="text-xs text-[#5f6a63] ml-2">{timeAgo(f.createdAt)}</span>
                </p>
                <p className="mt-1 text-[#36443c]">{f.text}</p>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}

/* ---------------- Evaluation ---------------- */
function EvaluationTab({ p, access }: { p: Project; access: ProjectAccess }) {
  const store = useStore();
  const team = store.getTeam(p.teamId)!;
  const ch = store.getChallenge(team.challengeId);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [grade, setGrade] = useState("A");
  const [marks, setMarks] = useState(85);
  const { msg, handle } = useFlash();
  const ev = p.evaluation;
  const pendingMilestones = p.milestones.filter((m) => m.status !== "approved").length;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
      <section className="card p-6">
        <h2 className="text-lg font-bold">1. Industry evaluation</h2>
        {!ch ? (
          <p className="mt-2 text-sm text-[#5f6a63]">Not required — this is an academic project without an industry partner.</p>
        ) : ev.industry ? (
          <div className="mt-3">
            <Stars value={ev.industry.rating} />
            <p className="mt-2 text-sm">{ev.industry.comment}</p>
            <p className="mt-2 text-xs text-[#5f6a63]">{store.getUser(ev.industry.by)?.name} · {formatDate(ev.industry.at)}</p>
          </div>
        ) : access === "industry" ? (
          <form
            className="mt-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              handle(store.evaluateIndustry(p.id, rating, comment), "Evaluation submitted.");
            }}
          >
            <Field label="Does the solution meet your requirements? (1–5)">
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button type="button" key={n} onClick={() => setRating(n)} className={`text-2xl ${n <= rating ? "text-saffron-500" : "text-[#d9d4c4]"}`} aria-label={`${n} stars`}>★</button>
                ))}
              </div>
            </Field>
            <Field label="Comments"><textarea className="textarea" value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
            <button className="btn btn-primary">Submit industry evaluation</button>
          </form>
        ) : (
          <p className="mt-2 text-sm text-[#5f6a63]">Waiting for {store.getUser(ch.companyId)?.name}.</p>
        )}
      </section>

      <section className="card p-6">
        <h2 className="text-lg font-bold">2. Academic evaluation</h2>
        {ev.academic ? (
          <div className="mt-3">
            <p className="font-display text-4xl font-bold text-brand-700">{ev.academic.grade} <span className="text-lg text-[#5d6a62]">({ev.academic.marks}/100)</span></p>
            <p className="mt-2 text-sm">{ev.academic.comment}</p>
            <p className="mt-2 text-xs text-[#5f6a63]">{store.getUser(ev.academic.by)?.name} · {formatDate(ev.academic.at)}</p>
          </div>
        ) : access === "supervisor" ? (
          <form
            className="mt-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              handle(store.evaluateAcademic(p.id, grade, marks, comment), "Project marked complete.");
            }}
          >
            {pendingMilestones > 0 && <Alert kind="info">{pendingMilestones} milestone(s) still need approval.</Alert>}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Grade">
                <select className="select" value={grade} onChange={(e) => setGrade(e.target.value)}>
                  {["A", "A-", "B+", "B", "B-", "C+", "C", "D", "F"].map((g) => <option key={g}>{g}</option>)}
                </select>
              </Field>
              <Field label="Marks (0–100)"><input className="input" type="number" min={0} max={100} value={marks} onChange={(e) => setMarks(Number(e.target.value))} /></Field>
            </div>
            <Field label="Remarks"><textarea className="textarea" value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
            <button className="btn btn-primary">Complete final evaluation</button>
          </form>
        ) : (
          <p className="mt-2 text-sm text-[#5f6a63]">The faculty supervisor completes this after all milestones{ch ? " and the industry evaluation" : ""}.</p>
        )}
      </section>
      {msg && <div className="md:col-span-2"><Alert kind={msg.kind}>{msg.text}</Alert></div>}
      {p.status === "completed" && (
        <div className="md:col-span-2 card p-6 bg-brand-50 border-brand-200">
          <p className="font-display text-xl font-bold text-brand-800">🎓 Project completed {p.completedAt ? formatDate(p.completedAt) : ""}</p>
          <p className="text-sm text-brand-800 mt-1">
            {p.listing?.published ? "It's live on the marketplace." : "The team lead can now publish it to the commercialisation marketplace."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {p.listing?.published && <Link href={`/marketplace/${p.id}`} className="btn btn-primary">View marketplace listing</Link>}
            <Link href={`/certificate/${p.id}`} className="btn btn-secondary">Completion certificates</Link>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- Listing ---------------- */
function ListingTab({ p }: { p: Project }) {
  const store = useStore();
  const [f, setF] = useState({
    published: p.listing?.published ?? true,
    tagline: p.listing?.tagline ?? "",
    demoUrl: p.listing?.demoUrl ?? "",
    repoUrl: p.listing?.repoUrl ?? "",
    salePrice: p.listing?.salePrice ?? 0,
    licensePrice: p.listing?.licensePrice ?? 0,
    openToSponsorship: p.listing?.openToSponsorship ?? true,
    openToHire: p.listing?.openToHire ?? true,
  });
  const { msg, handle } = useFlash();
  return (
    <form
      className="card p-6 space-y-5 max-w-2xl"
      onSubmit={(e) => {
        e.preventDefault();
        handle(store.saveListing(p.id, f), f.published ? "Listing published on the marketplace." : "Listing saved as hidden.");
      }}
    >
      <h2 className="text-lg font-bold">Marketplace listing</h2>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      <Field label="Tagline" hint="One line that sells the result, ideally with a number.">
        <input className="input" value={f.tagline} onChange={(e) => setF({ ...f, tagline: e.target.value })} />
      </Field>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Demo link"><input className="input" value={f.demoUrl} onChange={(e) => setF({ ...f, demoUrl: e.target.value })} placeholder="Video or live demo" /></Field>
        <Field label="Code repository"><input className="input" value={f.repoUrl} onChange={(e) => setF({ ...f, repoUrl: e.target.value })} placeholder="Optional" /></Field>
        <Field label="Sale price (PKR)" hint="0 = not for sale"><input className="input" type="number" min={0} step={10000} value={f.salePrice} onChange={(e) => setF({ ...f, salePrice: Number(e.target.value) })} /></Field>
        <Field label="Licence price / year (PKR)" hint="0 = no licensing"><input className="input" type="number" min={0} step={10000} value={f.licensePrice} onChange={(e) => setF({ ...f, licensePrice: Number(e.target.value) })} /></Field>
      </div>
      <div className="flex flex-wrap gap-5 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[#157049]" checked={f.openToSponsorship} onChange={(e) => setF({ ...f, openToSponsorship: e.target.checked })} /> Open to sponsorship</label>
        <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[#157049]" checked={f.openToHire} onChange={(e) => setF({ ...f, openToHire: e.target.checked })} /> Team open to job offers</label>
        <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[#157049]" checked={f.published} onChange={(e) => setF({ ...f, published: e.target.checked })} /> Visible on marketplace</label>
      </div>
      <p className="text-xs text-[#5f6a63]">
        Preview: {f.salePrice ? `Buy for ${formatPKR(f.salePrice)}` : "Not for sale"} · {f.licensePrice ? `License ${formatPKR(f.licensePrice)}/yr` : "No licensing"}
      </p>
      <button className="btn btn-primary">Save listing</button>
    </form>
  );
}

/* ---------------- Page ---------------- */
function Workspace() {
  const { id } = useParams<{ id: string }>();
  const store = useStore();
  const p = store.getProject(id);
  const [tab, setTab] = useState<Tab>("overview");

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab") as Tab | null;
    if (t) setTab(t);
  }, []);

  if (!p)
    return (
      <Container className="py-16">
        <EmptyState title="Workspace not found" action={<Link href="/dashboard" className="btn btn-primary">Dashboard</Link>} />
      </Container>
    );
  const access = store.projectAccess(p);
  if (!access)
    return (
      <Container className="py-16">
        <EmptyState title="This workspace is private" text="Only the team, its supervisor and industry mentor can open it." action={p.listing?.published ? <Link href={`/marketplace/${p.id}`} className="btn btn-primary">View public listing</Link> : undefined} />
      </Container>
    );

  const team = store.getTeam(p.teamId)!;
  const isLead = store.user?.id === team.leaderId;
  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "overview", label: "Overview" },
    { id: "milestones", label: "Milestones", count: p.milestones.filter((m) => m.status === "submitted").length },
    { id: "tasks", label: "Tasks", count: p.tasks.filter((t) => t.status !== "done").length },
    { id: "files", label: "Files", count: p.files.length },
    { id: "discussion", label: "Discussion", count: p.messages.length },
    { id: "meetings", label: "Meetings" },
    { id: "feedback", label: "Feedback", count: p.feedback.length },
    { id: "evaluation", label: "Evaluation" },
    ...(p.status === "completed" && isLead ? [{ id: "listing" as Tab, label: "Marketplace listing" }] : []),
  ];

  return (
    <Container className="py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="chip">FYP workspace</span>
            <StatusChip status={p.status} />
            {access !== "member" && <span className="chip chip-saffron">Viewing as {access}</span>}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold">{p.title}</h1>
          <p className="mt-1 text-[#5d6a62] max-w-2xl">{p.summary}</p>
        </div>
        {p.listing?.published && <Link href={`/marketplace/${p.id}`} className="btn btn-secondary">Marketplace listing</Link>}
      </div>
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === "overview" && <Overview p={p} go={setTab} />}
      {tab === "milestones" && <Milestones p={p} access={access} />}
      {tab === "tasks" && <Tasks p={p} access={access} />}
      {tab === "files" && <Files p={p} access={access} />}
      {tab === "discussion" && <Discussion p={p} access={access} />}
      {tab === "meetings" && <Meetings p={p} access={access} />}
      {tab === "feedback" && <FeedbackTab p={p} access={access} />}
      {tab === "evaluation" && <EvaluationTab p={p} access={access} />}
      {tab === "listing" && <ListingTab p={p} />}
    </Container>
  );
}

export default function WorkspacePage() {
  return (
    <RequireAuth>
      <Workspace />
    </RequireAuth>
  );
}
