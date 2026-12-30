-- v3 job folder: customer approval links and activity live on the job.
-- Release gates and phase bars stay on the existing rooms jsonb.

alter table public.jobs add column if not exists approvals jsonb not null default '[]';
alter table public.jobs add column if not exists activity jsonb not null default '[]';
