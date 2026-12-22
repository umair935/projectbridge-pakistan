// Tests the shared backend: security rules straight against the API, then two real users in two browsers.
// Usage: BASE_URL=http://localhost:3000 SUPABASE_URL=… SUPABASE_ANON_KEY=… node tests/remote.mjs
import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const URL = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_ANON_KEY;
let failed = 0;
function record(ok, name, detail = "") {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${!ok && detail ? ` — ${detail}` : ""}`);
}
const run = Date.now().toString(36);
const client = () => createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });

async function account(email, meta) {
  const c = client();
  const { data, error } = await c.auth.signUp({ email, password: "secret123", options: { data: meta } });
  if (error) throw error;
  return { c, id: data.user.id };
}
const row = (collection, id, data, readers, writers, is_public) => ({ collection, id, data, readers, writers, is_public });

/* ---------------- security rules (API) ---------------- */
const A = await account(`ayesha.${run}@nust.edu.pk`, { role: "student", name: "Ayesha QA" });
const B = await account(`bilal.${run}@gmail.com`, { role: "company", name: "Bilal Co" });
const anon = client();

{
  const { error } = await A.c.from("docs").insert(row("users", A.id, { id: A.id, role: "admin", name: "x" }, [], [A.id], true));
  record(!!error, "cannot sign up as admin");
}
{
  await A.c.from("docs").insert(row("users", A.id, { id: A.id, role: "student", name: "Ayesha QA", verified: false, email: "leak@x.com", skills: [], interests: [] }, [], [A.id], true));
  const { data } = await anon.from("docs").select("data").eq("collection", "users").eq("id", A.id).single();
  record(data?.data?.verified === true, "a .edu.pk student is verified by the server");
  record(data?.data?.email === "", "emails are never stored in public profiles");
}
{
  const { error } = await B.c.from("docs").insert(row("users", B.id, { id: B.id, role: "company", name: "Bilal Co", verified: true, skills: [], interests: [] }, [], [B.id], true));
  const { data } = await anon.from("docs").select("data").eq("collection", "users").eq("id", B.id).single();
  record(!error && data?.data?.verified === false, "a company cannot mark itself verified");
}
{
  await A.c.from("docs").update({ data: { id: A.id, role: "company", name: "Ayesha QA", verified: true } }).eq("collection", "users").eq("id", A.id);
  const { data } = await anon.from("docs").select("data").eq("collection", "users").eq("id", A.id).single();
  record(data?.data?.role === "student", "a user cannot change their own role");
}
{
  const { data } = await A.c.from("docs").update({ data: { id: B.id, role: "company", name: "Hacked" } }).eq("collection", "users").eq("id", B.id).select();
  const { data: b } = await anon.from("docs").select("data").eq("collection", "users").eq("id", B.id).single();
  record((data ?? []).length === 0 && b?.data?.name === "Bilal Co", "a user cannot edit someone else's profile");
}
{
  const { error } = await A.c.from("docs").insert(row("challenges", `ch_fake_${run}`, { id: `ch_fake_${run}`, companyId: B.id, title: "Fake" }, [], [A.id], true));
  record(!!error, "cannot post a challenge in another company's name");
}
const ideaId = `idea_${run}`;
{
  const { error } = await B.c.from("docs").insert(row("ideas", ideaId, { id: ideaId, authorId: B.id, title: "B's idea", upvotes: [], hidden: true }, [], [B.id], true));
  const { data } = await anon.from("docs").select("data").eq("collection", "ideas").eq("id", ideaId).single();
  record(!error && data?.data?.hidden === false, "only moderators can hide content");
}
{
  const { error } = await A.c.from("docs").update({ data: { id: ideaId, authorId: B.id, title: "B's idea", upvotes: [A.id], hidden: false } }).eq("collection", "ideas").eq("id", ideaId);
  const { data } = await anon.from("docs").select("data").eq("collection", "ideas").eq("id", ideaId).single();
  record(!error && data?.data?.upvotes?.includes(A.id), "anyone signed in can upvote an idea");
}
{
  const { error } = await A.c.from("docs").update({ data: { id: ideaId, authorId: B.id, title: "Renamed", upvotes: [A.id], hidden: false } }).eq("collection", "ideas").eq("id", ideaId);
  record(!!error, "cannot edit the text of someone else's idea");
  const { error: e2 } = await A.c.from("docs").update({ data: { id: ideaId, authorId: B.id, title: "B's idea", upvotes: [A.id, "u_fake"], hidden: false } }).eq("collection", "ideas").eq("id", ideaId);
  record(!!e2, "cannot add upvotes on behalf of others");
}
{
  const { data } = await A.c.from("docs").delete().eq("collection", "ideas").eq("id", ideaId).select();
  record((data ?? []).length === 0, "cannot delete someone else's idea");
}
{
  const nid = `n_${run}`;
  const { error } = await A.c.from("docs").insert(row("notifications", nid, { id: nid, userId: B.id, text: "Hello B", read: false }, [B.id], [B.id], false));
  const { data: mine } = await A.c.from("docs").select("id").eq("collection", "notifications").eq("id", nid);
  const { data: theirs } = await B.c.from("docs").select("id").eq("collection", "notifications").eq("id", nid);
  record(!error && (mine ?? []).length === 0 && (theirs ?? []).length === 1, "notifications reach only their recipient");
}
{
  const bid = `${A.id}:challenge:ch_1`;
  await A.c.from("docs").insert(row("bookmarks", bid, { userId: A.id, kind: "challenge", targetId: "ch_1" }, [A.id], [A.id], false));
  const { data: b } = await B.c.from("docs").select("id").eq("collection", "bookmarks");
  const { data: an } = await anon.from("docs").select("id").eq("collection", "bookmarks");
  const { data: a } = await A.c.from("docs").select("id").eq("collection", "bookmarks");
  record((a ?? []).length >= 1 && (b ?? []).length === 0 && (an ?? []).length === 0, "private records are visible only to their owner");
}
{
  const { error } = await anon.from("docs").insert(row("ideas", `anon_${run}`, { id: `anon_${run}`, authorId: "x" }, [], ["x"], true));
  record(!!error, "visitors who aren't signed in cannot write");
  const { data } = await anon.from("docs").select("id").eq("collection", "challenges");
  record((data ?? []).length >= 5, "public demo content is readable by everyone", `got ${(data ?? []).length}`);
}

/* ---------------- two users in the app ---------------- */
const browser = await chromium.launch();
async function newPage() {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  page.on("dialog", (d) => d.accept());
  return { ctx, page };
}
const settle = async (page) => {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(600);
};
const body = async (page) => (await page.locator("body").innerText()).replace(/\s+/g, " ");
async function waitText(page, text, ms = 12000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if ((await body(page)).includes(text)) return true;
    await page.waitForTimeout(400);
  }
  return false;
}
async function signupUI(page, role, name, email) {
  await page.goto(BASE + "/signup");
  await settle(page);
  if (role !== "student") await page.getByRole("button", { name: role === "company" ? "Company" : "Faculty / Supervisor" }).click();
  await page.getByLabel(role === "company" ? "Company name" : "Full name").fill(name);
  await page.getByLabel(role === "company" ? "Work email" : "University email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("secret123");
  if (role === "student") {
    const sel = page.getByLabel("University", { exact: true });
    const opts = await sel.locator("option").allTextContents();
    await sel.selectOption(opts.find((o) => o.includes("NUST")) ?? opts[1]);
  }
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/profile/, { timeout: 15000 }).catch(() => {});
  await settle(page);
}

const s = await newPage();
const c = await newPage();
const sEmail = `sara.${run}@uet.edu.pk`;
await signupUI(s.page, "student", "Sara Realtime", sEmail);
record(s.page.url().includes("/profile"), "student signs up through the form", s.page.url());
await signupUI(c.page, "company", "Realtime Mills", `ops.${run}@realtimemills.pk`);
record(c.page.url().includes("/profile"), "company signs up through the form", c.page.url());

await s.page.goto(BASE + "/notifications");
record(await waitText(s.page, "Welcome to ProjectBridge"), "new user gets a welcome notification");

// the student publishes an idea; the company sees it without reloading
await c.page.goto(BASE + "/ideas");
await settle(c.page);
await s.page.goto(BASE + "/ideas/new");
await settle(s.page);
const title = `Shared idea ${run}`;
await s.page.getByLabel("Title", { exact: true }).fill(title);
await s.page.getByLabel("Description", { exact: true }).fill("Checks that data is shared between users in real time.");
await s.page.getByRole("button", { name: "Publish idea" }).click();
await settle(s.page);
record(await waitText(c.page, title), "another user sees a new idea live, without reloading");

// the company upvotes it; the student's count updates
await c.page.reload();
await settle(c.page);
await c.page.locator("div.card").filter({ hasText: title }).getByRole("button", { name: "Upvote" }).click();
await settle(c.page);
await c.page.waitForTimeout(1500);
const { data: ideaRows } = await anon.from("docs").select("data").eq("collection", "ideas");
const shared = (ideaRows ?? []).find((r) => r.data.title === title);
record(!!shared && shared.data.upvotes.length === 1, "an upvote is saved for everyone", JSON.stringify(shared?.data?.upvotes));

// data survives a reload and a fresh login
await s.page.goto(BASE + "/profile");
await settle(s.page);
await s.page.reload();
await settle(s.page);
record(await waitText(s.page, sEmail), "session survives a reload");
await s.page.goto(BASE + "/");
await settle(s.page);
await s.ctx.clearCookies();
await s.page.evaluate(() => localStorage.clear());
await s.page.goto(BASE + "/login");
await settle(s.page);
await s.page.getByLabel("Email", { exact: true }).fill(sEmail);
await s.page.getByLabel("Password", { exact: true }).fill("wrongpass");
await s.page.getByRole("button", { name: "Log in" }).click();
record(await waitText(s.page, "Email or password is incorrect"), "wrong password is rejected");
await s.page.getByLabel("Password", { exact: true }).fill("secret123");
await s.page.getByRole("button", { name: "Log in" }).click();
await s.page.waitForURL(/\/dashboard/).catch(() => {});
await settle(s.page);
record(s.page.url().includes("/dashboard"), "user logs back in with email and password");
await s.page.goto(BASE + "/ideas");
record(await waitText(s.page, title), "user's own data is still there after logging in again");

// demo accounts open a private sandbox
const d = await newPage();
await d.page.goto(BASE + "/login");
await settle(d.page);
await d.page.getByRole("button", { name: /Ali Raza/ }).first().click();
await d.page.waitForURL(/\/dashboard/).catch(() => {});
await settle(d.page);
record(await waitText(d.page, "Demo sandbox"), "demo account opens a clearly marked sandbox");
await d.page.getByRole("button", { name: "Exit demo" }).click();
await settle(d.page);
record(!(await body(d.page)).includes("Demo sandbox"), "Exit demo leaves the sandbox");

for (const p of [s.page, c.page, d.page]) if (p.errors.length) record(false, "no page errors", p.errors.slice(0, 3).join(" | "));
await browser.close();
console.log(failed ? `\n${failed} check(s) failed` : "\nAll remote checks passed");
process.exit(failed ? 1 : 0);
