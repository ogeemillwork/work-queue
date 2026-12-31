-- All-bots kanban: cards posted by assistant bots, crew metadata, and
-- token-checked RPCs so bots can upsert/list without a service-role key.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.bot_cards (
  id uuid primary key default gen_random_uuid(),
  bot text not null,
  external_id text,
  title text not null,
  detail text,
  status text not null default 'todo'
    check (status in ('todo', 'working', 'needs_andrew', 'ready', 'shipped')),
  needs text,
  job text,
  link text,
  priority text default 'normal'
    check (priority in ('low', 'normal', 'high')),
  due date,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  shipped_at timestamptz,
  approved_at timestamptz,
  approved_note text
);

create unique index if not exists bot_cards_bot_external_id_uidx
  on public.bot_cards (bot, external_id)
  where external_id is not null;

create index if not exists bot_cards_status_idx on public.bot_cards (status);
create index if not exists bot_cards_bot_idx on public.bot_cards (bot);

create table if not exists public.bot_crew (
  bot text primary key,
  color text,
  emoji text,
  description text,
  sort int
);

create table if not exists public.bot_board_tokens (
  id serial primary key,
  token_hash text not null,
  label text,
  created_at timestamptz default now()
);

insert into public.bot_crew (bot, color, emoji, description, sort) values
  ('Work Queue', '#0071E3', '📋', 'Keeps the shop work queue current', 1),
  ('Shop Manager', '#FF9F0A', '🛠️', 'Runs day-to-day shop operations', 2),
  ('Ogee Project Manager', '#5856D6', '📁', 'Tracks jobs, clients, and schedules', 3),
  ('Ogee Estimating', '#34C759', '💵', 'Quotes, allowances, and bid follow-up', 4),
  ('Drafting Bot', '#AF52DE', '📐', 'Shop drawings and revisions', 5),
  ('Engineering Bot', '#FF2D55', '📏', 'Engineering, cut lists, and hardware', 6),
  ('Mozaik Bot', '#00C7BE', '🧩', 'Mozaik cabinets and assemblies', 7),
  ('NC Nest Bot', '#64D2FF', '🪚', 'CNC nesting and sheet yield', 8),
  ('Fantom 2136 Ops Assistant', '#FF6B00', '🏭', 'Fantom 2136 machine operations', 9),
  ('Koch Bot', '#8E8E93', '⚙️', 'Koch dowel and machining programs', 10),
  ('Server Bot', '#1D1D1F', '🖥️', 'Shop servers, backups, and uptime', 11),
  ('Marketing Bot', '#FF375F', '📣', 'Photos, posts, and client-facing copy', 12),
  ('Simon', '#30B0C7', '🤖', 'General shop assistant', 13),
  ('Spiritual Guidance', '#BF5AF2', '🕯️', 'Reflection and personal counsel', 14)
on conflict (bot) do update set
  color = excluded.color,
  emoji = excluded.emoji,
  description = excluded.description,
  sort = excluded.sort;

alter table public.bot_cards enable row level security;
alter table public.bot_crew enable row level security;
alter table public.bot_board_tokens enable row level security;

drop policy if exists "authenticated read bot cards" on public.bot_cards;
create policy "authenticated read bot cards" on public.bot_cards
  for select to authenticated
  using (true);

drop policy if exists "authenticated update bot cards" on public.bot_cards;
create policy "authenticated update bot cards" on public.bot_cards
  for update to authenticated
  using (true)
  with check (true);

drop policy if exists "authenticated read bot crew" on public.bot_crew;
create policy "authenticated read bot crew" on public.bot_crew
  for select to authenticated
  using (true);

drop policy if exists "authenticated update bot crew" on public.bot_crew;
create policy "authenticated update bot crew" on public.bot_crew
  for update to authenticated
  using (true)
  with check (true);

revoke all on public.bot_cards from anon, public;
revoke all on public.bot_crew from anon, public;
revoke all on public.bot_board_tokens from anon, public, authenticated;

grant select, update on public.bot_cards to authenticated;
grant select, update on public.bot_crew to authenticated;

create or replace function public.bot_board_require_token(p_token text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if p_token is null or btrim(p_token) = '' or not exists (
    select 1
    from public.bot_board_tokens t
    where t.token_hash is not null
      and extensions.crypt(p_token, t.token_hash) = t.token_hash
  ) then
    raise exception 'invalid token';
  end if;
end;
$$;

create or replace function public.bot_card_upsert(p_token text, p_card jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_id uuid;
  v_bot text;
  v_external text;
  v_title text;
  v_status text;
  v_priority text;
  v_row public.bot_cards;
begin
  perform public.bot_board_require_token(p_token);

  if p_card is null or jsonb_typeof(p_card) <> 'object' then
    raise exception 'card must be an object';
  end if;

  begin
    v_id := nullif(btrim(coalesce(p_card->>'id', '')), '')::uuid;
  exception when invalid_text_representation then
    raise exception 'invalid id';
  end;

  v_bot := nullif(btrim(coalesce(p_card->>'bot', '')), '');
  v_external := nullif(btrim(coalesce(p_card->>'external_id', '')), '');
  v_title := nullif(btrim(coalesce(p_card->>'title', '')), '');

  if v_id is not null then
    select * into v_row from public.bot_cards where id = v_id;
    if not found then
      raise exception 'card not found';
    end if;
  elsif v_bot is not null and v_external is not null then
    select * into v_row
    from public.bot_cards
    where bot = v_bot and external_id = v_external;
  end if;

  if v_row.id is null then
    if v_bot is null or v_title is null then
      raise exception 'title and bot are required';
    end if;
    v_status := coalesce(nullif(btrim(coalesce(p_card->>'status', '')), ''), 'todo');
    v_priority := coalesce(nullif(btrim(coalesce(p_card->>'priority', '')), ''), 'normal');
    if v_status not in ('todo', 'working', 'needs_andrew', 'ready', 'shipped') then
      raise exception 'invalid status';
    end if;
    if v_priority not in ('low', 'normal', 'high') then
      raise exception 'invalid priority';
    end if;

    insert into public.bot_cards (
      bot, external_id, title, detail, status, needs, job, link, priority, due,
      shipped_at, approved_at, approved_note
    ) values (
      v_bot,
      v_external,
      v_title,
      p_card->>'detail',
      v_status,
      p_card->>'needs',
      nullif(btrim(coalesce(p_card->>'job', '')), ''),
      nullif(btrim(coalesce(p_card->>'link', '')), ''),
      v_priority,
      nullif(btrim(coalesce(p_card->>'due', '')), '')::date,
      case when v_status = 'shipped' then now() else null end,
      case when p_card ? 'approved_at' then nullif(p_card->>'approved_at', '')::timestamptz else null end,
      case when p_card ? 'approved_note' then p_card->>'approved_note' else null end
    )
    returning * into v_row;
  else
    if p_card ? 'bot' and v_bot is null then
      raise exception 'bot cannot be empty';
    end if;
    if p_card ? 'title' and v_title is null then
      raise exception 'title cannot be empty';
    end if;
    if p_card ? 'status' then
      v_status := btrim(coalesce(p_card->>'status', ''));
      if v_status not in ('todo', 'working', 'needs_andrew', 'ready', 'shipped') then
        raise exception 'invalid status';
      end if;
    end if;
    if p_card ? 'priority' then
      v_priority := btrim(coalesce(p_card->>'priority', ''));
      if v_priority not in ('low', 'normal', 'high') then
        raise exception 'invalid priority';
      end if;
    end if;

    update public.bot_cards set
      bot = case when p_card ? 'bot' then v_bot else bot end,
      external_id = case when p_card ? 'external_id' then v_external else external_id end,
      title = case when p_card ? 'title' then v_title else title end,
      detail = case when p_card ? 'detail' then p_card->>'detail' else detail end,
      status = case when p_card ? 'status' then v_status else status end,
      needs = case when p_card ? 'needs' then p_card->>'needs' else needs end,
      job = case when p_card ? 'job' then nullif(btrim(coalesce(p_card->>'job', '')), '') else job end,
      link = case when p_card ? 'link' then nullif(btrim(coalesce(p_card->>'link', '')), '') else link end,
      priority = case when p_card ? 'priority' then v_priority else priority end,
      due = case when p_card ? 'due' then nullif(btrim(coalesce(p_card->>'due', '')), '')::date else due end,
      approved_at = case
        when p_card ? 'approved_at' then nullif(p_card->>'approved_at', '')::timestamptz
        else approved_at
      end,
      approved_note = case when p_card ? 'approved_note' then p_card->>'approved_note' else approved_note end,
      shipped_at = case
        when p_card ? 'status' and v_status = 'shipped' then coalesce(shipped_at, now())
        else shipped_at
      end,
      updated_at = now()
    where id = v_row.id
    returning * into v_row;
  end if;

  return to_jsonb(v_row);
end;
$$;

create or replace function public.bot_cards_list(
  p_token text,
  p_bot text default null,
  p_status text default null
)
returns setof public.bot_cards
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  perform public.bot_board_require_token(p_token);

  if p_status is not null and btrim(p_status) <> ''
     and p_status not in ('todo', 'working', 'needs_andrew', 'ready', 'shipped') then
    raise exception 'invalid status';
  end if;

  return query
    select c.*
    from public.bot_cards c
    where (p_bot is null or btrim(p_bot) = '' or c.bot = p_bot)
      and (p_status is null or btrim(p_status) = '' or c.status = p_status)
    order by c.updated_at desc;
end;
$$;

revoke all on function public.bot_board_require_token(text) from public, anon, authenticated;
revoke all on function public.bot_card_upsert(text, jsonb) from public;
revoke all on function public.bot_cards_list(text, text, text) from public;

grant execute on function public.bot_card_upsert(text, jsonb) to anon, authenticated;
grant execute on function public.bot_cards_list(text, text, text) to anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'bot_cards'
  ) then
    alter publication supabase_realtime add table public.bot_cards;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'bot_crew'
  ) then
    alter publication supabase_realtime add table public.bot_crew;
  end if;
end $$;
