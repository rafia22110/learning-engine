"""Perplexity Orchestrator API client helpers (OpenAI-compatible format).

Uses `https://api.perplexity.ai/orchestrator/v1` with the standard `openai` SDK
and `httpx` (never the Perplexity SDK). Queries `GET /orchestrator/v1/models`
using the active API key so model slugs are always drawn from that key's
tier-aware catalog and never invented.
"""

from __future__ import annotations

import asyncio
import os
import re
from typing import Any, Optional

import httpx
from openai import APIStatusError, AsyncOpenAI, OpenAI

PERPLEXITY_ORCHESTRATOR_BASE_URL = "https://api.perplexity.ai/orchestrator/v1"

# Heuristic filter to skip obvious non-text (image/video/audio/embedding) catalog entries
_NON_TEXT_MODEL_RE = re.compile(
    r"(?:image|video|veo|sora|imagen|flux|dall-e|whisper|tts|audio|embed)",
    re.IGNORECASE,
)

# Preferred fast frontier text-generation model families (only chosen if present in the key's catalog)
_PREFERRED_PREFIXES = (
    "google/gemini",
    "anthropic/claude",
    "openai/gpt",
    "perplexity/",
)


class OrchestratorAPIError(RuntimeError):
    """Structured error for Perplexity Orchestrator HTTP failures (400/401/402/403/404/429)."""

    def __init__(
        self,
        status_code: int,
        message: str,
        error_code: Optional[str] = None,
        retry_after: Optional[float] = None,
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.error_code = error_code
        self.retry_after = retry_after


def parse_retry_after(header_val: Optional[str]) -> Optional[float]:
    if not header_val:
        return None
    try:
        secs = float(header_val.strip())
        return max(0.5, min(secs, 60.0))
    except ValueError:
        return None


def classify_orchestrator_error(exc: APIStatusError) -> OrchestratorAPIError:
    """Translate OpenAI SDK status errors from Perplexity Orchestrator into actionable errors."""
    status = getattr(exc, "status_code", 500)
    retry_after = None
    if getattr(exc, "response", None) is not None:
        retry_after = parse_retry_after(exc.response.headers.get("retry-after"))

    err_code: Optional[str] = None
    body = getattr(exc, "body", None)
    if isinstance(body, dict):
        err_obj = body.get("error")
        if isinstance(err_obj, dict) and isinstance(err_obj.get("code"), str):
            err_code = err_obj["code"]

    if status == 401:
        msg = "Perplexity Orchestrator authentication failed (401). Check PERPLEXITY_API_KEY."
    elif status == 402:
        msg = "Selected model is excluded for this organization's usage tier (402). Query GET /orchestrator/v1/models."
    elif status == 403:
        msg = "API key is not allowed to access this model (non-ZDR or organization policy restriction, 403)."
    elif status == 404:
        msg = "Unlisted model slug (404). Pick a creator/model-name slug returned by GET /orchestrator/v1/models."
    elif status == 400 and err_code == "model_not_supported":
        msg = "Model does not support Chat Completions text generation (400: model_not_supported)."
    elif status == 429:
        wait_note = f" Retry after {retry_after:.1f}s." if retry_after else ""
        msg = f"Rate limit or temporary model overload (429).{wait_note}"
    else:
        msg = f"Perplexity Orchestrator error (HTTP {status}): {exc.message}"

    return OrchestratorAPIError(status_code=status, message=msg, error_code=err_code, retry_after=retry_after)


def is_likely_text_model(model_id: str) -> bool:
    return bool(model_id) and not _NON_TEXT_MODEL_RE.search(model_id)


async def list_orchestrator_models(
    api_key: str,
    base_url: str = PERPLEXITY_ORCHESTRATOR_BASE_URL,
    text_only: bool = True,
) -> list[dict[str, Any]]:
    """Query GET /orchestrator/v1/models with the caller's key for its tier-aware catalog."""
    url = f"{base_url.rstrip('/')}/models"
    async with httpx.AsyncClient(timeout=20.0) as client:
        resp = await client.get(url, headers={"Authorization": f"Bearer {api_key.strip()}"})

    if resp.status_code != 200:
        retry_after = parse_retry_after(resp.headers.get("retry-after"))
        raise OrchestratorAPIError(
            status_code=resp.status_code,
            message=f"Failed to list Orchestrator models (HTTP {resp.status_code}).",
            retry_after=retry_after,
        )

    payload = resp.json()
    raw_models = payload.get("data") if isinstance(payload, dict) else []
    if not isinstance(raw_models, list):
        return []

    models: list[dict[str, Any]] = [m for m in raw_models if isinstance(m, dict) and isinstance(m.get("id"), str)]
    if text_only:
        return [m for m in models if is_likely_text_model(m["id"])]
    return models


async def resolve_catalog_model(
    api_key: str,
    requested_model: Optional[str] = None,
    base_url: str = PERPLEXITY_ORCHESTRATOR_BASE_URL,
) -> str:
    """Return requested_model if given; otherwise pick a real text model from GET /orchestrator/v1/models."""
    if requested_model and requested_model.strip():
        return requested_model.strip()

    models = await list_orchestrator_models(api_key=api_key, base_url=base_url, text_only=True)
    ids = [m["id"] for m in models]
    if not ids:
        raise OrchestratorAPIError(
            status_code=404,
            message="No text-generation models returned by GET /orchestrator/v1/models for this key.",
        )

    for prefix in _PREFERRED_PREFIXES:
        for mid in ids:
            if mid.startswith(prefix) and "flash" in mid.lower():
                return mid
    for prefix in _PREFERRED_PREFIXES:
        for mid in ids:
            if mid.startswith(prefix):
                return mid
    return ids[0]


def get_orchestrator_openai_client(
    api_key: Optional[str] = None,
    base_url: str = PERPLEXITY_ORCHESTRATOR_BASE_URL,
) -> OpenAI:
    """Create a synchronous OpenAI SDK client pointed at the Perplexity Orchestrator API."""
    resolved_key = (api_key or os.getenv("PERPLEXITY_API_KEY", "")).strip()
    if not resolved_key:
        raise ValueError(
            "PERPLEXITY_API_KEY is not set. Create a key at https://console.perplexity.ai "
            "and export PERPLEXITY_API_KEY in your terminal."
        )
    return OpenAI(api_key=resolved_key, base_url=base_url.rstrip("/"))


def get_orchestrator_async_openai_client(
    api_key: Optional[str] = None,
    base_url: str = PERPLEXITY_ORCHESTRATOR_BASE_URL,
) -> AsyncOpenAI:
    """Create an async OpenAI SDK client pointed at the Perplexity Orchestrator API."""
    resolved_key = (api_key or os.getenv("PERPLEXITY_API_KEY", "")).strip()
    if not resolved_key:
        raise ValueError(
            "PERPLEXITY_API_KEY is not set. Create a key at https://console.perplexity.ai "
            "and export PERPLEXITY_API_KEY in your terminal."
        )
    return AsyncOpenAI(api_key=resolved_key, base_url=base_url.rstrip("/"))


async def smoke_test_orchestrator(
    api_key: Optional[str] = None,
    model: Optional[str] = None,
) -> dict[str, Any]:
    """Run a minimal real Chat Completions request against Perplexity Orchestrator.

    Returns only HTTP status, resolved model ID, and response/usage shape (never the key).
    """
    resolved_key = (api_key or os.getenv("PERPLEXITY_API_KEY", "")).strip()
    if not resolved_key:
        raise ValueError("PERPLEXITY_API_KEY is missing.")

    chosen_model = await resolve_catalog_model(api_key=resolved_key, requested_model=model)
    client = get_orchestrator_async_openai_client(api_key=resolved_key)

    max_attempts = 2
    for attempt in range(max_attempts):
        try:
            resp = await client.chat.completions.create(
                model=chosen_model,
                messages=[{"role": "user", "content": "Reply with OK."}],
                max_tokens=16,
                temperature=0.0,
            )
            usage = resp.usage
            return {
                "http_status": 200,
                "model": resp.model or chosen_model,
                "choices_count": len(resp.choices),
                "has_content": bool(resp.choices and resp.choices[0].message.content),
                "usage": {
                    "prompt_tokens": getattr(usage, "prompt_tokens", None),
                    "completion_tokens": getattr(usage, "completion_tokens", None),
                }
                if usage
                else None,
            }
        except APIStatusError as exc:
            err = classify_orchestrator_error(exc)
            if err.status_code == 429 and attempt + 1 < max_attempts:
                await asyncio.sleep(err.retry_after or 2.0)
                continue
            raise err from exc
    raise OrchestratorAPIError(status_code=429, message="Smoke test failed after retrying 429.")


if __name__ == "__main__":
    import json

    async def _main() -> None:
        result = await smoke_test_orchestrator()
        print(json.dumps(result, indent=2))

    asyncio.run(_main())
