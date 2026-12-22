// End-to-end smoke test: walks the main flow for every role against a running server.
// Usage: BASE_URL=http://localhost:3000 node tests/smoke.mjs
import { chromium, firefox, webkit } from "playwright";

const engine = { chromium, firefox, webkit }[process.env.BROWSER ?? "chromium"];

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const failures = [];
const log = (ok, msg) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${msg}`);
  if (!ok) failures.push(msg);
};

const browser = await engine.launch();
const ctx = await browser.newContext();
const page = await ctx.newPage();
page.setDefaultTimeout(8000);
const errors = [];
page.on("pageerror", (e) => errors.push(`${page.url()} :: ${e.message}`));
page.on("console", (m) => m.type() === "error" && !m.text().includes("favicon") && !m.text().includes("Failed to fetch RSC payload") && errors.push(`${page.url()} :: console: ${m.text()}`));

async function as(userId) {
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(300);
  await page.evaluate((id) => localStorage.setItem("projectbridge:session", id), userId);
}
async function visit(path, expectText) {
  await page.goto(BASE + path);
  await settle();
  const body = await page.locator("body").innerText();
  if (expectText && !body.includes(expectText)) console.log(`   body excerpt: ${body.replace(/\s+/g, " ").slice(0, 400)}`);
  const ok = !body.includes("Application error") && (!expectText || body.includes(expectText));
  log(ok, `${path}${expectText ? ` shows “${expectText}”` : ""}`);
  return ok;
}
async function settle() {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(300);
}
async function click(text, opts = {}) {
  await page.getByRole(opts.role ?? "button", { name: text, exact: opts.exact ?? false }).first().click();
  await page.waitForTimeout(250);
}
async function has(text, label) {
  const ok = await page.getByText(text, { exact: false }).first().isVisible().catch(() => false);
  log(ok, label ?? `sees “${text}”`);
}

async function section(name, fn) {
  try {
    await fn();
  } catch (e) {
    log(false, `[${name}] at ${page.url()}: ${e.message.split("\n").slice(0, 3).join(" | ")}`);
    const body = await page.locator("body").innerText().catch(() => "");
    console.log(`   body excerpt: ${body.replace(/\s+/g, " ").slice(0, 600)}`);
  }
}

await section("public", async () => {
  // fresh state
  await page.goto(BASE + "/");
  await page.evaluate(() => localStorage.clear());

  // public pages
  for (const [p, t] of [
    ["/", "Final Year Projects"],
    ["/challenges", "Industry challenges"],
    ["/challenges/ch_fabric", "fabric defect"],
    ["/ideas", "Project Idea Hub"],
    ["/ideas/i_urdu_ocr", "Nastaliq"],
    ["/teams", "Project teams"],
    ["/teams/t_vision", "VisionLoom"],
    ["/marketplace", "Project marketplace"],
    ["/marketplace/pr_agri", "AgriLens"],
    ["/students", "Students"],
    ["/supervisors", "Supervisors"],
    ["/u/u_hamza", "Completed projects"],
    ["/u/uni_nust", "At a glance"],
    ["/login", "Welcome back"],
    ["/insights", "University leaderboard"],
    ["/certificate/pr_agri?u=u_hamza", "This certifies that"],
    ["/signup", "Create your account"],
  ]) await visit(p, t);
});

await section("signup", async () => {
  await page.goto(BASE + "/signup");
  await settle();
  await click("University Register");
  await page.getByLabel("University name").fill("Test Institute of Technology");
  await page.getByLabel(/Official email/).fill("oric@tit.edu.pk");
  await page.getByLabel("Password").fill("secret123");
  await click("Create account");
  await page.waitForURL(/profile/);
  log(true, "university signup redirects to profile");
});

await section("student", async () => {
  await as("u_ali");
  await visit("/dashboard", "My FYP workspaces");
  await visit("/workspace/pr_vision", "Real-time fabric defect detection");
  for (const tab of ["Milestones", "Tasks", "Files", "Discussion", "Meetings", "Feedback", "Evaluation", "Overview"]) {
    await page.getByRole("button", { name: new RegExp(`^${tab}`) }).first().click();
    await page.waitForTimeout(150);
  }
  log(true, "all workspace tabs open");
  await page.getByRole("button", { name: /^Tasks/ }).first().click();
  await page.getByLabel("New task").fill("Smoke test task");
  await click("Add", { exact: true });
  await has("Smoke test task", "task created");
  await page.getByRole("button", { name: /^Discussion/ }).first().click();
  await page.getByPlaceholder("Write a message…").fill("Hello from the smoke test");
  await click("Send", { exact: true });
  await has("Hello from the smoke test", "message posted");
  await visit("/ideas", "Suggested for you");
});

await section("messages, saved, search", async () => {
  await as("u_ali");
  await visit("/messages", "Messages");
  await has("Indus Weave Textiles", "inbox lists conversations");
  await visit("/messages?to=u_hira", "Say hello");
  await page.getByPlaceholder(/Message Hira/).fill("Hi Hira, want to team up?");
  await click("Send", { exact: true });
  await has("Hi Hira, want to team up?", "direct message sent");
  await visit("/saved", "Saved");
  await has("IoT production monitoring", "saved challenge listed");
  await visit("/challenges/ch_route", "route optimisation");
  await click("Save for later");
  await has("Saved", "challenge saved");
  await page.keyboard.press("Control+k");
  await page.getByLabel("Search").last().fill("agrilens");
  await page.waitForTimeout(200);
  await page.keyboard.press("Enter");
  await page.waitForURL(/marketplace\/pr_agri/);
  log(true, "command palette search opens result");
});

await section("supervisor", async () => {
  await as("f_sana");
  await visit("/workspace/pr_vision?tab=milestones", "Dataset collection");
  await click("Review submission");
  await page.getByLabel("Feedback for the team").fill("Looks good");
  await click("Approve");
  await page.waitForTimeout(300);
  const approved = await page.locator("text=Looks good").first().isVisible().catch(() => false);
  log(approved, "supervisor approved milestone");
});

await section("marketplace", async () => {
  await as("c_ravi");
  await visit("/marketplace/pr_agri", "AgriLens");
  await click("License ·");
  await click("Send", { exact: true });
  await has("Sent!", "company sent licence request");
  await as("u_hamza");
  await visit("/marketplace/pr_agri", "Requests from companies");
  await click("Accept", { exact: true });
  await click("Draft agreement");
  await click("Propose terms");
  await has("Awaiting signatures", "team proposed agreement");
  await as("c_ravi");
  await visit("/marketplace/pr_agri", "Commercial agreement");
  await click("Accept & sign");
  await has("Signed", "agreement signed by both");
});

await section("company/university/admin", async () => {
  await as("c_indus");
  await visit("/dashboard", "Industry projects I mentor");
  await visit("/challenges/new", "Post an industry challenge");

  // university + admin
  await as("uni_nust");
  await visit("/dashboard", "Verification queue");
  await as("admin_pb");
  await visit("/admin", "Admin console");
  for (const tab of ["Verification", "Users", "Content", "Reports", "Analytics"]) {
    await page.getByRole("button", { name: new RegExp(`^${tab}`) }).first().click();
    await page.waitForTimeout(150);
  }
  log(true, "all admin tabs open");
  await visit("/notifications", "Notifications");
});

for (const e of errors) log(false, `runtime error: ${e.slice(0, 300)}`);
await browser.close();
console.log(`\n${failures.length ? `${failures.length} failure(s)` : "All checks passed"}`);
process.exit(failures.length ? 1 : 0);
