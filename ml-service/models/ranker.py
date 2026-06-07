"""Chaos-score ranker.

Placeholder for a LightGBM learning-to-rank model. Until it's trained we use a
transparent heuristic so the feed produces sensible ordering today. When the
real model arrives, only `ChaosRanker.score_one` changes — the HTTP contract in
routers/feed.py stays the same (see docs/agents/ml-service.md).
"""

from dataclasses import dataclass


@dataclass
class ListingFeatures:
    id: str
    reaction_count: int = 0
    share_count: int = 0
    claim_count: int = 0
    view_count: int = 0
    age_hours: float = 0.0
    is_drop_zone: bool = False


class ChaosRanker:
    """Heuristic stand-in for the trained ranker.

    Keep the weights here in one place so they stay tweakable and mirror the
    backend's local fallback (services/feedRanker.js:localChaosScore).
    """

    REACTION_W = 0.4
    SHARE_W = 0.3
    CLAIM_W = 0.3
    DROP_ZONE_BUMP = 1.5
    AGE_DECAY_HOURS = 168.0  # ~1 week

    def score_one(self, f: ListingFeatures) -> float:
        base = (
            f.reaction_count * self.REACTION_W
            + f.share_count * self.SHARE_W
            + f.claim_count * self.CLAIM_W
        )
        bump = self.DROP_ZONE_BUMP if f.is_drop_zone else 0.0
        decay = max(0.0, 1.0 - (f.age_hours / self.AGE_DECAY_HOURS))
        return round((base + bump) * (0.5 + 0.5 * decay), 4)

    def score_many(self, items: list[ListingFeatures]) -> dict[str, float]:
        return {f.id: self.score_one(f) for f in items}


# Module-level singleton (cheap; swap for a loaded model artifact later).
ranker = ChaosRanker()
