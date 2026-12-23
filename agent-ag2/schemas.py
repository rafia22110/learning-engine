"""Pydantic schemas and deterministic anti-leak utilities for the AG2 Research Router."""

from __future__ import annotations

import json
import re
from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

AgeProfile = Literal["elementary", "teen", "adult"]
ChannelType = Literal["read", "video", "practice"]
AcademicDomain = Literal[
    "math",
    "physics",
    "biology",
    "earth_space",
    "history_geo",
    "cs_tech",
    "general",
]
LLMProvider = Literal[
    "otari",
    "openrouter",
    "openai",
    "gemini",
    "anthropic",
    "perplexity",
    "ollama",
    "custom",
]

VALID_DOMAINS: tuple[str, ...] = (
    "math",
    "physics",
    "biology",
    "earth_space",
    "history_geo",
    "cs_tech",
    "general",
)

OTARI_US_BASE_URL = "https://api.otari.ai/api/v1"
OTARI_EU_BASE_URL = "https://eu.api.otari.ai/api/v1"
OTARI_DEFAULT_MODEL = "alibaba/qwen3.8-flash"

OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
OPENROUTER_DEFAULT_MODEL = "google/gemini-2.5-flash"

OPENAI_BASE_URL = "https://api.openai.com/v1"
OPENAI_DEFAULT_MODEL = "gpt-4.1-mini"

ANTHROPIC_BASE_URL = "https://api.anthropic.com/v1"
ANTHROPIC_DEFAULT_MODEL = "claude-haiku-4-5"

OLLAMA_BASE_URL = "http://127.0.0.1:11434/v1"
OLLAMA_DEFAULT_MODEL = "gemma4:e4b"

PERPLEXITY_BASE_URL = "https://api.perplexity.ai/orchestrator/v1"
PERPLEXITY_DEFAULT_MODEL = "perplexity/auto"

GEMINI_DEFAULT_MODEL = "gemini-2.5-flash"


def strip_socratic_punctuation(text: str) -> str:
    """Remove question marks and normalize whitespace so no Socratic prompt slips through."""
    cleaned = re.sub(r"[?؟]+", "", str(text or ""))
    return re.sub(r"\s+", " ", cleaned).strip()


def extract_json_object(raw_text: str) -> dict:
    """Robustly parse a JSON object from an agent response, stripping optional code fences."""
    cleaned = str(raw_text or "").strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned).strip()

    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end > start:
        parsed = json.loads(cleaned[start : end + 1])
        if isinstance(parsed, dict):
            return parsed

    raise ValueError("Agent output did not contain a valid JSON object.")


def normalize_otari_base_url(api_key: str, base_url: Optional[str]) -> str:
    """Ensure Otari uses /api/v1 and routes otk_v1_eu_ keys to the EU gateway."""
    is_eu = api_key.startswith("otk_v1_eu_")
    default_url = OTARI_EU_BASE_URL if is_eu else OTARI_US_BASE_URL
    if not base_url or not base_url.strip():
        return default_url
    cleaned = base_url.strip().rstrip("/")
    # Fix common misconfiguration where /v1 is used instead of /api/v1
    if cleaned.endswith("/v1") and not cleaned.endswith("/api/v1"):
        cleaned = f"{cleaned[:-3]}/api/v1"
    if is_eu and "api.otari.ai" in cleaned and "eu.api.otari.ai" not in cleaned:
        return OTARI_EU_BASE_URL
    return cleaned


class ClientLLMConfig(BaseModel):
    """Per-request Bring-Your-Own-Key (BYOK) LLM configuration.

    Credentials are ephemeral: never persisted, never logged, never returned.
    """

    provider: LLMProvider = "otari"
    api_key: str = Field(..., min_length=1, description="Visitor/client API key (ephemeral).")
    model: Optional[str] = None
    base_url: Optional[str] = None
    max_tokens: int = Field(
        default=4096,
        ge=256,
        le=32768,
        description="Explicit output cap required by certain Otari models (e.g. qwen3-14b).",
    )
    temperature: float = Field(default=0.25, ge=0.0, le=1.5)

    def resolved_model(self) -> str:
        if self.model and self.model.strip():
            return self.model.strip()
        defaults = {
            "otari": OTARI_DEFAULT_MODEL,
            "openrouter": OPENROUTER_DEFAULT_MODEL,
            "openai": OPENAI_DEFAULT_MODEL,
            "anthropic": ANTHROPIC_DEFAULT_MODEL,
            "perplexity": PERPLEXITY_DEFAULT_MODEL,
            "ollama": OLLAMA_DEFAULT_MODEL,
            "gemini": GEMINI_DEFAULT_MODEL,
            "custom": OTARI_DEFAULT_MODEL,
        }
        return defaults[self.provider]

    def resolved_base_url(self) -> Optional[str]:
        if self.provider == "gemini":
            return None
        if self.provider == "otari":
            return normalize_otari_base_url(self.api_key.strip(), self.base_url)
        if self.base_url and self.base_url.strip():
            return self.base_url.strip().rstrip("/")
        defaults = {
            "openrouter": OPENROUTER_BASE_URL,
            "openai": OPENAI_BASE_URL,
            "anthropic": ANTHROPIC_BASE_URL,
            "perplexity": PERPLEXITY_BASE_URL,
            "ollama": OLLAMA_BASE_URL,
            "custom": OTARI_US_BASE_URL,
        }
        return defaults.get(self.provider)

    def to_ag2_llm_config(self) -> dict:
        """Build a plain dict summary of the ephemeral per-request BYOK configuration."""
        api_key = self.api_key.strip()
        model = self.resolved_model()
        if self.provider == "gemini":
            return {
                "api_type": "google",
                "model": model,
                "api_key": api_key,
                "temperature": self.temperature,
                "max_output_tokens": self.max_tokens,
            }
        return {
            "api_type": "openai",
            "model": model,
            "api_key": api_key,
            "base_url": self.resolved_base_url(),
            "temperature": self.temperature,
            "max_tokens": self.max_tokens,
            "store": False,
        }

    def to_ag2_model_config(self):
        """Build a real ephemeral ag2 1.4+ ModelConfig exclusively from client credentials."""
        from ag2.config import GeminiConfig, OpenAICompletionsConfig

        api_key = self.api_key.strip()
        model = self.resolved_model()

        if self.provider == "gemini":
            return GeminiConfig(
                model=model,
                api_key=api_key,
                temperature=self.temperature,
                max_output_tokens=self.max_tokens,
            )

        kwargs: dict = {
            "model": model,
            "api_key": api_key,
            "base_url": self.resolved_base_url(),
            "temperature": self.temperature,
            "max_tokens": self.max_tokens,
        }
        if self.provider == "perplexity":
            # Keep Perplexity Orchestrator requests strictly stateless
            kwargs["base_url"] = self.resolved_base_url()
        elif self.provider == "openrouter":
            kwargs["default_headers"] = {
                "X-Title": "Learning Router (Open Agentic Web AG2)",
            }
        elif self.provider == "openai":
            kwargs["store"] = False

        return OpenAICompletionsConfig(**kwargs)


class ResearchChannel(BaseModel):
    type: ChannelType
    title: str = Field(..., min_length=1, max_length=80)
    url: str = Field(..., min_length=8, max_length=2048)
    desc: str = Field(..., min_length=1, max_length=120)

    @field_validator("title", "desc")
    @classmethod
    def no_question_marks(cls, value: str) -> str:
        return strip_socratic_punctuation(value)


class ConceptCube(BaseModel):
    title: str = Field(..., min_length=1, max_length=64)
    tag: str = Field(..., min_length=1, max_length=64)
    searchQuery: str = Field(default="", max_length=120)
    channels: list[ResearchChannel] = Field(..., min_length=3, max_length=3)

    @field_validator("title", "tag", "searchQuery")
    @classmethod
    def clean_text(cls, value: str) -> str:
        return strip_socratic_punctuation(value)


class ResearchBoardOutput(BaseModel):
    """Exact output contract consumed by learning-engine's window.renderResearchBoard & /mcp."""

    domain: AcademicDomain = "general"
    conceptA: ConceptCube
    conceptB: ConceptCube


class RouteRequest(BaseModel):
    input: str = Field(..., min_length=1, max_length=600)
    ageProfile: AgeProfile = "teen"
    language: str = Field(default="en", max_length=32)
    excludeConcepts: list[str] = Field(
        default_factory=list,
        description="Optional list of previously shown concept titles to avoid repeating on ✓ loops.",
    )


class GuardVerdict(BaseModel):
    passed: bool
    reasons: list[str] = Field(default_factory=list)
    conceptA: Optional[dict] = None
    conceptB: Optional[dict] = None
    domain: Optional[AcademicDomain] = None
