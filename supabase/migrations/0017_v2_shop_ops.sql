-- v2 shop ops: structured job-level blockers. Stage aging, room blockers,
-- and pick lists live on the existing rooms / subtasks jsonb, so older
-- rows keep loading even before this migration runs.

alter table public.jobs add column if not exists blocker jsonb;
alter table public.jobs add column if not exists blocker_history jsonb not null default '[]';
