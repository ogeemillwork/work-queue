# Bot Board API

Bots post and read kanban cards through `/api/bot-cards`. These routes are
token-authenticated. They do not use a Work Queue sign-in session, and they
do not need `SUPABASE_SERVICE_ROLE_KEY`.

Apply `supabase/migrations/0019_bot_board.sql` first, then store a token hash:

```sql
insert into public.bot_board_tokens (token_hash, label)
values (extensions.crypt('replace-with-a-long-secret', extensions.gen_salt('bf')), 'ogee bots');
```

Send the raw token on every request:

```
Authorization: Bearer <token>
```

## Card JSON

```json
{
  "id": "optional uuid — update this row when present",
  "bot": "Shop Manager",
  "external_id": "SM-12",
  "title": "Draft email to Chris about install window",
  "detail": "Chris asked for a two-day install window next week.",
  "status": "needs_andrew",
  "needs": "Approve draft email to Chris",
  "job": "156 Liberty Street",
  "link": "https://example.com/draft",
  "priority": "high",
  "due": "2027-01-06"
}
```

| Field | Notes |
| --- | --- |
| `bot` | Required on create. Bot name, e.g. `Shop Manager`. |
| `title` | Required on create. |
| `external_id` | The bot's own task key. `(bot, external_id)` upserts when `id` is omitted. |
| `status` | `todo`, `working`, `needs_andrew`, `ready`, `shipped`. Default `todo`. |
| `needs` | What Andrew must do. Shown on Needs Andrew cards. |
| `job` | Optional Work Queue job name. |
| `link` | Optional URL. |
| `priority` | `low`, `normal`, `high`. Default `normal`. |
| `due` | Optional date, `YYYY-MM-DD`. |
| `detail` | Longer body text. |

On update, send only the fields that should change. The board sets
`updated_at`, and sets `shipped_at` when status becomes `shipped`.

Andrew's UI writes `approved_at` and `approved_note` when he approves,
ships, or sends a card back. Bots should read those fields back.

## Create a card

```bash
curl -sS "$BASE/api/bot-cards" \
  -H "Authorization: Bearer $BOT_BOARD_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "bot": "Shop Manager",
    "external_id": "SM-12",
    "title": "Draft email to Chris about install window",
    "detail": "Chris asked for a two-day install window next week.",
    "status": "todo",
    "job": "156 Liberty Street",
    "priority": "high"
  }'
```

Batch:

```bash
curl -sS "$BASE/api/bot-cards" \
  -H "Authorization: Bearer $BOT_BOARD_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "cards": [ { "bot": "Shop Manager", "external_id": "SM-12", "title": "Draft email to Chris" } ] }'
```

## Update by external_id

Post the same `bot` + `external_id` again. Only include fields to change:

```bash
curl -sS "$BASE/api/bot-cards" \
  -H "Authorization: Bearer $BOT_BOARD_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "bot": "Shop Manager",
    "external_id": "SM-12",
    "detail": "Draft revised with the Friday install option."
  }'
```

## Move to Needs Andrew

```bash
curl -sS "$BASE/api/bot-cards" \
  -H "Authorization: Bearer $BOT_BOARD_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "bot": "Shop Manager",
    "external_id": "SM-12",
    "status": "needs_andrew",
    "needs": "Approve draft email to Chris"
  }'
```

## Read back approvals

```bash
curl -sS "$BASE/api/bot-cards?bot=Shop%20Manager&status=needs_andrew" \
  -H "Authorization: Bearer $BOT_BOARD_TOKEN"
```

Omit `bot` or `status` to list more cards. After Andrew acts, look for
`approved_at`, `approved_note`, and the new `status` (`working` after
Approve or Send back, `shipped` after Approve & ship).

## Errors

| Status | Meaning |
| --- | --- |
| 401 | Missing or invalid token |
| 400 | Validation error (`title and bot required`, `invalid status`, …) |
| 503 | Database is not configured |
