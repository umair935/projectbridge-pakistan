# ProjectBridge Pakistan

A national university–industry collaboration platform that turns Final Year Projects (FYPs) into real industry solutions. Companies post real problems, students form cross-university teams, faculty supervise, and finished projects can be bought, licensed or sponsored.

**Live demo:** https://projectbridge-pakistan.vercel.app

<p align="center"><img src="docs/images/poster.jpg" alt="ProjectBridge Pakistan overview" width="460"></p>

## Screenshots

<p>
  <img src="docs/images/01-real-problems-from-real-companies.jpg" alt="Real problems from real companies" width="49%">
  <img src="docs/images/02-one-workspace-for-the-whole-fyp.jpg" alt="One workspace for the whole FYP" width="49%">
  <img src="docs/images/03-finished-projects-become-products.jpg" alt="Finished projects become products" width="49%">
</p>

## Demo accounts

All demo accounts use the password `demo1234`, or log in with one click from the home page.

| Role | Account | Try this |
| --- | --- | --- |
| Student | ali.raza@nust.edu.pk | Open the *VisionLoom* workspace, move tasks, submit a milestone |
| Supervisor | sana.malik@nust.edu.pk | Review the submitted milestone, give feedback |
| Company | innovation@indusweave.pk | Review proposals, post a challenge, browse the marketplace |
| University | oric@nust.edu.pk | Verify students, see institutional outcomes |
| Admin | admin@projectbridge.pk | Verification queue, moderation, reports, analytics |

## Features

**Accounts & verification**
- Five roles: Student, Faculty/Supervisor, Company, University, Admin
- `.edu.pk` emails are verified automatically; universities verify their own students and faculty; admins verify companies and universities

**Module 1 — Networking & team formation**
- Student search by university, skills and interests; talent search for companies (open to work, completed projects)
- Cross-university teams with roles, open positions, join requests and invites

**Module 2 — Project Idea Hub**
- Ideas from faculty and students with complexity, skills, stack, timeline and team size
- Upvotes, discussion threads, similar ideas and completed projects
- Suggestions ranked against your skills and interests; start a team from any idea

**Module 3 — Industry challenges & sponsored FYPs**
- Challenges with budget, deliverables, duration, disciplines and IP/commercialisation terms
- Skill-match score, proposals, shortlisting and acceptance

**Module 4 — FYP management workspace**
- Activated once a supervisor (and, for industry projects, the company) approves the team
- Weighted milestones with submission and supervisor review, Kanban tasks, file sharing (links or small uploads), discussion, meetings with notes, supervisor and industry feedback
- Industry evaluation (rating) followed by academic evaluation (grade), which completes the project

**Module 5 — Marketplace & commercialisation**
- Completed projects listed with sale price, licence price, sponsorship and hiring availability
- Companies request demos, buy, license, sponsor, or send job/internship offers to individual members
- Written agreements on ownership, licensing, revenue share and amount, signed by both sides before commercial work begins

**Module 6 — Portfolio & careers**
- Profiles with skills, certifications, achievements, links and completed projects with contribution and grade

**Collaboration & productivity**
- Global search (Ctrl/⌘ + K) across challenges, ideas, teams, projects and people
- Direct messages between any two users, with unread counts
- Save challenges, ideas and marketplace projects for later
- "Coming up" on the dashboard: milestone due dates, meetings and application deadlines
- Public, printable completion certificates with a verification link
- Insights page: university leaderboard, demand by field, most requested skills

**Platform**
- University dashboard: verification queue, teams, industry collaborations, deals
- Admin console: analytics, verification, user suspension, content moderation, reports and disputes
- Notifications for every request, decision and update; live sync between open tabs
- Installable as a mobile app (PWA) with offline app shell

## Demo mode

All data lives in the browser (`localStorage`), seeded with fictional demo data, so anyone can try every role without signing up. *Reset demo data* in the footer restores the seed. `supabase/schema.sql` contains the database schema for moving to a shared backend.

## Tech stack

- Next.js (App Router) + React + TypeScript
- Tailwind CSS v4
- Vercel hosting; GitHub Actions build check on every push

## Run locally

```bash
npm install
npm run dev
```

## Project structure

```
app/                  routes: landing, auth, dashboard, challenges, ideas, teams, workspace,
                      marketplace, students, supervisors, profile, admin, notifications
components/           Navbar, Footer, ChallengeCard, PWA registration, shared UI
lib/types.ts          data model
lib/store.tsx         app state and every action (the "backend" in demo mode)
lib/seed.ts           fictional demo data (+ seed-extra.ts)
lib/constants.ts      matching, idea suggestions, agreement templates, formatting
supabase/schema.sql   database schema for a shared backend
```

---

Designed and built by [Umair](https://github.com/umair935).
