"""Image moderation.

Placeholder for an image-safety classifier. Currently allow-all and does NOT
fetch the image — it only echoes a safe verdict so the upload flow works.
When the real model lands, fetch the object by r2_key and run the classifier;
keep the response shape (`{safe, flags}`) stable (docs/agents/ml-service.md).
"""


class ImageModerator:
    def moderate(self, r2_key: str) -> dict:
        # TODO: fetch ${R2_PUBLIC_URL}/${r2_key}, run classifier, populate flags.
        return {"safe": True, "flags": []}


moderator = ImageModerator()
