begin;
create schema flow;
grant usage on schema flow to authenticated;
create table flow.preferences (
 owner uuid primary key references auth.users on delete cascade,
 revision bigint not null default 0, updated_at timestamptz default now(),
 theme text not null default 'light' check(theme in ('light','dark')),
 "focusDuration" int not null default 25 check("focusDuration" between 1 and 120),
 "shortBreak" int not null default 5 check("shortBreak" between 1 and 30),
 "longBreak" int not null default 15 check("longBreak" between 1 and 120)
);
create table flow.tasks (
 owner uuid not null references auth.users on delete cascade,
 id text, primary key(owner,id), title text not null check(trim(title)<>''),
 description text, deadline bigint, difficulty int not null check(difficulty between 1 and 5),
 "energyRequired" text not null check("energyRequired" in ('low','medium','high')),
 priority int not null check(priority between 1 and 5),
 "estimatedTime" int not null check("estimatedTime">0),
 "focusRequired" boolean not null, completed boolean not null, "createdAt" bigint not null
);
create index on flow.tasks(owner,deadline);
create table flow.sessions (
 owner uuid not null references auth.users on delete cascade,
 id text, primary key(owner,id), "taskId" text,
 foreign key(owner,"taskId") references flow.tasks,
 "startTime" bigint not null, duration int not null check(duration>=0), completed boolean not null
);
create index on flow.sessions(owner,"taskId");
create index on flow.sessions(owner,"startTime");
create table flow.notes (
 owner uuid not null references auth.users on delete cascade,
 id text, primary key(owner,id), content text not null check(trim(content)<>''), "createdAt" bigint not null
);
create table flow.habits (
 owner uuid not null references auth.users on delete cascade,
 id text, primary key(owner,id), name text not null check(trim(name)<>''),
 frequency text not null check(frequency in ('daily','custom')), "createdAt" bigint not null
);
create table flow.weekdays (
 owner uuid, id text, day int check(day between 0 and 6),
 primary key(owner,id,day), foreign key(owner,id) references flow.habits on delete cascade
);
create table flow.checkins (
 owner uuid, id text, day date,
 primary key(owner,id,day), foreign key(owner,id) references flow.habits on delete cascade
);
do $$ declare t text;
begin
 foreach t in array array['preferences','tasks','sessions','notes','habits','weekdays','checkins'] loop
  execute format('alter table flow.%I enable row level security',t);
  execute format('create policy mine on flow.%I for all to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()))',t);
 end loop;
end $$;
grant select,insert,update,delete on all tables in schema flow to authenticated;

create function public.flow_load(account uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('revision',p.revision,'data',jsonb_build_object(
 'settings',to_jsonb(p)-'owner'-'revision'-'updated_at',
 'tasks',coalesce((select jsonb_agg(to_jsonb(t)-'owner' order by "createdAt") from flow.tasks t),'[]'),
 'sessions',coalesce((select jsonb_agg(to_jsonb(s)-'owner' order by "startTime") from flow.sessions s),'[]'),
 'notes',coalesce((select jsonb_agg(to_jsonb(n)-'owner' order by "createdAt" desc) from flow.notes n),'[]'),
 'habits',coalesce((select jsonb_agg((to_jsonb(h)-'owner') || jsonb_build_object(
 'days',array(select day from flow.weekdays w where w.id=h.id order by day),
 'completedDates',array(select day from flow.checkins c where c.id=h.id order by day)
 ) order by "createdAt") from flow.habits h),'[]')
 )) from flow.preferences p where p.owner=account and account=auth.uid()
$$;

create function public.flow_save(account uuid, expected bigint, payload jsonb) returns bigint
language plpgsql security invoker set search_path='' as $$
declare r bigint;
begin
 if account is distinct from auth.uid() or account is null then raise exception 'Account mismatch'; end if;
 if exists(select 1 from unnest(array['tasks','sessions','notes','habits']) k
 where jsonb_typeof(payload->k) is distinct from 'array') then raise exception 'Incomplete snapshot'; end if;
 insert into flow.preferences(owner) values(account) on conflict do nothing;
 update flow.preferences set revision=revision+1, updated_at=now(),
 theme=payload#>>'{settings,theme}', "focusDuration"=(payload#>>'{settings,focusDuration}')::int,
 "shortBreak"=(payload#>>'{settings,shortBreak}')::int,"longBreak"=(payload#>>'{settings,longBreak}')::int
 where owner=account and revision=expected returning revision into r;
 if not found then raise exception 'Revision conflict' using errcode='40001'; end if;
 -- One transaction for a personal workspace. Bind ownership server-side.
 delete from flow.sessions where owner=account;
 delete from flow.tasks where owner=account;
 delete from flow.notes where owner=account;
 delete from flow.habits where owner=account;
 insert into flow.tasks select (jsonb_populate_record(null::flow.tasks,item || jsonb_build_object('owner',account))).*
 from jsonb_array_elements(payload->'tasks') item;
 insert into flow.notes select (jsonb_populate_record(null::flow.notes,item || jsonb_build_object('owner',account))).*
 from jsonb_array_elements(payload->'notes') item;
 insert into flow.habits select (jsonb_populate_record(null::flow.habits,item || jsonb_build_object('owner',account))).*
 from jsonb_array_elements(payload->'habits') item;
 insert into flow.sessions select (jsonb_populate_record(null::flow.sessions,item || jsonb_build_object('owner',account))).*
 from jsonb_array_elements(payload->'sessions') item;
 insert into flow.weekdays select account,h->>'id',d::int from jsonb_array_elements(payload->'habits') h,
 lateral jsonb_array_elements_text(h->'days') d;
 insert into flow.checkins select account,h->>'id',d::date from jsonb_array_elements(payload->'habits') h,
 lateral jsonb_array_elements_text(h->'completedDates') d;
 return r;
end $$;
revoke execute on function public.flow_load(uuid),public.flow_save(uuid,bigint,jsonb) from public,anon;
grant execute on function public.flow_load(uuid),public.flow_save(uuid,bigint,jsonb) to authenticated;
commit;
