# ProjectBridge Pakistan

A national university–industry collaboration platform that turns Final Year Projects (FYPs) into real industry solutions. Pakistani companies post real problems, students form cross-university teams, faculty supervise, and companies review and accept proposals.

**Phase 1 (this repo):** a working demo of the core flow.

## Features (Phase 1)

- **Landing page** with live stats, featured challenges and one-click demo login
- **Accounts for 3 roles:** Student, Faculty / Supervisor, Company
  - Students and faculty get a *Verified* badge automatically when they sign up with a `.edu.pk` email
- **Profiles:** skills, interests, university, program and links for students; research interests and supervision capacity for faculty; industry and size for companies
- **Industry Challenges:** companies post problems with budget, duration, deliverables, required tech and IP/commercialisation terms; search, filter and sort
- **Skill matching:** students see a match % between their skills and each challenge's required technologies, plus recommendations on the dashboard
- **Proposals:** team leads submit proposals; companies shortlist, accept or decline
- **Team formation:** create teams, set open roles, request to join, invite students from any university, accept/decline, cross-university badge
- **Supervision:** team leads request a supervisor; faculty accept or decline within their capacity
- **Notifications** for every request, invite and decision
- **Role-based dashboards** for each account type

## Demo mode

Phase 1 runs entirely in the browser: data is saved in `localStorage` and seeded with fictional demo data. Use the demo accounts on the login page (password `demo1234`), or create your own account. *Reset demo data* in the footer restores the seed.

## Tech stack

- Next.js (App Router) + React + TypeScript
- Tailwind CSS v4
- Deployed on Vercel

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Project structure

```
app/                 routes (landing, auth, dashboard, challenges, teams, students, supervisors, profile)
components/          Navbar, Footer, ChallengeCard, shared UI
lib/types.ts         data model
lib/store.tsx        app state + all actions (the "backend" in demo mode)
lib/seed.ts          fictional demo data
supabase/schema.sql  database schema for moving to a real backend
```

## Roadmap

- **Phase 2:** real backend (Supabase: Postgres, Auth, Storage, Realtime) and the FYP workspace (milestones, tasks, files, supervisor and industry feedback)
- **Phase 3:** project marketplace and commercialisation, student portfolios, AI-powered matching, admin panel, mobile app

---

Designed and built by [Umair](https://github.com/umair935).
