"""Ingestion helpers for course outlines (compute-only).

Provides parsing/extraction only. Persistence is owned by Azure Functions.
"""
from typing import List, Dict, Optional, Any
import re
from dateutil import parser as date_parser


ASMT_LINE_RE = re.compile(r"(?P<name>.+?)\s*[-:|]\s*(?P<weight>[0-9]{1,3}(?:\.[0-9]+)?)%?\s*(?:[-:|]\s*(?P<date>\d{4}-\d{2}-\d{2}|\d{1,2}/\d{1,2}/\d{2,4}))?", re.I)


def parse_assessments_from_text(text: str) -> List[Dict]:
    """Attempt to extract assessments from free text.

    This is intentionally conservative; it returns list of dicts with keys:
    `name`, `weighting` (float 0-100), and optional `due_date` (ISO string).
    """
    out = []
    lines = text.splitlines()
    for line in lines:
        line = line.strip()
        if not line:
            continue
        m = ASMT_LINE_RE.search(line)
        if m:
            name = m.group("name").strip()
            weight = float(m.group("weight"))
            date_str = m.group("date")
            due = None
            if date_str:
                try:
                    dt = date_parser.parse(date_str, dayfirst=False)
                    due = dt.isoformat()
                except Exception:
                    due = None
            out.append({"name": name, "weighting": weight, "due_date": due})
    return out


def parse_course_outline_text(
    module_name: str,
    text: str,
    *,
    semester: Optional[str] = None,
    credits: Optional[int] = None,
    lecturer: Optional[str] = None,
    target_grade: Optional[float] = None,
) -> Dict[str, Any]:
    """Parse a course outline into structured payload (no persistence)."""
    assessments = parse_assessments_from_text(text)
    normalized_assessments = []
    for index, a in enumerate(assessments):
        normalized_assessments.append(
            {
                "id": a.get("id") or f"parsed-{index+1}",
                "name": a.get("name"),
                "assessment_type": a.get("assessment_type") or "other",
                "weighting": float(a.get("weighting", 0.0)),
                "due_date": a.get("due_date"),
            }
        )

    total_weight = round(sum(item["weighting"] for item in normalized_assessments), 3)

    return {
        "course": {
            "module_name": module_name,
            "lecturer_name": lecturer,
            "semester": semester,
            "credits": credits,
            "target_grade": target_grade,
        },
        "assessments": normalized_assessments,
        "parsed_items": len(normalized_assessments),
        "total_weighting": total_weight,
    }
