# OGEE Millwork PMA

TypeScript webapp version of the OGEE Millwork project manager — a kanban-style
work queue for shop jobs. Built with Next.js 14 (App Router), React 18, and
Tailwind CSS.

The original vanilla HTML/CSS/JS version lives in [`ogee-pma-local/`](ogee-pma-local)
as prior art; this app is a faithful port with the same look and behavior.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

Without Supabase env vars the board runs in local preview mode with bundled
shop jobs, including stalled rooms, structured blockers, and pick lists.

## Features

- 10 bundled preview jobs, including Frances Howell and 3015 Pacific
- Add/edit/delete jobs
- Move jobs between workflow columns (Queued / In Progress / Blocked / Install / Complete)
- Search + priority/job/employee filters (employee filtering includes subtask assignments)
- Priority colors
- Details / Rooms / Pick list / Subtasks / Links
- START / BLOCKED / COMPLETE workflow buttons
- Material readiness, synced from room pick lists when a job has one
- Subtask employee, due date, and completion tracking
- Editable employee list (Employees button; shared via the database)
- Dropbox Job Folder field
- ChatGPT Job Handoff field
- Management / Shop TV modes
- Stage aging badges, stalled-room highlights, and a bottleneck overview
- Structured blocker reasons (category, note, age, resolution)
- Shop-wide Missing Parts purchasing list (copy / CSV / print)
- QR room travelers and a one-tap shop-floor station view
- Local browser persistence

## Accounts

Sign-in is Supabase Auth (email + password). Anyone can sign up, but new
accounts start unapproved and see an "awaiting approval" screen; an admin
approves them from the Approvals dialog in the top bar. Row Level Security
limits the `jobs` table to approved accounts. The admin email is auto-approved
on sign-up (see `supabase/migrations/0002_auth_profiles.sql`).

## Storage

With `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` set, the board is shared: jobs live
in a Supabase Postgres `jobs` table (schema in `supabase/migrations/`) accessed
through the API routes in `app/api/jobs`.

Without those env vars the app falls back to the original local-only behavior:
changes are saved in browser `localStorage` under `ogee-pma-v11-local`.

Run `supabase/migrations/0017_v2_shop_ops.sql` on the shared database so
job-level blockers persist. Rooms already store stage history, room blockers,
and pick lists in the existing `rooms` jsonb column. If the new columns are
not migrated yet, `/api/jobs` still saves the rest of the job.

## Bot Board API

Assistant bots post kanban cards to `POST /api/bot-cards` and read them with
`GET /api/bot-cards`. Auth is `Authorization: Bearer <token>` against hashes in
`bot_board_tokens`. Apply `supabase/migrations/0019_bot_board.sql` first.
Details and curl examples are in [`docs/BOT_BOARD_API.md`](docs/BOT_BOARD_API.md).

## Grok Bot API

`GET` and `PATCH` `/api/bot/tasks` are authenticated with `WORKQUEUE_API_KEY`
(`Authorization: Bearer <key>` or `x-api-key: <key>`). When the database is
configured, the route uses `SUPABASE_SERVICE_ROLE_KEY`.

| Variable | Purpose |
| --- | --- |
| `WORKQUEUE_API_KEY` | Shared secret for the bot API |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side Supabase access for bot reads/writes |
| `WEBHOOK_URL` | Optional outbound webhook; omitted = no-op |
| `WEBHOOK_SECRET` | Optional `X-Webhook-Secret` header on webhook POSTs |

The webhook fires alongside assignment emails when a job, room, or subtask
enters Blocked, a room changes pipeline stage, or a job completes.

### Example requests

```bash
# List active jobs, rooms, open subtasks, blockers, and stalled rooms
curl -sS "$BASE/api/bot/tasks" \
  -H "Authorization: Bearer $WORKQUEUE_API_KEY"

# Only stalled rooms
curl -sS "$BASE/api/bot/tasks?stalled=1" \
  -H "x-api-key: $WORKQUEUE_API_KEY"

# Check off a subtask
curl -sS -X PATCH "$BASE/api/bot/tasks" \
  -H "Authorization: Bearer $WORKQUEUE_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"action":"check_subtask","jobId":"156-liberty","subtaskId":"156-liberty-t1","done":true}'

# Advance a room (applies state templates and records stage history)
curl -sS -X PATCH "$BASE/api/bot/tasks" \
  -H "Authorization: Bearer $WORKQUEUE_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"action":"advance_room","jobId":"156-liberty","roomId":"156-kitchen"}'

# Update a pick-list item
curl -sS -X PATCH "$BASE/api/bot/tasks" \
  -H "Authorization: Bearer $WORKQUEUE_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"action":"update_pick_item","jobId":"156-liberty","roomId":"156-kitchen","itemId":"156-k-hinge","pickStatus":"Received"}'

# Log a blocker
curl -sS -X PATCH "$BASE/api/bot/tasks" \
  -H "Authorization: Bearer $WORKQUEUE_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"action":"log_blocker","jobId":"20-conifer","roomId":"20-garage","target":"room","category":"Site Not Ready","note":"Waiting on stone"}'

# Resolve a blocker
curl -sS -X PATCH "$BASE/api/bot/tasks" \
  -H "Authorization: Bearer $WORKQUEUE_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"action":"resolve_blocker","jobId":"20-conifer","subtaskId":"20-conifer-t3","target":"subtask"}'

# Append a job note
curl -sS -X PATCH "$BASE/api/bot/tasks" \
  -H "Authorization: Bearer $WORKQUEUE_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"action":"append_note","jobId":"frances-howell","note":"Called client for final dimensions"}'
```

PATCH actions: `check_subtask`, `update_subtask`, `advance_room`,
`update_pick_item`, `set_materials`, `log_blocker`, `resolve_blocker`,
`append_note`. Updates are merged into the current job; they do not replace
the whole row from the client.

## Structure

- `app/` — Next.js App Router shell (`layout.tsx`, `page.tsx`, `globals.css`)
- `app/station/` — shop-floor station view for a room
- `app/traveler/` — printable QR room traveler
- `app/api/bot/tasks` — Grok Bot automation API
- `components/` — `Board`, `JobCard`, `JobDialog`, Shop TV, station, pick lists
- `lib/` — types, bundled preview data, localStorage persistence, aging, blockers, materials
