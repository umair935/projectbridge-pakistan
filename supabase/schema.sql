-- ProjectBridge Pakistan — Phase 2 database schema (Supabase / Postgres)
-- Mirrors lib/types.ts. Not used by the Phase 1 demo, which stores data in the browser.

create type user_role as enum ('student', 'faculty', 'company');
create type ip_terms as enum ('company-owns', 'shared', 'team-owns', 'license');
create type proposal_status as enum ('submitted', 'shortlisted', 'accepted', 'rejected');
create type request_status as enum ('pending', 'accepted', 'declined');

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  role user_role not null,
  name text not null,
  email text not null unique,
  verified boolean not null default false,
  bio text,
  city text,
  university text,
  department text,
  program text,
  semester int,
  skills text[] not null default '{}',
  interests text[] not null default '{}',
  github text,
  linkedin text,
  designation text,
  qualifications text,
  research_interests text[] default '{}',
  accepting_supervision boolean default true,
  max_teams int default 3,
  industry text,
  website text,
  company_size text,
  created_at timestamptz not null default now()
);

create table challenges (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references profiles on delete cascade,
  title text not null,
  category text not null,
  description text not null,
  business_requirements text not null,
  technologies text[] not null default '{}',
  deliverables text not null,
  duration_months int not null,
  budget int not null default 0,
  students_required int not null,
  preferred_disciplines text,
  ip_terms ip_terms not null,
  ip_notes text,
  deadline date not null,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now()
);

create table teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  leader_id uuid not null references profiles,
  project_title text not null,
  description text,
  category text not null,
  open_roles text[] not null default '{}',
  recruiting boolean not null default true,
  max_size int not null default 4,
  supervisor_id uuid references profiles,
  challenge_id uuid references challenges,
  created_at timestamptz not null default now()
);

create table team_members (
  team_id uuid references teams on delete cascade,
  user_id uuid references profiles on delete cascade,
  role text not null,
  primary key (team_id, user_id)
);

create table proposals (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references challenges on delete cascade,
  team_id uuid not null references teams on delete cascade,
  submitted_by uuid not null references profiles,
  summary text not null,
  approach text not null,
  timeline text,
  status proposal_status not null default 'submitted',
  created_at timestamptz not null default now(),
  unique (challenge_id, team_id)
);

create table join_requests (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references teams on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  kind text not null check (kind in ('request', 'invite')),
  role text not null,
  message text,
  status request_status not null default 'pending',
  created_at timestamptz not null default now()
);

create table supervision_requests (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references teams on delete cascade,
  faculty_id uuid not null references profiles on delete cascade,
  message text,
  status request_status not null default 'pending',
  response text,
  created_at timestamptz not null default now()
);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  text text not null,
  href text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

-- Row Level Security: enable on every table and add policies in Phase 2.
alter table profiles enable row level security;
alter table challenges enable row level security;
alter table teams enable row level security;
alter table team_members enable row level security;
alter table proposals enable row level security;
alter table join_requests enable row level security;
alter table supervision_requests enable row level security;
alter table notifications enable row level security;
