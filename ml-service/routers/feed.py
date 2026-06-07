"""POST /score — chaos-score a batch of listings.

Contract (don't break without updating the backend caller, services/feedRanker.js):
  request:  { "listings": [ { "id", "reaction_count", "share_count",
                              "claim_count", "view_count", "age_hours",
                              "is_drop_zone" } ] }
  response: { "scores": [ { "id", "chaos_score" } ] }
"""

from fastapi import APIRouter
from pydantic import BaseModel, Field

from models.ranker import ListingFeatures, ranker

router = APIRouter(tags=["feed"])


class ListingIn(BaseModel):
    id: str
    reaction_count: int = 0
    share_count: int = 0
    claim_count: int = 0
    view_count: int = 0
    age_hours: float = 0.0
    is_drop_zone: bool = False


class ScoreRequest(BaseModel):
    listings: list[ListingIn] = Field(default_factory=list)


class ScoreOut(BaseModel):
    id: str
    chaos_score: float


class ScoreResponse(BaseModel):
    scores: list[ScoreOut]


@router.post("/score", response_model=ScoreResponse)
def score(req: ScoreRequest) -> ScoreResponse:
    feats = [ListingFeatures(**item.model_dump()) for item in req.listings]
    scored = ranker.score_many(feats)
    return ScoreResponse(scores=[ScoreOut(id=i, chaos_score=s) for i, s in scored.items()])
