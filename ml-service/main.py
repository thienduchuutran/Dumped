"""Dumped ML service — FastAPI.

Scaffold only: no trained models yet. Provides a stable HTTP contract the
backend can call today (heuristic scoring, allow-all moderation, mock trends).
See docs/agents/ml-service.md.
"""

from fastapi import FastAPI

from routers import feed, moderation, trends

app = FastAPI(title="Dumped ML Service", version="0.1.0")

app.include_router(feed.router)
app.include_router(moderation.router)
app.include_router(trends.router)


@app.get("/health")
def health() -> dict:
    return {"ok": True, "service": "dumped-ml"}
