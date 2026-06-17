"""Academic advisor integration

Expose a function `generate_advice` that produces study recommendations based
on course metrics. If an `ai_client` is supplied it will be used, otherwise
a deterministic rule-based advisor runs.
"""
from typing import Optional, Dict, Any

from .engine import compute_course_metrics


async def generate_advice(
    course: Dict[str, Any],
    assessments: list[Dict[str, Any]],
    marks: list[Dict[str, Any]],
    ai_client: Optional[object] = None,
) -> Dict[str, Any]:
    metrics = compute_course_metrics(course, assessments, marks)

    # If an AI client is provided, allow it to augment advice by passing
    # a compact prompt with metrics and course meta — the client interface
    # must implement `complete(prompt: str) -> str` or similar.
    if ai_client is not None:
        # Build a minimal prompt
        prompt = (
            f"Course metrics: {metrics}\nProvide concise study advice, priority items, and weak areas to focus on."
        )
        try:
            advice_text = await ai_client.complete(prompt) if hasattr(ai_client, "complete") else ai_client.complete(prompt)
            return {"source": "ai", "advice": advice_text, "metrics": metrics}
        except Exception:
            # fall back to rule-based
            pass

    # Rule-based fallback
    advice = []
    if metrics["remaining_weight"] <= 0:
        if metrics["projected_final"] < (metrics.get("required_average_for_target") or 0):
            advice.append("Target at risk — review graded work and appeal/remark policies")
        else:
            advice.append("Course almost complete — consolidate knowledge and review feedback")
    else:
        if metrics["current_average"] < 50:
            advice.append("Prioritize high-weight remaining assessments; aim for >80% on remaining weight")
            advice.append("Set weekly study blocks and use active recall for weak topics")
        elif metrics["pass_probability"] < 0.4:
            advice.append("Target probability low — contact lecturer and consider mitigation options")
        else:
            advice.append("On acceptable trajectory — focus on remaining high-weight items")

    # Weak-area focus: find assessments with no marks
    # (This function intentionally keeps DB hits minimal; consumer can fetch details if needed)
    return {"source": "rules", "advice": advice, "metrics": metrics}
