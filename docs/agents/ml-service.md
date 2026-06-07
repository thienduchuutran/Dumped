# docs/agents/ml-service.md

Read before touching feed ranking, `chaos_score`, moderation, trends, or
anything in `/ml-service`. Parent: [`AGENTS.md`](../../AGENTS.md).

## Status: scaffold only

No trained models yet. The service exists so the backend has a stable contract
to call, and so the feed produces sensible ordering today via heuristics. When
real models arrive, only the internals of `models/*` change — the HTTP contract
below must stay stable.

## Layout

```
ml-service/
├── main.py              # FastAPI app, mounts routers, /health
├── routers/
│   ├── feed.py          # POST /score
│   ├── moderation.py    # POST /moderate
│   └── trends.py        # GET /trends?campus_id=
├── models/
│   ├── ranker.py        # placeholder LightGBM ranker (heuristic for now)
│   └── moderator.py     # placeholder image classifier (allow-all for now)
└── requirements.txt
```

## Contract (the backend depends on this — don't break it)

### `POST /score`
Request:
```json
{ "listings": [
  { "id": "uuid", "reaction_count": 12, "share_count": 3, "claim_count": 2,
    "view_count": 140, "age_hours": 5.0, "is_drop_zone": true }
] }
```
Response:
```json
{ "scores": [ { "id": "uuid", "chaos_score": 7.8 } ] }
```
Current heuristic (in `models/ranker.py`):
`chaos_score = reaction_count*0.4 + share_count*0.3 + claim_count*0.3`
(plus a Drop Zone bump + light age decay — keep these tweakable in one place).

### `POST /moderate`
Request: `{ "r2_key": "listings/<uuid>/<file>.jpg" }`
Response: `{ "safe": true, "flags": [] }`
Currently allow-all. The moderator does not fetch the image yet.

### `GET /trends?campus_id=<uuid>`
Response: `{ "campus_id": "...", "trending": [ { "category": "furniture", "score": 0.9 } ] }`
Currently returns static/mocked categories.

## How the backend uses it

`backend/src/services/feedRanker.js` calls `POST /score` with a short timeout.
**If ML is unreachable or slow, it falls back to recency ordering** and the feed
still works. ML is an enhancement, never a hard dependency of the feed. Don't
introduce a code path where a failed `/score` call can 500 the feed.

`chaos_score` is persisted on `listings` so the feed can sort in SQL without a
synchronous ML hop on every page load; the score is refreshed asynchronously.

## When you change the contract (workflow step 8)

Bump nothing silently — update the request/response shapes here **and** the
caller in `feedRanker.js` in the same change. A contract drift between the two
is exactly the kind of bug `known-quirks.md` exists to prevent.
