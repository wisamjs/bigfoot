"""The OpenAPI schema documents every route, and /docs is served only when API_DOCS is on."""

from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

from app import rate_limits
from app.main import create_app
from app.settings import Settings, get_settings

DOC_PATHS = ("/docs", "/redoc", "/openapi.json")


def operations(schema):
    for path, methods in schema["paths"].items():
        for method, operation in methods.items():
            yield f"{method.upper()} {path}", operation


# Enough to build the app and read its schema; nothing connects until a request starts its pool.
OFFLINE = Settings(database_url="postgresql://unused", api_secret="unused", db_schema="public")


@pytest.fixture(scope="module")
def schema():
    return create_app(OFFLINE).openapi()


def test_every_operation_has_a_summary_description_and_tag(schema):
    for name, operation in operations(schema):
        assert operation.get("summary"), name
        assert operation.get("description"), name
        assert operation.get("tags") in (
            ["Account"],
            ["Access tokens"],
            ["Share links"],
            ["Journey"],
            ["Postings"],
            ["Applications"],
            ["Interviews"],
            ["Health"],
        ), name


# A viewer opens a share link with its id and passcode alone (docs/adr/0008).
NO_TOKEN = {"GET /health", "GET /share-links/{share_link_id}", "POST /share-links/{share_link_id}/viewer-token"}


def test_every_operation_but_health_and_opening_a_share_link_needs_a_token_and_documents_401(schema):
    for name, operation in operations(schema):
        if name in NO_TOKEN:
            assert "security" not in operation, name
            continue
        assert "401" in operation["responses"], name
        if operation["tags"] == ["Journey"]:
            # Only a viewer token reads a journey; a job seeker's tokens can't.
            assert operation["security"] == [{"ViewerToken": []}], name
            continue
        if operation["tags"] in (["Account"], ["Access tokens"], ["Share links"]):
            # A script can't reach the account: web tokens only, and an access token gets 403.
            assert operation["security"] == [{"WebToken": []}], name
            assert "403" in operation["responses"], name
        else:
            assert operation["security"] == [{"AccessToken": []}, {"WebToken": []}], name
            assert "403" not in operation["responses"], name


def test_every_operation_a_job_seeker_signs_documents_its_rate_limit(schema):
    # A viewer's routes and /health are limited per IP address at Vercel's firewall (BIG-19), not here.
    for name, operation in operations(schema):
        if name == "GET /health" or operation["tags"] == ["Journey"]:
            assert "429" not in operation["responses"], name
            continue
        assert "Retry-After" in operation["responses"]["429"]["headers"], name


def test_the_description_lists_every_rate_limit(schema):
    description = schema["info"]["description"]
    assert "## Rate limits" in description
    for limit in rate_limits.LIMITS:
        assert f"| {limit.applies_to} | {limit.per_minute} |" in description


def test_routes_with_an_id_document_404(schema):
    for name, operation in operations(schema):
        if "{application_id}" in name or "{posting_id}" in name or "{share_link_id}" in name:
            assert "404" in operation["responses"], name


def test_bodies_document_every_field(schema):
    models = schema["components"]["schemas"]
    documented = (
        "ApplicationCreate",
        "ApplicationFromLink",
        "PostingFromLink",
        "PostingCreate",
        "PostingPatch",
        "MarkApplied",
        "Posting",
        "PostingProblem",
        "ApplicationPatch",
        "Application",
        "InterviewCreate",
        "InterviewPatch",
        "AccessTokenCreate",
        "AccessToken",
        "NewAccessToken",
        "ShareLinkStatus",
        "ViewerToken",
        "Journey",
        "JourneyApplication",
        "JourneyInterview",
    )
    for model in (*documented, "Interview"):
        for field, spec in models[model]["properties"].items():
            if field not in ("id", "created_at", "updated_at"):
                assert spec.get("description"), f"{model}.{field}"


def test_every_bearer_scheme_drives_the_authorize_dialog(schema):
    schemes = schema["components"]["securitySchemes"]
    assert set(schemes) == {"AccessToken", "WebToken", "ViewerToken"}
    for scheme in schemes.values():
        assert scheme["type"] == "http"
        assert scheme["scheme"] == "bearer"
        assert scheme["description"]


def test_the_description_explains_both_ways_to_authenticate(schema):
    description = schema["info"]["description"]
    assert "Access token" in description
    assert "Web token" in description


def test_only_creating_a_token_returns_its_secret(schema):
    models = schema["components"]["schemas"]
    assert "token" in models["NewAccessToken"]["properties"]
    assert "token" not in models["AccessToken"]["properties"]
    assert "token_hash" not in str(models)


@pytest.mark.usefixtures("fresh_schema")
@pytest.mark.parametrize("enabled", [False, True])
def test_docs_are_served_only_when_enabled(settings, enabled):
    with TestClient(create_app(replace(settings, api_docs=enabled))) as client:
        for path in DOC_PATHS:
            assert client.get(path).status_code == (200 if enabled else 404), path


@pytest.mark.usefixtures("fresh_schema")
def test_a_token_from_the_authorize_dialog_works(settings, token):
    # Swagger UI sends `Authorization: Bearer <token>`, as the token fixture does.
    with TestClient(create_app(replace(settings, api_docs=True))) as client:
        assert client.get("/applications", headers=token()).status_code == 200
        assert client.get("/applications", headers={"Authorization": "Basic abc"}).status_code == 401


@pytest.mark.parametrize(("value", "enabled"), [(None, False), ("", False), ("false", False), ("true", True)])
def test_api_docs_setting(monkeypatch, value, enabled):
    monkeypatch.setenv("DATABASE_URL", "postgresql://unused")
    monkeypatch.setenv("API_SECRET", "unused")
    if value is None:
        monkeypatch.delenv("API_DOCS", raising=False)
    else:
        monkeypatch.setenv("API_DOCS", value)
    assert get_settings().api_docs is enabled
