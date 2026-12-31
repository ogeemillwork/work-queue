# Stage Checklists API

Shop Manager Bot reads and replaces checklist templates through `/api/checklists`.
These routes use the same bearer-token pattern as `/api/bot-cards`. The token is
checked against `bot_board_tokens`. They do not use a Work Queue sign-in session
and do not need `SUPABASE_SERVICE_ROLE_KEY`.

Apply `supabase/migrations/0020_stage_checklists.sql` first. Templates ship
**empty**. A stage with no items never blocks a room move.

```
Authorization: Bearer <token>
```

## Checklist keys and stages

| Key | Stage |
| --- | --- |
| `cut` | `Cut` |
| `assembly` | `Assembly` |
| `finish` | `Finish` |
| `leaving_shop` | `Check Staging` |
| `delivery` | `Shipping` |
| `install` | `Installation` |

The bot cannot change a key's stage mapping.

## GET /api/checklists

```bash
curl -sS "$BASE/api/checklists" \
  -H "Authorization: Bearer $BOT_BOARD_TOKEN"
```

```json
{
  "checklists": [
    {
      "key": "cut",
      "name": "Cut",
      "stage": "Cut",
      "items": [],
      "version": 1,
      "active": true
    }
  ]
}
```

## PUT /api/checklists

Replace one stage's items. Send `items: []` to clear a template. Reusing the
same payload does not bump the version. A changed payload increments `version`.

```json
{
  "key": "cut",
  "name": "Cut",
  "expected_version": 1,
  "items": [
    { "id": "cut-1", "text": "Item text from Shop Manager Bot", "sort": 1 }
  ]
}
```

```bash
curl -sS -X PUT "$BASE/api/checklists" \
  -H "Authorization: Bearer $BOT_BOARD_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "key": "cut",
    "expected_version": 1,
    "items": [
      { "id": "cut-1", "text": "Item text from Shop Manager Bot", "sort": 1 }
    ]
  }'
```

`expected_version` is optional. If it is present and stale, the API returns 409
and changes nothing.

## Errors

| Status | Meaning |
| --- | --- |
| 401 | Missing or invalid token |
| 400 | Unknown key, invalid items, or a bot attempt to remap a stage |
| 409 | Stale `expected_version` |
| 503 | Database or checklist migration is not available |
