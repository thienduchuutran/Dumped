"""POST /moderate — image safety check.

Contract:
  request:  { "r2_key": "listings/<uuid>/<file>.jpg" }
  response: { "safe": bool, "flags": [str] }
Currently allow-all (see models/moderator.py).
"""

from fastapi import APIRouter
from pydantic import BaseModel

from models.moderator import moderator

router = APIRouter(tags=["moderation"])


class ModerateRequest(BaseModel):
    r2_key: str


class ModerateResponse(BaseModel):
    safe: bool
    flags: list[str]


@router.post("/moderate", response_model=ModerateResponse)
def moderate(req: ModerateRequest) -> ModerateResponse:
    result = moderator.moderate(req.r2_key)
    return ModerateResponse(**result)
