import os
import pytest
import httpx
import json

E2E = os.getenv("E2E_TEST", "false").lower() == "true"
AI_BASE = os.getenv("AI_ENGINE_BASE_URL")


def assert_grade_response(obj: dict):
    assert obj is not None and isinstance(obj, dict)
    assert "grade" in obj
    assert "marks" in obj
    if "breakdown" in obj:
        assert obj["breakdown"] is None or isinstance(obj["breakdown"], dict)


@pytest.mark.skipif(not E2E or not AI_BASE, reason="E2E environment not configured")
def test_ai_engine_grade_endpoint():
    url = AI_BASE.rstrip("/") + "/api/grade/calculate"
    headers = {"Content-Type": "application/json"}
    test_jwt = os.getenv("TEST_USER_JWT")
    if test_jwt:
        headers["Authorization"] = f"Bearer {test_jwt}"

    with httpx.Client(timeout=20) as client:
        r = client.post(url, json={})
        assert r.status_code == 200
        body = r.json()
        assert_grade_response(body)

        # write a small report for CI
        try:
            out = os.path.join(os.getcwd(), "tests", "e2e", "ai_e2e_report.json")
            os.makedirs(os.path.dirname(out), exist_ok=True)
            with open(out, "w", encoding="utf-8") as f:
                json.dump({"url": url, "status": r.status_code}, f)
        except Exception:
            pass
