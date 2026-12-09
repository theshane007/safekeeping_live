-- Run in a new Supabase project. Never put the service role key in browser code.
create table if not exists public.sk_state (
  owner uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null,
  version bigint not null default 0,
  updated_at timestamptz not null default now()
);
create table if not exists public.sk_discoveries (
  owner uuid not null references auth.users(id) on delete cascade,
  fingerprint text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  primary key(owner,fingerprint)
);
create table if not exists public.sk_runs (
  owner uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  status text not null,
  message text not null,
  primary key(owner,started_at)
);
alter table public.sk_state enable row level security;
alter table public.sk_discoveries enable row level security;
alter table public.sk_runs enable row level security;
create policy "owner state select" on public.sk_state for select to authenticated using (auth.uid()=owner);
create policy "owner state insert" on public.sk_state for insert to authenticated with check (auth.uid()=owner);
create policy "owner state update" on public.sk_state for update to authenticated using (auth.uid()=owner) with check (auth.uid()=owner);
create policy "owner discoveries read" on public.sk_discoveries for select to authenticated using (auth.uid()=owner);
create policy "owner runs read" on public.sk_runs for select to authenticated using (auth.uid()=owner);
revoke all on public.sk_state, public.sk_discoveries, public.sk_runs from anon;
grant select,insert,update on public.sk_state to authenticated;
grant select on public.sk_discoveries,public.sk_runs to authenticated;
-- Private attachment bucket. Its first path segment must be the owner's UUID.
insert into storage.buckets(id,name,public,file_size_limit) values ('sk-private','sk-private',false,50000000) on conflict (id) do nothing;
create policy "owner files read" on storage.objects for select to authenticated using (bucket_id='sk-private' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "owner files insert" on storage.objects for insert to authenticated with check (bucket_id='sk-private' and (storage.foldername(name))[1]=auth.uid()::text);
