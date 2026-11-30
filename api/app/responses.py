"""OpenAPI response descriptions the routers share."""

from typing import Any

from app.models import ErrorMessage

UNAUTHORIZED: dict[int | str, dict[str, Any]] = {
    401: {"model": ErrorMessage, "description": "The bearer token is missing, expired, or invalid."}
}
ACCOUNT_ONLY: dict[int | str, dict[str, Any]] = {
    403: {"model": ErrorMessage, "description": "The bearer token is an access token, which can't use Account routes."}
}
TOO_MANY_REQUESTS: dict[int | str, dict[str, Any]] = {
    429: {
        "model": ErrorMessage,
        "description": "Over a rate limit (see Rate limits, above). Wait as long as `Retry-After` says.",
        "headers": {
            "Retry-After": {
                "description": "Seconds until the minute ends and the count starts again.",
                "schema": {"type": "integer"},
            }
        },
    }
}
APPLICATION_NOT_FOUND: dict[int | str, dict[str, Any]] = {
    404: {"model": ErrorMessage, "description": "No application with this id belongs to the job seeker."}
}
POSTING_NOT_FOUND: dict[int | str, dict[str, Any]] = {
    404: {"model": ErrorMessage, "description": "No posting with this id belongs to the job seeker."}
}
INTERVIEW_NOT_FOUND: dict[int | str, dict[str, Any]] = {
    404: {
        "model": ErrorMessage,
        "description": "The application isn't the job seeker's, or has no interview with this id.",
    }
}
