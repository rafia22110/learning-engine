"""REAL AG2 1.4.4 Literal Scissors-Firewall Pipeline.

Exact execution flow (ZERO memory, ZERO Socratic prompting, ZERO shortcuts):
  1. AG2 Agent 1 (`RawModelAgent`):
     Receives ONLY the user's raw input -> thinks naturally and emits:
     { question_top, middle_thought_stream, final_answer_bottom }.
  2. LITERAL PYTHON SCISSORS (code, NOT an LLM):
     Physically deletes `question_top`, `final_answer_bottom`, and the user's
     original input. Only `middle_thought_stream` survives.
  3. AG2 Agent 2 (`BlindCutterAgent` — brand-new ephemeral ag2.Agent):
     Completely BLIND to both the user's question and the model's answer.
     Receives ONLY `middle_thought_stream` -> slices out 2 independent,
     disconnected statements/concepts (`conceptA`, `conceptB`).
  4. Deterministic Python Channel Router (`curated_sources.py`):
     Attaches 3 age-adapted external learning channels (read, video, practice)
     to each concept.
  5. Complete memory wipe (`del`) before returning.
"""

from __future__ import annotations

import asyncio
import json
import re
from typing import Any

from openai import APIStatusError

from curated_sources import (
    build_curated_practice_channel,
    build_curated_read_channel,
    build_curated_video_channel,
    detect_academic_domain,
    enforce_age_safe_url,
)
from perplexity_orchestrator import (
    OrchestratorAPIError,
    classify_orchestrator_error,
    resolve_catalog_model,
)
from schemas import (
    VALID_DOMAINS,
    AcademicDomain,
    AgeProfile,
    ClientLLMConfig,
    ConceptCube,
    ResearchBoardOutput,
    ResearchChannel,
    RouteRequest,
    extract_json_object,
    strip_socratic_punctuation,
)


def _lang_label(language: str) -> str:
    low = (language or "en").strip().lower()
    if low.startswith("he"):
        return "Hebrew (עברית)"
    if low.startswith("en"):
        return "English"
    return language.strip()


def _create_ag2_agent(name: str, system_message: str, model_config: Any):
    """Instantiate a real, ephemeral AG2 1.4+ Agent with zero persistence."""
    from ag2 import Agent

    return Agent(
        name=name,
        prompt=system_message,
        config=model_config,
    )


async def _run_single_turn(agent: Any, prompt: str, max_rate_retries: int = 2) -> str:
    """Execute one stateless turn on a real AG2 Agent, honoring HTTP 429 Retry-After."""
    for attempt in range(max_rate_retries + 1):
        try:
            reply = await agent.ask(prompt)
            raw_body = getattr(reply, "body", None)
            if raw_body is None:
                content_attr = getattr(reply, "content", None)
                if callable(content_attr):
                    raw_body = await content_attr()
                elif content_attr is not None:
                    raw_body = content_attr
                else:
                    raw_body = reply
            content = str(raw_body or "")
            if not content.strip():
                raise RuntimeError(f"AG2 agent '{agent.name}' returned an empty response.")
            return content
        except APIStatusError as exc:
            err = classify_orchestrator_error(exc)
            if err.status_code == 429 and attempt < max_rate_retries:
                await asyncio.sleep(err.retry_after or (2.0 * (attempt + 1)))
                continue
            raise err from exc
    raise OrchestratorAPIError(status_code=429, message="Rate limit persisted after retries.")


def _literal_python_scissors(raw_reply: str) -> tuple[str, int, int]:
    """Physically delete the top (question) and bottom (final answer) in Python code.

    Returns: (middle_thought_only, top_chars_deleted, bottom_chars_deleted)
    """
    try:
        data = extract_json_object(raw_reply)
        top = str(data.get("question_top") or "")
        middle = str(data.get("middle_thought_stream") or "").strip()
        bottom = str(data.get("final_answer_bottom") or "")
        if middle:
            return middle, len(top), len(bottom)
    except Exception:
        pass

    # Fallback on plain prose: literally chop first sentence (top) and last sentence (bottom)
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", raw_reply.strip()) if s.strip()]
    if len(sentences) >= 3:
        top_s = sentences[0]
        bottom_s = sentences[-1]
        middle_s = " ".join(sentences[1:-1])
        return middle_s, len(top_s), len(bottom_s)

    # Last resort: take only the middle 60% of characters
    n = len(raw_reply)
    cut = n // 5
    return raw_reply[cut : n - cut].strip() or raw_reply, cut, cut


def _assemble_board(
    selection: dict,
    age_profile: AgeProfile,
    language: str,
) -> ResearchBoardOutput:
    """Attach curated, age-safe external channels and validate the strict output schema."""
    raw_domain = str(selection.get("domain") or "").strip()
    raw_a = selection.get("conceptA") or {}
    raw_b = selection.get("conceptB") or {}

    domain: AcademicDomain
    if raw_domain in VALID_DOMAINS:
        domain = raw_domain  # type: ignore[assignment]
    else:
        domain = detect_academic_domain(
            f"{raw_a.get('title', '')} {raw_a.get('searchQuery', '')} "
            f"{raw_b.get('title', '')} {raw_b.get('searchQuery', '')}"
        )

    is_he = language.strip().lower().startswith("he")

    def build_cube(raw_c: dict, default_title: str, default_tag: str) -> ConceptCube:
        title = strip_socratic_punctuation(str(raw_c.get("title") or default_title))[:64] or default_title
        tag = strip_socratic_punctuation(str(raw_c.get("tag") or default_tag))[:64] or default_tag
        search_seed = strip_socratic_punctuation(str(raw_c.get("searchQuery") or title))[:120] or title

        read_desc = strip_socratic_punctuation(str(raw_c.get("readDesc") or ""))[:120] or None
        video_desc = strip_socratic_punctuation(str(raw_c.get("videoDesc") or ""))[:120] or None
        practice_desc = strip_socratic_punctuation(str(raw_c.get("practiceDesc") or ""))[:120] or None

        read_spec = build_curated_read_channel(search_seed, age_profile, domain, language, read_desc)
        video_spec = build_curated_video_channel(search_seed, age_profile, domain, language, video_desc)
        practice_spec = build_curated_practice_channel(search_seed, age_profile, domain, language, practice_desc)

        channels = [
            ResearchChannel(
                type="read",
                title=read_spec["title"][:80],
                url=enforce_age_safe_url(read_spec["url"], "read", search_seed, age_profile, domain, language),
                desc=read_spec["desc"][:120],
            ),
            ResearchChannel(
                type="video",
                title=video_spec["title"][:80],
                url=enforce_age_safe_url(video_spec["url"], "video", search_seed, age_profile, domain, language),
                desc=video_spec["desc"][:120],
            ),
            ResearchChannel(
                type="practice",
                title=practice_spec["title"][:80],
                url=enforce_age_safe_url(practice_spec["url"], "practice", search_seed, age_profile, domain, language),
                desc=practice_spec["desc"][:120],
            ),
        ]
        return ConceptCube(title=title, tag=tag, searchQuery=search_seed, channels=channels)

    concept_a = build_cube(
        raw_a,
        "מושג א׳" if is_he else "Concept A",
        "חומר מחשבה" if is_he else "Thought Fragment",
    )
    concept_b = build_cube(
        raw_b,
        "מושג ב׳" if is_he else "Concept B",
        "חומר מחשבה" if is_he else "Thought Fragment",
    )

    return ResearchBoardOutput(domain=domain, conceptA=concept_a, conceptB=concept_b)


async def run_ag2_research_router(
    request: RouteRequest,
    llm_settings: ClientLLMConfig,
    max_guard_retries: int | None = None,
) -> ResearchBoardOutput:
    """Run the REAL AG2 1.4.4 Literal Scissors-Firewall pipeline (zero memory)."""
    effective_settings = llm_settings
    if llm_settings.provider == "perplexity" and not (llm_settings.model and llm_settings.model.strip()):
        catalog_model = await resolve_catalog_model(
            api_key=llm_settings.api_key,
            base_url=llm_settings.resolved_base_url() or "https://api.perplexity.ai/orchestrator/v1",
        )
        effective_settings = llm_settings.model_copy(update={"model": catalog_model})

    # Stage 1 config (natural thinking) & Stage 2 config (higher temperature for truly fresh disconnected cuts)
    solver_config = effective_settings.to_ag2_model_config()
    cutter_config = effective_settings.model_copy(update={"temperature": 0.75}).to_ag2_model_config()

    lang = _lang_label(request.language)

    # =========================================================================
    # STAGE 1: Real AG2 RawModelAgent (thinks & answers privately)
    # =========================================================================
    raw_model_agent = _create_ag2_agent(
        name="AG2_RawModelAgent",
        system_message=(
            "You are a normal knowledgeable model answering privately. "
            "Return strict JSON ONLY with exactly 3 fields:\n"
            '{\n'
            '  "question_top": "restate the user input (will be cut and destroyed)",\n'
            '  "middle_thought_stream": "a rich 5-8 sentence stream of intermediate mechanisms, side concepts, physical/historical/structural phenomena and raw thought materials you pass through while thinking — NOT the final answer",\n'
            '  "final_answer_bottom": "the direct final conclusion/answer (will be cut and destroyed)"\n'
            "}"
        ),
        model_config=solver_config,
    )

    print(f"[AG2 1.4.4] Stage 1 -> AG2_RawModelAgent ({effective_settings.provider} / {effective_settings.resolved_model()})", flush=True)
    raw_reply = await _run_single_turn(raw_model_agent, request.input)

    # =========================================================================
    # STAGE 2: LITERAL PYTHON SCISSORS — Delete TOP (question) & BOTTOM (answer)
    # =========================================================================
    middle_thought_only, cut_top, cut_bottom = _literal_python_scissors(raw_reply)
    print(
        f"[AG2 SCISSORS] Cut {cut_top} chars (TOP question) & {cut_bottom} chars (BOTTOM answer). "
        f"Surviving middle thought: {len(middle_thought_only)} chars.",
        flush=True,
    )

    # Destroy Stage 1 agent & raw output BEFORE Stage 2 even starts!
    del raw_model_agent, raw_reply, solver_config

    # =========================================================================
    # STAGE 3: Real AG2 BlindCutterAgent — ZERO access to question or answer!
    # =========================================================================
    blind_cutter_agent = _create_ag2_agent(
        name="AG2_BlindCutterAgent",
        system_message=(
            "You are BlindCutterAgent inside an anti-offloading firewall. "
            "You DO NOT know what the user asked and you DO NOT know the final answer. "
            "You receive ONLY raw middle thought fragments.\n"
            f"1. Slice out EXACTLY TWO standalone, independent, disconnected statements/concepts in {lang} (2-5 crisp words each) from different corners of the thought fragments.\n"
            "2. ZERO Socratic language: NO question marks (? or ؟), NO hints, NO conclusions, NO lecturing.\n"
            f"3. Adapt depth strictly to ageProfile={request.ageProfile}.\n"
            "Return strict JSON ONLY:\n"
            '{\n'
            '  "domain": "math | physics | biology | earth_space | history_geo | cs_tech | general",\n'
            '  "conceptA": {"title": "...", "tag": "...", "searchQuery": "...", "readDesc": "...", "videoDesc": "...", "practiceDesc": "..."},\n'
            '  "conceptB": {"title": "...", "tag": "...", "searchQuery": "...", "readDesc": "...", "videoDesc": "...", "practiceDesc": "..."}\n'
            "}"
        ),
        model_config=cutter_config,
    )

    print("[AG2 1.4.4] Stage 3 -> AG2_BlindCutterAgent (100% BLIND to question & answer)", flush=True)
    blind_reply = await _run_single_turn(
        blind_cutter_agent,
        f"Middle thought material ONLY:\n{middle_thought_only}",
    )
    selection_data = extract_json_object(blind_reply)

    # =========================================================================
    # STAGE 4: Deterministic Age-Adapted Channels + Total Memory Wipe
    # =========================================================================
    board = _assemble_board(selection_data, request.ageProfile, request.language)
    print(
        f"[AG2 DONE -> SESSION WIPED] conceptA='{board.conceptA.title}' | conceptB='{board.conceptB.title}'",
        flush=True,
    )

    del blind_cutter_agent, blind_reply, middle_thought_only, selection_data, cutter_config
    return board
