-- Stage checklists. Templates ship empty; Shop Manager Bot or an admin fills them.
-- Rooms already sitting in a gated stage at launch are not backfilled or blocked.
-- A stage with no template, or a template with 0 items, never blocks.

create table if not exists public.stage_checklist_meta (
  id int primary key default 1 check (id = 1),
  launched_at timestamptz not null default now()
);

insert into public.stage_checklist_meta (id) values (1)
on conflict (id) do nothing;

create table if not exists public.stage_checklists (
  id uuid primary key default gen_random_uuid(),
  key text not null unique
    check (key in ('cut', 'assembly', 'finish', 'leaving_shop', 'delivery', 'install')),
  name text not null,
  stage text not null unique,
  items jsonb not null default '[]'::jsonb,
  version int not null default 1,
  active boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by text
);

insert into public.stage_checklists (key, name, stage, items, version, active) values
  ('cut', 'Cut', 'Cut', '[]'::jsonb, 1, true),
  ('assembly', 'Assembly', 'Assembly', '[]'::jsonb, 1, true),
  ('finish', 'Finish', 'Finish', '[]'::jsonb, 1, true),
  ('leaving_shop', 'Leaving the shop', 'Check Staging', '[]'::jsonb, 1, true),
  ('delivery', 'Delivery', 'Shipping', '[]'::jsonb, 1, true),
  ('install', 'Install', 'Installation', '[]'::jsonb, 1, true)
on conflict (key) do nothing;

create table if not exists public.stage_checklist_runs (
  id uuid primary key default gen_random_uuid(),
  job_id text not null,
  room_id text not null,
  job_name text not null default '',
  room_name text not null default '',
  stage text not null,
  template_id uuid references public.stage_checklists(id),
  template_version int not null default 1,
  status text not null default 'open'
    check (status in ('open', 'completed', 'overridden', 'skipped')),
  entered_at timestamptz not null default now(),
  closed_at timestamptz
);

create unique index if not exists stage_checklist_runs_one_open
  on public.stage_checklist_runs (job_id, room_id)
  where status = 'open';

create table if not exists public.stage_checklist_items (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.stage_checklist_runs(id) on delete cascade,
  template_item_id text not null,
  text text not null,
  sort int not null default 0,
  answer text not null default 'unanswered'
    check (answer in ('unanswered', 'yes', 'no', 'na')),
  note text,
  answered_by uuid,
  answered_email text,
  answered_at timestamptz
);

create table if not exists public.stage_checklist_events (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  job_id text,
  room_id text,
  job_name text,
  room_name text,
  stage text,
  to_stage text,
  reason text,
  detail jsonb,
  actor_id uuid,
  actor_email text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by text
);

alter table public.stage_checklists enable row level security;
alter table public.stage_checklist_runs enable row level security;
alter table public.stage_checklist_items enable row level security;
alter table public.stage_checklist_events enable row level security;
alter table public.stage_checklist_meta enable row level security;

drop policy if exists "approved read checklist templates" on public.stage_checklists;
create policy "approved read checklist templates" on public.stage_checklists
  for select to authenticated using (public.is_approved());

drop policy if exists "admins update checklist templates" on public.stage_checklists;
create policy "admins update checklist templates" on public.stage_checklists
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "approved read checklist runs" on public.stage_checklist_runs;
create policy "approved read checklist runs" on public.stage_checklist_runs
  for select to authenticated using (public.is_approved());

drop policy if exists "approved read checklist items" on public.stage_checklist_items;
create policy "approved read checklist items" on public.stage_checklist_items
  for select to authenticated using (public.is_approved());

drop policy if exists "admins read checklist events" on public.stage_checklist_events;
create policy "admins read checklist events" on public.stage_checklist_events
  for select to authenticated using (public.is_admin());

drop policy if exists "approved read checklist meta" on public.stage_checklist_meta;
create policy "approved read checklist meta" on public.stage_checklist_meta
  for select to authenticated using (public.is_approved());

revoke all on public.stage_checklists from anon, public;
revoke all on public.stage_checklist_runs from anon, public;
revoke all on public.stage_checklist_items from anon, public;
revoke all on public.stage_checklist_events from anon, public;
revoke all on public.stage_checklist_meta from anon, public;

grant select on public.stage_checklists to authenticated;
grant update on public.stage_checklists to authenticated;
grant select on public.stage_checklist_runs to authenticated;
grant select on public.stage_checklist_items to authenticated;
grant select on public.stage_checklist_events to authenticated;
grant select on public.stage_checklist_meta to authenticated;

create or replace function public.stage_checklist_require_token(p_token text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if p_token is null or btrim(p_token) = '' or not exists (
    select 1 from public.bot_board_tokens t
    where t.token_hash is not null
      and extensions.crypt(p_token, t.token_hash) = t.token_hash
  ) then
    raise exception 'invalid token';
  end if;
end;
$$;

create or replace function public.stage_checklist_pipeline_index(p_state text)
returns int
language sql
immutable
as $$
  select case p_state
    when 'Discovery' then 1
    when 'Estimate' then 2
    when 'Payment' then 3
    when 'Design' then 4
    when 'Engineering' then 5
    when 'Approval' then 6
    when 'Procurement' then 7
    when 'Pre-Production' then 8
    when 'Final Dimensions' then 9
    when 'Production' then 10
    when 'FAB' then 11
    when 'Cut' then 12
    when 'Assembly' then 13
    when 'Finish' then 14
    when 'Pack' then 15
    when 'Check Staging' then 16
    when 'Shipping' then 17
    when 'Delivered' then 18
    when 'Installation' then 19
    when 'Finish Coordination' then 20
    when 'Closeout' then 21
    when 'Complete' then 22
    else 0
  end;
$$;

create or replace function public.stage_checklist_items_valid(p_items jsonb)
returns boolean
language plpgsql
immutable
as $$
declare
  v_item jsonb;
  v_ids text[] := '{}';
  v_id text;
  v_text text;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    return false;
  end if;
  if jsonb_array_length(p_items) = 0 then
    return true;
  end if;
  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_id := nullif(btrim(coalesce(v_item->>'id', '')), '');
    v_text := nullif(btrim(coalesce(v_item->>'text', '')), '');
    if v_id is null or v_text is null then
      return false;
    end if;
    if v_id = any (v_ids) then
      return false;
    end if;
    v_ids := array_append(v_ids, v_id);
  end loop;
  return true;
end;
$$;

create or replace function public.stage_checklist_open_run(
  p_job_id text,
  p_job_name text,
  p_room_id text,
  p_room_name text,
  p_stage text
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_template public.stage_checklists;
  v_run_id uuid;
  v_item jsonb;
  v_sort int := 0;
begin
  select * into v_template
  from public.stage_checklists
  where stage = p_stage and active;
  if not found or jsonb_array_length(coalesce(v_template.items, '[]'::jsonb)) = 0 then
    return;
  end if;
  if exists (
    select 1 from public.stage_checklist_runs
    where job_id = p_job_id and room_id = p_room_id and status = 'open'
  ) then
    return;
  end if;

  insert into public.stage_checklist_runs (
    job_id, room_id, job_name, room_name, stage, template_id, template_version, status
  ) values (
    p_job_id, p_room_id, coalesce(p_job_name, ''), coalesce(p_room_name, ''), p_stage,
    v_template.id, v_template.version, 'open'
  ) returning id into v_run_id;

  for v_item in select value from jsonb_array_elements(v_template.items)
  loop
    v_sort := v_sort + 1;
    insert into public.stage_checklist_items (run_id, template_item_id, text, sort)
    values (
      v_run_id,
      coalesce(v_item->>'id', 'item-' || v_sort),
      v_item->>'text',
      coalesce((v_item->>'sort')::int, v_sort)
    );
  end loop;

  insert into public.stage_checklist_events (kind, job_id, room_id, job_name, room_name, stage, detail)
  values ('created', p_job_id, p_room_id, p_job_name, p_room_name, p_stage, jsonb_build_object('run_id', v_run_id));
end;
$$;

create or replace function public.stage_checklist_unanswered(p_run_id uuid)
returns jsonb
language sql
stable
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'text', text, 'answer', answer) order by sort), '[]'::jsonb)
  from public.stage_checklist_items
  where run_id = p_run_id and answer = 'unanswered';
$$;

create or replace function public.stage_checklists_list(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  perform public.stage_checklist_require_token(p_token);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'key', key, 'name', name, 'stage', stage, 'items', items,
      'version', version, 'active', active, 'updated_at', updated_at
    ) order by stage)
    from public.stage_checklists
  ), '[]'::jsonb);
end;
$$;

create or replace function public.stage_checklist_replace(p_token text, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_key text;
  v_row public.stage_checklists;
  v_items jsonb;
  v_name text;
  v_active boolean;
  v_expected int;
begin
  perform public.stage_checklist_require_token(p_token);
  if p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'payload must be an object';
  end if;
  v_key := nullif(btrim(coalesce(p_payload->>'key', '')), '');
  if v_key is null or v_key not in ('cut', 'assembly', 'finish', 'leaving_shop', 'delivery', 'install') then
    raise exception 'unknown checklist key';
  end if;
  select * into v_row from public.stage_checklists where key = v_key;
  if not found then
    raise exception 'unknown checklist key';
  end if;
  if p_payload ? 'stage' and btrim(p_payload->>'stage') <> v_row.stage then
    raise exception 'stage mapping cannot be changed by bot';
  end if;
  v_items := case when p_payload ? 'items' then p_payload->'items' else v_row.items end;
  if not public.stage_checklist_items_valid(v_items) then
    raise exception 'invalid items';
  end if;
  if p_payload ? 'expected_version' then
    v_expected := (p_payload->>'expected_version')::int;
    if v_expected <> v_row.version then
      raise exception 'stale version';
    end if;
  end if;
  v_name := case when p_payload ? 'name' then coalesce(nullif(btrim(p_payload->>'name'), ''), v_row.name) else v_row.name end;
  v_active := case when p_payload ? 'active' then coalesce((p_payload->>'active')::boolean, v_row.active) else v_row.active end;

  if v_items = v_row.items and v_name = v_row.name and v_active = v_row.active then
    return jsonb_build_object(
      'key', v_row.key, 'name', v_row.name, 'stage', v_row.stage, 'items', v_row.items,
      'version', v_row.version, 'active', v_row.active
    );
  end if;

  update public.stage_checklists set
    name = v_name,
    items = v_items,
    active = v_active,
    version = version + 1,
    updated_at = now(),
    updated_by = 'bot'
  where id = v_row.id
  returning * into v_row;

  insert into public.stage_checklist_events (kind, stage, detail, actor_email)
  values ('template', v_row.stage, jsonb_build_object('key', v_row.key, 'version', v_row.version, 'items', v_row.items), 'bot');

  return jsonb_build_object(
    'key', v_row.key, 'name', v_row.name, 'stage', v_row.stage, 'items', v_row.items,
    'version', v_row.version, 'active', v_row.active
  );
end;
$$;

create or replace function public.stage_checklist_answer(p_item_id uuid, p_answer text, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item public.stage_checklist_items;
  v_run public.stage_checklist_runs;
  v_email text;
begin
  if not public.is_approved() then
    raise exception 'not approved';
  end if;
  if p_answer not in ('unanswered', 'yes', 'no', 'na') then
    raise exception 'invalid answer';
  end if;
  select * into v_item from public.stage_checklist_items where id = p_item_id;
  if not found then
    raise exception 'item not found';
  end if;
  select * into v_run from public.stage_checklist_runs where id = v_item.run_id;
  if v_run.status <> 'open' then
    raise exception 'checklist is closed';
  end if;
  select email into v_email from public.profiles where id = auth.uid();

  update public.stage_checklist_items set
    answer = p_answer,
    note = p_note,
    answered_by = case when p_answer = 'unanswered' then null else auth.uid() end,
    answered_email = case when p_answer = 'unanswered' then null else coalesce(v_email, '') end,
    answered_at = case when p_answer = 'unanswered' then null else now() end
  where id = p_item_id
  returning * into v_item;

  insert into public.stage_checklist_events (
    kind, job_id, room_id, job_name, room_name, stage, detail, actor_id, actor_email
  ) values (
    'answer', v_run.job_id, v_run.room_id, v_run.job_name, v_run.room_name, v_run.stage,
    jsonb_build_object('item_id', v_item.id, 'text', v_item.text, 'answer', v_item.answer, 'note', v_item.note),
    auth.uid(), coalesce(v_email, '')
  );

  return to_jsonb(v_item);
end;
$$;

create or replace function public.stage_checklist_review(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'admin only';
  end if;
  update public.stage_checklist_events
    set reviewed_at = now(), reviewed_by = coalesce((select email from public.profiles where id = auth.uid()), '')
  where id = p_event_id;
end;
$$;

create or replace function public.stage_checklist_jobs_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old jsonb;
  v_new jsonb;
  v_old_room jsonb;
  v_new_room jsonb;
  v_room_id text;
  v_old_state text;
  v_new_state text;
  v_run public.stage_checklist_runs;
  v_unanswered jsonb;
  v_reason text;
  v_forward boolean;
begin
  v_reason := nullif(current_setting('stage_checklist.override_reason', true), '');

  -- Removed rooms: close any open checklist as skipped.
  if tg_op = 'UPDATE' then
    for v_old_room in select value from jsonb_array_elements(coalesce(OLD.rooms, '[]'::jsonb))
    loop
      v_room_id := v_old_room->>'id';
      if not exists (
        select 1 from jsonb_array_elements(coalesce(NEW.rooms, '[]'::jsonb)) r
        where r.value->>'id' = v_room_id
      ) then
        update public.stage_checklist_runs
          set status = 'skipped', closed_at = now()
        where job_id = NEW.id and room_id = v_room_id and status = 'open';
        insert into public.stage_checklist_events (kind, job_id, room_id, job_name, room_name, stage)
        values ('skipped', NEW.id, v_room_id, NEW.name, v_old_room->>'name', v_old_room->>'state');
      end if;
    end loop;
  end if;

  for v_new_room in select value from jsonb_array_elements(coalesce(NEW.rooms, '[]'::jsonb))
  loop
    v_room_id := v_new_room->>'id';
    v_new_state := v_new_room->>'state';
    v_old_room := null;
    if tg_op = 'UPDATE' then
      select value into v_old_room
      from jsonb_array_elements(coalesce(OLD.rooms, '[]'::jsonb))
      where value->>'id' = v_room_id
      limit 1;
    end if;
    v_old_state := v_old_room->>'state';

    if v_old_state is not distinct from v_new_state then
      continue;
    end if;

    v_forward := public.stage_checklist_pipeline_index(v_new_state) > public.stage_checklist_pipeline_index(v_old_state)
      and v_old_state is not null
      and v_new_state <> 'Adjustment'
      and v_old_state <> 'Adjustment';

    if v_forward then
      select * into v_run
      from public.stage_checklist_runs
      where job_id = NEW.id and room_id = v_room_id and status = 'open'
      for update;
      if found then
        v_unanswered := public.stage_checklist_unanswered(v_run.id);
        if jsonb_array_length(v_unanswered) > 0 then
          if v_reason is null or not public.is_admin() then
            raise exception 'checklist incomplete'
              using errcode = 'P0001',
                    detail = jsonb_build_object(
                      'job_id', NEW.id, 'room_id', v_room_id, 'stage', v_old_state, 'unanswered', v_unanswered
                    )::text;
          end if;
          update public.stage_checklist_runs
            set status = 'overridden', closed_at = now()
          where id = v_run.id;
          insert into public.stage_checklist_events (
            kind, job_id, room_id, job_name, room_name, stage, to_stage, reason, detail, actor_id, actor_email
          ) values (
            'override', NEW.id, v_room_id, NEW.name, v_new_room->>'name', v_old_state, v_new_state, v_reason,
            jsonb_build_object('unchecked', v_unanswered),
            auth.uid(),
            coalesce((select email from public.profiles where id = auth.uid()), '')
          );
        else
          update public.stage_checklist_runs
            set status = 'completed', closed_at = now()
          where id = v_run.id;
          insert into public.stage_checklist_events (kind, job_id, room_id, job_name, room_name, stage, to_stage)
          values ('completed', NEW.id, v_room_id, NEW.name, v_new_room->>'name', v_old_state, v_new_state);
        end if;
      end if;
    elsif v_old_state is not null then
      update public.stage_checklist_runs
        set status = case when status = 'open' then 'skipped' else status end,
            closed_at = coalesce(closed_at, now())
      where job_id = NEW.id and room_id = v_room_id and status = 'open'
        and v_new_state <> 'Adjustment';
    end if;

    -- Entering a gated stage after launch creates a snapshot. Rooms that
    -- were already in the stage at launch never get a run until they leave
    -- and come back, because this branch only runs on a stage change.
    if v_new_state is not null then
      perform public.stage_checklist_open_run(NEW.id, NEW.name, v_room_id, v_new_room->>'name', v_new_state);
    end if;
  end loop;

  return NEW;
end;
$$;

drop trigger if exists stage_checklist_jobs_guard on public.jobs;
create trigger stage_checklist_jobs_guard
  before insert or update of rooms on public.jobs
  for each row execute function public.stage_checklist_jobs_guard();

create or replace function public.stage_checklist_override_move(
  p_job_id text,
  p_room_id text,
  p_to_state text,
  p_reason text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job public.jobs;
  v_rooms jsonb;
  v_room jsonb;
  v_next jsonb := '[]'::jsonb;
begin
  if not public.is_admin() then
    raise exception 'admin only';
  end if;
  if p_reason is null or btrim(p_reason) = '' then
    raise exception 'override reason required';
  end if;
  select * into v_job from public.jobs where id = p_job_id for update;
  if not found then
    raise exception 'job not found';
  end if;
  perform set_config('stage_checklist.override_reason', btrim(p_reason), true);
  for v_room in select value from jsonb_array_elements(coalesce(v_job.rooms, '[]'::jsonb))
  loop
    if v_room->>'id' = p_room_id then
      v_room := jsonb_set(v_room, '{state}', to_jsonb(p_to_state));
    end if;
    v_next := v_next || jsonb_build_array(v_room);
  end loop;
  update public.jobs set rooms = v_next, updated_at = now() where id = p_job_id;
  select rooms into v_rooms from public.jobs where id = p_job_id;
  return jsonb_build_object('ok', true, 'rooms', v_rooms);
end;
$$;

revoke all on function public.stage_checklist_require_token(text) from public, anon, authenticated;
revoke all on function public.stage_checklists_list(text) from public;
revoke all on function public.stage_checklist_replace(text, jsonb) from public;
grant execute on function public.stage_checklists_list(text) to anon, authenticated;
grant execute on function public.stage_checklist_replace(text, jsonb) to anon, authenticated;
grant execute on function public.stage_checklist_answer(uuid, text, text) to authenticated;
grant execute on function public.stage_checklist_review(uuid) to authenticated;
grant execute on function public.stage_checklist_override_move(text, text, text, text) to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'stage_checklist_runs'
  ) then
    alter publication supabase_realtime add table public.stage_checklist_runs;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'stage_checklist_items'
  ) then
    alter publication supabase_realtime add table public.stage_checklist_items;
  end if;
end $$;
