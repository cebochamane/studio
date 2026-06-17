"""Notification hooks for Grade Intelligence

Expose lightweight helper functions to evaluate risk and emit alerts via a
pluggable `publisher` callable. The publisher should be an async function that
accepts a dict payload (e.g. push to a queue, send email, or create a DB alert).
"""
from typing import Callable, Dict, Any, Optional


async def emit_alert(publisher: Callable[[Dict[str, Any]], None], payload: Dict[str, Any]):
    """Send alert payload using provided publisher.

    Publisher is an async callable. This wrapper centralizes try/except.
    """
    try:
        if hasattr(publisher, "__call__"):
            result = publisher(payload)
            # support sync or async publishers
            if hasattr(result, "__await__"):
                await result
    except Exception:
        # swallow errors here; caller can log
        pass


async def evaluate_and_alert(publisher: Callable[[Dict[str, Any]], None], metrics: Dict[str, Any], course_meta: Optional[Dict[str, Any]] = None):
    """Evaluate metrics and emit appropriate alerts.

    Generates alerts for:
      - below-target performance
      - high-risk course trajectory
      - impossible target scenarios
    """
    payload = {"course_id": metrics.get("course_id"), "metrics": metrics}
    if course_meta:
        payload["course_meta"] = course_meta

    alerts = []
    # below-target
    req = metrics.get("required_average_for_target")
    if req is not None and req > 100.0:
        alerts.append({"type": "impossible_target", "message": "Target requires >100% on remaining assessments"})
    elif req is not None and req > 75.0 and metrics.get("remaining_weight", 0) > 0:
        alerts.append({"type": "high_risk", "message": "High target risk — required average on remaining assessments is high"})

    if metrics.get("current_average", 0) < ((course_meta.get("target_grade") if course_meta else 50) * 0.8):
        alerts.append({"type": "below_target", "message": "Current average substantially below target"})

    for a in alerts:
        await emit_alert(publisher, {**payload, "alert": a})
