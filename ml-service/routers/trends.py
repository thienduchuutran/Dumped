"""GET /trends?campus_id= — trending categories for a campus.

Contract:
  response: { "campus_id": str, "trending": [ { "category", "score" } ] }
Currently returns a static/mocked ranking. Later: aggregate the `events` table
(reactions/claims/views per category over a recent window) per campus.
"""

from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter(tags=["trends"])

# Mock ordering until we read from the events store.
_MOCK_TRENDS = [
    {"category": "furniture", "score": 0.92},
    {"category": "textbooks", "score": 0.81},
    {"category": "dorm", "score": 0.74},
    {"category": "electronics", "score": 0.66},
    {"category": "clothing", "score": 0.51},
    {"category": "other", "score": 0.40},
]


class TrendItem(BaseModel):
    category: str
    score: float


class TrendsResponse(BaseModel):
    campus_id: str
    trending: list[TrendItem]


@router.get("/trends", response_model=TrendsResponse)
def trends(campus_id: str) -> TrendsResponse:
    return TrendsResponse(
        campus_id=campus_id,
        trending=[TrendItem(**t) for t in _MOCK_TRENDS],
    )
