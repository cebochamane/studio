"""Grade computation engine (compute-only).

This module is intentionally stateless and persistence-agnostic. Callers must
provide course, assessment, and mark payloads.
"""

from typing import Dict, Any, List
import math


def compute_course_metrics(
    course: Dict[str, Any],
    assessments: List[Dict[str, Any]],
    marks: List[Dict[str, Any]],
    expected_future_score: float = 75.0,
) -> Dict[str, Any]:
    """Compute key grade metrics from payload data.

    Args:
      - course: dict with optional `id` and `target_grade`
      - assessments: list of dicts with `id` and `weighting`
      - marks: list of dicts with `assessment_id`, `score`, `out_of`, optional `entered_at`

    Returns:
      - current_average (0-100)
      - remaining_weight (0-100+)
      - projected_final (0-100+ depending on weight totals)
      - required_average_for_target (None if no target)
      - pass_probability (0..1 approximate)
    """
    course_id = course.get("id")
    target_grade = course.get("target_grade")

    # Validate assessment weights
    for a in assessments:
        try:
            wv = float(a.get("weighting") or 0.0)
        except Exception:
            raise ValueError("Invalid assessment weighting; must be numeric")
        if wv < 0:
            raise ValueError("Assessment weighting must be non-negative")

    total_weight_check = sum(float(a.get("weighting") or 0.0) for a in assessments)
    if total_weight_check > 100.0 + 1e-6:
        raise ValueError("Total assessment weighting exceeds 100%")

    # Map assessment_id -> latest mark (if multiple provided).
    latest_marks: Dict[str, Dict[str, Any]] = {}
    for mark in marks:
        aid = mark.get("assessment_id")
        if not aid:
            continue
        if aid not in latest_marks:
            latest_marks[aid] = mark
            continue
        prev = latest_marks[aid]
        if str(mark.get("entered_at", "")) >= str(prev.get("entered_at", "")):
            latest_marks[aid] = mark

    total_weight = 0.0
    accounted_weight = 0.0
    weighted_score = 0.0

    for a in assessments:
        w = float(a.get("weighting") or 0.0)
        aid = a.get("id")
        total_weight += w
        m = latest_marks.get(aid)
        if not m:
            continue
        out_of = float(m.get("out_of") or 0.0)
        score = float(m.get("score") or 0.0)
        normalized = (score / out_of) * 100.0 if out_of > 0 else 0.0
        weighted_score += normalized * (w / 100.0)
        accounted_weight += w

    remaining_weight = max(0.0, total_weight - accounted_weight)
    current_average = (weighted_score / (accounted_weight / 100.0)) if accounted_weight > 0 else 0.0
    projected_final = weighted_score + (expected_future_score * (remaining_weight / 100.0))

    required_for_target = None
    if target_grade is not None:
        target = float(target_grade)
        if remaining_weight <= 0:
            required_for_target = 0.0 if projected_final >= target - 1e-6 else 101.0
        else:
            required_for_target = (target - weighted_score) * (100.0 / remaining_weight)

    past_scores: List[float] = []
    for m in latest_marks.values():
        out_of = float(m.get("out_of") or 0.0)
        score = float(m.get("score") or 0.0)
        norm = (score / out_of) * 100.0 if out_of > 0 else 0.0
        past_scores.append(norm)

    if target_grade is None:
        pass_probability = 0.5
    elif len(past_scores) < 2:
        pass_probability = 1.0 if projected_final >= float(target_grade) - 1e-6 else 0.35
    else:
        mean = sum(past_scores) / len(past_scores)
        var = sum((s - mean) ** 2 for s in past_scores) / (len(past_scores) - 1)
        sd = math.sqrt(var) if var > 0 else 10.0
        required_avg = required_for_target if required_for_target is not None else float(target_grade)
        z = (required_avg - mean) / (sd if sd > 0 else 1.0)
        cdf = 0.5 * (1.0 + math.erf((z) / math.sqrt(2.0)))
        pass_probability = max(0.0, 1.0 - cdf)

    return {
        "course_id": course_id,
        "current_average": round(current_average, 3),
        "accounted_weight": round(accounted_weight, 3),
        "remaining_weight": round(remaining_weight, 3),
        "projected_final": round(projected_final, 3),
        "required_average_for_target": None if required_for_target is None else round(required_for_target, 3),
        "pass_probability": round(min(max(pass_probability, 0.0), 1.0), 3),
    }
