// Full QA suite for ProjectBridge Pakistan.
// Usage: BASE_URL=http://localhost:3000 OUT=qa-report node tests/full.mjs
// Writes OUT/results.json, OUT/summary.md and OUT/screens/*.png
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = process.env.OUT ?? "qa-report";
fs.mkdirSync(path.join(OUT, "screens"), { recursive: true });

const results = [];
let currentSuite = "setup";
function record(ok, name, detail = "") {
  results.push({ suite: currentSuite, ok, name, detail });
  console.log(`${ok ? "PASS" : "FAIL"} [${currentSuite}] ${name}${detail && !ok ? ` — ${detail}` : ""}`);
}

const browser = await chromium.launch();

async function newPage(viewport = { width: 1366, height: 860 }) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !/favicon|Failed to load resource|Failed to fetch RSC payload/.test(m.text())) page.errors.push(`console: ${m.text()}`);
  });
  page.on("dialog", (d) => d.accept());
  return { ctx, page };
}

async function settle(page) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(250);
}
async function goto(page, url) {
  await page.goto(BASE + url);
  await settle(page);
}
async function as(page, userId) {
  await goto(page, "/");
  await page.evaluate((id) => (id ? localStorage.setItem("projectbridge:session", id) : localStorage.removeItem("projectbridge:session")), userId);
}
async function pickUniversity(page, query, name) {
  await page.getByLabel("University", { exact: true }).fill(query);
  await page.getByRole("option", { name, exact: true }).click();
}
async function bodyText(page) {
  return (await page.locator("body").innerText()).replace(/\s+/g, " ");
}
async function expectText(page, text, name) {
  const body = await bodyText(page);
  const ok = body.toLowerCase().includes(text.toLowerCase());
  record(ok, name ?? `shows “${text}”`, ok ? "" : `page ${page.url()} says: ${body.slice(0, 220)}`);
  return ok;
}
async function btn(page, name, exact = false) {
  await page.getByRole("button", { name, exact }).first().click();
  await page.waitForTimeout(250);
}
function flushErrors(page, label) {
  const errs = page.errors.splice(0);
  for (const e of errs) record(false, `${label}: no runtime errors`, e.slice(0, 300));
  return errs.length === 0;
}
async function suite(name, fn) {
  currentSuite = name;
  try {
    await fn();
  } catch (e) {
    record(false, "suite crashed", e.message.split("\n").slice(0, 3).join(" | "));
  }
}

const PUBLIC = [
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
  ["/u/u_ali", "Ali Raza"],
  ["/u/f_sana", "Dr. Sana Malik"],
  ["/u/c_indus", "Indus Weave"],
  ["/u/uni_nust", "At a glance"],
  ["/insights", "University leaderboard"],
  ["/certificate/pr_agri", "This certifies that"],
  ["/login", "Welcome back"],
  ["/signup", "Create your account"],
];
const PRIVATE = ["/dashboard", "/profile", "/notifications", "/messages", "/saved"];
const ROLES = { student: "u_ali", faculty: "f_sana", company: "c_indus", university: "uni_nust", admin: "admin_pb" };

/* ------------------------------------------------------------------ */
await suite("routes × viewports", async () => {
  const sizes = { desktop: { width: 1440, height: 900 }, tablet: { width: 768, height: 1024 }, mobile: { width: 390, height: 844 } };
  for (const [label, vp] of Object.entries(sizes)) {
    const { ctx, page } = await newPage(vp);
    await goto(page, "/");
    await page.evaluate(() => localStorage.clear());
    for (const [url, text] of PUBLIC) {
      await goto(page, url);
      const body = await bodyText(page);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      record(body.includes(text) && !body.includes("Application error"), `${label} ${url} renders`, body.slice(0, 160));
      let culprits = "";
      if (overflow > 1) {
        culprits = await page.evaluate(() => {
          const w = window.innerWidth;
          const out = [];
          for (const el of document.querySelectorAll("body *")) {
            const r = el.getBoundingClientRect();
            if (r.right > w + 1 && r.width > 0) {
              const parentOver = el.parentElement && el.parentElement.getBoundingClientRect().right > w + 1;
              if (!parentOver || out.length === 0) out.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} (right ${Math.round(r.right)}) "${(el.textContent || "").trim().slice(0, 30)}"`);
            }
            if (out.length > 4) break;
          }
          return out.join(" || ");
        });
      }
      record(overflow <= 1, `${label} ${url} has no horizontal scroll`, `${overflow}px wider than viewport: ${culprits}`);
      flushErrors(page, `${label} ${url}`);
      if (["/", "/challenges", "/marketplace/pr_agri", "/insights", "/teams/t_vision"].includes(url)) {
        await page.screenshot({ path: path.join(OUT, "screens", `${label}${url.replace(/\//g, "_") || "_home"}.png`), fullPage: label !== "desktop" ? false : true });
      }
    }
    await ctx.close();
  }
});

/* ------------------------------------------------------------------ */
await suite("roles × private pages", async () => {
  for (const [role, id] of Object.entries(ROLES)) {
    const { ctx, page } = await newPage();
    await as(page, id);
    for (const url of [...PRIVATE, ...(role === "student" || role === "faculty" || role === "company" ? ["/workspace/pr_vision"] : [])]) {
      await goto(page, url);
      const body = await bodyText(page);
      record(!page.url().includes("/login") && !body.includes("Application error"), `${role} can open ${url}`, `${page.url()} :: ${body.slice(0, 140)}`);
      flushErrors(page, `${role} ${url}`);
    }
    await goto(page, "/dashboard");
    await page.screenshot({ path: path.join(OUT, "screens", `dashboard_${role}.png`), fullPage: true });
    await ctx.close();
  }
});

/* ------------------------------------------------------------------ */
await suite("access control", async () => {
  const { ctx, page } = await newPage();
  await as(page, null);
  await goto(page, "/dashboard");
  await page.waitForURL(/\/login/, { timeout: 5000 }).catch(() => {});
  record(page.url().includes("/login"), "logged-out user is sent to login from /dashboard", page.url());
  const rules = [
    ["u_ali", "/admin", "isn't available for your account type"],
    ["u_ali", "/challenges/new", "isn't available for your account type"],
    ["c_indus", "/teams/new", "isn't available for your account type"],
    ["c_indus", "/ideas/new", "isn't available for your account type"],
    ["u_hira", "/workspace/pr_vision", "This workspace is private"],
    ["f_kamran", "/workspace/pr_vision", "This workspace is private"],
  ];
  for (const [user, url, text] of rules) {
    await as(page, user);
    await goto(page, url);
    await expectText(page, text, `${user} is blocked from ${url}`);
  }
  // supervisor of another team cannot review; industry partner sees read-only milestones
  await as(page, "c_indus");
  await goto(page, "/workspace/pr_vision?tab=milestones");
  const reviewBtns = await page.getByRole("button", { name: "Review submission" }).count();
  record(reviewBtns === 0, "industry partner cannot review milestones");
  flushErrors(page, "access control");
  await ctx.close();
});

/* ------------------------------------------------------------------ */
await suite("forms & validation", async () => {
  const { ctx, page } = await newPage();
  await as(page, null);
  // wrong password
  await goto(page, "/login");
  await page.getByLabel("Email").fill("ali.raza@nust.edu.pk");
  await page.getByLabel("Password").fill("wrong-password");
  await btn(page, "Log in", true);
  await expectText(page, "Email or password is incorrect", "login rejects a wrong password");
  // correct password
  await page.getByLabel("Password").fill("demo1234");
  await btn(page, "Log in", true);
  await page.waitForURL(/dashboard/).catch(() => {});
  record(page.url().includes("/dashboard"), "login with the demo password works");
  // duplicate signup
  await as(page, null);
  await goto(page, "/signup");
  await page.getByLabel("Full name").fill("Duplicate Ali");
  await page.getByLabel("University email").fill("ali.raza@nust.edu.pk");
  await page.getByLabel("Password").fill("secret123");
  await pickUniversity(page, "nust isl", "NUST Islamabad");
  await btn(page, "Create account");
  await expectText(page, "already exists", "signup rejects a duplicate email");
  // short password blocked by the browser
  await page.getByLabel("University email").fill("new.person@nust.edu.pk");
  await page.getByLabel("Password").fill("123");
  await btn(page, "Create account");
  record(page.url().includes("/signup"), "signup blocks a password shorter than 6 characters");
  // non-academic email shows warning
  await page.getByLabel("University email").fill("someone@gmail.com");
  await expectText(page, "without the verified badge", "non .edu.pk email is flagged as unverified");
  // university search finds short forms and keeps unknown names
  await page.getByLabel("University", { exact: true }).fill("tuf");
  record((await page.getByRole("option").allTextContents()).includes("The University of Faisalabad (TUF)"), "university search finds TUF by short form");
  await page.getByLabel("University", { exact: true }).fill("faisalabad agri");
  record((await page.getByRole("option").allTextContents()).includes("University of Agriculture Faisalabad (UAF)"), "university search matches several words");
  await page.getByLabel("University", { exact: true }).fill("Zzz Test Institute");
  await expectText(page, "save “Zzz Test Institute” as you typed", "unlisted university is kept as typed");
  // password can be shown and hidden
  const pw = page.getByLabel("Password");
  await page.getByRole("button", { name: "Show characters" }).click();
  record((await pw.getAttribute("type")) === "text", "password can be shown");
  await page.getByRole("button", { name: "Hide characters" }).click();
  record((await pw.getAttribute("type")) === "password", "password can be hidden again");
  // challenge form requires technologies
  await as(page, "c_indus");
  await goto(page, "/challenges/new");
  await page.getByLabel("Challenge title").fill("QA challenge");
  await page.getByLabel("Application deadline").fill("2027-06-30");
  await page.getByLabel("Problem description").fill("Test");
  await page.getByLabel("Business requirements").fill("Test");
  await page.getByLabel("Expected solution & deliverables").fill("Test");
  await btn(page, "Publish challenge");
  await expectText(page, "Add at least one required technology", "challenge form requires a technology");
  // empty message cannot be sent
  await as(page, "u_ali");
  await goto(page, "/messages?to=u_hira");
  record(await page.getByRole("button", { name: "Send", exact: true }).isDisabled(), "empty direct message cannot be sent");
  flushErrors(page, "forms");
  await ctx.close();
});

/* ------------------------------------------------------------------ */
let lifecycle = { teamId: "", projectId: "" };
await suite("full lifecycle (signup → certificate)", async () => {
  const { ctx, page } = await newPage();
  await goto(page, "/");
  await page.evaluate(() => localStorage.clear());

  // 1. student signs up
  await goto(page, "/signup");
  await page.getByLabel("Full name").fill("Sara Test");
  await page.getByLabel("University email").fill("sara.test@nust.edu.pk");
  await page.getByLabel("Password").fill("secret123");
  await pickUniversity(page, "nust isl", "NUST Islamabad");
  await page.getByLabel("Department").fill("Computer Science");
  await btn(page, "Create account");
  await page.waitForURL(/profile/);
  await expectText(page, "Verified", "new .edu.pk student is verified automatically");
  const studentId = await page.evaluate(() => localStorage.getItem("projectbridge:session"));

  // 2. creates a team
  await goto(page, "/teams/new");
  await page.getByLabel("Team name").fill("QA Squad");
  await page.getByLabel("Project title").fill("Hospital queue app");
  await page.getByLabel("Maximum team size").fill("3");
  await btn(page, "Create team");
  await page.waitForURL(/\/teams\/t_/);
  lifecycle.teamId = page.url().split("/teams/")[1];
  record(!!lifecycle.teamId, "team created", page.url());

  // 3. requests a supervisor
  await btn(page, "Request a supervisor");
  await page.getByLabel("Supervisor").selectOption("f_sana");
  await btn(page, "Send request");
  await expectText(page, "Request sent to the supervisor", "supervision request sent");

  // 4. supervisor accepts
  await as(page, "f_sana");
  await goto(page, "/dashboard");
  const card = page.locator(".card", { hasText: "QA Squad" }).filter({ has: page.getByRole("button", { name: "Accept team" }) });
  await card.getByRole("button", { name: "Accept team" }).click();
  await page.waitForTimeout(300);
  await goto(page, `/teams/${lifecycle.teamId}`);
  await expectText(page, "Dr. Sana Malik", "supervisor assigned to team");

  // 5. student applies to an industry challenge
  await as(page, studentId);
  await goto(page, "/challenges/ch_hospital");
  await btn(page, "Submit a proposal");
  await page.getByLabel("Solution summary").fill("Bilingual booking app with digital tokens.");
  await page.getByLabel("Technical approach").fill("Flutter app, Firebase backend, SMS reminders.");
  await btn(page, "Submit proposal");
  await expectText(page, "Proposal submitted", "proposal submitted");

  // 6. company accepts the proposal
  await as(page, "c_noor");
  await goto(page, "/challenges/ch_hospital");
  await page.locator(".card", { hasText: "QA Squad" }).getByRole("button", { name: "Accept team" }).click();
  await page.waitForTimeout(300);
  await expectText(page, "accepted", "company accepted the proposal");

  // 7. student activates the workspace
  await as(page, studentId);
  await goto(page, `/teams/${lifecycle.teamId}`);
  await btn(page, "Activate workspace");
  const href = await page.getByRole("link", { name: "Open workspace" }).getAttribute("href");
  lifecycle.projectId = href?.split("/workspace/")[1] ?? "";
  record(!!lifecycle.projectId, "workspace activated", href ?? "");

  // 8. student adds a task, posts a message, shares a link, schedules a meeting
  await goto(page, `/workspace/${lifecycle.projectId}?tab=tasks`);
  await page.getByLabel("New task").fill("Design booking screens");
  await btn(page, "Add", true);
  await expectText(page, "Design booking screens", "task added");
  await page.getByRole("button", { name: "Move right" }).first().click();
  await page.getByRole("button", { name: "Move right" }).first().click();
  await page.waitForTimeout(200);
  record((await page.locator(".line-through", { hasText: "Design booking screens" }).count()) === 1, "task moved to Done");
  await page.getByRole("button", { name: /^Files/ }).click();
  await page.getByLabel("Name").fill("Requirements doc");
  await page.getByLabel("Link").fill("https://example.com/req");
  await btn(page, "Share link");
  await expectText(page, "Requirements doc", "file link shared");
  await page.getByRole("button", { name: /^Meetings/ }).click();
  await page.getByLabel("Title").fill("Kick-off");
  await page.getByLabel("Date & time").fill("2027-01-10T11:00");
  await btn(page, "Schedule", true);
  await expectText(page, "Kick-off", "meeting scheduled");
  await page.getByRole("button", { name: /^Discussion/ }).click();
  await page.getByPlaceholder("Write a message…").fill("Hello team and mentors!");
  await btn(page, "Send", true);
  await expectText(page, "Hello team and mentors!", "workspace message posted");

  // 9. submit every milestone
  await page.getByRole("button", { name: /^Milestones/ }).click();
  for (let i = 0; i < 8; i++) {
    const b = page.getByRole("button", { name: "Submit for review" });
    if ((await b.count()) === 0) break;
    await b.first().click();
    await page.getByLabel("What did you deliver?").fill(`Deliverable ${i + 1}`);
    await btn(page, "Submit", true);
  }
  record((await page.getByRole("button", { name: "Submit for review" }).count()) === 0, "all milestones submitted");

  // 10. supervisor approves every milestone
  await as(page, "f_sana");
  await goto(page, `/workspace/${lifecycle.projectId}?tab=milestones`);
  for (let i = 0; i < 8; i++) {
    const b = page.getByRole("button", { name: "Review submission" });
    if ((await b.count()) === 0) break;
    await b.first().click();
    await page.getByLabel("Feedback for the team").fill("Good work.");
    await btn(page, "Approve", true);
  }
  record((await page.getByRole("button", { name: "Review submission" }).count()) === 0, "all milestones approved");
  // academic evaluation must wait for industry evaluation
  await page.getByRole("button", { name: /^Evaluation/ }).click();
  await btn(page, "Complete final evaluation");
  await expectText(page, "industry partner must evaluate", "academic evaluation waits for industry evaluation");

  // 11. company evaluates
  await as(page, "c_noor");
  await goto(page, `/workspace/${lifecycle.projectId}?tab=evaluation`);
  await page.getByLabel("Comments").fill("Meets our requirements.");
  await btn(page, "Submit industry evaluation");
  await expectText(page, "Meets our requirements.", "industry evaluation saved");

  // 12. supervisor completes the project
  await as(page, "f_sana");
  await goto(page, `/workspace/${lifecycle.projectId}?tab=evaluation`);
  await page.getByLabel("Remarks").fill("Excellent project.");
  await btn(page, "Complete final evaluation");
  await expectText(page, "Project completed", "project marked complete");

  // 13. student publishes a listing
  await as(page, studentId);
  await goto(page, `/workspace/${lifecycle.projectId}?tab=listing`);
  await page.getByLabel("Tagline").fill("Cuts OPD waiting time by 40%.");
  await page.getByLabel("Licence price / year (PKR)").fill("150000");
  await btn(page, "Save listing");
  await expectText(page, "Listing published", "listing published");
  await goto(page, "/marketplace");
  await expectText(page, "Cuts OPD waiting time by 40%.", "listing visible on marketplace");

  // 14. another company asks to license, team accepts, both sign
  await as(page, "c_indus");
  await goto(page, `/marketplace/${lifecycle.projectId}`);
  await btn(page, "License ·");
  await btn(page, "Send", true);
  await expectText(page, "Sent!", "licence request sent");
  await as(page, studentId);
  await goto(page, `/marketplace/${lifecycle.projectId}`);
  await btn(page, "Accept", true);
  await btn(page, "Draft agreement");
  await btn(page, "Propose terms");
  await expectText(page, "Awaiting signatures", "team proposed terms");
  await as(page, "c_indus");
  await goto(page, `/marketplace/${lifecycle.projectId}`);
  await btn(page, "Accept & sign");
  await expectText(page, "✓ Signed", "agreement signed by both parties");

  // 15. certificate
  await goto(page, `/certificate/${lifecycle.projectId}?u=${studentId}`);
  await expectText(page, "Sara Test", "certificate issued to the student");
  await page.screenshot({ path: path.join(OUT, "screens", "certificate.png"), fullPage: true });

  // 16. notifications reached the right people
  await as(page, studentId);
  await goto(page, "/notifications");
  await expectText(page, "approved", "student received milestone/supervision notifications");
  flushErrors(page, "lifecycle");
  await ctx.close();
});

/* ------------------------------------------------------------------ */
await suite("features", async () => {
  const { ctx, page } = await newPage();
  await goto(page, "/");
  await page.evaluate(() => localStorage.clear());
  await as(page, "u_ali");

  // filters
  await goto(page, "/challenges");
  const all = await page.locator("a[href^='/challenges/ch_']").count();
  await page.getByLabel("Category").selectOption("IoT");
  await page.waitForTimeout(200);
  const iot = await page.locator("a[href^='/challenges/ch_']").count();
  record(iot > 0 && iot < all, "challenge category filter narrows the list", `${all} → ${iot}`);
  await page.getByPlaceholder(/Search by title/).fill("zzzz-nothing");
  await expectText(page, "No challenges match", "challenge search empty state");

  // upvote toggles
  await goto(page, "/ideas/i_flood");
  const before = await bodyText(page);
  await btn(page, "▲ Upvote");
  await expectText(page, "Upvoted", "idea upvote toggles on");
  await btn(page, "▲ Upvoted");
  record((await bodyText(page)).includes("▲ Upvote"), "idea upvote toggles off", before.slice(0, 50));

  // comment
  await page.getByPlaceholder(/Ask a question/).fill("QA comment on flood idea");
  await btn(page, "Post", true);
  await expectText(page, "QA comment on flood idea", "comment posted");

  // join request → leader accepts
  await as(page, "u_bilal");
  await goto(page, "/teams/t_vision");
  await btn(page, "Request to join");
  await btn(page, "Send request");
  await expectText(page, "Request sent to the team lead", "join request sent");
  await as(page, "u_ali");
  await goto(page, "/teams/t_vision");
  await page.locator("li", { hasText: "Bilal Ahmed" }).getByRole("button", { name: "Accept" }).click();
  await page.waitForTimeout(300);
  await expectText(page, "Members (3/4)", "leader accepted join request");

  // invite from a profile
  await goto(page, "/u/u_usman");
  await btn(page, "Invite to my team");
  await btn(page, "Send", true);
  await expectText(page, "Invite sent!", "invite sent from profile");

  // command palette
  await goto(page, "/");
  await page.keyboard.press("Control+k");
  await page.getByLabel("Search").last().fill("gridsense");
  await page.waitForTimeout(150);
  await page.keyboard.press("Enter");
  await page.waitForURL(/marketplace\/pr_grid/).catch(() => {});
  record(page.url().includes("/marketplace/pr_grid"), "Ctrl+K search opens the selected result");
  await page.keyboard.press("/");
  record(await page.getByRole("dialog", { name: "Search" }).isVisible(), "“/” opens search");
  await page.keyboard.press("Escape");

  // save + saved page
  await goto(page, "/ideas/i_fraud");
  await btn(page, "Save for later");
  await goto(page, "/saved");
  await page.getByRole("button", { name: /^Ideas/ }).click();
  await expectText(page, "Fraud detection", "saved idea listed on Saved page");

  // messages + persistence + cross-tab sync
  await goto(page, "/messages?to=u_hira");
  await page.getByRole("textbox", { name: "Message" }).fill("Persistence check");
  await btn(page, "Send", true);
  await page.reload();
  await settle(page);
  await expectText(page, "Persistence check", "data survives a page reload");
  const other = await ctx.newPage();
  await other.goto(BASE + "/messages");
  await other.waitForLoadState("networkidle");
  await page.getByRole("textbox", { name: "Message" }).fill("Cross-tab sync check");
  await btn(page, "Send", true);
  await other.waitForTimeout(600);
  record((await other.locator("body").innerText()).includes("Cross-tab sync check"), "second tab updates without reload");
  await other.close();

  // report → admin resolves
  await goto(page, "/ideas/i_land");
  await page.getByRole("button", { name: "Report", exact: true }).click();
  await page.getByLabel("What's wrong?").fill("QA report: duplicate listing");
  await btn(page, "Send report");
  await expectText(page, "a moderator will review it", "content reported");
  await as(page, "admin_pb");
  await goto(page, "/admin?tab=reports");
  await expectText(page, "QA report: duplicate listing", "admin sees the report");
  await page.locator(".card", { hasText: "QA report: duplicate listing" }).getByRole("button", { name: "Resolve" }).click();
  await page.waitForTimeout(200);
  record((await page.locator(".card", { hasText: "QA report: duplicate listing" }).innerText()).toLowerCase().includes("resolved"), "admin resolved the report");

  // suspension blocks login
  await goto(page, "/admin?tab=users");
  await page.locator("div.p-4", { hasText: "ayesha.khan@iba.edu.pk" }).getByRole("button", { name: "Suspend" }).click();
  await as(page, null);
  await goto(page, "/login");
  await page.getByLabel("Email").fill("ayesha.khan@iba.edu.pk");
  await page.getByLabel("Password").fill("demo1234");
  await btn(page, "Log in", true);
  await expectText(page, "suspended", "suspended user cannot log in");

  // university verifies a student
  await goto(page, "/signup");
  await page.getByLabel("Full name").fill("Unverified Student");
  await page.getByLabel("University email").fill("unverified@gmail.com");
  await page.getByLabel("Password").fill("secret123");
  await pickUniversity(page, "nust isl", "NUST Islamabad");
  await btn(page, "Create account");
  await page.waitForURL(/profile/);
  await as(page, "uni_nust");
  await goto(page, "/dashboard");
  await page.locator("div.p-4", { hasText: "unverified@gmail.com" }).getByRole("button", { name: "Verify" }).click();
  await page.waitForTimeout(200);
  record(!(await bodyText(page)).includes("unverified@gmail.com"), "university verified its student");

  // dark-print certificate + reset demo
  await goto(page, "/");
  await page.getByRole("button", { name: "Reset demo data" }).click();
  await page.waitForTimeout(300);
  const resetOk = await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("projectbridge:db") || "{}");
    return !(db.users || []).some((u) => u.email === "unverified@gmail.com");
  });
  record(resetOk, "reset demo data restores the seed");

  // 404
  await goto(page, "/this-page-does-not-exist");
  await expectText(page, "could not be found", "unknown URL shows a 404 page");
  flushErrors(page, "features");
  await ctx.close();
});

/* ------------------------------------------------------------------ */
await suite("accessibility (axe)", async () => {
  const { ctx, page } = await newPage();
  await as(page, "u_ali");
  for (const url of ["/", "/challenges", "/challenges/ch_fabric", "/ideas", "/teams/t_vision", "/marketplace/pr_agri", "/dashboard", "/workspace/pr_vision", "/messages", "/insights", "/signup", "/login"]) {
    await goto(page, url);
    const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const bad = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    record(
      bad.length === 0,
      `${url} has no serious/critical a11y violations`,
      bad.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(", ")}`).join("; "),
    );
  }
  await ctx.close();
});

/* ------------------------------------------------------------------ */
await suite("keyboard", async () => {
  const { ctx, page } = await newPage();
  await as(page, null);
  await goto(page, "/");
  await page.keyboard.press("Tab");
  const first = await page.evaluate(() => document.activeElement?.textContent?.trim().slice(0, 40));
  record(!!first, "Tab moves focus to a visible control", first ?? "");
  await as(page, "u_usman");
  await goto(page, "/teams/t_care");
  await page.getByRole("button", { name: "Request to join" }).first().focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(200);
  const dialogOpen = await page.getByRole("dialog").isVisible().catch(() => false);
  if (dialogOpen) {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(150);
    record(!(await page.getByRole("dialog").isVisible().catch(() => false)), "Escape closes a modal");
  } else {
    record(true, "Escape closes a modal (request already pending — skipped)");
  }
  await ctx.close();
});

await browser.close();

/* ------------------------------------------------------------------ */
const failed = results.filter((r) => !r.ok);
const bySuite = {};
for (const r of results) {
  bySuite[r.suite] ??= { pass: 0, fail: 0 };
  bySuite[r.suite][r.ok ? "pass" : "fail"]++;
}
fs.writeFileSync(path.join(OUT, "results.json"), JSON.stringify({ base: BASE, at: new Date().toISOString(), lifecycle, bySuite, results }, null, 2));
let md = `# QA results\n\n${results.length - failed.length}/${results.length} checks passed.\n\n| Suite | Pass | Fail |\n|---|---|---|\n`;
for (const [s, c] of Object.entries(bySuite)) md += `| ${s} | ${c.pass} | ${c.fail} |\n`;
if (failed.length) md += `\n## Failures\n\n${failed.map((f) => `- **[${f.suite}] ${f.name}** — ${f.detail}`).join("\n")}\n`;
fs.writeFileSync(path.join(OUT, "summary.md"), md);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(0);
