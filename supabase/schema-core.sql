-- ProjectBridge Pakistan: shared backend on Supabase
-- Every record is a JSON document with the people who may read and write it.
-- Row-level security enforces those lists; triggers guard fields users must not change themselves.

create table if not exists public.docs (
  collection text not null,
  id text not null,
  data jsonb not null,
  readers text[] not null default '{}',
  writers text[] not null default '{}',
  is_public boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (collection, id)
);

create index if not exists docs_readers_idx on public.docs using gin (readers);
create index if not exists docs_writers_idx on public.docs using gin (writers);
alter table public.docs replica identity full;

-- ---------- helpers ----------
create or replace function public.my_id() returns text
language sql stable as $$ select auth.uid()::text $$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.docs
    where collection = 'users' and id = auth.uid()::text
      and data->>'role' = 'admin' and coalesce((data->>'suspended')::boolean, false) = false
  );
$$;

-- A verified university account may verify students and faculty of the same university.
create or replace function public.can_verify(target text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.docs me, public.docs t
    where me.collection = 'users' and me.id = auth.uid()::text
      and me.data->>'role' = 'university' and coalesce((me.data->>'verified')::boolean, false)
      and t.collection = 'users' and t.id = target
      and t.data->>'role' in ('student', 'faculty')
      and t.data->>'university' = me.data->>'university'
  );
$$;

-- ---------- API access ----------
-- Newer Supabase projects can skip automatic API grants for new tables, so grant them here.
-- Row-level security below still decides which rows each person can see and change.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.docs to anon, authenticated;
grant execute on function public.my_id(), public.is_admin(), public.can_verify(text) to anon, authenticated;

-- ---------- row-level security ----------
alter table public.docs enable row level security;

drop policy if exists docs_select on public.docs;
create policy docs_select on public.docs for select
  using (is_public or my_id() = any (readers) or my_id() = any (writers) or is_admin());

drop policy if exists docs_insert on public.docs;
create policy docs_insert on public.docs for insert
  with check (auth.uid() is not null and (my_id() = any (writers) or collection = 'notifications' or is_admin()));

drop policy if exists docs_update on public.docs;
create policy docs_update on public.docs for update
  using (
    my_id() = any (writers) or is_admin()
    or (collection = 'ideas' and auth.uid() is not null)
    or (collection = 'users' and can_verify(id))
  )
  with check (true);

drop policy if exists docs_delete on public.docs;
create policy docs_delete on public.docs for delete
  using (my_id() = any (writers) or is_admin());

-- ---------- guard trigger ----------
create or replace function public.guard_docs() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  me text := auth.uid()::text;
  my_email text;
  changed text[];
begin
  new.updated_at := now();
  new.updated_by := auth.uid();

  -- SQL editor / service role (no signed-in user) and admins are trusted.
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  -- The record must name its creator in the field that the app trusts.
  if tg_op = 'INSERT' then
    if (new.collection = 'challenges' and new.data->>'companyId' is distinct from me)
      or (new.collection in ('ideas', 'comments') and new.data->>'authorId' is distinct from me)
      or (new.collection = 'teams' and new.data->>'leaderId' is distinct from me)
      or (new.collection = 'proposals' and new.data->>'submittedBy' is distinct from me)
      or (new.collection = 'reports' and new.data->>'reporterId' is distinct from me)
      or (new.collection = 'inquiries' and new.data->>'companyId' is distinct from me)
      or (new.collection = 'bookmarks' and new.data->>'userId' is distinct from me)
      or (new.collection = 'conversations' and not (new.data->'participantIds') ? me)
    then
      raise exception 'You can only create records in your own name';
    end if;
  end if;

  if new.collection = 'users' then
    if tg_op = 'INSERT' then
      if new.id <> me then raise exception 'You can only create your own profile'; end if;
      if coalesce(new.data->>'role', '') not in ('student', 'faculty', 'company', 'university') then
        raise exception 'Invalid role';
      end if;
      select email into my_email from auth.users where id = auth.uid();
      new.data := new.data || jsonb_build_object(
        'verified', (new.data->>'role') in ('student', 'faculty') and coalesce(my_email, '') ilike '%.edu.pk',
        'suspended', false,
        'password', '',
        'email', ''
      );
    elsif new.id = me then
      new.data := new.data || jsonb_build_object(
        'verified', coalesce(old.data->'verified', 'false'::jsonb),
        'suspended', coalesce(old.data->'suspended', 'false'::jsonb),
        'role', old.data->'role',
        'password', '',
        'email', ''
      );
    elsif public.can_verify(new.id) then
      new.data := old.data || jsonb_build_object('verified', coalesce(new.data->'verified', 'false'::jsonb));
      new.readers := old.readers; new.writers := old.writers; new.is_public := old.is_public;
    else
      raise exception 'Not allowed to change this profile';
    end if;
    return new;
  end if;

  -- Anyone signed in may add or remove their own upvote on an idea, and nothing else.
  if new.collection = 'ideas' and tg_op = 'UPDATE' and not (me = any (old.writers)) then
    if (new.data - 'upvotes') is distinct from (old.data - 'upvotes') then
      raise exception 'Only upvotes can be changed on someone else''s idea';
    end if;
    select array_agg(v) into changed from (
      (select jsonb_array_elements_text(coalesce(new.data->'upvotes', '[]')) except select jsonb_array_elements_text(coalesce(old.data->'upvotes', '[]')))
      union
      (select jsonb_array_elements_text(coalesce(old.data->'upvotes', '[]')) except select jsonb_array_elements_text(coalesce(new.data->'upvotes', '[]')))
    ) d(v);
    if exists (select 1 from unnest(coalesce(changed, '{}')) x where x <> me) then
      raise exception 'You can only change your own upvote';
    end if;
    new.readers := old.readers; new.writers := old.writers; new.is_public := old.is_public;
    return new;
  end if;

  -- Only moderators may hide or unhide content.
  if new.collection in ('challenges', 'ideas') then
    new.data := jsonb_set(new.data, '{hidden}', coalesce(case when tg_op = 'UPDATE' then old.data->'hidden' end, 'false'::jsonb));
  end if;

  return new;
end;
$$;

drop trigger if exists guard_docs on public.docs;
create trigger guard_docs before insert or update on public.docs
  for each row execute function public.guard_docs();

-- ---------- upvotes ----------
-- Adds or removes the caller's own upvote on an idea without touching anything else in it.
create or replace function public.set_upvote(idea_id text, voted boolean) returns void
language plpgsql security definer set search_path = public as $$
declare me text := auth.uid()::text;
begin
  if me is null then raise exception 'Sign in to upvote'; end if;
  update public.docs
     set data = jsonb_set(data, '{upvotes}',
           coalesce((select jsonb_agg(v) from jsonb_array_elements_text(coalesce(data->'upvotes', '[]')) v where v <> me), '[]'::jsonb)
           || case when voted then jsonb_build_array(me) else '[]'::jsonb end),
         updated_at = now(), updated_by = auth.uid()
   where collection = 'ideas' and id = idea_id;
end;
$$;
grant execute on function public.set_upvote(text, boolean) to authenticated;

-- ---------- live updates ----------
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'docs') then
    alter publication supabase_realtime add table public.docs;
  end if;
exception when undefined_object then null;
end $$;

-- ---------- keep the free project awake ----------
-- Free Supabase projects pause after a week without activity. The site pings this on each visit.
create or replace function public.ping() returns text language sql stable as $$ select 'ok' $$;
grant execute on function public.ping() to anon, authenticated;
