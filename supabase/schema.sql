-- ProjectBridge Pakistan — database schema (Supabase / Postgres)
-- Mirrors lib/types.ts. Not used by the demo, which stores data in the browser.

create type user_role as enum ('student', 'faculty', 'company', 'university', 'admin');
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
  portfolio_url text,
  certifications jsonb not null default '[]',
  achievements text[] not null default '{}',
  open_to_work boolean default false,
  departments text[] default '{}',
  hec_code text,
  suspended boolean not null default false,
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

create table ideas (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references profiles on delete cascade,
  title text not null,
  description text not null,
  category text not null,
  complexity text not null check (complexity in ('Beginner', 'Intermediate', 'Advanced')),
  skills text[] not null default '{}',
  stack text[] not null default '{}',
  timeline_months int not null,
  team_size int not null,
  for_supervision boolean not null default false,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table idea_upvotes (
  idea_id uuid references ideas on delete cascade,
  user_id uuid references profiles on delete cascade,
  primary key (idea_id, user_id)
);

create table idea_comments (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references ideas on delete cascade,
  author_id uuid not null references profiles on delete cascade,
  text text not null,
  created_at timestamptz not null default now()
);

alter table teams add column idea_id uuid references ideas;

create table projects (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null unique references teams on delete cascade,
  title text not null,
  summary text,
  status text not null default 'active' check (status in ('active', 'completed')),
  industry_rating int check (industry_rating between 1 and 5),
  industry_comment text,
  industry_by uuid references profiles,
  academic_grade text,
  academic_marks int check (academic_marks between 0 and 100),
  academic_comment text,
  academic_by uuid references profiles,
  listing jsonb,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects on delete cascade,
  title text not null,
  description text,
  due date not null,
  weight int not null default 10,
  status text not null default 'pending' check (status in ('pending', 'submitted', 'approved', 'changes')),
  submission_note text,
  submitted_at timestamptz,
  review_note text,
  reviewed_by uuid references profiles
);

create table tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects on delete cascade,
  milestone_id uuid references milestones on delete set null,
  assignee_id uuid references profiles,
  title text not null,
  status text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  due date,
  created_at timestamptz not null default now()
);

create table project_files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects on delete cascade,
  name text not null,
  storage_path text not null, -- Supabase Storage object or external URL
  size int,
  uploaded_by uuid references profiles,
  created_at timestamptz not null default now()
);

create table project_messages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects on delete cascade,
  author_id uuid not null references profiles,
  text text not null,
  created_at timestamptz not null default now()
);

create table meetings (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects on delete cascade,
  title text not null,
  at timestamptz not null,
  link text,
  agenda text,
  notes text,
  created_by uuid references profiles
);

create table project_feedback (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects on delete cascade,
  author_id uuid not null references profiles,
  kind text not null check (kind in ('supervisor', 'industry')),
  text text not null,
  created_at timestamptz not null default now()
);

create table inquiries (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects on delete cascade,
  company_id uuid not null references profiles on delete cascade,
  kind text not null check (kind in ('demo', 'purchase', 'license', 'sponsor', 'hire', 'internship')),
  target_user_id uuid references profiles,
  message text not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'closed')),
  agreement jsonb, -- ownership, licensing, revenue share, amount, acceptances, signed_at
  created_at timestamptz not null default now()
);

create table reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references profiles on delete cascade,
  target_type text not null,
  target_id uuid not null,
  reason text not null,
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolution text,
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
alter table ideas enable row level security;
alter table idea_upvotes enable row level security;
alter table idea_comments enable row level security;
alter table projects enable row level security;
alter table milestones enable row level security;
alter table tasks enable row level security;
alter table project_files enable row level security;
alter table project_messages enable row level security;
alter table meetings enable row level security;
alter table project_feedback enable row level security;
alter table inquiries enable row level security;
alter table reports enable row level security;
