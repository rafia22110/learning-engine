"""AG2 4-Agent Silent-Reasoning Curiosity Pipeline.

Orchestrates four ephemeral AG2 ConversableAgents using a per-request client
BYOK `llm_config`:
  1. SolverAgent          -> internal answer, competing angles, spoiled terms (discarded)
  2. DecomposerAgent      -> destroys conclusion, emits 6-8 neutral concept candidates
  3. SelectorAgent        -> picks 2 orthogonal age-adapted concepts (A & B)
  4. RouterAndGuardAgent  -> verifies zero leakage / zero Socratic phrasing (max N retries)

Deterministic Python post-processing then attaches curated age-safe external
learning channels (read, video, practice) via `curated_sources.py` and wipes
all internal agent state before returning strictly { domain, conceptA, conceptB }.
"""

from __future__ import annotations

import asyncio
import json
import os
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
from prompts import (
    build_decomposer_prompt,
    build_guard_prompt,
    build_selector_prompt,
    build_solver_prompt,
)
from schemas import (
    VALID_DOMAINS,
    AcademicDomain,
    AgeProfile,
    ClientLLMConfig,
    ConceptCube,
    GuardVerdict,
    ResearchBoardOutput,
    ResearchChannel,
    RouteRequest,
    extract_json_object,
    strip_socratic_punctuation,
)


def _create_ag2_agent(name: str, system_message: str, model_config: Any):
    """Instantiate an ephemeral AG2 1.4+ Agent with zero persistence."""
    try:
        from ag2 import Agent
    except ImportError as exc:
        raise RuntimeError(
            'AG2 is not installed. Run `pip install "ag2[openai,gemini]>=0.9.0"`.'
        ) from exc

    return Agent(
        name=name,
        prompt=system_message,
        config=model_config,
    )


async def _run_single_turn(agent: Any, prompt: str, max_rate_retries: int = 2) -> str:
    """Execute one stateless single-turn generation on an AG2 Agent, honoring HTTP 429 Retry-After."""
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


def _deterministic_leak_check(
    selection: dict,
    spoiled_terms: list[str],
    exclude_concepts: list[str],
) -> list[str]:
    """Fast rule-based guard layered alongside RouterAndGuardAgent."""
    reasons: list[str] = []
    concept_a = selection.get("conceptA") or {}
    concept_b = selection.get("conceptB") or {}

    title_a = str(concept_a.get("title") or "").strip()
    title_b = str(concept_b.get("title") or "").strip()

    if not title_a or not title_b:
        reasons.append("Both conceptA.title and conceptB.title must be non-empty.")
        return reasons

    if title_a.lower() == title_b.lower():
        reasons.append("conceptA and conceptB must be distinct orthogonal concepts.")

    excluded_low = {c.strip().lower() for c in exclude_concepts if c and c.strip()}
    if title_a.lower() in excluded_low or title_b.lower() in excluded_low:
        reasons.append("Selected concept repeats a previously excluded concept.")

    # Check for forbidden question marks anywhere in visible fields
    for label, c in (("conceptA", concept_a), ("conceptB", concept_b)):
        for field in ("title", "tag", "readDesc", "videoDesc", "practiceDesc"):
            val = str(c.get(field) or "")
            if "?" in val or "؟" in val:
                reasons.append(f"{label}.{field} contains a Socratic question mark.")

    # Check for verbatim spoiled terms in titles
    combined_titles = f"{title_a} {title_b}".lower()
    for term in spoiled_terms:
        t = str(term or "").strip().lower()
        if len(t) >= 4 and t in combined_titles:
            reasons.append(f"Title leaks direct-answer term: '{t}'.")

    return reasons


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
        "מרכיב מרכזי ללמידה" if is_he else "Core Principle",
    )
    concept_b = build_cube(
        raw_b,
        "מושג ב׳" if is_he else "Concept B",
        "מרכיב מקביל ללמידה" if is_he else "Parallel Principle",
    )

    return ResearchBoardOutput(domain=domain, conceptA=concept_a, conceptB=concept_b)


async def run_ag2_research_router(
    request: RouteRequest,
    llm_settings: ClientLLMConfig,
    max_guard_retries: int | None = None,
) -> ResearchBoardOutput:
    """Run the 4-agent AG2 pipeline with client-supplied ephemeral BYOK credentials.

    No state, no prompts, no internal answers, and no API keys persist after return.
    """
    retries = max_guard_retries
    if retries is None:
        retries = int(os.getenv("MAX_GUARD_RETRIES", "2"))
    retries = max(0, min(retries, 3))

    # For Perplexity Orchestrator, resolve a real text model from GET /orchestrator/v1/models
    # whenever the caller did not specify an explicit creator/model-name slug.
    effective_settings = llm_settings
    if llm_settings.provider == "perplexity" and not (llm_settings.model and llm_settings.model.strip()):
        catalog_model = await resolve_catalog_model(
            api_key=llm_settings.api_key,
            base_url=llm_settings.resolved_base_url() or "https://api.perplexity.ai/orchestrator/v1",
        )
        effective_settings = llm_settings.model_copy(update={"model": catalog_model})

    model_config = effective_settings.to_ag2_model_config()

    # Instantiate 4 ephemeral AG2 agents (no shared memory across requests)
    solver = _create_ag2_agent(
        name="SolverAgent",
        system_message=build_solver_prompt(request.ageProfile, request.language),
        model_config=model_config,
    )
    decomposer = _create_ag2_agent(
        name="DecomposerAgent",
        system_message=build_decomposer_prompt(request.ageProfile, request.language),
        model_config=model_config,
    )
    selector = _create_ag2_agent(
        name="SelectorAgent",
        system_message=build_selector_prompt(
            request.ageProfile, request.language, request.excludeConcepts
        ),
        model_config=model_config,
    )
    guard = _create_ag2_agent(
        name="RouterAndGuardAgent",
        system_message=build_guard_prompt(request.ageProfile, request.language),
        model_config=model_config,
    )

    # Stage 1: Internal Solver (discarded before returning)
    solver_raw = await _run_single_turn(
        solver,
        f"Learner input: {request.input!r}. Analyze privately and emit JSON.",
    )
    solver_data = extract_json_object(solver_raw)
    spoiled_terms = [
        str(t) for t in (solver_data.get("spoiled_terms") or []) if isinstance(t, (str, int, float))
    ]

    # Stage 2: Socratic Stripper / Decomposer
    decomposer_raw = await _run_single_turn(
        decomposer,
        json.dumps(
            {
                "original_input": request.input,
                "solver_internal_analysis": solver_data,
            },
            ensure_ascii=False,
        ),
    )
    decomposer_data = extract_json_object(decomposer_raw)

    # Stage 3 & 4: Orthogonal Selection + Bounded Anti-Leak Guard Loop
    selection_data: dict = {}
    feedback_reasons: list[str] = []

    for _attempt in range(retries + 1):
        selector_payload: dict[str, Any] = {
            "domain_hint": decomposer_data.get("domain"),
            "candidates": decomposer_data.get("candidates") or [],
        }
        if feedback_reasons:
            selector_payload["guard_rejection_reasons"] = feedback_reasons
            selector_payload["previous_rejected_selection"] = selection_data

        selector_raw = await _run_single_turn(
            selector,
            json.dumps(selector_payload, ensure_ascii=False),
        )
        selection_data = extract_json_object(selector_raw)

        # Deterministic code guard first
        rule_failures = _deterministic_leak_check(
            selection_data, spoiled_terms, request.excludeConcepts
        )

        # LLM critic guard second
        guard_raw = await _run_single_turn(
            guard,
            json.dumps(
                {
                    "hidden_direct_answer": solver_data.get("direct_answer_summary", ""),
                    "hidden_spoiled_terms": spoiled_terms,
                    "candidate_selection": selection_data,
                },
                ensure_ascii=False,
            ),
        )
        guard_parsed = GuardVerdict.model_validate(extract_json_object(guard_raw))

        combined_failures = rule_failures + ([] if guard_parsed.passed else guard_parsed.reasons)
        if not combined_failures:
            break
        feedback_reasons = combined_failures

    # Stage 5: Deterministic curated channel assembly & strict schema validation
    board = _assemble_board(selection_data, request.ageProfile, request.language)

    # Explicit wipe of ephemeral local references holding credentials/internal thoughts
    del model_config, solver_data, decomposer_data, selection_data, solver, decomposer, selector, guard
    return board
