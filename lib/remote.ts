"use client";

// Thin layer between the app's in-memory database and the shared Supabase backend.
import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import type { DB } from "./types";
import { type DocRow, rowKey, rowSig, rowsOf } from "./acl";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** True when the deployment has Supabase settings, so data is shared between users. */
export const REMOTE_ENABLED = !!(URL && KEY);

let client: SupabaseClient | null = null;
export function sb(): SupabaseClient {
  if (!REMOTE_ENABLED) throw new Error("Supabase is not configured");
  client ??= createClient(URL, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  return client;
}

const COLUMNS = "collection,id,data,readers,writers,is_public";

/** Every row the current visitor may read (RLS filters the rest). */
export async function fetchAll(): Promise<DocRow[]> {
  const out: DocRow[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await sb().from("docs").select(COLUMNS).order("collection").order("id").range(from, from + page - 1);
    if (error) throw error;
    out.push(...((data ?? []) as DocRow[]));
    if (!data || data.length < page) break;
  }
  return out;
}

export interface PushContext {
  me: string;
  isAdmin: boolean;
  /** University accounts may change only the `verified` flag of their own students and faculty. */
  canVerify: (userId: string) => boolean;
}

export type Synced = Map<string, { sig: string; writers: string[] }>;

export function remember(synced: Synced, r: DocRow) {
  synced.set(rowKey(r), { sig: rowSig(r), writers: r.writers });
}

/** Rows that changed locally and that the current user is allowed to write. */
export function diff(db: DB, synced: Synced, ctx: PushContext) {
  const rows = rowsOf(db);
  const seen = new Set<string>();
  const upserts: DocRow[] = [];
  for (const r of rows) {
    const key = rowKey(r);
    seen.add(key);
    const prev = synced.get(key);
    if (prev && prev.sig === rowSig(r)) continue;
    const allowed =
      ctx.isAdmin ||
      r.writers.includes(ctx.me) ||
      (prev?.writers ?? []).includes(ctx.me) ||
      (r.collection === "notifications" && !prev) ||
      (r.collection === "ideas" && !!prev) ||
      (r.collection === "users" && ctx.canVerify(r.id));
    if (allowed) upserts.push(r);
    else remember(synced, r); // someone else's record that we can't change: don't retry
  }
  const deletes: { collection: string; id: string }[] = [];
  for (const [key, prev] of Array.from(synced.entries())) {
    if (seen.has(key)) continue;
    const [collection, ...rest] = key.split("/");
    if (ctx.isAdmin || prev.writers.includes(ctx.me)) deletes.push({ collection, id: rest.join("/") });
    else synced.delete(key);
  }
  return { upserts, deletes };
}

export async function push(upserts: DocRow[], deletes: { collection: string; id: string }[], me: string, existing: (r: DocRow) => boolean) {
  // An upsert must pass both the insert and the read rules, so it only suits rows this user owns.
  // Changes to other people's rows (an upvote, a university verifying a student) are plain updates,
  // and new rows for someone else (a notification) are plain inserts.
  const own = upserts.filter((r) => r.writers.includes(me) && (r.is_public || r.readers.includes(me) || r.writers.includes(me)));
  const others = upserts.filter((r) => !own.includes(r));
  if (own.length) {
    const { error } = await sb().from("docs").upsert(own, { onConflict: "collection,id" });
    if (error) throw error;
  }
  for (const r of others) {
    if (r.collection === "ideas" && existing(r)) {
      const upvotes = (r.data as { upvotes?: unknown }).upvotes;
      const { error } = await sb().rpc("set_upvote", { idea_id: r.id, voted: Array.isArray(upvotes) && upvotes.includes(me) });
      if (error) throw error;
    } else if (existing(r)) {
      const { error } = await sb().from("docs").update({ data: r.data }).eq("collection", r.collection).eq("id", r.id);
      if (error) throw error;
    } else {
      const { error } = await sb().from("docs").insert(r);
      if (error && error.code !== "23505") throw error;
    }
  }
  for (const d of deletes) {
    const { error } = await sb().from("docs").delete().eq("collection", d.collection).eq("id", d.id);
    if (error) throw error;
  }
}

export function subscribe(onRow: (row: DocRow | null, key: { collection: string; id: string }) => void): RealtimeChannel {
  return sb()
    .channel("docs-changes")
    .on("postgres_changes", { event: "*", schema: "public", table: "docs" }, (payload) => {
      if (payload.eventType === "DELETE") {
        const old = payload.old as Partial<DocRow>;
        if (old.collection && old.id) onRow(null, { collection: old.collection, id: old.id });
      } else {
        const row = payload.new as DocRow;
        onRow(row, { collection: row.collection, id: row.id });
      }
    })
    .subscribe();
}

export { rowKey, rowSig };
